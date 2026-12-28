"""openHASP Editor server. Standard library plus PyYAML and git."""
import base64
import difflib
import hashlib
import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import yaml

VERSION = "0.1.0"
DATA = Path(os.environ.get("DATA_DIR", "/data"))
CONFIG = Path(os.environ.get("HA_CONFIG_DIR", "/homeassistant"))
WWW = Path(__file__).parent / "www"
PORT = int(os.environ.get("PORT", "8099"))
TOKEN = os.environ.get("SUPERVISOR_TOKEN", "")
HA = os.environ.get("HA_URL", "http://supervisor/core/api")
REPO = DATA / "repo"
SECRETS = DATA / "plates.json"  # addresses and passwords: never in the git repo
LIMIT = 4_000_000
LOCK = threading.RLock()
ID = re.compile(r"^[a-z0-9_]{1,40}$")
HOST = re.compile(r"^[A-Za-z0-9.-]{1,253}(:\d{1,5})?$")
NODE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
OBJ = re.compile(r"^(\s*)- obj:\s*[\"']?(p\d+b\d+)[\"']?")


class Fail(Exception):
    def __init__(self, message, code=400, **extra):
        super().__init__(message)
        self.code = code
        self.extra = extra


# ---------- options and storage ----------

def option(name):
    try:
        return bool(json.loads((DATA / "options.json").read_text()).get(name))
    except (OSError, ValueError):
        return False


def allow_deploy():
    return option("allow_deploy")


def secrets():
    try:
        return json.loads(SECRETS.read_text())
    except (OSError, ValueError):
        return {}


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8", newline="")
    os.replace(tmp, path)


def save_secrets(data):
    write(SECRETS, json.dumps(data, indent=1))
    os.chmod(SECRETS, 0o600)


def git(*args, ok=False):
    run = subprocess.run(
        ["git", "-c", "user.name=openHASP Editor", "-c", "user.email=editor@localhost",
         "-c", "safe.directory=*", "-c", "core.quotepath=off", "-c", "core.autocrlf=false", *args],
        cwd=REPO, capture_output=True, text=True, encoding="utf-8", timeout=30)
    if run.returncode and not ok:
        raise Fail("Version history error: " + run.stderr.strip()[:300], 500)
    return run.stdout


def setup():
    REPO.mkdir(parents=True, exist_ok=True)
    if not (REPO / ".git").exists():
        git("init", "-q", "-b", "main")


def read(path):
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return ""


def folder(pid):
    if not ID.match(pid) or not (REPO / pid / "plate.json").exists():
        raise Fail("That plate isn't here any more.", 404)
    return REPO / pid


def rev(d):
    return hashlib.sha256((read(d / "pages.jsonl") + "\0" + read(d / "ha.yaml")).encode()).hexdigest()[:16]


def clean(text):
    if not isinstance(text, str):
        raise Fail("Expected text.")
    if len(text) > LIMIT:
        raise Fail("That file is too big.")
    return text.lstrip("\ufeff").replace("\r\n", "\n")


# ---------- YAML ----------

class Loader(yaml.SafeLoader):
    """Safe loader that keeps on/off/yes/no and dates as text and tolerates HA tags."""


Loader.yaml_implicit_resolvers = {
    k: [(t, r) for t, r in v if t not in ("tag:yaml.org,2002:bool", "tag:yaml.org,2002:timestamp")]
    for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}
Loader.add_implicit_resolver("tag:yaml.org,2002:bool", re.compile(r"^(?:true|True|false|False)$"), list("tTfF"))
Loader.add_multi_constructor("!", lambda l, suffix, node: "!" + suffix + " " + str(getattr(node, "value", "")))


def sections(text):
    """Find each plate in a YAML file: on its own, beside others, or under openhasp: in a bigger file.

    Returns [{plate, start, end, whole}] as line numbers. whole means the plate has the file to itself."""
    try:
        root = yaml.compose(text, Loader)
    except yaml.YAMLError as err:
        mark = getattr(err, "problem_mark", None)
        raise Fail((f"Line {mark.line + 1}: " if mark else "") + str(getattr(err, "problem", err)))
    except RecursionError:
        raise Fail("This YAML is nested too deeply.")
    if not isinstance(root, yaml.MappingNode):
        return []
    lines = text.split("\n")

    def spans(node, limit):
        for n, (key, value) in enumerate(node.value):
            stop = node.value[n + 1][0].start_mark.line if n + 1 < len(node.value) else limit
            yield str(key.value), key.start_mark.line, stop, value

    top = list(spans(root, len(lines)))
    inner = next(((v, stop) for k, _, stop, v in top if k == "openhasp" and isinstance(v, yaml.MappingNode)), None)
    items = list(spans(*inner)) if inner else top
    found = []
    for name, start, stop, value in items:
        if not (isinstance(value, yaml.MappingNode) and not value.flow_style and any(k.value == "objects" for k, _ in value.value)):
            continue
        while stop > start + 1 and (not lines[stop - 1].strip() or lines[stop - 1].lstrip().startswith("#")):
            stop -= 1
        found.append({"plate": name, "start": start, "end": stop, "whole": not inner and len(items) == 1})
    return found


def pick_section(text, plate=""):
    """One plate's part of a file, as text that stands on its own."""
    text = clean(text)
    found = sections(text)
    if plate:
        found = [f for f in found if f["plate"] == plate]
    if not found:
        raise Fail(f"There's no plate called {plate} in that file." if plate else "Expected a plate name with an objects: list under it.")
    if len(found) > 1:
        raise Fail("That file has several plates: " + ", ".join(f["plate"] for f in found) + ". Choose one of them.")
    f = found[0]
    return text if f["whole"] else "\n".join(text.split("\n")[f["start"]:f["end"]]) + "\n"


