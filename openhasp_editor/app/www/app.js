let W = 800, H = 480, WITHIN = '', I = {};
const KIND = { obj: 'Box', label: 'Label', btn: 'Button', slider: 'Slider', switch: 'Switch', img: 'Picture', dropdown: 'Drop-down', cpicker: 'Colour picker', arc: 'Dial', bar: 'Bar', checkbox: 'Tick box', led: 'Light', roller: 'Roller', gauge: 'Gauge', linemeter: 'Line meter', spinner: 'Spinner', tabview: 'Tabs', tab: 'Tab', tileview: 'Tiles', btnmatrix: 'Button grid', msgbox: 'Message box', line: 'Line', qrcode: 'QR code', cont: 'Box', page: 'Box', spinbox: 'Number box', textarea: 'Text box', list: 'List', table: 'Table', calendar: 'Calendar', chart: 'Chart', win: 'Window', keyboard: 'Keyboard', objmask: 'Mask', linemask: 'Mask' };
const DRAWN = ['obj', 'cont', 'page', 'label', 'btn', 'slider', 'switch', 'img', 'dropdown', 'cpicker', 'arc', 'bar', 'checkbox', 'led', 'roller', 'gauge', 'linemeter', 'spinner'];
const arcPath = (a, b) => { const p = (d) => { const t = d * Math.PI / 180; return (50 + 42 * Math.cos(t)).toFixed(1) + ' ' + (50 + 42 * Math.sin(t)).toFixed(1); }; return 'M' + p(a) + 'A42 42 0 ' + (b - a > 180 ? 1 : 0) + ' 1 ' + p(b); };
const WHEN = { down: 'When pressed', up: 'When released', long: 'When held', changed: 'While it changes', release: 'When let go' };
const PROP = { text: 'Text', val: 'Value', text_color: 'Text colour', bg_color: 'Background', hidden: 'Hidden', mode: 'Scrolling text', min: 'Lowest value', max: 'Highest value', click: 'Can be tapped', opacity: 'Opacity' };
const esc = (s) => s.replace(/[\uE000-\uF8FF\u2022]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).toUpperCase());
const ser = (o) => esc(JSON.stringify(o));
const col = (c, d) => { const s = String(c || '').trim(); return /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(s) ? s : d; };
const pc = (n, d) => (n / d * 100) + '%';
let memoT = null, memoV = null;
function parse(lines) {
  if (memoT === lines) return memoV;
  const objs = [], errs = [], names = {}, byKey = {};
  let page = 0;
  lines.forEach((l, i) => {
    if (!l.trim()) return;
    let j; try { j = JSON.parse(l); } catch (e) { errs.push(i); return; }
    if (!j || typeof j !== 'object') { errs.push(i); return; }
    if (Number.isFinite(j.page)) page = j.page;
    if (j.comment && j.id === undefined) { if (Number.isFinite(j.page)) names[page] = j.comment.replace(/^Page \d+ - /, '').split(':')[0]; return; }
    if (j.id === undefined) return;
    const o = { i, page, k: 'p' + page + 'b' + j.id, j };
    o.dup = !!byKey[o.k]; if (!o.dup) byKey[o.k] = o; objs.push(o);
  });
  objs.forEach((o) => {
    let x = +o.j.x || 0, y = +o.j.y || 0, d = 0, hid = !!o.j.hidden, p = o, root = o.k;
    while (p.j.parentid !== undefined && d < 6) { p = byKey['p' + o.page + 'b' + p.j.parentid]; if (!p) break; x += +p.j.x || 0; y += +p.j.y || 0; hid = hid || !!p.j.hidden; root = p.k; d++; }
    Object.assign(o, { x, y, d, hid, root, w: +o.j.w || 60, h: +o.j.h || 30 });
  });
  memoT = lines; memoV = { objs, errs, names, byKey }; return memoV;
}
const q1 = (s) => { const t = String(s); if (t.includes("'") && !/["\\\n]/.test(t)) return '"' + t + '"'; return /\n/.test(t) ? JSON.stringify(t) : "'" + t.replace(/'/g, "''") + "'"; };
function dump(v, ind) {
  return Object.keys(v).map((k) => { const x = v[k]; return x && typeof x === 'object' ? ind + k + ':\n' + dump(x, ind + '  ') : ind + k + ': ' + (/^[a-z_]+\.[a-z0-9_]+$/i.test(x) || typeof x === 'number' ? x : q1(x)); }).join('\n');
}
function gen(b) {
  const L = ['    - obj: "' + b.obj + '"' + (b.note ? ' #' + b.note : '')];
  if (b.extra && Object.keys(b.extra).length) L.push(dump(b.extra, '      '));
  if (Object.keys(b.props).length) { L.push('      properties:'); Object.keys(b.props).forEach((k) => L.push('        "' + k + '": ' + (typeof b.props[k] === 'number' ? b.props[k] : q1(b.props[k])))); }
  if (Object.keys(b.events).length) { L.push('      event:'); Object.keys(b.events).forEach((k) => { L.push('        "' + k + '":'); b.events[k].forEach((s) => { const t = dump(s, '            '); L.push('          - ' + t.trimStart()); }); }); }
  return L.map((l) => ' '.repeat(b.ind ?? 4) + l.slice(4)).join('\n');
}
const entOf = (s) => s.entity_id || (s.target && s.target.entity_id) || (s.data && s.data.entity_id) || '';
const nice = (n) => n[0].toUpperCase() + n.slice(1).replace(/-/g, ' ');
const COLOURS = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', gray: '#808080', grey: '#808080', orange: '#ffa500', purple: '#800080', indigo: '#4b0082', silver: '#c0c0c0', navy: '#000080', cyan: '#00ffff', magenta: '#ff00ff', tomato: '#ff6347' };
const hex = (c) => { const s = String(c || '').trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(s) ? s : /^#[0-9a-f]{3}$/.test(s) ? '#' + [...s.slice(1)].map((x) => x + x).join('') : COLOURS[s] || '#000000'; };
const leaves = (v, path, out) => { Object.keys(v).forEach((k) => { const x = v[k]; if (x && typeof x === 'object') leaves(x, path.concat(k), out); else out.push({ path: path.concat(k), key: k, v: x }); }); return out; };
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Change one value on its own line where possible, so comments and layout in the entry survive.
function patchRaw(a, b) {
  const pick = (x) => leaves({ properties: x.props, event: x.events }, [], []), A = pick(a), B = pick(b);
  const at = A.map((x) => x.path.join('\0')), bt = B.map((x) => x.path.join('\0'));
  if (at.join('\1') !== bt.join('\1')) return gen(b);
  const diff = A.map((x, i) => i).filter((i) => A[i].v !== B[i].v);
  if (!diff.length) return a.raw;
  if (diff.length > 1) return gen(b);
  const i = diff[0], old = String(A[i].v), nth = A.slice(0, i).filter((x) => x.key === A[i].key && x.v === A[i].v).length;
  const forms = [old, q1(old), "'" + old.replace(/'/g, "''") + "'", '"' + old + '"', JSON.stringify(old)].filter((x) => x && !x.includes('\n'));
  const re = new RegExp('^(\\s*(?:- )?(["\']?)' + reEsc(A[i].key) + '\\2:\\s+)(' + [...new Set(forms)].sort((x, y) => y.length - x.length).map(reEsc).join('|') + ')(\\s+#.*|\\s*)$');
  const lines = a.raw.split('\n'), hits = lines.map((l, n) => n).filter((n) => re.test(lines[n]));
  if (!forms.length || hits.length <= nth) return gen(b);
  const v = B[i].v, text = typeof v === 'number' || /^[a-z_]+\.[a-z0-9_]+$/i.test(v) ? String(v) : q1(v);
  lines[hits[nth]] = lines[hits[nth]].replace(re, (_, p, q, o, tail) => p + text + tail);
  return lines.join('\n');
}
async function api(path, method, body) {
  let r;
  try { r = await fetch('api/' + path, { method: method || 'GET', headers: { 'X-Editor': '1', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); } catch (e) { throw new Error('The app isn’t answering. Check that it’s still running.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Error ' + r.status), j);
  return j;
}
const store = { get: (k) => { try { return localStorage.getItem('ohe-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('ohe-' + k, v); } catch (e) { /* private window */ } } };
const asBlocks = (h) => h.blocks || [];
const TOKEN = /(?<![\w.])(?:alarm_control_panel|automation|binary_sensor|button|camera|climate|counter|cover|device_tracker|event|fan|group|humidifier|input_boolean|input_button|input_datetime|input_number|input_select|input_text|light|lock|media_player|number|openhasp|person|remote|rest_command|scene|script|select|sensor|sun|switch|timer|todo|update|vacuum|water_heater|weather|zone)\.[A-Za-z0-9_]+(?!\w)/g;
const VERB = /\.(turn_on|turn_off|toggle|set_\w+|select_\w+|press|start|stop|pause|open_\w+|close_\w+|send_command|volume_\w+|media_(?:play\w*|pause|stop|seek|next_track|previous_track)|command|reload|activate)$/;
// Keep a leading capital when capitals are being ignored: Bedroom -> Lounge, bedroom -> lounge.
const likeCase = (found, r) => (!r.exact && r.to && /^[A-Z][^A-Z]*$/.test(found) && /^[a-z]/.test(r.find) ? r.to[0].toUpperCase() + r.to.slice(1) : r.to);
const findRe = (r) => (r.word ? new RegExp('(?<![\\w.])' + reEsc(r.find) + '(?!\\w)', 'gi') : new RegExp(reEsc(r.find), r.exact ? 'g' : 'gi'));
// Templates inside actions can use these; test values let Home Assistant check them.
const OFFLINE = ['unavailable', 'unknown'], YES = ['on', 'open', 'home', 'playing', 'unlocked', 'active', 'cleaning', 'heat', 'above_horizon'];
const HIDE = ['friendly_name', 'icon', 'supported_features', 'supported_color_modes', 'restored', 'attribution', 'device_class', 'options', 'entity_picture', 'state_class', 'editable', 'id', 'hvac_modes'];
const BINARY = { door: ['Closed', 'Open'], garage_door: ['Closed', 'Open'], window: ['Closed', 'Open'], opening: ['Closed', 'Open'], motion: ['Clear', 'Motion'], occupancy: ['Empty', 'Occupied'], presence: ['Away', 'Home'], lock: ['Locked', 'Unlocked'], connectivity: ['Disconnected', 'Connected'], moisture: ['Dry', 'Wet'], problem: ['OK', 'Problem'], battery: ['OK', 'Low'], plug: ['Unplugged', 'Plugged in'], smoke: ['Clear', 'Smoke'] };
// Friendly words for a state: not_home becomes "Not home", and "on" for a door becomes "Open".
const SAY = (v, dc) => (BINARY[dc] && (v === 'on' || v === 'off') ? BINARY[dc][v === 'on' ? 1 : 0] : v ? v[0].toUpperCase() + v.slice(1).replace(/_/g, ' ') : '');
const ESC = (v) => JSON.stringify(String(v)).replace(/[\u007f-\uffff]/g, (c) => (/[\uE000-\uF8FF]/.test(c) ? '\\u' + c.charCodeAt(0).toString(16).toUpperCase() : c));
const LIT = (v) => ESC(v), SHOWN = (v) => ESC(v).slice(1, -1).replace(/\\"/g, '"');
// What's typed may hold \n or \uE335; anything else is taken as it stands.
const TYPED = (v) => { try { return JSON.parse('"' + String(v).replace(/\\?"/g, '\\"') + '"'); } catch (e) { return String(v); } };
// Values an entity only reports some of the time, such as a volume while it's playing.
const USUAL = { media_player: ['volume_level', 'media_title', 'media_artist', 'media_album_name', 'media_duration', 'source', 'app_name'], light: ['brightness'], climate: ['current_temperature', 'temperature', 'hvac_action'], fan: ['percentage'], cover: ['current_position'], vacuum: ['battery_level'] };
const isNum = (v) => /^-?\d+(\.\d+)?(e-?\d+)?$/i.test(String(v).trim()), isWhen = (v) => /^\d{4}-\d\d-\d\d([T ]\d\d:\d\d|$)/.test(String(v)), TIMES = /^-?\d+(\.\d+)?( \/ [1-9]\d*)?$/;
const times = (m) => { const [a, b] = String(m).split(' / '); return b ? a / b : +a; };
// With no text size set, openHASP picks one from the screen: 32 from 480 x 480 up, 24 from 320 x 320, otherwise 16. Sizes 0 to 3 mean the theme's own fonts.
const fontOf = (v) => { const m = Math.min(W, H), n = +v || 0, d = m >= 480 ? 32 : m >= 320 ? 24 : 16; return n > 8 ? n : n === 8 ? 8 : v !== undefined && v !== '' && n === 0 ? { 32: 24, 24: 16, 16: 12 }[d] : d; };
const EVENT_VARS = '{% set val = 1 %}{% set text = "" %}{% set color = "#000000" %}';
const applyLook = (s) => { const d = document.documentElement.dataset; d.theme = s.theme; d.size = s.size; d.text = s.text; };
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { plates: [], plate: null, info: null, L: [], Y: [], H: '', L0: [], Y0: [], savedText: '', savedYaml: '', rev: '', past: [], view: 'design', file: 'json', page: 1, sel: '', tab: 'actions', mode: 'edit', hidden: false, pick: null, q: '', find: '', ents: {}, ents0: [], services: [], live: false, br: {}, vals: {}, known: {}, log: '', deployOpen: false, sent: false, draft: null, yt: null, yerr: '', sym: false, iq: '', dirty: '', notice: '', bad: false, busy: false, msg: '', force: false, form: null, versions: [], open: null, copy: null, rep: { find: '', to: '', where: 'yaml', page: 'all', exact: false }, shot: '', sure: false, split: Math.max(25, Math.min(75, Number(store.get('split')) || 52)), theme: store.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), size: store.get('size') || (matchMedia('(pointer: fine)').matches ? 'compact' : 'comfortable'), text: store.get('text') || 'medium', viewOpen: false, openRow: '', adding: '', addWhen: '', extraName: '', cmp: null, saved: null, fix: null };
    applyLook(this.state);
  }
  async start() {
    try {
      Object.assign(I, await (await fetch('icons.json')).json());
      const plates = await api('plates');
      this.setState({ plates });
      const last = store.get('plate'), first = plates.find((p) => p.id === last) || plates[0];
      if (first) await this.openPlateId(first.id); else this.openAdd();
      await this.loadInfo();
    } catch (e) { this.fail(e); }
  }
  async loadInfo() {
    const info = await api('status'), ents = {}, br = {};
    info.entities.forEach((e) => { ents[e.id] = e.state; if (e.br !== undefined) br[e.id] = e.br; });
    this.setState({ info, ents, br, ents0: info.entities, services: info.services, live: info.ha });
    if (info.error) this.say(info.error, true);
    this.renderLive(true);
  }
  setSplit(v) { this.setState({ split: Math.round(Math.max(25, Math.min(75, v)) * 10) / 10 }); }
  say(notice, bad) { this.setState({ notice, bad: !!bad }); clearTimeout(this.nt); if (!bad) this.nt = setTimeout(() => this.setState({ notice: '' }), 8000); }
  fail(e) { this.setState({ busy: false }); this.say(e.message, true); }
  nodeKey() { const s = this.state; return /^\s*([A-Za-z0-9_]+):\s*(?:#.*)?$/m.exec(s.H.replace(/^openhasp:.*$/m, ''))?.[1] || (s.plate && (s.plate.node || 'plate_' + s.plate.id)) || 'plate'; }
  yamlText() { const s = this.state, t = [s.H].concat(s.Y.flatMap((x) => [x.raw].concat(x.tail))).join('\n'); return t.trim() ? t + '\n' : ''; }
  pagesText() { return this.state.L.join('\n'); }
  load(f) {
    const p = parse(f.pages.split('\n')), page = p.objs.find((o) => o.page > 0)?.page || Number(Object.keys(p.names).find((x) => x > 0)) || 1, s = this.state, keep = s.plate && s.plate.id === f.plate.id && p.objs.some((o) => o.page === s.page);
    WITHIN = f.ha.plate || '';
    this.setState({ plate: f.plate, L: f.pages.split('\n'), Y: asBlocks(f.ha), H: f.ha.head, L0: f.saved_pages.split('\n'), Y0: asBlocks(f.saved_ha), savedText: f.saved_pages, rev: f.rev, yt: f.ha.error ? f.yaml : null, yerr: f.ha.error || '', dirty: '', page: keep ? s.page : page, sel: keep && p.byKey[s.sel] ? s.sel : '', draft: null, pick: null, sym: false, force: false });
    this.baseYaml = this.yamlOf(f.saved_ha);
    this.renderLive();
  }
  yamlOf(h) { const t = [h.head].concat(asBlocks(h).flatMap((x) => [x.raw].concat(x.tail))).join('\n'); return t.trim() ? t + '\n' : ''; }
  async openPlateId(id) {
    await this.flush();
    const f = await api('plates/' + id);
    store.set('plate', id);
    this.setState({ past: [], view: 'design', form: null, shot: '', sure: false, vals: {}, deployOpen: false, find: '', msg: '' });
    this.load(f);
  }
  push(p, quiet) { this.setState((s) => ({ ...p(s), sent: false, force: false, past: quiet ? s.past : s.past.concat([{ L: s.L, Y: s.Y, H: s.H }]).slice(-60) })); this.touch(); }
  touch() {
    this.setState({ dirty: 'Saving…' });
    clearTimeout(this.timer); this.timer = setTimeout(() => this.flush().catch((e) => this.fail(e)), 700);
    clearTimeout(this.rt); this.rt = setTimeout(() => this.renderLive(), 900);
  }
  async flush() {
    clearTimeout(this.timer);
    if (this.saving) await this.saving.catch(() => {});
    const s = this.state;
    if (!s.plate || !s.dirty) return;
    const mark = {}; this.mark = mark; s.dirty = 'Saving';
    const pages = this.pagesText(), yaml = s.yt !== null ? s.yt : this.yamlText();
    this.saving = api('plates/' + s.plate.id, 'PUT', { rev: s.rev, pages, yaml });
    try {
      const r = await this.saving; this.saving = null;
      const now = this.state.yt !== null ? this.state.yt : this.yamlText();
      this.setState({ rev: r.rev, dirty: pages === this.pagesText() && yaml === now ? '' : 'Saving…' });
      if (this.state.dirty) this.timer = setTimeout(() => this.flush().catch((e) => this.fail(e)), 700);
    } catch (e) { this.saving = null; this.setState({ dirty: 'Not saved' }); throw e; }
  }
  async renderLive(all) {
    const s = this.state;
    if (!s.live || !s.plate) return;
    const isT = (v) => typeof v === 'string' && /\{[{%]/.test(v), want = [...new Set(s.Y.flatMap((b) => Object.values(b.props).filter(isT).concat(Object.values(b.events).flat().flatMap((st) => leaves(st, [], []).map((l) => l.v)).filter(isT).map((v) => EVENT_VARS + v))))].filter((v) => all || !(v in s.known));
    if (!want.length) return;
    try { const got = await api('render', 'POST', { templates: want }); this.setState((t) => ({ known: { ...t.known, ...got } })); } catch (e) { this.fail(e); }
  }
  setYamlText(v) {
    if (this.state.yt === null) this.setState((s) => ({ past: s.past.concat([{ L: s.L, Y: s.Y, H: s.H }]).slice(-60) }));
    this.setState({ yt: v, yerr: 'Checking…' }); clearTimeout(this.yTimer);
    this.yTimer = setTimeout(async () => {
      try { const h = await api('yaml', 'POST', { text: v }); if (this.state.yt === v) { WITHIN = h.plate; this.setState({ Y: h.blocks, H: h.head, yt: null, yerr: '' }); this.touch(); } }
      catch (e) { if (this.state.yt === v) { this.setState({ yerr: e.message }); this.touch(); } }
    }, 600);
  }
  async busyDo(f) { if (this.state.busy) return; this.setState({ busy: true, notice: '' }); try { await f(); this.setState({ busy: false }); } catch (e) { this.fail(e); } }
  formFor(p) { return { name: p ? p.name : '', host: p ? p.host : '', node: p ? p.node : '', w: p ? p.w : 800, h: p ? p.h : 480, user: p ? p.user : '', password: '', source: 'plate', pages: '', yaml: '', yaml_path: (p && p.yaml_path) || '', yaml_plate: '', up: false }; }
  async openAdd() { this.setState({ view: 'add', form: this.formFor(null), deployOpen: false, files: [] }); try { this.setState({ files: await api('yaml_files') }); } catch (e) { this.fail(e); } }
  async openPlate() { this.setState({ view: 'plate', form: this.formFor(this.state.plate), shot: '', sure: false, pick: null, ctl: null, ctlErr: '', dim: null, sureR: false }); this.loadCtl(); try { this.setState({ files: await api('yaml_files') }); } catch (e) { this.fail(e); } }
  async openHistory() { this.setState({ view: 'history', open: null, pick: null }); try { this.setState({ versions: await api('plates/' + this.state.plate.id + '/history') }); } catch (e) { this.fail(e); } }
  submit() {
    const { pages, yaml, yaml_path, yaml_plate, source, up, ...f } = this.state.form, add = this.state.view === 'add';
    this.busyDo(async () => {
      if (add) {
        await this.flush();
        const r = await api('plates', 'POST', { ...f, source, pages, yaml: up ? yaml : '', yaml_path: up ? '' : yaml_path, yaml_plate });
        store.set('plate', r.plate.id); this.setState({ plates: await api('plates'), past: [], view: 'design', form: null, vals: {} }); this.load(r); this.say(r.plate.name + ' added.');
      } else {
        const p = await api('plates/' + this.state.plate.id, 'PATCH', { ...f, yaml_path });
        this.setState({ plate: p, plates: await api('plates'), form: this.formFor(p) }); this.say('Settings saved.');
      }
    });
  }
  async saveVersion() { await this.flush(); const r = await api('plates/' + this.state.plate.id + '/version', 'POST', { message: this.state.msg }); this.load(r); this.setState({ msg: '', deployOpen: false }); this.say('Version saved.'); }
  sendToPlate() {
    this.busyDo(async () => {
      const id = this.state.plate.id, msg = this.state.msg; await this.flush();
      let r;
      try { r = await api('plates/' + id + '/deploy', 'POST', { message: msg, force: this.state.force }); } catch (e) { if (e.changed) this.setState({ force: true }); throw e; }
      this.load(await api('plates/' + id)); this.setState({ msg: '', force: false, deployOpen: false });
      if (r.reloaded && this.state.Y.length && this.state.live) {
        this.say(r.note + ' Sending current values…'); await new Promise((d) => setTimeout(d, 3000));
        const v = await api('plates/' + id + '/refresh', 'POST', {}); this.say(r.note + ' ' + v.sent + ' of ' + v.of + ' values sent.');
      } else this.say(r.note);
    });
  }
  async copy(text, what) {
    try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return this.say('Copying was blocked. Use Full files to select it.', true); }
    this.say(what + ' copied.');
  }
  download(text, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  pickFile(e, key) { const f = e.target.files && e.target.files[0]; if (!f) return; f.text().then((t) => this.setState((s) => ({ form: { ...s.form, [key]: t } }))); }
  more(P, d, iss, sel) {
    const s = this.state, upd = (p) => this.setState(p), info = s.info || {}, f = s.form || this.formFor(null), add = s.view === 'add', setF = (k) => (e) => upd({ form: { ...this.state.form, [k]: e.target.value } }), ring = (on) => ({ ring: on ? '#ff8a3d' : 'var(--line)', bg: on ? 'var(--sel)' : 'var(--bg)', on });
    const changed = !!s.plate && (this.pagesText() !== s.savedText || (s.yt !== null ? s.yt : this.yamlText()) !== this.baseYaml), n = d.out.length || (changed ? 1 : 0), broken = P.errs.length || s.yerr, haPart = d.ha > 0, fld = (k, name, help, ph, type) => ({ name, help, ph: ph || '', type: type || 'text', v: f[k], set: setF(k) });
    const choose = (o) => () => upd({ form: { ...this.state.form, ...o } });
    if (!d.out.length && changed) d.out.push({ name: 'Layout of the files', what: 'such as comments or spacing' });
    return {
      ...this.copyVals(), ...this.repVals(P), copySel: () => this.openCopy(false), copyPage: () => this.openCopy(true),
      changes: d.out,
      plates: s.plates.map((p) => ({ name: p.name, on: !add && !!s.plate && s.plate.id === p.id, ring: !add && s.plate && s.plate.id === p.id ? '#ff8a3d' : 'var(--line)', pick: () => { if (!s.plate || s.plate.id !== p.id || add) this.openPlateId(p.id).catch((e) => this.fail(e)); } })), openAdd: () => this.openAdd(),
      ...this.lookVals(), ...this.ctlVals(), ...this.volVals(sel), ...this.alignVals(sel), ...this.fixVals(sel), ...this.showVals(sel), ...this.pickVals(sel, sel && this.yb(s.sel)), ...this.panelVals(sel, sel && this.yb(s.sel)),
      notice: s.notice, noticeBg: s.bad ? 'var(--warn)' : 'var(--add)', clearNotice: () => upd({ notice: '' }), hasPlate: !!s.plate && !add, saveState: s.dirty, busy: s.busy,
      viewAdd: add || (s.view === 'plate' && !!s.plate), adding: add, editingPlate: !add, viewHistory: s.view === 'history', formTitle: add ? 'Add a plate' : 'Plate settings', submitName: s.busy ? 'Working…' : add ? 'Add plate' : 'Save settings', canCancel: add && !!s.plate, cancelAdd: () => upd({ view: 'design', form: null }), submitForm: () => this.submit(),
      hasFound: add && (info.found || []).length > 0, foundPlates: (info.found || []).map((p) => ({ name: p.name || p.id, pick: choose({ name: p.name || p.id, node: p.id, ...(p.ip ? { host: p.ip } : {}), ...(p.w > 64 && p.h > 64 ? { w: p.w, h: p.h } : {}) }) })),
      form: [fld('name', 'Name', 'Shown in this app.', 'Bedroom'), fld('host', 'Address', 'The plate’s IP address on your network.', '192.168.1.50'), fld('node', 'MQTT name', 'The plate’s own name in its settings. Used to reload pages.', 'plate_bedroom'), fld('w', 'Screen width', 'In pixels.', '800', 'number'), fld('h', 'Screen height', 'In pixels.', '480', 'number'), fld('user', 'Web user name', 'Only if the plate’s web page asks you to sign in.'), fld('password', 'Web password', s.plate && !add && s.plate.has_password ? 'One is saved. Leave blank to keep it.' : 'Kept in this app, never in the version history.', '', 'password')],
      sources: [['plate', 'Get them from the plate'], ['file', 'Upload a file'], ['blank', 'Start blank']].map(([id, name]) => ({ name, ...ring(f.source === id), pick: choose({ source: id }) })), srcFile: f.source === 'file', pickPages: (e) => this.pickFile(e, 'pages'), pickYaml: (e) => this.pickFile(e, 'yaml'),
      yamlHelp: !add ? ((s.files || []).length ? 'The file this plate’s YAML is saved to. It’s only written when you ask, and only if “Allow saving to Home Assistant” is on in the app’s Configuration tab.' : 'No openHASP files were found in the Home Assistant config folder.') : (s.files || []).length ? 'These files in your Home Assistant config have openHASP objects. A copy is made; the original isn’t changed.' : 'Optional. No openHASP files were found in the Home Assistant config folder.', yamlFiles: [{ name: 'None', ...ring(!f.up && !f.yaml_path), pick: choose({ yaml_path: '', yaml_plate: '', up: false }) }].concat((add ? s.files || [] : (s.files || []).filter((y, i, l) => (!y.plate || !WITHIN || y.plate === WITHIN) || y.path === f.yaml_path && l.findIndex((z) => z.path === y.path) === i)).map((y) => ({ name: y.path + (y.error ? ': can’t be read' : (y.shared ? ', ' + y.plate : '') + ' (' + y.objects + ')'), ...ring(!f.up && f.yaml_path === y.path && (!add || f.yaml_plate === y.plate)), pick: () => (y.error ? this.say(y.path + ': ' + y.error, true) : choose({ yaml_path: y.path, yaml_plate: y.plate, up: false })()) })), add ? [{ name: 'Upload a file', ...ring(f.up), pick: choose({ up: true }) }] : []), yamlUpload: add && f.up,
      fetchPages: () => this.busyDo(async () => { const r = await api('plates/' + s.plate.id + '/fetch', 'POST', {}); if (r.pages.trimEnd() === this.pagesText().trimEnd()) return this.say('The plate has the same pages as this app.'); this.push(() => ({ L: r.pages.split('\n'), draft: null, view: 'design' })); this.say('Pages loaded from the plate. Undo goes back to what you had.'); }),
      takeShot: () => this.busyDo(async () => { const r = await fetch('api/plates/' + s.plate.id + '/screenshot'); if (!r.ok) throw new Error((await r.json()).error); upd({ shot: URL.createObjectURL(await r.blob()) }); }), shot: s.shot,
      removeName: s.sure ? 'Tap again to remove ' + (s.plate ? s.plate.name : '') : 'Remove plate', removePlate: () => { if (!s.sure) return upd({ sure: true }); this.busyDo(async () => { await this.flush(); await api('plates/' + s.plate.id, 'DELETE', {}); const plates = await api('plates'); upd({ plates, plate: null, L: [], Y: [], H: '', view: 'design' }); if (plates[0]) await this.openPlateId(plates[0].id); else this.openAdd(); }); },
      versions: s.versions.map((h) => { const open = !!s.open && s.open.id === h.id; return { message: h.message, when: new Date(h.time * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), open, lines: open ? s.open.diff.split('\n').filter((l) => l && !/^(diff|index|---|new file|deleted file|\\)/.test(l) && !/^@@/.test(l)).slice(0, 400).map((l) => (l.startsWith('+++') ? { t: l.replace(/^\+\+\+ (?:b\/[^/]+\/)?/, '').replace('ha.yaml', 'Home Assistant YAML'), bg: 'transparent' } : { t: l, bg: l[0] === '+' ? 'var(--add)' : l[0] === '-' ? 'var(--cut)' : 'transparent' })) : [],
        see: () => (open ? upd({ open: null }) : this.busyDo(async () => { const v = await api('plates/' + s.plate.id + '/history/' + h.id); upd({ open: { id: h.id, diff: v.diff || 'No changes to the pages or YAML.' } }); })), restore: () => this.busyDo(async () => { const v = await api('plates/' + s.plate.id + '/history/' + h.id); this.push(() => ({ L: v.pages.split('\n'), Y: v.ha.blocks, H: v.ha.head, yt: null, yerr: '', draft: null, view: 'design' })); this.say('Brought back “' + h.message + '”. Save a version to keep it, or undo.'); }) }; }),
      toggleDeploy: () => upd({ deployOpen: !s.deployOpen, force: false }), deployOpen: s.deployOpen && !!s.plate && !add, deployLabel: n ? 'Save ' + n + (n === 1 ? ' change' : ' changes') : 'Save and send', deployTitle: broken ? (P.errs.length ? 'Fix line ' + (P.errs[0] + 1) + ' of pages.jsonl first' : 'Fix the YAML first: ' + s.yerr) : changed ? 'Changes since the last saved version' : 'Everything is saved', canSave: changed && !broken, msg: s.msg, setMsg: (e) => upd({ msg: e.target.value }), saveVersion: () => this.busyDo(() => this.saveVersion()),
      canSend: !!info.deploy && !broken && !!s.plate && !!s.plate.host, sendName: s.busy ? 'Working…' : s.force ? 'Replace the plate’s pages' : 'Send pages to plate', send: () => this.sendToPlate(),
      deployNote: (info.deploy ? (s.plate && s.plate.host ? 'Sending keeps a copy of the plate’s current pages first.' : 'Add the plate’s address under Plate to send pages to it.') : 'Sending to plates is off. You can switch it on in the app’s Configuration tab, or paste the pages into the plate’s own editor.') + (!s.Y.length ? '' : info.write ? (s.plate && s.plate.yaml_path ? ' The YAML is saved separately, and you see the differences first.' : ' To save the YAML too, choose its Home Assistant file under Plate.') : ' Saving YAML to Home Assistant is off; switch on “Allow saving to Home Assistant” in the Configuration tab, or copy it into your own file.'),
      hasYaml: s.Y.length > 0, copyPages: () => this.copy(this.pagesText(), 'pages.jsonl'), getPages: () => this.download(this.pagesText(), 'pages.jsonl'), copyYaml: () => this.copy(this.yamlText(), 'YAML'), getYaml: () => this.download(this.yamlText(), (s.plate ? s.plate.id : 'plate') + '.yaml'),
      symbolsOpen: !!s.sym && !!sel && (s.tab === 'look' || /^show:/.test(s.sym)), iq: s.iq, setIq: (e) => upd({ iq: e.target.value }), closeSymbols: () => upd({ sym: false }), symbolHelp: 'These are the symbols built into openHASP. Choosing one replaces the first symbol in the text, or goes in front if there isn’t one.',
      symbols: s.sym ? Object.keys(I).filter((k) => I[k][0].replace(/-/g, ' ').includes(s.iq.toLowerCase().trim())).sort((a, b) => I[a][0].localeCompare(I[b][0])).map((k) => ({ name: I[k][0].replace(/-/g, ' '), d: I[k][1], pick: () => { const w = /^show:(before|after)$/.exec(s.sym); if (w) { const c = '\\u' + k.toUpperCase(), re = /\\u[ef][0-9a-f]{3}/i; return this.setState((t) => { const v = t.show ? t.show[w[1]] : ''; return { sym: false, show: t.show && { ...t.show, [w[1]]: re.test(v) ? v.replace(re, () => c) : w[1] === 'before' ? c + ' ' + v : v + ' ' + c } }; }); } const n = /^show:(\d+)$/.exec(s.sym); if (n) { const c = '\\u' + k.toUpperCase(), row = (r) => ({ ...r, v: /\\u[ef][0-9a-f]{3}/i.test(r.v) ? r.v.replace(/\\u[ef][0-9a-f]{3}/i, () => c) : c + (r.v ? ' ' : '') + r.v }); return this.setState((t) => ({ sym: false, show: t.show && { ...t.show, rows: t.show.rows.map((r, i) => (i === +n[1] ? row(r) : r)) } })); } this.setObj(s.sel, (o) => { const c = String.fromCharCode(parseInt(k, 16)), t = String(o.text || ''); o.text = /[\uE000-\uF8FF]/.test(t) ? t.replace(/[\uE000-\uF8FF]/, c) : c + (t && t[0] !== '\n' ? ' ' : '') + t; }); upd({ sym: false }); } })) : [],
      ratio: W + ' / ' + H, ratioN: W / H, split: s.split, version: info.version || '',
      gripDown: (e) => { const h0 = e.currentTarget.previousElementSibling.offsetHeight, y0 = e.clientY, full = window.innerHeight - 120; e.preventDefault(); const mv = (v) => this.setSplit((h0 + v.clientY - y0) / full * 100), up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); store.set('split', this.state.split); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); },
      gripKey: (e) => { const d = { ArrowUp: -4, ArrowDown: 4 }[e.key]; if (d) { e.preventDefault(); this.setSplit(this.state.split + d); store.set('split', this.state.split); } }, addPage: () => { const nos = P.objs.map((o) => o.page).concat(Object.keys(P.names).map(Number)), no = [...Array(12)].map((_, i) => i + 1).find((x) => !nos.includes(x)); if (!no) return this.say('openHASP has room for 12 pages, and they’re all in use.', true); this.push((t) => ({ L: t.L.filter((l, i) => i < t.L.length - 1 || l.trim()).concat(['', JSON.stringify({ page: no, comment: 'Page ' + no + ' - New page' }), '']), page: no, sel: '', draft: null })); },
      footer: !s.info ? '' : !info.ha ? 'Home Assistant isn’t connected, so live values are missing.' : !info.integration ? 'The openHASP integration isn’t installed, so the Home Assistant side won’t work on the plate.' : ''
    };
  }
  // ---- copying a card or page, here or to another plate ----
  openCopy(whole) {
    const s = this.state, P = parse(s.L), objs = P.objs.filter((o) => !o.dup && o.page === (whole ? s.page : P.byKey[s.sel].page)), take = [];
    if (whole) take.push(...objs);
    else { const add = (o) => { if (take.includes(o)) return; take.push(o); objs.filter((c) => String(c.j.parentid) === String(o.j.id)).forEach(add); }; add(P.byKey[s.sel]); take.sort((a, b) => a.i - b.i); }
    if (!take.length) return this.say('This page is empty.', true);
    const keys = new Set(take.map((o) => o.k)), blocks = s.Y.filter((b, i) => keys.has(b.obj) && s.Y.findIndex((x) => x.obj === b.obj) === i), found = new Set(), svc = new Set(s.services);
    leaves(blocks.map((b) => ({ p: b.props, e: b.events })), [], []).forEach((l) => { for (const m of String(l.v).matchAll(TOKEN)) { const t = m[0]; if (/^(script|rest_command)\./.test(t) ? !/\.(turn_on|turn_off|toggle|reload)$/.test(t) : !svc.has(t) && !VERB.test(t)) found.add(t); } });
    const from = { id: s.plate.id, name: s.plate.name, node: this.nodeKey(), w: W, h: H }, other = s.plates.find((p) => p.id !== s.plate.id) || s.plate;
    const copy = { whole, from, title: whole ? P.names[s.page] || 'Page ' + s.page : this.name(take[0]), take: take.map((o) => ({ k: o.k, page: o.page, x: o.x, y: o.y, j: o.j, root: !take.some((q) => q !== o && String(q.j.id) === String(o.j.parentid)) })), blocks, swaps: [...found].sort().map((id) => ({ id, to: id })), to: '', page: 0, fit: true, names: {}, back: { page: s.page, sel: s.sel } };
    this.setState({ view: 'copy', copy, pick: null, sym: false, deployOpen: false });
    this.copyTarget(other.id);
  }
  async copyTarget(id) {
    try {
      const same = id === this.state.plate.id, f = same ? null : await api('plates/' + id), c0 = this.state.copy;
      if (!c0) return;
      const P = parse(same ? this.state.L : f.pages.split('\n')), p = same ? this.state.plate : f.plate, node = same ? this.nodeKey() : f.ha.plate || p.node || 'plate_' + p.id;
      const words = (x, n) => [...new Set((n.replace(/^plate_?/, '') + ' ' + x.replace(/plate/i, '')).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))], A = words(c0.from.name, c0.from.node), B = words(p.name, node), have = new Set(this.state.ents0.map((e) => e.id)), svc = new Set(this.state.services);
      const guess = (e) => { if (same) return e; if (e === 'openhasp.' + c0.from.node) return 'openhasp.' + node; for (const a of A) for (const b of B) if (e.includes(a)) { const t = e.replace(a, b); if (t !== e && (have.has(t) || svc.has(t))) return t; } return e; };
      const nos = [...new Set(P.objs.map((o) => o.page).concat(Object.keys(P.names).map(Number)))].filter((x) => x > 0).sort((a, b) => a - b), free = [...Array(12)].map((_, i) => i + 1).find((x) => !nos.includes(x));
      this.setState((s) => ({ copy: { ...s.copy, to: id, toName: p.name, toW: p.w, toH: p.h, pages: nos.map((n) => ({ n, name: P.names[n] || 'Page ' + n })), free, page: s.copy.whole && free ? free : nos[0] || free, swaps: s.copy.swaps.map((x) => ({ id: x.id, to: guess(x.id) })) } }));
    } catch (e) { this.fail(e); }
  }
  doCopy() {
    this.busyDo(async () => {
      const c = this.state.copy, same = c.to === this.state.plate.id;
      if (!same) await this.openPlateId(c.to);
      const s = this.state, P = parse(s.L), used = new Set(P.objs.filter((o) => o.page === c.page).map((o) => +o.j.id)), ids = {}, map = {};
      let next = 1;
      c.take.forEach((o) => { let n = +o.j.id; if (used.has(n) || n < 1) { while (used.has(next) || c.take.some((q) => +q.j.id === next)) next++; n = next; } used.add(n); ids[o.j.id] = n; map[o.k] = 'p' + c.page + 'b' + n; });
      if (Math.max(...used) > 254) throw new Error('That page would need more than 254 objects.');
      const scale = c.fit && (c.from.w !== c.toW || c.from.h !== c.toH), fx = scale ? c.toW / c.from.w : 1, fy = scale ? c.toH / c.from.h : 1, r = (v, f) => (Number.isFinite(+v) ? Math.round(v * f) : v);
      const lines = c.take.map((o) => {
        const j = { page: c.page, ...o.j, id: ids[o.j.id] }; j.page = c.page;
        if (o.root) { if (j.parentid !== undefined) { delete j.parentid; j.x = o.x; j.y = o.y; } } else j.parentid = ids[o.j.parentid];
        if (scale) { ['x', 'w'].forEach((k) => { if (j[k] !== undefined) j[k] = r(j[k], fx); }); ['y', 'h'].forEach((k) => { if (j[k] !== undefined) j[k] = r(j[k], fy); }); if (+j.text_font > 11) j.text_font = Math.max(12, r(j.text_font, Math.min(fx, fy))); }
        return ser(j);
      });
      const swap = Object.fromEntries(c.swaps.filter((x) => x.to.trim() && x.to.trim() !== x.id).map((x) => [x.id, x.to.trim()]));
      const text = (t) => (typeof t !== 'string' ? t : t.replace(TOKEN, (m) => swap[m] || m).replace(/\bp\d+b\d+\b/g, (m) => map[m] || m).replace(/("page"\s*:\s*)(\d+)(\s*,\s*"id"\s*:\s*)(\d+)/g, (m, a, p, b, i) => { const k = map['p' + p + 'b' + i]; return k ? a + c.page + b + k.split('b')[1] : m; }));
      const deep = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? v.map(deep) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]))) : text(v));
      const ind = s.Y.length ? s.Y[0].ind : 4, blocks = c.blocks.map((b) => ({ ...b, obj: map[b.obj], ind, props: deep(b.props), events: deep(b.events), tail: [], raw: text(b.raw).split('\n').map((l) => { const n = l.length - l.trimStart().length; return l.trim() ? ' '.repeat(Math.max(0, n - b.ind + ind)) + l.trimStart() : l; }).join('\n') }));
      const on = P.objs.filter((o) => o.page === c.page), at = on.length ? Math.max(...on.map((o) => o.i)) : s.L.findIndex((l) => { try { const j = JSON.parse(l); return j.page === c.page && j.comment && j.id === undefined; } catch (e) { return false; } });
      this.push((t) => {
        let L = t.L.slice();
        if (at >= 0) L.splice(at + 1, 0, ...lines);
        else { while (L.length && !L[L.length - 1].trim()) L.pop(); L = L.concat(['', JSON.stringify({ page: c.page, comment: 'Page ' + c.page + ' - ' + c.title.replace(/^Page \d+ - /, '') }), ...lines, '']); }
        return { L, Y: t.Y.concat(blocks), H: t.H || this.nodeKey() + ':\n  objects:', page: c.page || t.page, sel: map[(c.take.find((o) => o.root) || c.take[0]).k], view: 'design', mode: 'edit', tab: 'actions', copy: null, draft: null, find: '' };
      });
      this.say('Copied ' + lines.length + (lines.length === 1 ? ' object' : ' objects') + ' to ' + c.toName + '. Undo takes it back out.');
    });
  }
  copyVals() {
    const s = this.state, c = s.copy, on = s.view === 'copy' && !!c && !!s.plate;
    if (!on) return { viewCopy: false };
    const upd = (p) => this.setState((t) => ({ copy: { ...t.copy, ...p } })), ring = (x) => ({ ring: x ? '#ff8a3d' : 'var(--line)', bg: x ? 'var(--sel)' : 'var(--bg)', on: x }), have = new Set(s.ents0.map((e) => e.id)), svc = new Set(s.services), known = (e) => have.has(e) || svc.has(e) || have.has(e.toLowerCase());
    const navs = c.take.filter((o) => /^p\d+$/.test(o.j.action || '')).length, diff = c.toW && (c.toW !== c.from.w || c.toH !== c.from.h);
    return {
      viewCopy: true, copyTitle: 'Copy ' + (c.whole ? 'page: ' : '') + c.title, copyWhat: c.take.length + (c.take.length === 1 ? ' object' : ' objects') + (c.blocks.length ? ' and ' + c.blocks.length + ' Home Assistant ' + (c.blocks.length === 1 ? 'entry' : 'entries') : ''),
      copyPlates: s.plates.map((p) => ({ name: p.name + (p.id === c.from.id ? ' (this plate)' : ''), ...ring(p.id === c.to), pick: () => this.copyTarget(p.id) })),
      copyToPages: (c.pages || []).map((p) => ({ name: p.name, ...ring(p.n === c.page), pick: () => upd({ page: p.n }) })).concat(c.free ? [{ name: 'New page', ...ring(c.page === c.free), pick: () => upd({ page: c.free }) }] : [], c.whole ? [] : [{ name: 'Every page', ...ring(c.page === 0), pick: () => upd({ page: 0 }) }]),
      hasSwaps: c.swaps.length > 0, swaps: c.swaps.map((x, i) => ({ id: x.id, to: x.to, note: s.live && !known(x.to.trim()) ? 'Not in Home Assistant' : x.to !== x.id ? 'Changed' : '', set: (e) => { const v = e.target.value; this.setState((t) => ({ copy: { ...t.copy, swaps: t.copy.swaps.map((y, n) => (n === i ? { ...y, to: v } : y)) } })); } })),
      entList: s.ents0.map((e) => ({ id: e.id })), sizeDiff: !!diff, fit: ring(c.fit), noFit: ring(!c.fit), setFit: () => upd({ fit: true }), setNoFit: () => upd({ fit: false }), sizeText: 'The screens differ: ' + c.from.w + ' × ' + c.from.h + ' and ' + c.toW + ' × ' + c.toH + '.',
      navNote: navs ? navs + (navs === 1 ? ' button goes' : ' buttons go') + ' to a page by number, so check ' + (navs === 1 ? 'it' : 'them') + ' after copying.' : '', copyNow: () => this.doCopy(), copyBlocked: s.busy || !c.to, cancelCopy: () => this.setState({ view: 'design', copy: null })
    };
  }
  // ---- find and replace ----
  findHits(rule) {
    const s = this.state, r = rule || s.rep, out = [];
    if (!r.find) return out;
    const re = findRe(r), P = parse(s.L), inPage = (k) => r.page === 'all' || k.startsWith('p' + r.page + 'b'), P0 = (v) => esc(String(v));
    const add = (h) => { const now = h.v.replace(re, (m) => likeCase(m, r)); if (now !== h.v) out.push({ ...h, now, id: h.kind + '|' + h.at + '|' + h.path.join('.') }); };
    if (r.where !== 'pages') s.Y.forEach((b, i) => { if (!inPage(b.obj)) return; const o = P.byKey[b.obj], name = o ? this.name(o) : b.obj; leaves({ properties: b.props, event: b.events }, [], []).forEach((l) => { if (typeof l.v === 'string') add({ kind: 'y', at: i, k: b.obj, name, path: l.path, v: l.v, label: l.path[0] === 'event' ? (WHEN[l.path[1]] || l.path[1]) : PROP[l.path[1]] || l.path[1] }); }); if (b.note) add({ kind: 'n', at: i, k: b.obj, name, path: ['note'], v: b.note, label: 'Name in the YAML' }); });
    if (r.where !== 'yaml') P.objs.forEach((o) => { if (inPage(o.k)) leaves(o.j, [], []).forEach((l) => { if (typeof l.v === 'string' && l.key !== 'obj') add({ kind: 'p', at: o.i, k: o.k, name: this.name(o), path: l.path, v: P0(l.v), label: PROP[l.key] || l.key }); }); });
    return out;
  }
  applyHits(hits, rule) {
    if (!hits.length) return;
    this.busyDo(async () => {
      const s = this.state, L = s.L.slice(), Y = s.Y.slice();
      if (s.yt !== null) throw new Error('Fix the YAML under Full files first.');
      for (const h of hits) {
        if (h.kind === 'p') { const j = JSON.parse(L[h.at]); let o = j; h.path.slice(0, -1).forEach((k) => { o = o[k]; }); let v; try { v = JSON.parse('"' + h.now.replace(/\\(?!u[0-9a-fA-F]{4})/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"'); } catch (e) { throw new Error('That replacement can’t be used in ' + h.k + '.'); } o[h.path[h.path.length - 1]] = v; L[h.at] = ser(j); continue; }
        const old = Y[h.at], b = JSON.parse(JSON.stringify(old));
        if (h.kind === 'n') { b.note = h.now; b.title = h.now; const lines = old.raw.split('\n'); lines[0] = lines[0].replace(/#\s*.*$/, () => '#' + h.now); b.raw = lines.join('\n'); }
        else { let o = { properties: b.props, event: b.events }; h.path.slice(0, -1).forEach((k) => { o = o[k]; }); o[h.path[h.path.length - 1]] = h.now; b.raw = patchRaw(old, b); }
        Y[h.at] = b;
      }
      const changed = [...new Set(hits.filter((h) => h.kind !== 'p').map((h) => h.at))], whole = (list) => [s.H].concat(list.flatMap((x) => [x.raw].concat(x.tail))).join('\n') + '\n';
      if (changed.length) {
        // First try replacing in the text as written, which keeps multi-line templates and comments. Use it only where it means exactly the same.
        const r = rule || s.rep, re = findRe(r), plain = Y.slice();
        changed.forEach((i) => { plain[i] = { ...Y[i], raw: Y[i].raw.split('\n')[0] + s.Y[i].raw.split('\n').slice(1).map((l) => { const m = /^(\s*(?:- )?["']?[\w.]+["']?:)(\s.*)?$/.exec(l); return '\n' + (m ? m[1] + (m[2] || '').replace(re, (m) => likeCase(m, r)) : l.replace(re, (m) => likeCase(m, r))); }).join('') }; });
        const got = await api('yaml', 'POST', { text: whole(plain) }).catch(() => null);
        if (got && got.blocks.length === Y.length) changed.forEach((i) => { const g = got.blocks[i]; if (JSON.stringify([g.props, g.events]) === JSON.stringify([Y[i].props, Y[i].events])) Y[i] = { ...Y[i], raw: plain[i].raw }; });
        await api('yaml', 'POST', { text: whole(Y) });
      }
      if (this.state.L !== s.L || this.state.Y !== s.Y) throw new Error('Something changed meanwhile. Try again.');
      this.push(() => ({ L, Y, draft: null }));
      this.say('Replaced ' + hits.length + (hits.length === 1 ? ' match' : ' matches') + '. Undo puts ' + (hits.length === 1 ? 'it' : 'them') + ' back.');
    });
  }
  repVals(P) {
    const s = this.state, on = s.view === 'replace' && !!s.plate;
    if (!on) return { viewReplace: false };
    const r = s.rep, hits = this.findHits(), upd = (p) => this.setState((t) => ({ rep: { ...t.rep, ...p } })), ring = (x) => ({ ring: x ? '#ff8a3d' : 'var(--line)', bg: x ? 'var(--sel)' : 'var(--bg)', on: x }), have = new Set(s.ents0.map((e) => e.id).concat(s.services)), missing = new Set();
    if (s.live) hits.forEach((h) => { if (h.kind === 'y') for (const m of h.now.matchAll(TOKEN)) if (!h.v.includes(m[0]) && !have.has(m[0].toLowerCase())) missing.add(m[0]); });
    const objs = new Set(hits.map((h) => h.k)).size;
    return {
      viewReplace: true, repFind: r.find, repTo: r.to, setRepFind: (e) => upd({ find: e.target.value }), setRepTo: (e) => upd({ to: e.target.value }),
      repWhere: [['yaml', 'Actions and values'], ['pages', 'Look and text'], ['both', 'Both']].map(([id, name]) => ({ name, ...ring(r.where === id), pick: () => upd({ where: id }) })),
      repPages: [['all', 'All pages']].concat([...new Set(P.objs.map((o) => o.page))].sort((a, b) => a - b).map((n) => [n, n ? P.names[n] || 'Page ' + n : 'Every-page bar'])).map(([id, name]) => ({ name, ...ring(r.page === id), pick: () => upd({ page: id }) })),
      repExact: ring(r.exact), toggleExact: () => upd({ exact: !r.exact }), repCount: !r.find ? 'Type what to find.' : hits.length ? hits.length + (hits.length === 1 ? ' match' : ' matches') + ' in ' + objs + (objs === 1 ? ' object' : ' objects') : 'No matches.',
      repMissing: missing.size ? 'Not in Home Assistant: ' + [...missing].slice(0, 6).join(', ') + (missing.size > 6 ? ' and ' + (missing.size - 6) + ' more' : '') + '.' : '', repNone: !hits.length || s.busy, repAll: () => this.applyHits(hits), repAllName: 'Replace ' + (hits.length > 1 ? 'all ' + hits.length : hits.length ? 'it' : 'all'),
      repHits: hits.slice(0, 200).map((h) => ({ name: h.name, k: h.k, label: h.label, was: h.v, now: h.now, one: () => this.applyHits([h]), show: () => this.jump(h.k, h.kind === 'p' ? 'look' : 'actions') })), repMore: hits.length > 200 ? 'Showing the first 200.' : ''
    };
  }
  // ---- actions and settings panel ----
  entName(id) { const e = this.state.ents0.find((x) => x.id === id); return e && e.name ? e.name : id; }
  isThere(id) { const s = this.state; return !s.live || s.ents0.some((e) => e.id === id.toLowerCase()) || s.services.includes(id); }
  entsIn(v) { const svc = new Set(this.state.services), out = []; for (const m of String(v).matchAll(TOKEN)) if (!out.includes(m[0]) && (/^(script|rest_command)\./.test(m[0]) ? !VERB.test(m[0]) : !svc.has(m[0]) && !VERB.test(m[0]))) out.push(m[0]); return out; }
  sayTpl(v, prop) {
    const t = String(v).trim(), N = (id) => this.entName(id); let m;
    if (!/\{[{%]/.test(t)) return 'Always ' + (t || 'empty');
    const c = this.readTpl(t), of = c && (c.src ? nice(c.src.replace(/_/g, '-')) + ' of ' : '') + N(c.id), list = c && c.rows ? c.rows.map((r) => r.s).slice(0, 4).join(', ').replace(/, ([^,]*)$/, ' or $1') + (c.rows.length > 4 ? ' and ' + (c.rows.length - 4) + ' more' : '') : '';
    if (c && c.yes && / in \[/.test(t)) return (prop === 'hidden' ? (c.yes === '0' ? 'Shown' : 'Hidden') : c.yes === '1' ? 'On' : 'Off') + ' when ' + of + ' is ' + (list || 'never set');
    if (c && c.how === 'pick' && /\.get\(/.test(t)) return (/color/.test(prop || '') ? 'Its colour depends on ' : prop === 'text' ? 'Shows chosen text when ' : 'Changes when ') + of + (/color/.test(prop || '') ? ': ' : ' is ') + list;
    if (c && c.how === 'as' && /^\{% set v/.test(t)) return (c.src ? of : 'Value of ' + of) + (c.fmt === 'number' && (c.after === '%' || /^100/.test(c.mul)) ? ', as a percentage' : c.fmt === 'clock' ? ', in minutes and seconds' : c.fmt === 'number' && c.mul !== '1' ? ', multiplied by ' + c.mul : '');
    if (c && c.how === 'as' && c.src && c.src !== 'brightness') return of;
    if (m = /^\{\{ ([01]) if is_state\(["']([^"']+)["'], ?["']on["']\) else ([01]) \}\}$/.exec(t)) return (m[1] === '1' ? '1 (on) when ' : '0 (off) when ') + N(m[2]) + ' is on, otherwise ' + m[3];
    if (m = /^\{\{ "(.*?)" if is_state\("([^"]+)", "on"\) else "(.*?)" \| e \}\}$/.exec(t)) return 'Text or symbol changes when ' + N(m[2]) + ' is on';
    if (m = /^\{\{ state_attr\('([^']+)', 'brightness'\) if/.exec(t)) return 'Brightness of ' + N(m[1]);
    if (m = /^\{\{ states\(["']([^"']+)["']\)(?: ?\| ?(?:round|int|float)(?:\([^)]*\))?)* \}\}$/.exec(t)) return 'Value of ' + N(m[1]);
    if (m = /^\{% if is_state\('([^']+)', '([^']+)'\) -%\} (\w+) \{% else %\} (\w+) \{% endif -%\}$/.exec(t)) return m[3] + ' when ' + N(m[1]) + ' is ' + m[2] + ', otherwise ' + m[4].toLowerCase();
    if (m = /^\{\{ '?([^' ]+)'? if \(?is_state\('([^']+)', ?'(?:unavailable|unknown)'\)(?: or is_state\('([^']+)', ?'(?:unavailable|unknown)'\))?\)? else '?([^' ]+)'? \}\}$/.exec(t)) return 'Normally ' + m[4] + ', but ' + m[1] + ' while ' + N(m[2]) + ' is unavailable';
    const e = this.entsIn(t); return e.length ? 'Worked out from ' + e.slice(0, 2).map(N).join(' and ') + (e.length > 2 ? ' and ' + (e.length - 2) + ' more' : '') : 'Worked out by a template';
  }
  sayAct(st) {
    const v = st.service || st.action || '', d = st.data || {}, id = entOf(st), on = typeof id === 'string' && id ? this.entName(id) : '';
    if (/\.toggle$/.test(v)) return 'Turn ' + (on || 'something') + ' on or off';
    if (v === 'script.turn_on') return 'Run ' + (on || 'a script');
    if (/^script\./.test(v)) return 'Run ' + this.entName(v);
    if (v === 'remote.send_command') return 'Send “' + (d.command || '') + '”' + (on ? ' to ' + on : '');
    if (v === 'media_player.volume_set') { const m = /, (\d+)\] \| min\)/.exec(d.volume_level || ''); return 'Set the volume of ' + (on || 'a speaker') + (m ? ', up to ' + m[1] + '%' : ''); }
    if (v === 'light.turn_on' && 'brightness' in d) return 'Set the brightness of ' + (on || 'a light');
    if (v === 'openhasp.command') return 'Send a command to ' + (on || 'a plate');
    if (!v) return 'Nothing chosen yet';
    const w = v.split('.')[1].replace(/_/g, ' '); return w[0].toUpperCase() + w.slice(1) + (on ? ', ' + on : '');
  }
  valText(t) { return EVENT_VARS + t; }
  tplError(t, inEvent) { const k = this.state.known[inEvent ? EVENT_VARS + t : t]; return k && k.e ? k.e : ''; }
  makeTpl(prop, id, obj) {
    const light = id.startsWith('light.'), st = this.state.ents[id], onoff = /^(light|switch|input_boolean|binary_sensor|fan|media_player|automation)\./.test(id), num = st !== undefined && st !== '' && Number.isFinite(+st);
    if (prop === 'val') return light && obj === 'slider' ? "{{ state_attr('" + id + "', 'brightness') if state_attr('" + id + "', 'brightness') != None else 0 }}" : onoff ? '{{ 1 if is_state("' + id + '", "on") else 0 }}' : "{{ states('" + id + "') | int(0) }}";
    if (prop === 'hidden') return '{{ 0 if is_state("' + id + '", "on") else 1 }}';
    if (/color/.test(prop)) return "{% if is_state('" + id + "', 'on') -%} " + (prop === 'bg_color' ? 'Green' : 'Orange') + ' {% else %} ' + (prop === 'bg_color' ? 'Gray' : 'White') + ' {% endif -%}';
    return num ? "{{ states('" + id + "') | round(1) }}" : "{{ states('" + id + "') }}";
  }
  swapEntity(id, to, only) {
    const r = { find: id, to, where: 'yaml', page: 'all', exact: true, word: true }, hits = this.findHits(r).filter((h) => h.kind === 'y' && (!only || h.k === only));
    this.setState({ pick: null, q: '' });
    if (id !== to) this.applyHits(hits, r);
  }
  closeness(a, b) { const x = a.toLowerCase().split(/[._]/), y = b.toLowerCase().split(/[._]/); return (x[0] === y[0] ? 3 : 0) + x.slice(1).filter((w) => w.length > 1 && y.includes(w)).length * 2 + (y[1] && x[1] && y[1].slice(0, 4) === x[1].slice(0, 4) ? 1 : 0); }
  pickVals(sel, b) {
    const s = this.state, p = s.pick, upd = (x) => this.setState(x);
    if (!p || !sel) return { found: [], pickScope: [], pickTitle: '', noFound: '' };
    const q = s.q.toLowerCase().trim(), words = q.split(/\s+/).filter(Boolean), st = p.w && b ? b.events[p.w][p.i] : null, dom = st ? (st.service || st.action || '').split('.')[0] : '';
    let pool = p.svc ? s.services.map((id) => ({ id, name: '' })) : p.vol ? s.ents0.filter((e) => e.id.startsWith('media_player.')) : s.ents0;
    const all = p.swap ? this.findHits({ find: p.swap, to: p.swap + 'x', where: 'yaml', page: 'all', exact: true, word: true }).filter((h) => h.kind === 'y') : [], objs = new Set(all.map((h) => h.k)).size;
    if (p.swap && /^(script|rest_command)\./.test(p.swap)) pool = pool.concat(s.services.filter((x) => x.startsWith(p.swap.split('.')[0] + '.') && !VERB.test(x) && !s.ents0.some((e) => e.id === x)).map((id) => ({ id, name: '' })));
    let found = pool.filter((e) => { const t = (e.id + ' ' + e.name).toLowerCase(); return words.every((w) => t.includes(w)); });
    if (p.swap) found = found.map((e) => [this.closeness(p.swap, e.id + '_' + e.name.replace(/\W+/g, '_')), e]).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
    else if (!q && !p.svc && dom) found = found.filter((e) => (dom === 'homeassistant' ? /^(light|switch|input_boolean|media_player|fan)\./.test(e.id) : e.id.startsWith(dom + '.')));
    const take = (id) => {
      if (p.vol) return this.openVol(s.sel, id);
      if (p.swap) return this.swapEntity(p.swap, id, p.all ? '' : s.sel);
      if (!p.prop) this.setY(s.sel, (x) => { const t = x.events[p.w][p.i]; if (p.svc) { if (t.action && !t.service) t.action = id; else t.service = id; } else this.putEnt(t, id); });
      upd({ pick: p.svc && p.then && !/^(script|rest_command)\./.test(id) ? { w: p.w, i: p.i } : null, q: '', openRow: p.w ? p.w + p.i : s.openRow });
      if (p.prop) this.openShow(s.sel, p.prop, id, true);
    };
    return {
      pickTitle: p.swap ? 'Replace ' + p.swap + ' with' : p.vol ? 'Which speaker or player?' : p.svc ? 'Choose what to do' : 'Choose from Home Assistant',
      pickScope: p.swap && objs > 1 ? [['Only on this object', false], ['Everywhere on this plate (' + objs + ' objects)', true]].map(([name, v]) => ({ name, on: !!p.all === v, ring: !!p.all === v ? '#ff8a3d' : 'var(--line)', bg: !!p.all === v ? 'var(--sel)' : 'var(--bg)', pick: () => upd({ pick: { ...p, all: v } }) })) : [],
      noFound: found.length ? '' : s.live ? 'Nothing matches.' : 'Home Assistant isn’t connected, so there’s nothing to choose from.',
      found: found.slice(0, q ? 80 : 40).map((e) => ({ id: e.name ? e.id : '', name: e.name || e.id, state: p.svc ? '' : String(s.ents[e.id] ?? '').slice(0, 24), pick: () => take(e.id) }))
    };
  }
  panelVals(sel, b) {
    const s = this.state;
    if (!sel) return { uses: [], sets: [], acts: [], addSets: [], addWhens: [], addWhats: [] };
    const j = sel.j, upd = (x) => this.setState(x), open = (k) => () => upd({ openRow: s.openRow === k ? '' : k }), ids = [];
    if (b) { Object.values(b.props).forEach((v) => ids.push(...this.entsIn(v))); Object.values(b.events).flat().forEach((st) => leaves(st, [], []).forEach((l) => ids.push(...this.entsIn(l.v)))); }
    const ring = (x) => ({ on: x, ring: x ? '#ff8a3d' : 'var(--line)', bg: x ? 'var(--sel)' : 'var(--bg)' }), hot = j.obj === 'slider' || j.obj === 'dropdown' || j.obj === 'cpicker' ? 'changed' : 'down', aw = s.addWhen || hot, kind = (k) => (typeof b.props[k] === 'number' ? 'number' : 'text');
    const push = (steps, pick) => { this.setY(s.sel, (x) => { Object.keys(steps).forEach((w) => { x.events[w] = (x.events[w] || []).concat(steps[w]); }); }); const n = b && b.events[aw] ? b.events[aw].length : 0; upd({ adding: '', openRow: aw + n, pick: pick ? { w: aw, i: n, ...pick } : null, q: '' }); };
    const can = { val: !['label', 'obj', 'img'].includes(j.obj), text: ['btn', 'label'].includes(j.obj), text_color: ['btn', 'label', 'dropdown'].includes(j.obj), min: j.obj === 'slider', max: j.obj === 'slider', src: j.obj === 'img' };
    return {
      uses: [...new Set(ids)].map((id) => { const ok = this.isThere(id), n = this.entName(id); return { id, name: n === id ? '' : n, state: ok ? String(s.ents[id.toLowerCase()] ?? '').slice(0, 30) : '', missing: !ok, bg: ok ? 'var(--panel)' : 'var(--warn)', replace: () => upd({ pick: { swap: id }, q: '' }) }; }),
      hasUses: ids.length > 0, noSets: !b || !Object.keys(b.props).length, noActs: !b || !Object.keys(b.events).length,
      sets: b ? Object.keys(b.props).map((k) => {
        const v = this.ev(b, k), t = String(b.props[k]), key = 'p:' + k, seen = !!s.show && s.show.k === s.sel && s.show.prop === k, err = this.tplError(t), colour = /color/.test(k) && v ? col(v, '') : '', shown = v === null || v === '' ? '' : String(v).replace(/[\uE000-\uF8FF]\n?/g, '').replace(/\n/g, ' ').trim();
        return { name: PROP[k] || nice(k.replace(/_/g, '-')), now: shown.slice(0, 40), hasNow: !!shown, swatch: colour, say: this.sayTpl(t, k), err: err && !(s.fix && s.fix.k === s.sel && s.fix.prop === k) ? 'This fails right now: ' + err : '', suggest: () => this.openFix(s.sel, k), suggestLabel: 'Suggest a fix for ' + (PROP[k] || k), open: s.openRow === key, toggle: () => (seen ? upd({ show: null }) : s.openRow !== key && s.live && this.readTpl(t) ? this.openShow(s.sel, k) : (upd({ show: null }), open(key)())), editName: s.openRow === key ? 'Done' : seen ? 'Close' : 'Edit', editLabel: (s.openRow === key ? 'Done with ' : seen ? 'Close ' : 'Edit ') + (PROP[k] || k), ownTpl: /\{[{%]/.test(t) && !this.readTpl(t), v: t, label: (PROP[k] || k) + ' template', rows: Math.min(12, Math.max(2, Math.ceil(t.length / 60) + t.split('\n').length - 1)), set: (e) => this.setY(s.sel, (x) => { x.props[k] = kind(k) === 'number' && /^-?\d+(\.\d+)?$/.test(e.target.value) ? Number(e.target.value) : e.target.value; }), choose: () => this.openShow(s.sel, k), chooseLabel: 'Visual editor for ' + (PROP[k] || k), canChoose: !(s.show && s.show.k === s.sel && s.show.prop === k), fromEnt: () => upd({ pick: { prop: k }, q: '' }), remove: () => this.setY(s.sel, (x) => { delete x.props[k]; }) };
      }) : [],
      addingSet: s.adding === 'set', addingAct: s.adding === 'act', startSet: () => upd({ adding: s.adding === 'set' ? '' : 'set' }), startAct: () => upd({ adding: s.adding === 'act' ? '' : 'act', addWhen: '' }), addSetName: s.adding === 'set' ? 'Cancel' : 'Add a setting', addActName: s.adding === 'act' ? 'Cancel' : 'Add an action',
      addSets: ['text', 'val', 'text_color', 'bg_color', 'hidden', 'opacity', 'min', 'max', 'src'].filter((k) => can[k] !== false && !(b && k in b.props)).map((k) => ({ name: PROP[k] || k, add: () => upd({ adding: '', pick: { prop: k }, q: '' }) })),
      acts: b ? Object.keys(b.events).flatMap((w) => b.events[w].map((st, i) => {
        const key = w + i, data = st.data || {}, id = entOf(st), up = (f) => this.setY(s.sel, (x) => f(x.events[w][i], x)), errs = leaves(st, [], []).map((l) => (/\{[{%]/.test(String(l.v)) ? this.tplError(String(l.v), true) : '')).filter(Boolean);
        return { when: WHEN[w] || w, say: this.sayAct(st), isVol: this.volOk(j, st), editVol: () => this.openVol(s.sel), err: errs[0] ? 'This fails with a test value: ' + errs[0] : '', open: s.openRow === key, toggle: () => (s.openRow !== key && s.live && this.volOk(j, st) ? this.openVol(s.sel) : open(key)()), editName: s.openRow === key ? 'Done' : 'Edit', editLabel: (s.openRow === key ? 'Done with ' : 'Edit ') + (WHEN[w] || w).toLowerCase(),
          service: st.service || st.action || 'Not chosen yet', chooseService: () => upd({ pick: { w, i, svc: true }, q: '' }), needsEnt: 'entity_id' in data || !!id, ent: typeof id === 'string' ? id || 'Not chosen yet' : JSON.stringify(id), choose: () => upd({ pick: { w, i }, q: '' }),
          whens: ['down', 'up', 'long', 'changed'].map((x) => ({ name: WHEN[x], ...ring(x === w), pick: () => { if (x === w) return; this.setY(s.sel, (y) => { const [mv] = y.events[w].splice(i, 1); if (!y.events[w].length) delete y.events[w]; y.events[x] = (y.events[x] || []).concat([mv]); }); upd({ openRow: x + (b.events[x] ? b.events[x].length : 0) }); } })),
          fields: Object.keys(data).filter((k) => k !== 'entity_id' && typeof data[k] !== 'object').map((k) => ({ name: k, v: String(data[k]), set: (e) => up((y) => { y.data[k] = e.target.value; }), drop: () => up((y) => { delete y.data[k]; }) })),
          extraName: s.extraName, setExtra: (e) => upd({ extraName: e.target.value }), addExtra: () => { const k = s.extraName.trim(); if (!/^[a-z_][a-z0-9_]*$/i.test(k)) return this.say('A detail’s name can use letters, numbers and _, such as brightness.', true); up((y) => { y.data = { ...(y.data || {}), [k]: (y.data || {})[k] ?? '' }; }); upd({ extraName: '' }); },
          remove: () => { up((y, x) => { x.events[w].splice(i, 1); if (!x.events[w].length) delete x.events[w]; }); upd({ openRow: '' }); } };
      })) : [],
      addWhens: ['down', 'up', 'long', 'changed'].map((w) => ({ name: WHEN[w], ...ring(w === aw), pick: () => upd({ addWhen: w }) })),
      addWhats: [['Turn something on or off', { service: 'homeassistant.toggle', data: { entity_id: '' } }, {}], ['Run a script', { service: 'script.turn_on', data: { entity_id: '' } }, {}], ['Send a remote command', { service: 'remote.send_command', data: { entity_id: '', command: '' } }, {}]].concat(['slider', 'arc'].includes(j.obj) ? [['Set a volume', null]] : [], j.obj === 'slider' ? [['Set a light’s brightness', { service: 'light.turn_on', data: { entity_id: '', brightness: '{{ val }}' } }, {}]] : [], [['Something else', { service: '', data: { entity_id: '' } }, { svc: true, then: true }]]).map(([name, st, pick]) => ({ name, add: () => (st ? push({ [aw]: [st] }, pick) : this.openVol(s.sel)) }))
    };
  }
  // ---- checks ----
  issueKey(x) { return x.fit ? x.k + '|fit' : x.swap ? 'missing:' + x.swap : x.k + '|' + x.what.replace(/ \(line \d+[^)]*\)/, ''); }
  openIssues() { const off = new Set((this.state.plate && this.state.plate.ignored) || []); return this.issues().filter((x) => !off.has(this.issueKey(x))); }
  groupIssues(list) { const out = [], by = {}; list.forEach((x) => { if (!x.swap) return out.push(x); if (by[x.swap]) return by[x.swap].also.push(x.k); by[x.swap] = { ...x, also: [x.k] }; out.push(by[x.swap]); }); return out; }
  setIgnored(list) { this.busyDo(async () => { const p = await api('plates/' + this.state.plate.id, 'PATCH', { ignored: list }); this.setState({ plate: { ...this.state.plate, ignored: p.ignored } }); }); }
  yamlErrLines() {
    const s = this.state, out = {}; let at = s.H ? s.H.split('\n').length : 0;
    s.Y.forEach((b) => { const L = b.raw.split('\n'), mark = (key, msg) => { const n = L.findIndex((l) => new RegExp('^\\s*(?:- )?["\']?' + reEsc(key) + '["\']?:').test(l)); out[at + Math.max(0, n)] = msg; }; Object.keys(b.props).forEach((k) => { const e = this.tplError(String(b.props[k])); if (e) mark(k, e); }); Object.values(b.events).flat().forEach((st) => leaves(st, [], []).forEach((l) => { const e = this.tplError(String(l.v), true); if (e) mark(l.key, e); })); at += L.length + b.tail.length; });
    return out;
  }
  // ---- saving YAML to Home Assistant ----
  openYamlSave() { this.busyDo(async () => { await this.flush(); const c = await api('plates/' + this.state.plate.id + '/yaml_compare', 'POST', {}); this.setState({ view: 'yamlsave', cmp: c, saved: null, deployOpen: false }); }); }
  doYamlSave() { this.busyDo(async () => { await this.flush(); const id = this.state.plate.id, r = await api('plates/' + id + '/yaml_save', 'POST', { seen: this.state.cmp.seen }); this.load(await api('plates/' + id)); this.setState({ saved: r }); if (r.valid) { this.setState({ view: 'design' }); this.say(r.note); this.loadInfo().catch(() => {}); } }); }
  setLook(k, v) { store.set(k, v); this.setState({ [k]: v }); applyLook(this.state); }
  lookVals() {
    const s = this.state, c = s.cmp || {}, r = s.saved, ring = (x) => ({ on: x, ring: x ? '#ff8a3d' : 'var(--line)', bg: x ? 'var(--sel)' : 'var(--bg)' }), set = (k, list) => list.map(([v, name]) => ({ name, ...ring(s[k] === v), pick: () => this.setLook(k, v) }));
    return {
      viewOpen: s.viewOpen, toggleView: () => this.setState({ viewOpen: !s.viewOpen }), themes: set('theme', [['light', 'Light'], ['dark', 'Dark']]), sizes: set('size', [['compact', 'Compact'], ['comfortable', 'Comfortable']]), texts: set('text', [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]),
      viewYamlSave: s.view === 'yamlsave' && !!s.cmp && !!s.plate, cmpPath: c.path || '', cmpSame: !!c.same, cmpMoved: !!c.moved && !c.same && !r, cmpAsk: !c.same && !r, cmpLines: (c.diff || '').split('\n').filter((l) => l && !/^@@/.test(l)).slice(0, 600).map((l) => ({ t: l, bg: l[0] === '+' ? 'var(--add)' : l[0] === '-' ? 'var(--cut)' : 'transparent' })), doYamlSave: () => this.doYamlSave(), closeYamlSave: () => this.setState({ view: 'design', cmp: null, saved: null }),
      savedBad: !!r && r.valid === false, savedNote: r && !r.valid ? r.note : '', savedProblem: r ? r.problem || '' : '', putBack: () => this.busyDo(async () => { const x = await api('plates/' + s.plate.id + '/yaml_restore', 'POST', { backup: r.backup }); this.setState({ view: 'design', cmp: null, saved: null }); this.say(x.note); }),
      canYaml: !!(s.info && s.info.write) && !!s.plate && !!s.plate.yaml_path && s.Y.length > 0 && !s.yerr, openYamlSave: () => this.openYamlSave()
    };
  }
  // ---- suggested fixes for templates that fail ----
  suggest(t) {
    const notes = [], ARG = '\\((?:[^()]|\\([^()]*\\))*\\)', CALL = '(?:states|state_attr)' + ARG, edit = (re, to, note) => { const n = v.replace(re, to); if (n !== v) { v = n; notes.push(note); } };
    let v = t;
    edit(new RegExp('(?<!\\()(state_attr' + ARG + ')(\\s*\\|\\s*(?:count|length)\\b)', 'g'), "($1 or '')$2", 'counts nothing as empty text');
    edit(new RegExp('(states' + ARG + ')\\.split\\((\'[^\']*\'|"[^"]*")\\)\\[(\\d+)\\]', 'g'), (m, a, sep, n) => '(' + a + '.split(' + sep + ") + ['-'] * " + (Number(n) + 1) + ')[' + n + ']', 'shows - when a part is missing');
    edit(new RegExp('(?<!\\()(state_attr' + ARG + ')(\\s*[*/+-]\\s*\\d)', 'g'), '($1 or 0)$2', 'uses 0 when there’s no value');
    edit(new RegExp('(' + CALL + ')(\\s*\\|\\s*)round\\((\\s*\\d*\\s*)\\)', 'g'), '$1$2float(0) | round($3)', 'uses 0 when there’s no number');
    edit(/(?<!\d\s*)\|(\s*)(int|float)\b(?!\s*\()/g, '|$1$2(0)', 'uses 0 when there’s no number');
    edit(/(?<!\d\s*)\|(\s*)(int|float)\(\s*\)/g, '|$1$2(0)', 'uses 0 when there’s no number');
    return { v, notes: [...new Set(notes)] };
  }
  openFix(k, prop) {
    const b = this.yb(k); if (!b) return;
    const t = String(b.props[prop]), had = this.tplError(t);
    this.setState({ fix: { k, prop, was: t, had, busy: true }, openRow: 'p:' + prop, tab: 'actions' });
    this.busyDo(async () => {
      const s = this.suggest(t), out = { k, prop, was: t, had, notes: s.notes, gone: [] };
      if (s.v !== t) { const r = (await api('render', 'POST', { templates: [s.v] }))[s.v] || {}; if ('v' in r) { out.now = s.v; out.gives = r.v; } }
      const seen = {};
      for (const m of t.matchAll(/state_attr\(\s*(['"])([a-z_]+\.[a-z0-9_]+)\1\s*,\s*(['"])([^'"]+)\3/gi)) {
        const id = m[2].toLowerCase(), key = id + '|' + m[4]; if (seen[key] || !this.isThere(id)) continue; seen[key] = 1;
        const a = await api('attributes/' + id).catch(() => null);
        if (a && !a.attributes.includes(m[4])) out.gone.push({ id, attr: m[4], state: a.state, off: ['unavailable', 'unknown'].includes(a.state), have: a.attributes.filter((x) => !['friendly_name', 'icon', 'supported_features', 'restored', 'attribution', 'device_class'].includes(x)) });
      }
      this.setState({ fix: out });
    });
  }
  fixVals(sel) {
    const s = this.state, f = s.fix;
    if (!f || !sel || f.k !== s.sel) return { fixing: false };
    const use = (v) => { this.setY(f.k, (x) => { x.props[f.prop] = v; }); this.setState({ fix: null }); };
    return {
      fixing: true, fixBusy: !!f.busy, fixReady: !f.busy, fixTitle: 'Fix for ' + (PROP[f.prop] || f.prop).toLowerCase(), fixWas: f.was, fixNow: f.now || '', hasFix: !!f.now, noFix: !f.busy && !f.now,
      fixNote: f.now ? 'It ' + f.notes.join(', and ') + '. Tested in Home Assistant: it gives ' + (f.gives ? '“' + f.gives.slice(0, 60) + '”' : 'empty text') + '.' : '', noFixText: /[Ss]yntax|expected|unexpected|unknown tag|No filter|No test/.test(f.had || '') ? 'This looks like a typing mistake, such as a missing bracket, so it needs fixing by hand. Home Assistant says: ' + f.had : 'No safe automatic fix for this one. Home Assistant says: ' + f.had,
      fixGone: (f.gone || []).map((g) => ({ text: g.off ? g.id + ' is ' + g.state + ' right now, so its “' + g.attr + '” is missing. It may come back by itself.' : g.id + ' has no “' + g.attr + '” any more' + (g.have.length ? '. Use one of these instead?' : '.'), opts: g.off ? [] : g.have.slice(0, 24).map((a) => ({ name: a, pick: () => use((f.now || f.was).split("'" + g.attr + "'").join("'" + a + "'").split('"' + g.attr + '"').join('"' + a + '"')) })) })),
      useFix: () => use(f.now), closeFix: () => this.setState({ fix: null })
    };
  }
  // ---- choosing which states to show ----
  showKind(prop, obj) { return prop === 'hidden' || (prop === 'val' && ['btn', 'switch', 'checkbox'].includes(obj)) ? 'yes' : /color/.test(prop) ? 'colour' : ['val', 'opacity', 'min', 'max'].includes(prop) ? 'number' : 'text'; }
  readTpl(t) { // turn a template back into choices, or return null if it's too unusual to
    const S = '"((?:[^"\\\\]|\\\\.)*)"', Q = '["\']([^"\']+)["\']', E = '(?:states\\(' + Q + '\\)|state_attr\\(' + Q + ', ?' + Q + '\\) \\| string)', at = (m, i) => ({ id: m[i] || m[i + 1], src: m[i + 2] || '' }), json = (x) => { try { return JSON.parse(x); } catch (e) { return null; } };
    let m; t = String(t).trim();
    if (m = new RegExp('^\\{\\{ (\\{.*\\})\\.get\\(' + E + ', (?:' + S + '|' + E + ')\\) \\}\\}$').exec(t)) { const map = json(m[1]); return map && { ...at(m, 2), how: 'pick', rows: Object.keys(map).map((s) => ({ s, v: SHOWN(map[s]) })), other: m[5] === undefined ? 'same' : m[5] ? 'text' : 'none', otherV: m[5] || '' }; }
    if (m = new RegExp('^\\{\\{ ([01]) if ' + E + ' in (\\[.*\\]) else ([01]) \\}\\}$').exec(t)) { const l = json(m[5]); return l && m[1] !== m[6] && { ...at(m, 2), how: 'pick', yes: m[1], rows: l.map((s) => ({ s, v: '' })) }; }
    if (m = new RegExp('^\\{\\{ ([01]) if is_state\\(' + Q + ', ?' + Q + '\\) else ([01]) \\}\\}$').exec(t)) return m[1] !== m[4] && { id: m[2], src: '', how: 'pick', yes: m[1], rows: [{ s: m[3], v: '' }] };
    if (m = new RegExp('^\\{\\{ ' + S + ' if is_state\\(' + Q + ', ?' + Q + '\\) else ' + S + '(?: \\| e)? \\}\\}$').exec(t)) return { id: m[2], src: '', how: 'pick', rows: [{ s: m[3], v: m[1] }], other: m[4] ? 'text' : 'none', otherV: m[4] };
    if (m = new RegExp('^\\{% if is_state\\(' + Q + ', ?' + Q + '\\) -?%\\} ([#\\w]+) \\{% else %\\} ([#\\w]+) \\{% endif -?%\\}$').exec(t)) return { id: m[1], src: '', how: 'pick', rows: [{ s: m[2], v: m[3] }], other: 'text', otherV: m[4] };
    if (m = new RegExp('^\\{% set v = (?:states\\(' + Q + '\\)|state_attr\\(' + Q + ', ?' + Q + '\\)) %\\}\\{\\{ (?:' + S + ' ~ )?(.+?)(?: ~ ' + S + ')? if v not in \\[none, "unavailable", "unknown"\\] else ' + S + ' \\}\\}$').exec(t)) {
      const f = this.readFmt(m[5]); return f && { ...at(m, 1), how: 'as', ...f, before: m[4] || '', after: m[6] || '', none: m[7] || '' };
    }
    if (m = new RegExp('^\\{\\{ states\\(' + Q + '\\)(?: ?\\| ?(?:round|int|float)(?:\\([^)]*\\))?)* \\}\\}$').exec(t)) return { id: m[1], src: '', how: 'as', ...this.oldFmt(t) };
    if (m = new RegExp('^\\{\\{ (?:"" if )?state_attr\\(' + Q + ', ?' + Q + '\\)(?: ?\\| ?(?:round|int|float)(?:\\([^)]*\\))?| is none else state_attr\\([^)]*\\)| if state_attr\\([^)]*\\) != None else 0)* \\}\\}$').exec(t)) return { id: m[1], src: m[2], how: 'as', ...this.oldFmt(t) };
    return null;
  }
  oldFmt(t) { const m = /\| ?round\((\d)/.exec(t); return m ? { fmt: 'number', mul: '1', add: '0', dec: m[1] } : /\| ?(round|int)\b/.test(t) ? { fmt: 'number', mul: '1', add: '0', dec: '0' } : { fmt: 'plain' }; }
  fmtExpr(x) {
    return { plain: 'v', words: 'v | string | replace("_", " ") | capitalize', clock: '"%d:%02d" | format(v | int(0) // 60, v | int(0) % 60)', time: 'as_timestamp(v, 0) | timestamp_custom("%H:%M")', date: 'as_timestamp(v, 0) | timestamp_custom("%-d %b")' }[x.fmt]
      || '(v | float(0)' + (x.mul === '1' ? '' : ' * ' + x.mul) + (+x.add ? (+x.add < 0 ? ' - ' : ' + ') + Math.abs(+x.add) : '') + ')' + (x.dec === '0' ? ' | round | int' : ' | round(' + x.dec + ')');
  }
  readFmt(e) {
    const f = ['plain', 'words', 'clock', 'time', 'date'].find((n) => this.fmtExpr({ fmt: n }) === e); if (f) return { fmt: f };
    const m = /^\(v \| float\(0\)(?: \* (-?[\d.]+(?: \/ \d+)?))?(?: ([+-]) ([\d.]+))?\) \| round(?:\((\d)\)| \| int)$/.exec(e);
    return m && { fmt: 'number', mul: m[1] || '1', add: (m[2] === '-' ? '-' : '') + (m[3] || '0'), dec: m[4] || '0' };
  }
  // What a value would look like, worked out here so it can be shown straight away.
  tryFmt(x, now) {
    if (now === '' || OFFLINE.includes(now)) return x.kind === 'number' ? '0' : TYPED(x.none);
    let v = now; const n = isNum(now) ? +now : 0;
    if (x.fmt === 'number') { const d = Math.min(3, +x.dec || 0); v = String(+(n * times(x.mul) + (+x.add || 0)).toFixed(d)); if (d && !v.includes('.')) v += '.0'; }
    else if (x.kind === 'number') return String(Math.trunc(n));
    else if (x.fmt === 'words') { v = String(now).replace(/_/g, ' '); v = v.charAt(0).toUpperCase() + v.slice(1).toLowerCase(); }
    else if (x.fmt === 'clock') v = Math.floor(Math.trunc(n) / 60) + ':' + String(Math.trunc(n) % 60).padStart(2, '0');
    else if (x.fmt === 'time' || x.fmt === 'date') { const d = new Date(now); if (!isNaN(d)) v = x.fmt === 'time' ? d.toTimeString().slice(0, 5) : d.getDate() + ' ' + d.toLocaleString('en', { month: 'short' }); }
    return x.kind === 'number' ? v : TYPED(x.before) + v + TYPED(x.after);
  }
  pctOf(src, now) { return src === 'brightness' ? '100 / 255' : /(^|_)(volume_level|volume)$/.test(src) || !isNum(now) || (+now >= 0 && +now <= 1) ? '100' : '1'; }
  // A sensible starting format for a value, going by its name and what it holds now.
  propose(kind, src, info) {
    const now = src ? String(info.attributes[src] ?? '') : info.state, base = { fmt: 'plain', mul: '1', add: '0', dec: '0', after: '' }, text = kind === 'text';
    if (src === 'volume_level' || (text && src === 'brightness') || (isNum(now) && now.includes('.') && +now > 0 && +now < 1 && /level|percent|progress|position|ratio/.test(src))) return { ...base, fmt: 'number', mul: this.pctOf(src, now), after: text ? '%' : '' };
    if (!text) return base;
    if (/(^|_)(duration|position)$/.test(src) && src !== 'current_position') return { ...base, fmt: 'clock' };
    if (/percentage$|battery_level$|^current_position$/.test(src)) return { ...base, fmt: 'number', after: '%' };
    if (isNum(now) && now.includes('.')) return { ...base, fmt: 'number', dec: '1' };
    if (isWhen(now)) return { ...base, fmt: now.length > 10 ? 'time' : 'date' };
    return base;
  }
  openShow(k, prop, id, fresh) {
    const b = this.yb(k), o = parse(this.state.L).byKey[k]; if (!o) return;
    const t = b && prop in b.props ? String(b.props[prop]) : '', kind = this.showKind(prop, o.j.obj), read = this.readTpl(fresh ? this.makeTpl(prop, id, o.j.obj) : t), was = fresh ? null : read;
    id = (id || (was && was.id) || (this.entsIn(t).filter((x) => !/^(script|rest_command)\./.test(x))[0]) || '').toLowerCase();
    if (!id) return this.setState({ pick: { prop }, q: '' });
    if (was && kind === 'yes' && was.yes && was.yes !== (prop === 'hidden' ? '0' : '1')) was.rows = []; // written the other way round, so start clean
    const show = { k, prop, kind, id, src: read ? read.src : '', how: kind === 'yes' ? 'pick' : 'as', rows: [], other: kind === 'text' ? 'none' : 'text', otherV: kind === 'colour' ? (prop === 'bg_color' ? 'Gray' : 'White') : kind === 'number' ? '0' : '', extra: '', fmt: 'plain', mul: '1', add: '0', dec: '0', before: '', after: '', none: '', srcOpen: !!fresh, custom: !fresh && !was && !!t, ...(was || {}), busy: true };
    if (kind === 'yes' || kind === 'colour') show.how = 'pick';
    if (kind !== 'text' && show.other !== 'text') show.other = 'text';
    show.id = id; this.setState({ show, vol: null, fix: null, pick: null, q: '', adding: '', tab: 'actions', openRow: '' });
    setTimeout(() => { const x = document.querySelector('section[aria-label="Choose what to show"]'); if (x) x.scrollIntoView({ block: 'nearest' }); }, 60);
    api('states/' + id).then((info) => this.setState((s) => {
      if (!s.show || s.show.k !== k || s.show.prop !== prop || s.show.id !== id) return {};
      const x = { ...s.show, busy: false, info };
      if (!was || (kind === 'text' && was.how === 'pick')) { const near = this.nearAttr(x, info); if (near) x.near = near; }
      if (!was) { // start from what's likely to be wanted
        const real = info.states.filter((v) => !OFFLINE.includes(v)), named = info.known && real.length > 1 && real.length <= 8;
        if (x.how === 'as') Object.assign(x, this.propose(kind, x.src, info));
        if (kind === 'yes') x.rows = real.filter((v) => YES.includes(v)).slice(0, 1).map((v) => ({ s: v, v: '' }));
        else if (kind === 'colour') x.rows = (real.filter((v) => YES.includes(v)).slice(0, 1).concat(info.state).slice(0, 1)).map((v) => ({ s: v, v: prop === 'bg_color' ? 'Green' : 'Orange' }));
        else if (kind === 'text' && named) { x.how = 'pick'; x.rows = real.map((v) => ({ s: v, v: SAY(v, info.device_class) })); }
      }
      return { show: x };
    })).catch((e) => { this.setState((s) => (s.show ? { show: { ...s.show, busy: false, info: { state: '', states: [], attributes: {}, known: false } } } : {})); this.fail(e); });
  }
  // A name typed as a state that's really one of the entity's other values.
  nearAttr(x, info, name) {
    if (x.src) return null;
    const flat = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, ''), have = [...new Set(Object.keys(info.attributes).concat(USUAL[x.id.split('.')[0]] || []))].filter((a) => !HIDE.includes(a)), rows = name ? [{ s: name, v: '' }] : x.rows;
    for (const r of rows) { const a = !info.states.slice(0, -2).includes(r.s) || r.s === info.state ? have.find((y) => flat(y) === flat(r.s)) : null; if (a && r.s !== info.state) return { attr: a, typed: r.s, v: r.v }; }
    return null;
  }
  showTpl(x) {
    const id = x.id, raw = x.src ? 'state_attr("' + id + '", ' + LIT(x.src) + ')' : 'states("' + id + '")', E = x.src ? raw + ' | string' : raw;
    if (x.how === 'as') {
      const bare = !x.before && !x.after && !x.none;
      if (x.kind === 'number') return x.fmt !== 'number' ? '{{ ' + raw + ' | int(0) }}' : '{% set v = ' + raw + ' %}{{ ' + this.fmtExpr(x) + ' if v not in [none, "unavailable", "unknown"] else "0" }}';
      if (x.fmt === 'plain' && bare) return x.src ? '{{ "" if ' + raw + ' is none else ' + raw + ' }}' : "{{ states('" + id + "') }}";
      return '{% set v = ' + raw + ' %}{{ ' + (x.before ? LIT(TYPED(x.before)) + ' ~ ' : '') + this.fmtExpr(x) + (x.after ? ' ~ ' + LIT(TYPED(x.after)) : '') + ' if v not in [none, "unavailable", "unknown"] else ' + LIT(TYPED(x.none)) + ' }}';
    }
    if (x.kind === 'yes') { const on = x.prop === 'hidden' ? '0' : '1'; return '{{ ' + on + ' if ' + E + ' in [' + x.rows.map((r) => LIT(r.s)).join(', ') + '] else ' + (1 - on) + ' }}'; }
    return '{{ {' + x.rows.map((r) => LIT(r.s) + ': ' + LIT(TYPED(r.v))).join(', ') + '}.get(' + E + ', ' + (x.other === 'same' ? E : x.other === 'none' ? '""' : LIT(TYPED(x.otherV))) + ') }}';
  }
  showVals(sel) {
    const s = this.state, x = s.show;
    if (!x || !sel || x.k !== s.sel) return { showing: false };
    const up = (y) => this.setState((t) => ({ show: { ...t.show, ...y } })), ring = (on) => ({ on, ring: on ? '#ff8a3d' : 'var(--line)', bg: on ? 'var(--sel)' : 'var(--bg)' }), info = x.info || { state: '', states: [], attributes: {} }, A = info.attributes, now = x.src ? String(A[x.src] ?? '') : info.state;
    const row = (i, y) => up({ rows: x.rows.map((r, n) => (n === i ? { ...r, ...y } : r)) }), chosen = x.rows.map((r) => r.s), all = [...new Set((x.src ? [now].filter(Boolean) : info.states).concat(chosen))], pick = x.how === 'pick', yes = x.kind === 'yes';
    const toggle = (v) => up({ rows: chosen.includes(v) ? x.rows.filter((r) => r.s !== v) : x.rows.concat([{ s: v, v: yes ? '' : x.kind === 'colour' ? 'Orange' : x.kind === 'number' ? '1' : SAY(v, info.device_class) }]) });
    const hit = x.rows.find((r) => r.s === now), gives = !pick ? this.tryFmt(x, now) || 'nothing' : yes ? (hit ? (x.prop === 'hidden' ? 'shown' : 'on') : x.prop === 'hidden' ? 'hidden' : 'off') : (hit ? hit.v : x.other === 'same' ? now : x.other === 'none' ? '' : x.otherV) || 'nothing';
    const badNum = x.kind === 'number' && pick && x.rows.map((r) => r.v).concat(x.otherV).some((v) => !/^-?\d+(\.\d+)?$/.test(v.trim())), offline = OFFLINE.includes(info.state), what = (PROP[x.prop] || x.prop).toLowerCase(), used = Object.keys(A).concat((USUAL[x.id.split('.')[0]] || []).filter((a) => !(a in A))).filter((a) => !HIDE.includes(a)).sort(), text = x.kind === 'text';
    const badCalc = !pick && x.fmt === 'number' && (!TIMES.test(x.mul) || !isNum(x.add) || !/^[0-3]$/.test(x.dec)), blank = now === '' || offline, numeric = isNum(now) || blank;
    const pctMul = this.pctOf(x.src, now), isPct = x.fmt === 'number' && x.mul === pctMul && x.dec === '0' && !+x.add && (!text || x.after === '%'), F = (y) => ({ mul: '1', add: '0', dec: '0', after: x.after === '%' ? '' : x.after, ...y });
    const fmts = [['As it is', F({ fmt: 'plain' }), x.fmt === 'plain']].concat(numeric ? [['Percentage', F({ fmt: 'number', mul: pctMul, after: text ? '%' : '' }), isPct], ['Number', F({ fmt: 'number', dec: text ? '1' : '0' }), x.fmt === 'number' && !isPct]] : [], numeric && text ? [['Minutes and seconds', F({ fmt: 'clock' }), x.fmt === 'clock']] : [], !isNum(now) && text && !isWhen(now) ? [['Tidy the words', F({ fmt: 'words' }), x.fmt === 'words']] : [], text && (isWhen(now) || blank) ? [['Time', F({ fmt: 'time' }), x.fmt === 'time'], ['Date', F({ fmt: 'date' }), x.fmt === 'date']] : []);
    const move = (a, was) => { const sym = /^\s*(\\u[ef][0-9a-f]{3}|[\uE000-\uF8FF])/i.exec(was || ''); up({ src: a, rows: [], near: null, extra: '', srcOpen: false, how: yes || x.kind === 'colour' ? 'pick' : 'as', ...this.propose(x.kind, a, info), ...(sym ? { before: sym[1] + ' ' } : {}) }); };
    return {
      showing: true, showBusy: x.busy, showReady: !x.busy, showTitle: (PROP[x.prop] || x.prop) + ' from ' + this.entName(x.id), showNow: now ? 'Right now it’s “' + now + '”, so this gives: ' + gives.slice(0, 80) : 'It has no value right now' + (x.src ? ', perhaps because it’s off.' : '.'), showCustom: x.custom,
      showSrcs: used.length ? [['', 'Its state']].concat(used.map((a) => [a, nice(a.replace(/_/g, '-'))])).map(([v, name]) => ({ name, val: v ? String(A[v] ?? '').slice(0, 24) || 'none now' : info.state, ...ring(x.src === v), pick: () => x.src !== v && (v ? move(v) : up({ src: '', rows: [], srcOpen: false, ...this.propose(x.kind, '', info) })) })) : [], showSrcsOn: used.length > 0, srcOpen: !!x.srcOpen, srcNow: x.src ? nice(x.src.replace(/_/g, '-')) : 'Its state', toggleSrc: () => up({ srcOpen: !x.srcOpen }), srcBtn: x.srcOpen ? 'Done' : 'Change',
      showHows: yes || x.kind === 'colour' ? [] : [['as', 'Show the value'], ['pick', x.kind === 'number' ? 'Choose a number for each state' : 'Choose which states to show']].map(([v, name]) => ({ name, ...ring(x.how === v), pick: () => up({ how: v }) })),
      showPick: pick, showAsk: x.prop === 'hidden' ? 'Show it when it’s' : yes ? 'Turn it on when it’s' : 'States', showStates: all.map((v) => ({ name: v, off: OFFLINE.includes(v), tick: chosen.includes(v) ? '✓ ' : '', now: v === now ? 'now' : '', isNow: v === now, ...ring(chosen.includes(v)), pick: () => toggle(v) })),
      stateNew: x.extra, setStateNew: (e) => up({ extra: e.target.value }), addStateNew: () => { const v = x.extra.trim(), near = v && this.nearAttr(x, info, v); if (near) { move(near.attr); return this.say('“' + v + '” is a value, not a state, so that’s now what it uses.'); } if (v && !chosen.includes(v)) toggle(v); up({ extra: '' }); },
      showRowsOn: pick && !yes && x.rows.length > 0, showRows: yes ? [] : x.rows.map((r, i) => ({ s: r.s, v: r.v, label: 'Show for ' + r.s, isText: x.kind === 'text' && x.prop !== 'src', isCol: x.kind === 'colour', hex: hex(r.v), pickLabel: 'Pick colour for ' + r.s, symLabel: 'Symbol for ' + r.s, set: (e) => row(i, { v: e.target.value }), symbols: () => this.setState({ sym: 'show:' + i, iq: '' }), drop: () => up({ rows: x.rows.filter((_, n) => n !== i) }), dropLabel: 'Remove ' + r.s })),
      showOther: pick && !yes, showOthers: x.kind === 'text' ? [['none', 'Nothing'], ['same', 'The state itself'], ['text', 'This text']].map(([v, name]) => ({ name, ...ring(x.other === v), pick: () => up({ other: v }) })) : [], showOtherV: x.other === 'text', otherV: x.otherV, otherCol: x.kind === 'colour', otherHex: hex(x.otherV), setOther: (e) => up({ otherV: e.target.value }),
      showNear: x.near ? '“' + x.near.typed + '” isn’t a state. It’s one of the values ' + this.entName(x.id) + ' reports, so nothing would ever show.' : '', nearName: x.near ? 'Use its ' + x.near.attr.replace(/_/g, ' ') : '', useNear: () => move(x.near.attr, x.near.v),
      showAs: !pick, fmts: fmts.map(([name, y, on]) => ({ name, val: blank ? '' : this.tryFmt({ ...x, ...y }, now).replace(/[\uE000-\uF8FF]\s?/g, '').slice(0, 24), ...ring(on), pick: () => up(y) })), calc: x.fmt === 'number', calcs: [['mul', 'Multiply by'], ['add', 'Then add'], ['dec', 'Decimal places']].map(([n, name]) => ({ name, v: x[n], set: (e) => up({ [n]: e.target.value }) })), wraps: text && x.prop !== 'src' ? [['before', 'Text before'], ['after', 'Text after'], ['none', 'If there’s no value']].map(([n, name]) => ({ name, v: x[n], ph: n === 'after' ? A.unit_of_measurement || '' : n === 'none' ? 'Shows nothing' : '', isText: n !== 'none', symLabel: 'Symbol for ' + name.toLowerCase(), symbols: () => this.setState({ sym: 'show:' + n, iq: '' }), set: (e) => up({ [n]: e.target.value }) })) : [],
      showStop: badCalc ? 'Multiply by and Then add need numbers. Decimal places can be 0 to 3.' : pick && !x.rows.length ? 'Choose at least one state.' : badNum ? 'Each one needs a number.' : '', showFade: badCalc || (pick && !x.rows.length) || badNum ? 0.5 : 1, showBlocked: x.busy || badCalc || (pick && !x.rows.length) || badNum, showOffline: offline && !x.busy ? this.entName(x.id) + ' is ' + info.state + ' right now, so some choices may be missing.' : '',
      useShow: () => { const v = this.showTpl(x); this.setY(x.k, (y) => { y.props[x.prop] = v; }); this.setState({ show: null }); }, showHasCode: !!(this.yb(x.k) && x.prop in this.yb(x.k).props), showCode: () => this.setState({ show: null, openRow: 'p:' + x.prop }), closeShow: () => this.setState({ show: null }), showOtherEnt: () => this.setState({ show: null, pick: { prop: x.prop }, q: '' }), showWhat: what
    };
  }
  // ---- the plate's own entities, on the Plate page ----
  async loadCtl() {
    const p = this.state.plate; if (!p || !this.state.live) return;
    const mine = (this.ctlRun = (this.ctlRun || 0) + 1), done = (x) => { if (mine === this.ctlRun && this.state.plate && this.state.plate.id === p.id) this.setState(x); };
    try { const ctl = await api('plates/' + p.id + '/controls'); done({ ctl, ctlErr: '' }); } catch (e) { done({ ctl: null, ctlErr: e.message }); }
  }
  async setCtl(what, value) {
    const id = this.state.plate.id; this.ctlRun = (this.ctlRun || 0) + 1; this.ctlHold = Date.now();
    try { await api('plates/' + id + '/control', 'POST', { what, value }); } catch (e) { this.fail(e); }
    clearTimeout(this.ctlTimer); this.ctlTimer = setTimeout(() => { this.setState({ dim: null }); this.loadCtl(); }, 900);
  }
  ctlVals() {
    const s = this.state, c = s.ctl || {}, b = c.backlight, p = c.page, r = c.restart, no = !(s.info && s.info.deploy), P = parse(s.L), ring = (on) => ({ on, ring: on ? '#ff8a3d' : 'var(--line)', bg: on ? 'var(--sel)' : 'var(--bg)' });
    const gone = (x) => x && x.state === 'unavailable', off = [b, p].some(gone), pct = b && typeof b.brightness === 'number' ? Math.max(1, Math.round(b.brightness / 2.55)) : null, dim = s.dim ?? pct, cur = p ? Math.round(+p.state) : 0;
    const nos = [...new Set(P.objs.map((o) => o.page).concat(Object.keys(P.names).map(Number), cur || []))].filter((x) => x > 0 && x <= 12).sort((x, y) => x - y);
    return {
      hasLight: !!b, hasPageNo: !!p, hasRestart: !!r, ctlLocked: no, ctlWait: s.live && !s.ctl && !s.ctlErr,
      ctlNote: !s.live ? 'Home Assistant isn’t connected, so the backlight, page and restart controls aren’t available.' : s.ctlErr ? 'Couldn’t get the plate’s controls. ' + s.ctlErr : s.ctl && !b && !p && !r ? 'No backlight, page or restart controls were found. The MQTT name above has to match this plate’s name in the openHASP integration.' : off ? 'The plate is offline in Home Assistant.' : no && (b || p || r) ? 'To change these, turn on “Allow changes to plates” in the app’s Configuration tab.' : '',
      lightState: !b ? '' : gone(b) ? 'Offline' : b.state === 'on' ? 'On' + (dim ? ', ' + dim + '%' : '') : b.state === 'off' ? 'Off' : 'Not known yet', lightOns: [['On', true], ['Off', false]].map(([name, v]) => ({ name, ...ring(!!b && b.state === (v ? 'on' : 'off')), pick: () => { this.setState({ ctl: { ...c, backlight: { ...b, state: v ? 'on' : 'off' } } }); this.setCtl('backlight', v); } })), lightLocked: no || gone(b),
      dim: dim ?? 100, dimText: (dim ?? 100) + '%', setDim: (e) => { const v = +e.target.value; this.ctlHold = Date.now(); clearTimeout(this.ctlTimer); this.setState({ dim: v }); clearTimeout(this.dimTimer); this.dimTimer = setTimeout(() => this.setCtl('brightness', v), 300); },
      pageNow: !p ? '' : gone(p) ? 'Offline' : cur ? cur + (P.names[cur] ? ', ' + P.names[cur] : '') : 'Not known yet', pageLocked: no || gone(p), pageGo: nos.map((n) => ({ name: n + (P.names[n] ? ' ' + P.names[n] : ''), ...ring(n === cur), pick: () => { this.setState({ ctl: { ...c, page: { ...p, state: String(n) } } }); this.setCtl('page', n); } })),
      restartLocked: no || gone(r), restartName: s.sureR ? 'Tap again to restart' : 'Restart plate', restart: () => { if (!s.sureR) { clearTimeout(this.sureTimer); this.sureTimer = setTimeout(() => this.setState({ sureR: false }), 5000); return this.setState({ sureR: true }); } this.setState({ sureR: false }); this.setCtl('restart').then(() => { if (!this.state.bad) this.say('Restart sent. The plate will be back shortly.'); }); }
    };
  }
  // ---- does the text fit its box, as the plate would draw it? ----
  textFit(o) {
    const j = o.j; if (!['label', 'btn'].includes(j.obj) || !(+j.w > 0)) return null;
    const b = this.yb(o.k), g = (f) => { const v = b && b.props[f] !== undefined ? this.ev(b, f) : null; return v === null || v === '' ? j[f] : v; };
    if (/^(expand|break|dots|scroll|loop)$/i.test(String(g('mode') || ''))) return null;
    const fs = fontOf(g('text_font')), text = j.template === '%H:%M' ? '00:00' : String(g('text') ?? '').replace(/#[0-9a-f]{6} ([^#]*)#/gi, '$1');
    const c = (this.pen = this.pen || document.createElement('canvas').getContext('2d')); c.font = "100px 'Roboto Condensed'";
    const wide = Math.max(...text.split('\n').map((l) => { const n = (l.match(/[\uE000-\uF8FF]/g) || []).length; return (n + c.measureText(l.replace(/[\uE000-\uF8FF]/g, '')).width / 100) * fs; }));
    return { need: Math.ceil(wide), box: +j.w, fs, text };
  }
  fitSize(f) { const n = Math.floor(f.fs * f.box / f.need); return Math.min(W, H) >= 480 ? n : [32, 24, 16, 12].find((x) => x <= n) || 0; }
  // ---- text alignment, on the Look tab ----
  alignOf(j) { const n = ['left', 'center', 'right'].indexOf(j.align); return n >= 0 ? n : j.align === undefined || !(+j.align >= 0 && +j.align <= 2) ? (j.obj === 'btn' ? 1 : 0) : +j.align; }
  alignVals(sel) {
    const j = sel ? sel.j : {}; if (!['label', 'btn'].includes(j.obj)) return { hasAlign: false, aligns: [] };
    const now = this.alignOf(j), loose = j.obj === 'btn' && !j.mode && now !== 1;
    return { hasAlign: true, aligns: ['Left', 'Centre', 'Right'].map((name, n) => { const on = n === now && !loose; return { name, on, ring: on ? '#ff8a3d' : 'var(--line)', bg: on ? 'var(--sel)' : 'var(--bg)', pick: () => this.setObj(sel.k, (o) => {
      o.align = n; if (o.obj !== 'btn') return;
      // A button's text is only as wide as its words, so left and right need it to fill the button. This has to come after the size.
      if (n === 1) { if (o.mode === 'break') delete o.mode; } else if (!o.mode || o.mode === 'expand') { delete o.mode; o.mode = 'break'; }
    }) }; }) };
  }
  // ---- a slider that sets a volume, with a limit ----
  volStep(b) { for (const w of ['changed', 'up', 'down', 'release', 'long']) for (const st of (b && b.events[w]) || []) if ((st.service || st.action) === 'media_player.volume_set') return { w, st }; return null; }
  openVol(k, id) {
    const o = parse(this.state.L).byKey[k]; if (!o) return;
    const b = this.yb(k), had = this.volStep(b), lim = +this.lim(o, b, 'max', 100), low = +this.lim(o, b, 'min', 0) || 0, was = had ? entOf(had.st) : '';
    id = (id || (typeof was === 'string' ? was : '') || '').toLowerCase();
    if (!id) return this.setState({ pick: { vol: true }, q: '', adding: '' });
    const keep = this.state.vol && this.state.vol.k === k ? this.state.vol : null;
    const vol = { k, id, max: String(keep ? keep.max : had || (lim > 0 && lim < 100) ? lim : 50), min: String(keep ? keep.min : had ? low : 0), when: keep ? keep.when : had && b.events.changed && b.events.changed.some((s) => (s.service || s.action) === 'media_player.volume_set') ? 'drag' : 'release', had: !!had, busy: true };
    this.setState({ vol, show: null, fix: null, pick: null, q: '', adding: '', tab: 'actions', openRow: '' });
    setTimeout(() => { const x = document.querySelector('section[aria-label="Volume slider"]'); if (x) x.scrollIntoView({ block: 'nearest' }); }, 60);
    const set = (y) => this.setState((s) => (s.vol && s.vol.k === k && s.vol.id === id ? { vol: { ...s.vol, busy: false, ...y } } : {}));
    api('states/' + id).then((info) => set({ info })).catch((e) => { set({}); this.fail(e); });
  }
  saveVol(x) {
    const max = +x.max, min = +x.min, tpl = '{{ (' + (min ? '[[val | int(0), ' + min + '] | max, ' : '[val | int(0), ') + max + '] | min) / 100 }}', step = () => ({ service: 'media_player.volume_set', data: { entity_id: x.id, volume_level: tpl } });
    this.setObj(x.k, (j) => { j.min = min; j.max = max; });
    this.setY(x.k, (b) => {
      b.props.val = this.showTpl({ id: x.id, src: 'volume_level', kind: 'number', how: 'as', fmt: 'number', mul: '100', add: '0', dec: '0' });
      if ('min' in b.props) b.props.min = min; if ('max' in b.props) b.props.max = max;
      Object.keys(b.events).forEach((w) => { b.events[w] = b.events[w].filter((s) => (s.service || s.action) !== 'media_player.volume_set'); if (!b.events[w].length) delete b.events[w]; });
      (x.when === 'drag' ? ['changed', 'up'] : ['up']).forEach((w) => { b.events[w] = [step()].concat(b.events[w] || []); });
    });
    this.setState((s) => ({ vol: null, past: s.past.slice(0, -1) })); // one Undo for both files
  }
  volVals(sel) {
    const s = this.state, x = s.vol;
    if (!x || !sel || x.k !== s.sel) return { volOpen: false };
    const up = (y) => this.setState((t) => ({ vol: { ...t.vol, ...y } })), A = (x.info && x.info.attributes) || {}, whole = (v) => /^\d{1,3}$/.test(v.trim()), bad = !whole(x.max) || !whole(x.min) || +x.max < 1 || +x.max > 100 || +x.min >= +x.max, now = isNum(A.volume_level) ? Math.round(A.volume_level * 100) : null, can = !isNum(A.supported_features) || (+A.supported_features & 4) > 0;
    const others = Object.values((this.yb(x.k) || { events: {} }).events).flat().filter((t) => (t.service || t.action) !== 'media_player.volume_set').length;
    return {
      volOpen: true, volTitle: 'Volume of ' + this.entName(x.id), volBusy: x.busy, volReady: !x.busy, volMax: x.max, setVolMax: (e) => up({ max: e.target.value }), volMin: x.min, setVolMin: (e) => up({ min: e.target.value }),
      volWhens: [['release', 'When you let go'], ['drag', 'While you drag']].map(([v, name]) => ({ name, on: x.when === v, ring: x.when === v ? '#ff8a3d' : 'var(--line)', bg: x.when === v ? 'var(--sel)' : 'var(--bg)', pick: () => up({ when: v }) })),
      volHint: x.when === 'drag' ? 'You hear it change as you move, but it sends a lot of commands, and some speakers lag behind.' : 'It sends one command when you lift your finger.',
      volNow: bad ? '' : (now === null ? 'Its volume isn’t known right now, perhaps because it’s off.' : now > +x.max ? 'It’s at ' + now + '% now, which is above this limit. The slider will show full, and moving it brings the volume down.' : 'It’s at ' + now + '% now.') + ' The far end of the slider will be ' + +x.max + '%, and halfway is ' + Math.round((+x.max + +x.min) / 2) + '%.',
      volCannot: can ? '' : this.entName(x.id) + ' doesn’t say it can jump to a set volume, so this may not work with it.', volStop: bad ? 'Use whole numbers from 0 to 100, with the loudest above the quietest.' : '', volBlocked: bad || x.busy, volFade: bad ? 0.5 : 1, volOthers: others ? 'The other actions on this object stay as they are.' : '',
      useVol: () => this.saveVol(x), closeVol: () => this.setState({ vol: null }), volOther: () => this.setState({ pick: { vol: true }, q: '' })
    };
  }
  volOk(j, st) { return ['slider', 'arc'].includes(j.obj) && (st.service || st.action) === 'media_player.volume_set' && typeof entOf(st) === 'string'; }
  setObj(k, f, quiet) { this.push((s) => { const o = parse(s.L).byKey[k]; if (!o) return {}; const j = { ...o.j }; f(j); const L = s.L.slice(); L[o.i] = ser(j); return { L }; }, quiet); }
  setY(k, f) { this.push((s) => { let Y = s.Y.slice(), i = Y.findIndex((b) => b.obj === k); if (i < 0) { Y.push({ obj: k, note: '', title: '', ind: Y.length ? Y[0].ind : 4, raw: '', tail: [], props: {}, events: {} }); i = Y.length - 1; } const b = JSON.parse(JSON.stringify(Y[i])); f(b); b.raw = Y[i].raw ? patchRaw(Y[i], b) : gen(b); Y[i] = b; if (!Object.keys(b.props).length && !Object.keys(b.events).length) Y.splice(i, 1); return { Y, H: s.H || (this.nodeKey() + ':\n  objects:') }; }); }
  yb(k) { return this.state.Y.find((b) => b.obj === k); }
  select(k) {
    this.setState({ sel: k, pick: null, q: '', draft: null, sym: false, openRow: '', adding: '', fix: null, show: null, vol: null });
    setTimeout(() => { // bring it into view in the object list
      const x = document.querySelector('[data-item="' + k + '"]'), b = x && x.closest('section');
      if (!b || b.scrollHeight <= b.clientHeight + 4) return;
      const p = x.getBoundingClientRect(), q = b.getBoundingClientRect();
      if (p.top < q.top || p.bottom > q.bottom) b.scrollTop += p.top - q.top - q.height / 3;
    }, 0);
  }
  goPage(n) { const list = document.querySelector('section[aria-label="Objects"]'); if (list && n !== this.state.page) list.scrollTop = 0; const o = parse(this.state.L).objs.find((x) => x.page === n && !x.hid); this.setState({ page: n, sel: o ? o.k : '', pick: null, draft: null, find: '' }); }
  jump(k, tab) { this.setState({ openRow: '', adding: '' }); const o = parse(this.state.L).byKey[k]; this.setState({ view: 'design', mode: 'edit', page: o.page || this.state.page, sel: k, tab: tab || 'actions', pick: null, draft: null, find: '' }); }
  name(o) {
    const b = this.yb(o.k); if (b && b.title) return b.title;
    const t = String(o.j.text || '').replace(/[\uE000-\uF8FF]/g, ' ').replace(/\s+/g, ' ').trim();
    if (t && t !== '-') return t;
    const a = /^p(\d+)$/.exec(o.j.action || ''); if (a) return (o.page ? 'Back to ' : 'Go to ') + (parse(this.state.L).names[a[1]] || 'page ' + a[1]);
    const g = /[\uE000-\uF8FF]/.exec(String(o.j.text || '')), gi = g && I[g[0].charCodeAt(0).toString(16).toUpperCase()], gn = gi && nice(gi[0]);
    return gn || KIND[o.j.obj] || o.j.obj;
  }
  ev(b, prop) {
    const s = this.state, t = String(b.props[prop]); let m;
    if (m = /^\{\{ ([01]) if is_state\(["']([^"']+)["'], ?["']on["']\) else ([01]) \}\}$/.exec(t)) return s.ents[m[2]] === 'on' ? m[1] : m[3];
    if (m = /^\{\{ "(.*?)" if is_state\("([^"]+)", "on"\) else "(.*?)" \| e \}\}$/.exec(t)) { const r = s.ents[m[2]] === 'on' ? m[1] : m[3]; try { return JSON.parse('"' + r + '"'); } catch (e) { return r; } }
    if (m = /^\{\{ state_attr\('([^']+)', 'brightness'\) if/.exec(t)) return s.ents[m[1]] === 'on' ? (s.br[m[1]] || 255) : 0;
    if (m = /^\{\{ states\('([^']+)'\) ?\| ?round\(1\) \}\}$/.exec(t)) return Number(s.ents[m[1]]).toFixed(1);
    if (m = /^\{% if is_state\('([^']+)', 'on'\) -%\} (\w+) \{% else %\} (\w+) \{% endif -%\}$/.exec(t)) return s.ents[m[1]] === 'on' ? m[2] : m[3];
    if (!/[{][{%]/.test(t)) return t;
    const k = s.known[t]; return k && 'v' in k ? k.v.replace(/^"(.*)"$/s, '$1') : null;
  }
  drag(e, o) {
    if (this.state.mode !== 'edit') return;
    // By touch, the first tap selects and only a selected object drags, so swiping across the preview still scrolls.
    if (e.pointerType === 'touch' && this.state.sel !== o.k) return;
    const r = e.currentTarget.closest('[data-screen]').getBoundingClientRect(), sx = e.clientX, sy = e.clientY, base = { L: this.state.L, Y: this.state.Y, H: this.state.H }, x0 = +o.j.x || 0, y0 = +o.j.y || 0;
    let moved = false; this.select(o.k);
    const move = (ev) => {
      const dx = (ev.clientX - sx) * W / r.width, dy = (ev.clientY - sy) * W / r.width;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return;
      if (!moved) { moved = true; this.setState((s) => ({ past: s.past.concat([base]) })); }
      this.setObj(o.k, (j) => { j.x = Math.round((x0 + dx) / 5) * 5; j.y = Math.round((y0 + dy) / 5) * 5; }, true);
    };
    const up = () => { ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => window.removeEventListener(n, i ? up : move)); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  run(o, e) {
    const a = /^p(\d+)$/.exec(o.j.action || ''); if (a) { this.setState({ log: '' }); return this.goPage(+a[1]); }
    const b = this.yb(o.k), r = e.currentTarget.getBoundingClientRect(), n = this.name(o);
    let val = null;
    if (o.j.obj === 'slider') { const v = o.h > o.w ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width, hi = +this.lim(o, b, 'max', 100); val = Math.round(Math.max(0, Math.min(1, v)) * hi); }
    const st = b && (b.events.down || b.events.up || b.events.changed); if (!st) return this.setState({ log: n + ': nothing is linked to this' });
    const s = st[0], id = entOf(s), svc = s.service || s.action || '';
    this.setState((t) => {
      const ents = { ...t.ents }, br = { ...t.br }, vals = { ...t.vals };
      if (/\.toggle$/.test(svc)) ents[id] = ents[id] === 'on' ? 'off' : 'on';
      if (svc === 'light.turn_on' && val !== null) { ents[id] = val ? 'on' : 'off'; br[id] = val; } else if (val !== null) vals[o.k] = val;
      if (svc === 'input_number.set_value' && /step/.test(s.data.value)) ents[id] = String((+ents[id] || 20) + (/float - state_attr/.test(s.data.value) ? -0.5 : 0.5));
      const cmd = s.data && s.data.command;
      return { ents, br, vals, log: 'Would call ' + svc + (cmd ? ' “' + cmd + '”' : '') + (id ? ' on ' + id : '') };
    });
  }
  lim(o, b, f, d) { const v = b && b.props[f] !== undefined ? this.ev(b, f) : null; return v !== null && Number.isFinite(+v) ? +v : o.j[f] !== undefined ? o.j[f] : d; }
  issues() {
    const s = this.state, P = parse(s.L), out = [];
    if (this.iL === s.L && this.iY === s.Y && this.iE === s.ents0 && this.iK === s.known) return this.iV;
    const add = (k, what, fixName, fix) => out.push({ k, what, fixName, fix });
    P.objs.forEach((o) => {
      const b = this.yb(o.k);
      if (o.dup) add(o.k, 'Defined twice in the plate file (line ' + (o.i + 1) + ' repeats it).', 'Remove the copy', () => this.push((t) => ({ L: t.L.filter((_, i) => i !== o.i) })));
      const hy = Object.keys(o.j).filter((f) => f.includes('-'));
      const setBy = hy.filter((f) => b && b.props[f.replace(/-/g, '_')] !== undefined), dim = hy.filter((f) => /opa$/.test(f) && +o.j[f] <= 100);
      if (hy.length && !o.dup && setBy.length) add(o.k, 'Minor: ' + hy.join(' and ') + (hy.length > 1 ? ' aren’t names' : ' isn’t a name') + ' openHASP knows (it uses underscores), so the plate skips ' + (hy.length > 1 ? 'them' : 'it') + '. You won’t notice, because Home Assistant sets ' + setBy.map((f) => f.replace(/-/g, '_')).join(' and ') + '.', 'Remove from the page', () => this.setObj(o.k, (j) => hy.forEach((f) => { delete j[f]; })));
      else if (hy.length && !o.dup) add(o.k, 'Uses ' + hy.join(' and ') + '' + '. openHASP names use an underscore, so the plate skips ' + (hy.length > 1 ? 'these' : 'this') + '. Fixing it will change how this looks.' + (dim.length ? ' Opacity runs from 0 to 255, so ' + o.j[dim[0]] + ' is see-through.' : ''), 'Use underscores', () => this.setObj(o.k, (j) => { hy.forEach((f) => { j[f.replace(/-/g, '_')] = j[f]; delete j[f]; }); }));
      const fit = o.dup ? null : this.textFit(o), size = fit && fit.need > fit.box + 2 ? this.fitSize(fit) : -1;
      if (size >= 0) { add(o.k, 'Text is cut off on the plate. “' + fit.text.replace(/[\uE000-\uF8FF]\s?/g, '').replace(/\n/g, ' ').slice(0, 40) + '” needs about ' + fit.need + ' pixels at size ' + fit.fs + ', and the box is ' + fit.box + ' wide.', size >= 12 ? 'Use text size ' + size : undefined, size >= 12 ? () => this.setObj(o.k, (j) => { j.text_font = size; }) : undefined); out[out.length - 1].fit = 1; }
      if (o.j.parentid !== undefined && !P.byKey['p' + o.page + 'b' + o.j.parentid]) add(o.k, 'Sits inside object ' + o.j.parentid + ', which isn’t on this page.');
      if (['btn', 'slider', 'dropdown', 'cpicker', 'switch'].includes(o.j.obj) && !o.j.action && !(b && Object.keys(b.events).length) && !(b && Object.keys(b.props).length && o.j.obj === 'btn') && !(o.j.hidden && !b)) add(o.k, 'Nothing happens when this is used.');
    });
    const seen = {};
    s.Y.forEach((b, n) => {
      if (seen[b.obj]) return add(b.obj, 'Is listed twice in the Home Assistant file.', 'Remove the copy', () => this.push((t) => ({ Y: t.Y.filter((_, i) => i !== n) })));
      seen[b.obj] = 1;
      if (!P.byKey[b.obj]) return add(b.obj, 'Is in the Home Assistant file but not on the plate.');
      const pt = Object.values(b.props).join(' ');
      Object.values(b.events).flat().forEach((st) => {
        const id = entOf(st), m = /1 if is_state\(["']([^"']+)/.exec(pt);
        if (/toggle$/.test(st.service || '') && m && id && m[1] !== id) add(b.obj, 'Shows ' + m[1] + ' but switches ' + id + '.', 'Switch ' + m[1], () => this.setY(b.obj, (x) => this.putEnt(Object.values(x.events).flat().find((y) => entOf(y) === id), m[1])));
        if (st.service === 'openhasp.command' && id && WITHIN && id !== 'openhasp.' + WITHIN) add(b.obj, 'Sends its pop-up to ' + id + ', not to this plate.', 'Use this plate', () => this.setY(b.obj, (x) => this.putEnt(Object.values(x.events).flat().find((y) => entOf(y) === id), 'openhasp.' + WITHIN)));
      });
      const c = /if states\('([^']+)'\)[^%]*%\}[^%]*states\('([^']+)'\)/.exec(String(b.props.text || ''));
      if (c && c[1] !== c[2]) add(b.obj, 'Checks ' + c[1] + ' but shows ' + c[2] + '.', 'Show ' + c[1], () => this.setY(b.obj, (x) => { x.props.text = x.props.text.split(c[2]).join(c[1]); }));
    });
    if (s.live) { const have = new Set(s.ents0.map((e) => e.id)), svc = new Set(s.services); s.Y.forEach((b) => { const ids = new Set(); Object.values(b.props).forEach((v) => { for (const m of String(v).matchAll(/(?:states|state_attr|is_state|is_state_attr)\(\s*["']([a-z_]+\.[a-z0-9_]+)["']/gi)) ids.add(m[1].toLowerCase()); }); Object.values(b.events).flat().forEach((x) => { const id = entOf(x); if (typeof id === 'string' && /^[a-z_]+\.[a-z0-9_]+$/i.test(id)) ids.add(id.toLowerCase()); const n = x.service || x.action; if (n && !svc.has(n)) add(b.obj, 'Calls ' + n + ', which Home Assistant doesn’t have.'); }); ids.forEach((id) => { if (!have.has(id) && !svc.has(id)) { add(b.obj, 'Uses ' + id + ', which isn’t in Home Assistant.'); out[out.length - 1].swap = id; } }); Object.keys(b.props).forEach((k) => { const e = this.tplError(String(b.props[k])); if (e) add(b.obj, (PROP[k] || k) + ' template fails right now: ' + e); if (e) out[out.length - 1].prop = k; }); Object.values(b.events).flat().forEach((x) => leaves(x, [], []).forEach((l) => { const e = this.tplError(String(l.v), true); if (e) add(b.obj, 'The ' + l.key + ' template in an action fails: ' + e); })); }); }
    out.sort((a, b) => (b.fix ? 1 : 0) - (a.fix ? 1 : 0) || parseInt(a.k.slice(1), 10) - parseInt(b.k.slice(1), 10));
    this.iL = s.L; this.iY = s.Y; this.iE = s.ents0; this.iK = s.known; this.iV = out; return out;
  }
  putEnt(st, id) { if (st.entity_id) st.entity_id = id; else if (st.target) st.target.entity_id = id; else { st.data = st.data || {}; st.data.entity_id = id; } }
  diff() {
    const s = this.state, a = parse(s.L0), A = {}; a.objs.forEach((o) => { if (!A[o.k]) A[o.k] = s.L0[o.i]; });
    const P = parse(s.L), out = [], y0 = {}; s.Y0.forEach((b) => { y0[b.obj] = (y0[b.obj] || '') + b.raw; }); const y1 = {}; s.Y.forEach((b) => { y1[b.obj] = (y1[b.obj] || '') + b.raw; });
    let ha = 0; const keys = new Set([...Object.keys(A), ...Object.keys(P.byKey), ...Object.keys(y0), ...Object.keys(y1)]);
    keys.forEach((k) => {
      const o = P.byKey[k], l = o ? s.L[o.i] !== A[k] : !!A[k], y = y0[k] !== y1[k]; if (y) ha++;
      if (l || y) out.push({ name: (o ? this.name(o) : k) + ' (' + k + ')', what: !o ? 'deleted' : !A[k] ? 'added' : l && y ? 'changed on the plate and in Home Assistant' : l ? 'changed on the plate' : 'changed in Home Assistant' });
    });
    if (!out.length && s.L !== s.L0 && s.L.join('\n') !== s.L0.join('\n')) out.push({ name: 'pages.jsonl', what: 'tidied' });
    return { out, ha };
  }
  toFile(line) { this.setState({ view: 'files', file: 'json' }); setTimeout(() => { const f = document.querySelector('[data-file]'); if (f) f.scrollTop = Math.max(0, (line - 6) * 20); }, 120); }
  segs(t) { return String(t).split('\n').map((l) => ({ segs: (l.match(/[\uE000-\uF8FF]|[^\uE000-\uF8FF]+/g) || []).map((x) => { const h = x.length === 1 && x >= '\uE000' ? x.charCodeAt(0).toString(16).toUpperCase() : ''; return h ? { d: I[h] ? I[h][1] : 'M4 4h16v16H4zM6 6v12h12V6z', t: '', rot: 'none' } : { d: '', t: x, rot: 'none' }; }) })); }
  draw(o) {
    const s = this.state, j = o.j, b = this.yb(o.k), ed = s.mode === 'edit', on = o.k === s.sel && ed, g = (f) => { const v = b && b.props[f] !== undefined ? this.ev(b, f) : null; return v === null || v === '' ? j[f] : v; };
    const T = j.obj, isB = T === 'btn', lab = T === 'label', val = s.vals[o.k] !== undefined ? s.vals[o.k] : +g('val') || 0, hi = +this.lim(o, b, 'max', 100) || 100, fr = Math.max(0, Math.min(1, val / hi)), tall = o.h > o.w;
    const round = ['arc', 'gauge', 'linemeter', 'spinner'].includes(T), known = DRAWN.includes(T), lo = +this.lim(o, b, 'min', 0) || 0, part = Math.max(0, Math.min(1, (val - lo) / ((hi - lo) || 1))), ticked = String(g('val') ?? '') === '1' || g('val') === true;
    let bg = col(g('bg_color') || j['bg-color'], !known ? 'rgba(70,180,200,.12)' : T === 'switch' ? (ticked ? '#46b4c8' : '#32464e') : T === 'bar' ? '#32464e' : T === 'led' ? '#f2c14e' : T === 'roller' ? '#26353b' : ['obj', 'cont', 'page'].includes(T) ? '#1b272c' : isB ? '#22586a' : T === 'slider' ? '#32464e' : T === 'dropdown' || T === 'img' ? '#26353b' : 'transparent');
    if (lab) bg = col(j.bg_color, 'transparent');
    if (isB && j.toggle && +g('val') === 1) bg = '#2f93ab';
    if (j.bg_opa === 0) bg = 'transparent';
    if (T === 'cpicker') bg = 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)';
    let text = T === 'dropdown' ? String(j.options || '').split('\n')[0] : T === 'img' ? 'Artwork' : !known ? KIND[T] || T : T === 'roller' ? String(j.options || '').split('\n').slice(0, 3).join('\n') : T === 'checkbox' ? (ticked ? '\uE12C ' : '') + (g('text') ?? 'Tick box') : ['obj', 'cont', 'page', 'slider', 'cpicker', 'switch', 'bar', 'led', 'spinner', 'linemeter'].includes(T) ? '' : T === 'gauge' ? String(val) : g('text') ?? g('value_str') ?? '';
    if (round) bg = 'transparent';
    if (j.template === '%H:%M') text = new Date().toTimeString().slice(0, 5);
    const fs = fontOf(g('text_font')), al = isB || lab ? this.alignOf(j) : 1, own = isB && al !== 1 && !j.mode ? this.textFit(o) : null;
    const small = T === 'img' ? 18 : fs, r = j.radius !== undefined ? j.radius : T === 'obj' || isB || T === 'dropdown' ? 6 : 0;
    return { l: pc(o.x, W), t: pc(o.y, H), w: pc(o.w, W), h: pc(o.h, H), bg, fg: col(g('text_color'), '#ffffff'), pad: own ? (Math.max(0, own.box - own.need) / 2 / W * 100) + 'cqw' : '0', fs: (small / W * 100) + 'cqw', ai: ['flex-start', 'center', 'flex-end'][al] || 'center', jc: lab ? 'flex-start' : 'center',
      r: T === 'slider' || T === 'switch' ? '99px' : T === 'led' ? '50%' : T === 'cpicker' ? '50%' : (r / W * 100) + 'cqw', border: !known ? '1px dashed #7fa0a8' : T === 'checkbox' ? '1px solid #7fa0a8' : T === 'obj' && !(j.radius === 0) ? '1px solid ' + col(j.border_color, '#33474f') : '0',
      ov: T === 'slider' ? 'visible' : 'hidden', lines: this.segs(text), isSlider: T === 'slider', arc: round, arcW: Math.max(4, Math.min(16, (+j.line_width || 20) / Math.min(o.w, o.h) * 100)), arcBack: round ? arcPath(135, 404.9) : '', arcFront: round ? (T === 'spinner' ? arcPath(270, 340) : arcPath(135, 135 + Math.max(0.1, part) * 269.9)) : '', bar: T === 'bar', sw1: T === 'switch', swL: ticked ? 'auto' : '4%', swR: ticked ? '4%' : 'auto', sw: tall ? '100%' : pc(fr, 1), sh: tall ? pc(fr, 1) : '100%', kx: tall ? '50%' : pc(fr, 1), ky: tall ? pc(1 - fr, 1) : '50%',
      op: o.hid ? 0.9 : 1, ring: on ? '3px solid #ffffff' : o.hid ? '2px dashed #ff8a3d' : 'none', z: (o.hid ? 40 : 0) + (on && !['obj'].includes(T) ? 2 : 1), pe: !ed && (lab || T === 'obj' || T === 'img') ? 'none' : 'auto', tab: ed ? 0 : isB || T === 'slider' ? 0 : -1,
      ta: !ed ? 'manipulation' : on ? 'none' : 'pan-x pan-y', aria: this.name(o) + ', ' + KIND[T], down: (e) => this.drag(e, o), tap: (e) => (ed ? this.select(o.k) : this.run(o, e)) };
  }
  renderVals() {
    const s = this.state; W = s.plate ? s.plate.w : 800; H = s.plate ? s.plate.h : 480; const P = parse(s.L), ed = s.mode === 'edit', sel = P.byKey[s.sel], b = sel && this.yb(s.sel), d = this.diff(), iss = this.openIssues(), shownIss = this.groupIssues(iss), n = d.out.length, badK = {};
    iss.forEach((x) => { badK[x.k] = 1; });
    const nos = [...new Set(P.objs.map((o) => o.page).concat(Object.keys(P.names).map(Number)))].filter((x) => x > 0).sort((a, c) => a - c), pname = (x) => P.names[x] || 'Page ' + x;
    const seeH = (o) => !o.hid || (ed && (s.hidden || (sel && sel.hid && sel.root === o.root && sel.page === o.page)));
    const vis = P.objs.filter((o) => !o.dup && (o.page === 0 || o.page === s.page) && seeH(o)), f = s.find.toLowerCase();
    const list = (pg) => { const all = P.objs.filter((o) => o.page === pg && !o.dup), r = []; const put = (o) => { r.push(o); all.filter((c) => String(c.j.parentid) === String(o.j.id)).forEach(put); }; all.filter((o) => o.j.parentid === undefined || !P.byKey['p' + pg + 'b' + o.j.parentid]).forEach(put); return r; };
    const upd = (p) => this.setState(p), tab = (id, name, cur, set) => ({ name, on: cur === id, bg: cur === id ? 'var(--bg)' : 'transparent', pick: () => upd({ [set]: id, pick: null, draft: null, sym: false }) });
    const evs = b ? Object.values(b.events).flat() : [];
    const j = sel ? sel.j : {}, asText = (v) => (v === undefined ? '' : JSON.stringify(v).startsWith('"') ? esc(JSON.stringify(v).slice(1, -1)) : String(v));
    const fld = (key, name, kind) => ({ name, v: asText(j[key]), ph: key === 'text_font' ? fontOf(undefined) + ' (default)' : 'Default', isCol: kind === 'c', pickName: 'Pick ' + name.toLowerCase(), hex: hex(j[key]), isText: key === 'text', symbols: () => upd({ sym: true, iq: '' }), set: (e) => { const v = e.target.value; this.setObj(s.sel, (o) => { if (v === '') { if (!['x', 'y', 'w', 'h'].includes(key)) delete o[key]; else o[key] = 0; } else if (kind === 'n') { if (Number.isFinite(+v)) o[key] = +v; } else { try { o[key] = JSON.parse('"' + v + '"'); } catch (x) { o[key] = v; } } }); } });
    const dBad = s.draft !== null && (() => { try { const x = JSON.parse(s.draft); return !x || x.id === undefined; } catch (e) { return true; } })();
    const isJ = s.file === 'json', yText = s.view === 'files' && !isJ ? (s.yt !== null ? s.yt : this.yamlText()) : '', fT = s.view !== 'files' ? '' : isJ ? s.L.join('\n') : yText, fL = fT.split('\n'), err = {}; P.errs.forEach((i) => { err[i] = 1; });
    const last = P.errs[0], pick = s.pick, yErr = s.view === 'files' && !isJ && s.yt === null ? this.yamlErrLines() : {}, yErrN = Object.keys(yErr).map(Number).sort((x, y) => x - y);
    const kid = sel && P.objs.some((o) => o.page === sel.page && String(o.j.parentid) === String(j.id));
    return {
      views: [tab('design', 'Design', s.view, 'view'), tab('files', 'Full files', s.view, 'view'), tab('checks', 'Checks ' + shownIss.length, s.view, 'view'), tab('replace', 'Replace', s.view, 'view'), tab('history', 'History', s.view, 'view'), tab('plate', 'Plate', s.view, 'view')].map((v, i) => (i < 4 ? v : { ...v, pick: () => (i === 4 ? this.openHistory() : this.openPlate()) })), viewDesign: !!s.plate && s.view === 'design', viewFiles: !!s.plate && s.view === 'files', viewChecks: !!s.plate && s.view === 'checks',
      noUndo: !s.past.length, undoFade: s.past.length ? 1 : 0.55, undo: () => this.setState((t) => { const z = t.past[t.past.length - 1]; return z ? { L: z.L, Y: z.Y, H: z.H, yt: null, past: t.past.slice(0, -1), draft: null, pick: null } : {}; }, this.touch()),
      changes: d.out,
      pages: nos.map((no) => ({ name: pname(no), on: no === s.page, ring: no === s.page ? '#ff8a3d' : 'transparent', tw: '75px', th: Math.min(75, Math.round(75 * H / W)) + 'px', pick: () => this.goPage(no), blocks: P.objs.filter((o) => (o.page === no || o.page === 0) && !o.hid && !o.dup && !(o.page === 0 && o.j.obj === 'label')).map((o) => ({ l: pc(o.x, W), t: pc(o.y, H), w: pc(o.w, W), h: pc(o.h, H), c: o.j.obj === 'label' ? 'rgba(200,215,220,.45)' : o.j.obj === 'obj' ? col(o.j.bg_color, '#2a3b42') : o.j.obj === 'slider' ? '#46b4c8' : '#33748a' })) })),
      editing: ed, trying: !ed, setEdit: () => upd({ mode: 'edit' }), setTry: () => upd({ mode: 'try', log: '' }), touch: ed ? 'none' : 'manipulation', editBg: ed ? '#fff' : 'transparent', editFg: ed ? '#14262b' : '#fff', tryBg: ed ? 'transparent' : '#fff', tryFg: ed ? '#fff' : '#14262b',
      toggleHidden: () => upd({ hidden: !s.hidden, mode: 'edit' }), hiddenOn: s.hidden, hiddenBg: s.hidden ? '#fff' : 'transparent', hiddenFg: s.hidden ? '#14262b' : '#fff',
      hint: ed ? 'Tap to select, drag to move' : s.log || 'Tap a control to see what it would do. Nothing is really switched.', objs: s.view === 'design' ? vis.map((o) => this.draw(o)) : [], pageName: pname(s.page), find: s.find, setFind: (e) => upd({ find: e.target.value }),
      items: list(s.page).concat(list(0)).filter((o) => !f || (this.name(o) + ' ' + o.k).toLowerCase().includes(f)).map((o) => ({ key: o.k, name: this.name(o), kind: (o.page ? '' : 'Every page, ') + (KIND[o.j.obj] || o.j.obj).toLowerCase() + (o.hid ? ', hidden' : ''), bad: !!badK[o.k], on: o.k === s.sel, pad: (10 + o.d * 18) + 'px', bg: o.k === s.sel ? 'var(--sel)' : 'transparent', pick: () => { this.select(o.k); upd({ mode: 'edit' }); } })),
      adders: ['btn', 'label', 'slider', 'switch', 'arc', 'dropdown', 'obj'].map((k) => ({ name: KIND[k], add: () => { const id = Math.max(0, ...P.objs.filter((o) => o.page === s.page).map((o) => +o.j.id)) + 1, z = { btn: [140, 70], label: [200, 40], slider: [240, 20], switch: [70, 36], arc: [150, 150], dropdown: [200, 50], obj: [200, 120] }[k], o = { page: s.page, id, obj: k, x: Math.max(0, Math.round((W - z[0]) / 10) * 5), y: Math.max(0, Math.round((H - z[1]) / 10) * 5), w: z[0], h: z[1] }; if (k === 'btn' || k === 'label') o.text = 'New ' + KIND[k].toLowerCase(); if (k === 'slider' || k === 'arc') { o.min = 0; o.max = 100; } if (k === 'dropdown') o.options = 'First\nSecond'; const at = Math.max(...P.objs.filter((x) => x.page === s.page).map((x) => x.i), -1); this.push((t) => { const L = t.L.slice(); L.splice(at < 0 ? L.length : at + 1, 0, ser(o)); return { L, sel: 'p' + s.page + 'b' + id, mode: 'edit', draft: null, pick: null, find: '' }; }); } })),
      hasSel: !!sel, noSel: !sel, selName: sel ? this.name(sel) : '', selKey: s.sel, selIssues: iss.filter((x) => x.k === s.sel && !(x.swap && s.tab === 'actions') && !(s.tab === 'actions' && / fails(?: right now)?: /.test(x.what))).map((x) => ({ what: x.what })), tabs: [tab('actions', 'Actions', s.tab, 'tab'), tab('look', 'Look', s.tab, 'tab'), tab('code', 'Code', s.tab, 'tab')],
      remove: () => this.push((t) => { const p = parse(t.L), z = p.byKey[t.sel]; if (!z) return {}; const kill = {}, go = (o) => { kill[o.k] = 1; p.objs.filter((c) => c.page === o.page && String(c.j.parentid) === String(o.j.id)).forEach(go); }; go(z); const cut = {}; p.objs.forEach((o) => { if (kill[o.k]) cut[o.i] = 1; }); return { L: t.L.filter((_, i) => !cut[i]), Y: t.Y.filter((y) => !kill[y.obj]), sel: '', pick: null, draft: null }; }),
      picking: !!pick, tabActions: s.tab === 'actions' && !pick && !s.sym, tabLook: s.tab === 'look' && !pick && !s.sym, tabCode: s.tab === 'code' && !pick, q: s.q, setQ: (e) => upd({ q: e.target.value }), closePick: () => upd({ pick: null }),
      canNav: !!sel && j.obj === 'btn' && !evs.length, navs: nos.map((no) => ({ name: pname(no), on: j.action === 'p' + no, bg: j.action === 'p' + no ? 'var(--accent)' : 'var(--panel)', fg: j.action === 'p' + no ? '#fff' : 'var(--ink)', pick: () => this.setObj(s.sel, (o) => { if (o.action === 'p' + no) delete o.action; else o.action = 'p' + no; }) })),
      fields: sel ? [fld('text', 'Text'), fld('text_font', 'Text size', 'n'), fld('text_color', 'Text colour', 'c'), fld('bg_color', 'Background', 'c'), fld('x', 'Left', 'n'), fld('y', 'Top', 'n'), fld('w', 'Width', 'n'), fld('h', 'Height', 'n'), fld('radius', 'Corners', 'n'), fld('hidden', 'Hidden (0 or 1)', 'n')] : [],
      lookNote: sel ? (sel.d ? 'It sits inside another object, so left and top are measured from that.' : kid ? 'Moving this moves everything inside it.' : 'You can also drag it on the preview.') : '',
      lineNo: sel ? sel.i + 1 : '', openFile: () => this.toFile(sel.i), code: s.draft !== null ? s.draft : sel ? s.L[sel.i] : '', codeRing: dBad ? 'var(--bad)' : 'var(--field)', codeFg: dBad ? 'var(--bad)' : 'var(--soft)', codeMsg: dBad ? 'This isn’t valid yet, so the preview hasn’t changed.' : 'Edit this and the preview follows.',
      setCode: (e) => { const v = e.target.value; let x = null; try { x = JSON.parse(v); } catch (z) { x = null; } if (x && x.id !== undefined && sel) this.push((t) => { const L = t.L.slice(); L[sel.i] = v.replace(/\n/g, ' '); const m = parse(L).objs.find((o) => o.i === sel.i); return { L, draft: v, sel: m ? m.k : t.sel }; }); else upd({ draft: v }); },
      yaml: b ? b.raw.split('\n').map((l) => l.replace(new RegExp('^ {0,' + (b.ind || 0) + '}'), '')).join('\n') : 'Nothing linked to Home Assistant yet.',
      isJson: isJ, isYaml: !isJ, fileJson: () => upd({ file: 'json' }), fileYaml: () => upd({ file: 'yaml' }), jsonBg: isJ ? '#fff' : 'transparent', jsonFg: isJ ? '#14262b' : '#fff', yamlBg: isJ ? 'transparent' : '#fff', yamlFg: isJ ? '#fff' : '#14262b',
      fileMsg: !isJ ? (s.yerr || (yErrN.length ? 'Line ' + (yErrN[0] + 1) + ' template fails right now: ' + yErr[yErrN[0]] + (yErrN.length > 1 ? ' (and ' + (yErrN.length - 1) + ' more, marked red)' : '') : '') || fL.length + ' lines. Edits here show up in the design once the YAML is valid.') : P.errs.length ? 'Line ' + (last + 1) + ' isn’t valid JSON' + (P.errs.length > 1 ? ', and ' + (P.errs.length - 1) + ' more' : '') : s.L.length + ' lines, all valid. Edits here show up in the design straight away.',
      gutter: s.view === 'files' ? fL.map((_, i) => ({ n: i + 1, bg: (isJ ? err[i] : yErr[i]) ? '#b3261e' : isJ && sel && sel.i === i ? 'var(--sel)' : 'transparent', fg: (isJ ? err[i] : yErr[i]) ? '#fff' : 'var(--soft)' })) : [], fileText: fT, fileH: (fL.length * 20 + 20) + 'px', fileW: (fL.reduce((m, l) => Math.max(m, l.length), 0) + 4) + 'ch', setFile: (e) => { const v = e.target.value; if (!isJ) return this.setYamlText(v); const L = v.split('\n'); this.push(() => ({ L, draft: null })); },
      hasIgnored: !!(s.plate && (s.plate.ignored || []).length), ignoredName: 'Show ' + ((s.plate && s.plate.ignored) || []).length + ' ignored', unignore: () => this.setIgnored([]), ...this.more(P, d, iss, sel), checkTitle: shownIss.length ? shownIss.length + (shownIss.length === 1 ? ' thing' : ' things') + ' to look at' : 'Nothing to fix',
      issues: s.view === 'checks' ? shownIss.map((x) => { const o = P.byKey[x.k], many = x.also && x.also.length > 1, swapGo = () => { this.jump(x.k); upd({ pick: { swap: x.swap, all: many }, q: '' }); }; return { canSwap: !!x.swap, canSuggest: !!x.prop, suggest: () => { this.jump(x.k); this.openFix(x.k, x.prop); }, swap: swapGo, ignore: () => this.setIgnored((s.plate.ignored || []).concat(this.issueKey(x))), k: x.k, name: o ? this.name(o) : x.k, page: o ? (o.page ? pname(o.page) : 'every page') : '', what: x.what + (many ? ' ' + x.also.length + ' objects use it.' : ''), canFix: !!x.fix, fixName: x.fixName || '', fix: x.fix || (() => {}), show: () => { if (o) this.jump(x.k); } }; }) : []
    };
  }
}
const app = new Component({});
window.mount(document.getElementById('view'), document.getElementById('root'), app);
window.addEventListener('beforeunload', (e) => { if (app.state.dirty) { app.flush().catch(() => {}); e.preventDefault(); } });
app.start();
document.fonts.load("20px 'Roboto Condensed'").then(() => { app.iL = null; app.setState({}); }).catch(() => {});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') app.setState({ deployOpen: false, viewOpen: false }); });
// Keep live values fresh while someone is looking.
setInterval(() => { const s = app.state; if (!document.hidden && s.plate && s.live && s.mode === 'edit' && s.view === 'design' && !s.dirty && !s.busy) app.loadInfo().catch(() => {}); }, 60000);
setInterval(() => { const s = app.state; if (!document.hidden && s.plate && s.view === 'plate' && Date.now() - (app.ctlHold || 0) > 3000) app.loadCtl(); }, 5000);