def splice(text, plate, part):
    """Put a plate's edited YAML back in its place, leaving every other line of the file alone."""
    part = pick_section(part, plate)
    f = next((f for f in sections(text) if f["plate"] == plate), None)
    if not f:
        raise Fail(f"There's no plate called {plate} in that file.")
    if f["whole"]:
        return part
    lines, new = text.split("\n"), part.rstrip("\n").split("\n")
    first = next(l for l in new if l.strip() and not l.lstrip().startswith("#"))
    shift = (len(lines[f["start"]]) - len(lines[f["start"]].lstrip())) - (len(first) - len(first.lstrip()))
    if shift > 0:
        new = [" " * shift + l if l.strip() else l for l in new]
    elif shift < 0:
        new = [l[min(-shift, len(l) - len(l.lstrip())):] for l in new]
    out = "\n".join(lines[:f["start"]] + new + lines[f["end"]:])
    # Prove that nothing else moved before anyone writes it.
    def others(t):
        ls = t.split("\n")
        return [(x["plate"], ls[x["start"]:x["end"]]) for x in sections(t) if x["plate"] != plate]
    if others(out) != others(text) or not any(x["plate"] == plate for x in sections(out)):
        raise Fail("Putting this plate back would disturb the rest of the file, so nothing was changed.")
    return out


def parse_yaml(text):
    """Split a plate's YAML into its object entries, keeping every line as written."""
    text = clean(text)
    if not text.strip():
        return {"head": "", "blocks": [], "plate": ""}
    try:
        doc = yaml.load(text, Loader)
    except yaml.YAMLError as err:
        mark = getattr(err, "problem_mark", None)
        raise Fail((f"Line {mark.line + 1}: " if mark else "") + str(getattr(err, "problem", err)))
    except RecursionError:
        raise Fail("This YAML is nested too deeply.")
    if isinstance(doc, dict) and isinstance(doc.get("openhasp"), dict):
        doc = doc["openhasp"]
    if not isinstance(doc, dict):
        raise Fail("Expected a plate name at the top, such as plate_bedroom:")
    plates = [k for k, v in doc.items() if isinstance(v, dict) and "objects" in v]
    if len(plates) != 1:
        raise Fail(f"This holds {len(plates)} plates. Keep one here; the others stay in Home Assistant." if plates
                   else "Expected a plate name with an objects: list under it.")
    objects = doc[plates[0]]["objects"] or []
    lines = text.rstrip("\n").split("\n")
    starts = [i for i, l in enumerate(lines) if OBJ.match(l)]
    if len(starts) != len(objects) or not all(isinstance(o, dict) for o in objects):
        raise Fail("Each entry needs to start with - obj: for this version to read it.")
    blocks = []
    for n, start in enumerate(starts):
        end = starts[n + 1] if n + 1 < len(starts) else len(lines)
        indent = len(OBJ.match(lines[start])[1])
        stop = start + 1
        for i in range(start + 1, end):
            s = lines[i].strip()
            if s and not s.startswith("#"):
                if len(lines[i]) - len(lines[i].lstrip()) <= indent:
                    raise Fail(f"Line {i + 1}: only entries starting with - obj: are supported after objects:")
                stop = i + 1
        note = re.search(r"#\s*(.+)$", lines[start])
        title = note[1].strip() if note else ""
        if not title and start:
            above = re.search(r"# --- ID \d+: (?:The )?(.+?) ---", lines[start - 1])
            title = re.sub(r"\s*\(.*", "", above[1]) if above else ""
        o = objects[n]
        props, events = o.get("properties") or {}, o.get("event") or {}
        if not isinstance(props, dict) or not isinstance(events, dict):
            raise Fail(f"Line {start + 1}: properties and event should hold named items.")
        ev = {}
        for k, v in events.items():
            steps = v if isinstance(v, list) else [v]
            ev[str(k)] = [s if isinstance(s, dict) else {"service": str(s)} for s in steps]
        blocks.append({"obj": o["obj"], "note": note[1].strip() if note else "", "title": title, "ind": indent,
                       "raw": "\n".join(lines[start:stop]), "tail": lines[stop:end],
                       "props": {str(k): v for k, v in props.items()}, "events": ev,
                       "extra": {str(k): v for k, v in o.items() if k not in ("obj", "properties", "event")}})
    head = "\n".join(lines[:starts[0]]) if starts else "\n".join(lines)
    return json.loads(json.dumps({"head": head, "blocks": blocks, "plate": plates[0]}, default=str))


# ---------- Home Assistant ----------

def ha(path, body=None, timeout=15):
    if not TOKEN:
        raise Fail("Not connected to Home Assistant.", 503)
    req = urllib.request.Request(HA + path, method="GET" if body is None else "POST",
                                 data=None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read().decode("utf-8")
    except urllib.error.HTTPError as err:
        text = err.read(2000).decode("utf-8", "replace")
        try:
            text = json.loads(text).get("message") or text
        except (ValueError, AttributeError):
            pass
        raise Fail(f"Home Assistant said: {text[:400] or err.reason}", 502)
    except OSError as err:
        raise Fail(f"Can't reach Home Assistant ({err}).", 502)


def render(templates):
    """Render many templates in one call; fall back to one by one if any of them fails."""
    out = {}
    todo = [t for t in dict.fromkeys(templates) if isinstance(t, str)][:600]
    mark = "|~" + uuid.uuid4().hex + "~|"

    def chunk(items):
        if not items:
            return
        # A loop body has its own scope, so {% set %} can't leak into the next template.
        text = mark.join("{% for _ in [0] %}" + t + "{% endfor %}" for t in items)
        try:
            parts = ha("/template", {"template": text}).split(mark)
            if len(parts) != len(items):
                raise Fail("count")
            for t, p in zip(items, parts):
                out[t] = {"v": p.strip()}
        except Fail as err:
            if len(items) == 1:
                out[items[0]] = {"e": str(err).replace("Home Assistant said: ", "").replace("Error rendering template: ", "")[:300]}
            elif err.code == 503:
                raise
            else:
                half = len(items) // 2
                chunk(items[:half])
                chunk(items[half:])
    chunk(todo)
    return out


def status():
    info = {"version": VERSION, "deploy": allow_deploy(), "write": option("allow_yaml_write"), "ha": False, "integration": None, "found": [],
            "entities": [], "services": []}
    if TOKEN:
        try:
            states = json.loads(ha("/states"))
            info["ha"] = True
            for s in states:
                a = s.get("attributes") or {}
                e = {"id": s["entity_id"], "name": str(a.get("friendly_name") or ""), "state": s.get("state")}
                if isinstance(a.get("brightness"), (int, float)):
                    e["br"] = a["brightness"]
                info["entities"].append(e)
                if s["entity_id"].startswith("openhasp."):
                    info["found"].append({"id": s["entity_id"][9:], "name": e["name"], "ip": str(a.get("ip") or ""),
                                          "w": a.get("tftWidth"), "h": a.get("tftHeight")})
            services = json.loads(ha("/services"))
            info["services"] = sorted(d["domain"] + "." + s for d in services for s in d["services"])
            info["integration"] = any(d["domain"] == "openhasp" for d in services)
        except (Fail, ValueError, KeyError, TypeError) as err:
            info["error"] = str(err)
    return info


# States each kind of entity can have. Home Assistant only reports these for some of them.
STATES = {
    "alarm_control_panel": "disarmed armed_home armed_away armed_night armed_vacation armed_custom_bypass pending arming disarming triggered",
    "cover": "open closed opening closing",
    "device_tracker": "home not_home",
    "lawn_mower": "mowing docked paused returning error",
    "lock": "locked unlocked locking unlocking jammed open opening",
    "media_player": "playing paused idle on off standby buffering",
    "person": "home not_home",
    "sun": "above_horizon below_horizon",
    "timer": "active paused idle",
    "vacuum": "cleaning docked returning paused idle error",
    "valve": "open closed opening closing",
    "weather": "clear-night cloudy fog hail lightning lightning-rainy partlycloudy pouring rainy snowy snowy-rainy sunny windy windy-variant exceptional",
}
ON_OFF = {"automation", "binary_sensor", "calendar", "fan", "group", "humidifier", "input_boolean", "light", "remote", "schedule", "script", "siren", "switch", "update"}


def entity_states(entity):
    """The states an entity can have, as far as Home Assistant can tell, and its simple attributes."""
    if not re.match(r"^[a-z_]+\.[a-z0-9_]+$", entity):
        raise Fail("That isn't an entity.")
    found = json.loads(ha("/states/" + entity))
    state, attrs, domain = str(found.get("state")), found.get("attributes") or {}, entity.split(".")[0]
    options = attrs.get("options") if isinstance(attrs.get("options"), list) else []
    if domain == "climate" and isinstance(attrs.get("hvac_modes"), list):
        options = attrs["hvac_modes"]
    if not options:
        options = ["on", "off"] if domain in ON_OFF else STATES.get(domain, "").split()
    known = bool(options)
    try:
        float(state)
        number = True
    except ValueError:
        number = False
    seen = []
    if not number and domain not in ON_OFF:
        # Recent history shows states nobody publishes a list of, such as zones or a device's own words.
        try:
            start = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - 7 * 86400))
            rows = json.loads(ha(f"/history/period/{start}?filter_entity_id={entity}&minimal_response&no_attributes", timeout=8))
            seen = [str(x["state"]) for x in (rows[0] if rows else []) if x.get("state")]
        except (Fail, ValueError, KeyError, TypeError):
            pass
    every = [str(x) for x in options] + ([state] if state else []) + seen
    offline = ["unavailable", "unknown"]
    states = [x for x in dict.fromkeys(every) if x not in offline][:40]
    if number and not known:
        states = [state]
    simple = {k: "" if v is None else str(v) for k, v in attrs.items() if v is None or isinstance(v, (str, int, float))}
    return {"state": state, "states": states + offline, "known": known or len(states) > 1, "device_class": str(attrs.get("device_class") or ""),
            "attributes": {k: v for k, v in sorted(simple.items()) if len(v) <= 255}}


def yaml_files():
    found = []
    if not CONFIG.is_dir():
        return found
    skip = {"custom_components", "www", "node_modules", "deps", "tts", "backups"}
    for root, dirs, files in os.walk(CONFIG):
        depth = len(Path(root).relative_to(CONFIG).parts)
        dirs[:] = [] if depth >= 4 else sorted(d for d in dirs if not d.startswith(".") and d not in skip)
        for name in sorted(files):
            p = Path(root) / name
            if name.endswith((".yaml", ".yml")) and name != "secrets.yaml" and not p.is_symlink() and p.stat().st_size < LIMIT:
                text = p.read_text(encoding="utf-8", errors="replace")
                if re.search(r"^\s*- obj:\s*[\"']?p\d+b\d+", text, re.M):
                    rel = str(p.relative_to(CONFIG))
                    try:
                        text = clean(text)
                        parts = sections(text)
                    except Fail as err:
                        found.append({"path": rel, "plate": "", "objects": 0, "error": str(err)})
                        continue
                    for f in parts:
                        body = "\n".join(text.split("\n")[f["start"]:f["end"]])
                        found.append({"path": rel, "plate": f["plate"], "objects": len(re.findall(r"^\s*- obj:", body, re.M)),
                                      "shared": not f["whole"]})
    return found


def config_file(rel):
    if rel not in [f["path"] for f in yaml_files()]:
        raise Fail("That YAML file isn't in the Home Assistant config folder.")
    return CONFIG / rel


def config_yaml(rel):
    return clean(config_file(rel).read_text(encoding="utf-8", errors="replace"))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def yaml_compare(pid):
    """What saving would change in the real Home Assistant file, compared with it as it is right now."""
    text = read(folder(pid) / "ha.yaml")
    if not parse_yaml(text)["blocks"]:
        raise Fail("There's no YAML to save.")
    sec = secrets().get(pid, {})
    if not sec.get("yaml_path"):
        raise Fail("Choose this plate's Home Assistant file under Plate first.")
    raw = config_file(sec["yaml_path"]).read_bytes()
    now = clean(raw.decode("utf-8", "replace"))
    ours = parse_yaml(text)["plate"]
    try:
        out = splice(now, ours, text)
    except Fail as err:
        raise Fail(f"{sec['yaml_path']}: {err}")
    diff = list(difflib.unified_diff(now.rstrip("\n").split("\n"), out.rstrip("\n").split("\n"), lineterm="", n=1))[2:]
    return {"path": sec["yaml_path"], "seen": digest(raw), "same": not diff, "diff": "\n".join(diff)[:200000], "out": out,
            "moved": bool(sec.get("yaml_base")) and sec["yaml_base"] not in (digest(raw), part_digest(now, ours))}


def part_digest(text, plate):
    """A fingerprint of one plate's part, so edits to other plates in the same file don't count."""
    try:
        return digest(pick_section(text, plate).encode())
    except Fail:
        return ""


def replace_file(path, data):
    tmp = path.with_name(f".{path.name}.openhasp-editor.tmp")
    try:
        tmp.write_bytes(data)
        shutil.copystat(path, tmp)
        try:
            st = path.stat()
            os.chown(tmp, st.st_uid, st.st_gid)
        except OSError:
            pass
        os.replace(tmp, path)
    except OSError as err:
        tmp.unlink(missing_ok=True)
        raise Fail(f"Couldn't write {path.name}: {err.strerror}.", 500)


def check_config():
    """None when valid, the problem when not, and a Fail when Home Assistant can't say."""
    out = json.loads(ha("/config/core/check_config", {}, 180))
    return None if out.get("result") == "valid" else str(out.get("errors") or "Unknown problem")[:1500]


RELOAD = ("{% set ns = namespace(ids=[]) %}{% for e in integration_entities('openhasp') %}{% set c = config_entry_id(e) %}"
          "{% if c and c not in ns.ids %}{% set ns.ids = ns.ids + [c] %}{{ c }}|{{ config_entry_attr(c, 'title') }}\n{% endif %}{% endfor %}")


def reload_plate(plate):
    """The openHASP integration reads its YAML again whenever a plate's config entry is reloaded."""
    rows = [l.strip().split("|", 1) for l in ha("/template", {"template": RELOAD}).splitlines() if "|" in l]
    slug = lambda t: re.sub(r"[^a-z0-9]+", "_", t.lower()).strip("_")
    mine = [r for r in rows if slug(r[1]) == plate] or rows
    if not mine:
        raise Fail("No openHASP plate was found to reload")
    for entry, _ in mine:
        ha("/services/homeassistant/reload_config_entry", {"entry_id": entry}, 60)


def finish_yaml(plate, before):
    try:
        problem = check_config()
    except (Fail, ValueError) as err:
        return {"valid": None, "note": f"Saved, but Home Assistant couldn't check it ({err}). It hasn't been reloaded."}
    if problem:
        return {"valid": False, "problem": problem,
                "note": "Home Assistant's config had this problem before too." if before == problem else ""}
    try:
        reload_plate(plate)
    except Fail as err:
        return {"valid": True, "note": f"Saved and valid. Reload the plate under Settings > Devices & services > openHASP to use it ({err})."}
    return {"valid": True, "note": "Saved to Home Assistant, checked and reloaded."}


def yaml_save(pid, body):
    if not option("allow_yaml_write"):
        raise Fail("Saving to Home Assistant is switched off. Turn on \"Allow saving to Home Assistant\" in the app's Configuration tab, then restart it.", 403)
    try:
        before = check_config()
    except (Fail, ValueError):
        before = None
    with LOCK:
        now = yaml_compare(pid)
        if body.get("seen") != now["seen"]:
            raise Fail("The file changed just now. Look at the differences again.", 409)
        path = config_file(now["path"])
        if path.is_symlink() or CONFIG.resolve() not in path.resolve().parents:
            raise Fail("That file is outside the Home Assistant config folder.")
        raw = path.read_bytes()
        name = time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:4] + ".yaml"
        copy = DATA / "yaml_backups" / pid / name
        copy.parent.mkdir(parents=True, exist_ok=True)
        copy.write_bytes(raw)
        text = now["out"]
        plate = parse_yaml(read(folder(pid) / "ha.yaml"))["plate"]
        data = (b"\xef\xbb\xbf" if raw.startswith(b"\xef\xbb\xbf") else b"") + (text.replace("\n", "\r\n") if b"\r\n" in raw else text).encode()
        replace_file(path, data)
        allsec = secrets()
        allsec[pid]["yaml_base"], allsec[pid]["yaml_written"] = part_digest(text, plate), digest(data)
        save_secrets(allsec)
        commit(pid, "Saved to Home Assistant")
    return {"backup": name, **finish_yaml(plate, before)}


def yaml_restore(pid, body):
    if not option("allow_yaml_write"):
        raise Fail("Saving to Home Assistant is switched off.", 403)
    name = str(body.get("backup"))
    if not re.match(r"^[0-9]{8}-[0-9]{6}-[0-9a-f]{4}\.yaml$", name):
        raise Fail("No such copy.", 404)
    with LOCK:
        folder(pid)
        sec = secrets().get(pid, {})
        path = config_file(sec.get("yaml_path"))
        copy = DATA / "yaml_backups" / pid / name
        if not copy.is_file():
            raise Fail("No such copy.", 404)
        if digest(path.read_bytes()) != sec.get("yaml_written"):
            raise Fail("The file has been changed since, so it was left alone.", 409)
        data = copy.read_bytes()
        replace_file(path, data)
        allsec = secrets()
        allsec[pid]["yaml_base"], allsec[pid]["yaml_written"] = None, None
        save_secrets(allsec)
    return {"note": "The old file is back. Your edits are still in this app."}


# ---------- plates ----------

def plate_call(sec, path, data=None, ctype=None, timeout=12):
    host = sec.get("host") or ""
    if not HOST.match(host):
        raise Fail("Add the plate's address first.")
    req = urllib.request.Request(f"http://{host}/{path}", data=data, method="POST" if data is not None else "GET")
    if ctype:
        req.add_header("Content-Type", ctype)
    if sec.get("password"):
        pair = f"{sec.get('user') or 'admin'}:{sec['password']}"
        req.add_header("Authorization", "Basic " + base64.b64encode(pair.encode()).decode())
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read(LIMIT + 1)
    except urllib.error.HTTPError as err:
        if err.code == 401:
            raise Fail("The plate wants its web user name and password.", 502)
        if err.code == 404:
            raise Fail(f"The plate has no {path}.", 502)
        raise Fail(f"The plate answered with error {err.code}.", 502)
    except (OSError, ValueError) as err:
        raise Fail(f"Can't reach the plate at {host} ({getattr(err, 'reason', err)}).", 502)


def plate_pages(sec):
    text = clean(plate_call(sec, "pages.jsonl").decode("utf-8", "replace"))
    if not text.lstrip().startswith("{"):
        raise Fail("The plate answered, but not with a pages.jsonl file.", 502)
    return text


def same(a, b):
    return a.rstrip("\n") == b.rstrip("\n")


def check_pages(text):
    for n, line in enumerate(text.split("\n"), 1):
        if line.strip():
            try:
                ok = isinstance(json.loads(line), dict)
            except ValueError:
                ok = False
            if not ok:
                raise Fail(f"Line {n} of pages.jsonl isn't valid JSON.")


def commit(pid, message):
    git("add", "-A", "--", pid)
    if git("status", "--porcelain", "--", pid).strip():
        git("commit", "-q", "-m", (message or "Saved").strip()[:200] or "Saved", "--", pid)


def head(pid, name):
    return git("show", f"HEAD:{pid}/{name}", ok=True)


def connection(body, old=None):
    old = dict(old or {})
    host = re.sub(r"^https?://", "", str(body.get("host", old.get("host", ""))).strip()).rstrip("/")
    if host and not HOST.match(host):
        raise Fail("The address should look like 192.168.1.50 or plate.local")
    node = str(body.get("node", old.get("node", ""))).strip()
    if node and not NODE.match(node):
        raise Fail("The MQTT name can use letters, numbers, - and _")
    sec = {**old, "host": host, "node": node, "user": str(body.get("user", old.get("user", ""))),
           "password": old.get("password", ""), "base": old.get("base")}
    if "yaml_path" in body and body["yaml_path"] != old.get("yaml_path"):
        if body["yaml_path"]:
            config_file(body["yaml_path"])
        sec["yaml_path"], sec["yaml_base"] = str(body["yaml_path"] or ""), None
    if isinstance(body.get("ignored"), list):
        sec["ignored"] = [str(x)[:300] for x in body["ignored"]][:500]
    if body.get("password"):
        sec["password"] = str(body["password"])
    if host != old.get("host", host):
        # A saved password only goes to the address it was given for.
        sec["password"] = str(body.get("password") or "")
        sec["base"] = None
    return sec


def size(body, key, default):
    try:
        v = int(body.get(key) or default)
    except (TypeError, ValueError):
        v = 0
    if not 64 <= v <= 2048:
        raise Fail("Screen size should be between 64 and 2048 pixels.")
    return v


def summary(pid):
    d = folder(pid)
    meta = json.loads(read(d / "plate.json"))
    s = secrets().get(pid, {})
    return {"id": pid, **meta, "host": s.get("host", ""), "node": s.get("node", ""), "user": s.get("user", ""),
            "has_password": bool(s.get("password")), "yaml_path": s.get("yaml_path", ""), "ignored": s.get("ignored", [])}


def plates():
    ids = sorted(p.parent.name for p in REPO.glob("*/plate.json"))
    return [summary(i) for i in ids if ID.match(i)]


def full(pid):
    d = folder(pid)
    text = read(d / "ha.yaml")
    out = {"plate": summary(pid), "pages": read(d / "pages.jsonl"), "yaml": text, "rev": rev(d),
           "saved_pages": head(pid, "pages.jsonl")}
    try:
        out["ha"] = parse_yaml(text)
    except Fail as err:
        out["ha"] = {"head": "", "blocks": [], "plate": "", "error": str(err)}
    try:
        out["saved_ha"] = parse_yaml(head(pid, "ha.yaml"))
    except Fail:
        out["saved_ha"] = {"head": "", "blocks": [], "plate": ""}
    return out


def create(body):
    name = str(body.get("name") or "").strip()[:60]
    if not name:
        raise Fail("Give the plate a name.")
    base = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:30] or "plate"
    sec = connection(body)
    w, h = size(body, "w", 800), size(body, "h", 480)
    source = body.get("source")
    if source == "plate":
        pages = plate_pages(sec)
        sec["base"] = pages
    elif source == "file":
        pages = clean(body.get("pages") or "")
        if not pages.strip():
            raise Fail("Choose the plate's pages.jsonl file.")
    else:
        pages = '{"page":1,"comment":"Page 1 - Home"}\n'
    plate = str(body.get("yaml_plate") or "")
    text = config_yaml(body["yaml_path"]) if body.get("yaml_path") else clean(body.get("yaml") or "")
    if text.strip():
        names = [f["plate"] for f in sections(text)]
        if not plate and len(names) > 1 and sec["node"] in names:
            plate = sec["node"]
        text = pick_section(text, plate)
    parse_yaml(text)
    if body.get("yaml_path"):
        sec["yaml_base"] = part_digest(text, parse_yaml(text)["plate"])
    with LOCK:
        pid, n = base, 2
        while (REPO / pid).exists():
            pid, n = f"{base}_{n}", n + 1
        d = REPO / pid
        write(d / "plate.json", json.dumps({"name": name, "w": w, "h": h}, indent=1) + "\n")
        write(d / "pages.jsonl", pages)
        write(d / "ha.yaml", text)
        allsec = secrets()
        allsec[pid] = sec
        save_secrets(allsec)
        commit(pid, f"Added {name}")
    return full(pid)


def update(pid, body):
    with LOCK:
        d = folder(pid)
        meta = json.loads(read(d / "plate.json"))
        name = str(body.get("name", meta["name"])).strip()[:60]
        if not name:
            raise Fail("Give the plate a name.")
        meta = {"name": name, "w": size(body, "w", meta["w"]), "h": size(body, "h", meta["h"])}
        allsec = secrets()
        allsec[pid] = connection(body, allsec.get(pid))
        write(d / "plate.json", json.dumps(meta, indent=1) + "\n")
        save_secrets(allsec)
        git("add", "--", f"{pid}/plate.json")
        if git("diff", "--cached", "--name-only", "--", f"{pid}/plate.json").strip():
            git("commit", "-q", "-m", "Plate settings", "--", f"{pid}/plate.json")
    return summary(pid)


def store(pid, body):
    with LOCK:
        d = folder(pid)
        if body.get("rev") != rev(d):
            raise Fail("This plate was changed in another window. Reload to see the latest.", 409)
        write(d / "pages.jsonl", clean(body["pages"]))
        write(d / "ha.yaml", clean(body["yaml"]))
        return {"rev": rev(d)}


def version(pid, body):
    with LOCK:
        d = folder(pid)
        check_pages(read(d / "pages.jsonl"))
        parse_yaml(read(d / "ha.yaml"))
        commit(pid, str(body.get("message") or "Saved"))
    return full(pid)


def history(pid):
    folder(pid)
    out = git("log", "-n", "200", "--format=%H%x1f%ct%x1f%s", "--", pid, ok=True)
    return [dict(zip(("id", "time", "message"), l.split("\x1f"))) for l in out.splitlines()]


def old_version(pid, sha):
    folder(pid)
    if not re.match(r"^[0-9a-f]{40}$", sha):
        raise Fail("No such version.", 404)
    return {"pages": git("show", f"{sha}:{pid}/pages.jsonl"), "yaml": git("show", f"{sha}:{pid}/ha.yaml"),
            "ha": parse_yaml(git("show", f"{sha}:{pid}/ha.yaml")),
            "diff": git("show", "--format=", "--unified=0", sha, "--", f"{pid}/pages.jsonl", f"{pid}/ha.yaml")[:200000]}


def mqtt(node, command, payload):
    ha("/services/mqtt/publish", {"topic": f"hasp/{node}/command/{command}", "payload": payload})


PLATE_ENTITIES = ("{% for e in integration_entities('openhasp') if e.split('.')[0] in ['light', 'number', 'button'] %}"
                  "{% set c = config_entry_id(e) %}{% if c %}{{ e }}|{{ config_entry_attr(c, 'title') }}\n{% endif %}{% endfor %}")


def controls(pid):
    """The backlight, page number and restart entities the openHASP integration made for this plate."""
    slug = lambda t: re.sub(r"[^a-z0-9]+", "_", str(t).lower()).strip("_")
    text = read(folder(pid) / "ha.yaml")
    names = {slug(secrets().get(pid, {}).get("node") or "")}
    try:
        names.add(slug(parse_yaml(text)["plate"] or "") if text.strip() else "")
    except Fail:
        pass
    names.discard("")
    rows = [l.strip().split("|", 1) for l in ha("/template", {"template": PLATE_ENTITIES}).splitlines() if "|" in l]
    out = {"backlight": None, "page": None, "restart": None}
    for entity, title in rows:
        if slug(title) not in names:
            continue
        found = json.loads(ha("/states/" + entity))
        attrs, domain = found.get("attributes") or {}, entity.split(".")[0]
        item = {"id": entity, "state": str(found.get("state"))}
        if domain == "light" and "backlight" in entity + str(attrs.get("friendly_name") or "").lower():
            item["brightness"] = attrs.get("brightness")
            out["backlight"] = item
        elif domain == "number" and not out["page"]:
            item["max"] = attrs.get("max")
            out["page"] = item
        elif domain == "button" and not out["restart"]:
            out["restart"] = item
    return out


def control(pid, body):
    if not allow_deploy():
        raise Fail("Changing plates is switched off. Turn on \"Allow changes to plates\" in the app's Configuration tab, then restart it.", 403)
    what, value, have = body.get("what"), body.get("value"), controls(pid)
    kind = {"backlight": "backlight", "brightness": "backlight", "page": "page", "restart": "restart"}.get(what)
    if not kind or not have[kind]:
        raise Fail("Home Assistant doesn't have that control for this plate.", 404)
    target = {"entity_id": have[kind]["id"]}
    whole = isinstance(value, int) and not isinstance(value, bool)
    if what == "backlight" and isinstance(value, bool):
        ha("/services/light/turn_" + ("on" if value else "off"), target)
    elif what == "brightness" and whole and 1 <= value <= 100:
        ha("/services/light/turn_on", {**target, "brightness_pct": value})
    elif what == "page" and whole and 1 <= value <= 12:
        ha("/services/number/set_value", {**target, "value": value})
    elif what == "restart":
        ha("/services/button/press", target)
    else:
        raise Fail("That value isn't allowed.")
    return {"ok": True}


def deploy(pid, body):
    if not allow_deploy():
        raise Fail("Sending to plates is switched off. Turn on \"Allow changes to plates\" in the app's Configuration tab, then restart it.", 403)
    with LOCK:
        d = folder(pid)
        sec = secrets().get(pid, {})
        text = read(d / "pages.jsonl")
        check_pages(text)
        if not text.strip():
            raise Fail("There are no pages to send.")
        current = plate_pages(sec)
        base = sec.get("base")
        if not body.get("force") and not same(current, text) and (base is None or not same(current, base)):
            raise Fail("The pages on the plate aren't the ones this app last saw. Sending now replaces them; a copy is kept first.",
                       409, changed=True)
        copy = DATA / "plate_backups" / pid / (time.strftime("%Y%m%d-%H%M%S") + ".jsonl")
        write(copy, current)
        commit(pid, str(body.get("message") or "Sent to plate"))
        mark = "----" + uuid.uuid4().hex
        data = (f'--{mark}\r\nContent-Disposition: form-data; name="pages.jsonl"; filename="pages.jsonl"\r\n'
                "Content-Type: application/octet-stream\r\n\r\n").encode() + text.encode() + f"\r\n--{mark}--\r\n".encode()
        plate_call(sec, "edit", data, "multipart/form-data; boundary=" + mark, 30)
        if not same(plate_pages(sec), text):
            raise Fail("The plate's file doesn't match after sending. The previous pages are kept in " + str(copy) + ".", 502)
        allsec = secrets()
        allsec[pid]["base"] = text
        save_secrets(allsec)
    note = "The pages are on the plate."
    node = sec.get("node")
    if not node:
        return {"note": note + " Restart the plate, or add its MQTT name, to show them."}
    # Rebuild the screen the way the plate does when it starts: pages, start page, then its start-up scripts.
    start, files = 1, set()
    try:
        conf = json.loads(plate_call(sec, "api/config/hasp/"))
        start = int(conf.get("startpage") or 1)
        used = str(conf.get("pages") or "").removeprefix("L:").strip("/")
        if used and used != "pages.jsonl":
            note += f" But the plate is set to start with {used}, not pages.jsonl."
    except (Fail, ValueError, TypeError, AttributeError):
        pass
    try:
        files = {f.get("name", "").strip("/") for f in json.loads(plate_call(sec, "list?dir=/")) if isinstance(f, dict)}
    except (Fail, ValueError, TypeError):
        pass
    try:
        mqtt(node, "clearpage", "all")
        mqtt(node, "run", "/pages.jsonl")
        mqtt(node, "page", str(start))
        for script in ("boot.cmd", "online.cmd"):
            if script in files:
                mqtt(node, "run", "/" + script)
    except Fail as err:
        return {"note": note + f" They couldn't be reloaded, so restart the plate ({err})."}
    return {"note": note + " It has been told to reload them.", "reloaded": True}


def refresh(pid):
    """After a reload, send the plate the current value of everything Home Assistant sets."""
    if not allow_deploy():
        raise Fail("Sending to plates is switched off.", 403)
    node = secrets().get(pid, {}).get("node")
    blocks = parse_yaml(read(folder(pid) / "ha.yaml"))["blocks"]
    if not node:
        raise Fail("Add the plate's MQTT name first.")
    items = [(b["obj"], k, str(v)) for b in blocks for k, v in b["props"].items() if re.match(r"^[a-z_0-9]+$", k)]
    values = render([v for _, _, v in items])
    sent = 0
    for obj, key, tpl in items:
        r = values.get(tpl, {})
        if "v" in r:
            mqtt(node, f"{obj}.{key}", r["v"].strip('"'))
            sent += 1
    return {"sent": sent, "of": len(items)}


def remove(pid):
    with LOCK:
        d = folder(pid)
        commit(pid, "Before removing the plate")
        for f in d.iterdir():
            f.unlink()
        d.rmdir()
        commit(pid, "Removed the plate")
        allsec = secrets()
        allsec.pop(pid, None)
        save_secrets(allsec)
    return {"ok": True}


# ---------- web ----------

TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".json": "application/json", ".woff": "font/woff"}


class Handler(BaseHTTPRequestHandler):
    server_version = "openHASPEditor"

    def log_message(self, fmt, *args):
        if len(args) > 1 and str(args[1])[:1] in "45":
            print(self.command, self.path.split("?")[0], args[1])

    def reply(self, code, data, ctype="application/json"):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def handle_any(self):
        try:
            # Inside Home Assistant, only its own ingress proxy may talk to this server.
            if TOKEN and not os.environ.get("DEV") and self.client_address[0] != "172.30.32.2":
                raise Fail("Open this app from the Home Assistant sidebar.", 403)
            path = urllib.parse.unquote(self.path.split("?")[0]).lstrip("/")
            if not path.startswith("api/"):
                return self.static(path or "index.html")
            body = {}
            if self.command != "GET":
                if self.headers.get("X-Editor") != "1":
                    raise Fail("Bad request.", 403)
                n = int(self.headers.get("Content-Length") or 0)
                if n > LIMIT * 3:
                    raise Fail("That's too big.", 413)
                body = json.loads(self.rfile.read(n) or b"{}")
                if not isinstance(body, dict):
                    raise Fail("Bad request.")
            out = self.api(self.command, path[4:].split("/"), body)
            if isinstance(out, bytes):
                return self.reply(200, out, "image/bmp")
            self.reply(200, out)
        except Fail as err:
            self.reply(err.code, {"error": str(err), **err.extra})
        except (KeyError, ValueError, TypeError) as err:
            print("Bad request:", repr(err))
            self.reply(400, {"error": "The app sent something the server didn't understand."})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as err:  # noqa: BLE001 - keep serving, and say what broke
            print("Error:", repr(err))
            self.reply(500, {"error": "Something went wrong. The app's log has the details."})

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = handle_any

    def static(self, path):
        if self.command != "GET":
            raise Fail("Not found.", 404)
        f = (WWW / path).resolve()
        if WWW.resolve() not in f.parents or not f.is_file():
            raise Fail("Not found.", 404)
        self.reply(200, f.read_bytes(), TYPES.get(f.suffix, "application/octet-stream"))

    def api(self, method, p, body):
        match (method, *p):
            case ("GET", "status"):
                return status()
            case ("GET", "yaml_files"):
                return yaml_files()
            case ("POST", "yaml"):
                return parse_yaml(body["text"])
            case ("POST", "render"):
                return render(body["templates"])
            case ("GET", "plates"):
                return plates()
            case ("POST", "plates"):
                return create(body)
            case ("GET", "plates", pid):
                return full(pid)
            case ("PUT", "plates", pid):
                return store(pid, body)
            case ("PATCH", "plates", pid):
                return update(pid, body)
            case ("DELETE", "plates", pid):
                return remove(pid)
            case ("POST", "plates", pid, "version"):
                return version(pid, body)
            case ("GET", "plates", pid, "history"):
                return history(pid)
            case ("GET", "plates", pid, "history", sha):
                return old_version(pid, sha)
            case ("POST", "plates", pid, "fetch"):
                folder(pid)
                text = plate_pages(secrets().get(pid, {}))
                with LOCK:
                    allsec = secrets()
                    allsec[pid]["base"] = text
                    save_secrets(allsec)
                return {"pages": text}
            case ("POST", "plates", pid, "deploy"):
                return deploy(pid, body)
            case ("GET", "plates", pid, "controls"):
                return controls(pid)
            case ("POST", "plates", pid, "control"):
                return control(pid, body)
            case ("POST", "plates", pid, "yaml_compare"):
                return {k: v for k, v in yaml_compare(pid).items() if k != "out"}
            case ("GET", "attributes", entity):
                if not re.match(r"^[a-z_]+\.[a-z0-9_]+$", entity):
                    raise Fail("That isn't an entity.")
                found = json.loads(ha("/states/" + entity))
                return {"state": found.get("state"), "attributes": sorted(found.get("attributes") or {})}
            case ("GET", "states", entity):
                return entity_states(entity)
            case ("POST", "plates", pid, "yaml_save"):
                return yaml_save(pid, body)
            case ("POST", "plates", pid, "yaml_restore"):
                return yaml_restore(pid, body)
            case ("POST", "plates", pid, "refresh"):
                return refresh(pid)
            case ("GET", "plates", pid, "screenshot"):
                folder(pid)
                image = plate_call(secrets().get(pid, {}), "screenshot?q=0", timeout=25)
                if image[:2] != b"BM":
                    raise Fail("The plate didn't send a picture.", 502)
                return image
        raise Fail("Not found.", 404)


if __name__ == "__main__":
    setup()
    print(f"openHASP Editor {VERSION} on port {PORT}; Home Assistant {'connected' if TOKEN else 'not connected'}; "
          f"sending to plates {'on' if allow_deploy() else 'off'}")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
