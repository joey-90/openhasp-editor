# openHASP Editor for Home Assistant

Edit your [openHASP](https://www.openhasp.com) touchscreens inside Home Assistant: the pages on the plate and the YAML that drives them, side by side, with a live preview.

> **Beta.** So far it has only been used on real 800 × 480 plates. Other sizes have been simulated, so reports from different plates are especially welcome. Make a Home Assistant backup first, and please [report what breaks](../../issues).

![The editor: pages, preview, objects and actions](docs/design.png)

## What it does

- **Live preview** with your real Home Assistant values. Drag objects to move them, or switch to *Try it* to see what each button would do.
- **Less template writing.** See what each object shows and does in plain words, then change it by picking entities and states. The code is always there if you want it.
- **Volume sliders with a limit.** Set the loudest a slider can go.
- **Finds problems.** Missing entities, broken templates, text that gets cut off, duplicate IDs, buttons that do nothing. Many have a one-tap fix.
- **Find and replace** across a page or a whole plate, with every match shown first.
- **Control the plate.** Change its backlight, switch pages or restart it from the **Plate** page.
- **Copy between plates.** Copy a card or page to another plate and swap the room's entities as you go.
- **Version history.** Every saved version can be compared and brought back.
- **Your files stay yours.** It edits standard `pages.jsonl` and openHASP YAML, with nothing added that only this app understands.

Nothing on your plates or in Home Assistant changes until you turn that on and choose to send or save.

## Before you start

You need:

1. **Home Assistant OS** on a 64-bit PC or ARM board, such as a Raspberry Pi 4 or 5. It runs apps, called add-ons before 2026.2. Container installs can't.
2. **The MQTT integration**, connected to the same broker as your plates.
3. **The [openHASP integration](https://github.com/HASwitchPlate/openHASP-custom-component)**, with your plates added. Without it you can still edit and send pages, but not link them to Home Assistant.
4. **A plate running openHASP**, with its web page switched on.

## Install

[![Add this repository to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fjoey-90%2Fopenhasp-editor)

Use the button, then start at step 3, or do it by hand:

1. In Home Assistant, go to **Settings > Apps > Install app**.
2. Open the menu at the top right, choose **Repositories**, and add `https://github.com/joey-90/openhasp-editor`.
3. Find **openHASP Editor**, install it and start it. The first install takes a few minutes because it's built on your machine.
4. Turn on **Show in sidebar**, then open it.

## Add your first plate

Choose **Add plate** and fill in:

| Field | What to enter |
| --- | --- |
| Name | Anything you like, such as `Kitchen` |
| Address | The plate's IP address |
| MQTT name | The plate's hostname from its MQTT settings, such as `plate_kitchen` |
| Screen width and height | In pixels, the way round you use it |
| Web user name and password | Only if the plate's web page asks for them |

Plates the openHASP integration knows about are listed at the top, so tapping one fills most of this in.

Then choose:

- **Where its pages are:** get them from the plate, upload a `pages.jsonl`, or start blank.
- **Its Home Assistant file:** pick the plate from the list of YAML files found in your config folder. A copy is made, and the original isn't touched.

## Settings

Both are off until you turn them on in the app's **Configuration** tab. Restart the app afterwards.

| Setting | What it allows |
| --- | --- |
| **Allow changes to plates** (`allow_deploy`) | Sending pages to a plate, and using its backlight, page and restart controls |
| **Allow saving to Home Assistant** (`allow_yaml_write`) | Saving a plate's YAML to your Home Assistant config |

Everything else works with both off, and you can copy or download the results.

## Choosing what an entity shows

![Text and symbols for each state](docs/states.png)

Select an object, open **Actions**, choose **Add a setting** (or **Edit** on one it already has) and pick an entity.

- **Text, colours and numbers:** show the value as it is, or tick states and say what each one shows. You also set what any other state shows.
- **Hidden, and buttons that light up:** tick the states that show it or turn it on.
- **How it looks:** turn 0.33 into 33%, round or calculate, show seconds as minutes, and add text or a symbol before or after.
- **Uses > Change** switches from the entity's state to one of its other values.

The list comes from Home Assistant and the past week's history. Use **Add state** if one is missing. It has to be typed exactly as Home Assistant has it, including capitals.

## Volume sliders

Select a slider or dial, open **Actions**, then **Add an action > Set a volume** and pick the speaker. **Loudest it can go** becomes the far end of the slider, so a limit of 40 uses the slider's whole length for 0 to 40%. The limit is only for that slider: other apps and remotes can still go louder.

## Swapping entities

![Replacing an entity that's no longer in Home Assistant](docs/replace.png)

Each object lists the entities it uses, and says when one is missing. **Replace** swaps it on that object or everywhere on the plate.

## Saving and sending

![Every change is shown before it's saved](docs/save-yaml.png)

**Pages to the plate.** The plate's current pages are copied first. If they aren't the ones the app last saw, it asks before replacing them. The plate then reloads its pages and runs its `boot.cmd` and `online.cmd`, without a full restart.

**YAML to Home Assistant.** You see every difference first. The old file is copied, Home Assistant checks its whole config, and the plate is reloaded. If the check fails, nothing is reloaded and you can put the old file back.

**Going back later.** Open **History**, bring back the version you want, then send or save it again. The version you started from is always there.

## How your YAML should look

The app looks for openHASP objects in YAML files up to four folders deep in your config folder. All of these work:

**In `configuration.yaml`**

```yaml
openhasp:
  plate_kitchen:
    objects:
      - obj: "p1b1" # Ceiling light
        properties:
          "val": '{{ 1 if is_state("light.kitchen_ceiling", "on") else 0 }}'
        event:
          "down":
            - service: homeassistant.toggle
              entity_id: light.kitchen_ceiling
```

**In one separate file**

```yaml
# configuration.yaml
openhasp: !include openhasp.yaml
```

```yaml
# openhasp.yaml
plate_kitchen:
  objects:
    - obj: "p1b1" # Ceiling light
plate_lounge:
  objects:
    - obj: "p1b1" # Lamp
```

**One file per plate** (tidiest if you have several)

```yaml
# configuration.yaml
openhasp: !include_dir_merge_named openhasp/
```

```yaml
# openhasp/kitchen.yaml
plate_kitchen:
  objects:
    - obj: "p1b1" # Ceiling light
```

Things to know:

- The plate's name in the YAML must match its name in the openHASP integration, in lower case with underscores.
- Each entry must start with `- obj:`.
- A comment after `obj:` becomes the object's name in the editor.
- When several plates share a file, only the part for the plate you're saving is changed.

## Privacy and permissions

- Everything runs on your own Home Assistant. Nothing is sent anywhere else.
- The app can read and write your Home Assistant config folder, but it only writes the YAML file you choose for a plate, and only with **Allow saving to Home Assistant** on.
- It only answers Home Assistant, so it can't be opened directly from your network.
- Plate addresses and web passwords are kept in the app's own storage, outside the version history. They are included in Home Assistant backups that contain the app.
- Uninstalling the app deletes its storage, including the history.

## If something goes wrong

| Problem | Try |
| --- | --- |
| *Can't reach the plate* | Open the plate's address in a browser. Home Assistant must be on a network that can reach it. |
| *The plate wants its web user name and password* | Use the ones from the plate's HTTP settings. |
| Nothing can be sent or saved | Turn on the [setting](#settings) for it, then restart the app. |
| No backlight, page or restart controls | The MQTT name, or the plate's name in its YAML, must match its name in the openHASP integration. |
| Pages arrive but don't change | Check the MQTT name, and that MQTT is set up in Home Assistant. |
| Your YAML file isn't listed | Check it has entries starting with `- obj:`. |
| *This plate was changed in another window* | Reload the page to get the latest. |
| Values look wrong or say `unknown` | Look at **Checks**. The entity may have been renamed. |

Still stuck? [Open an issue](../../issues) with the message you saw and the app's **Log** tab. Remove any passwords, addresses or names you don't want public.

## Known limits

- The preview is close, not exact. Its colours and shading don't follow the plate's theme. **Plate > Take a screenshot** shows the real thing.
- Tabs, button grids, QR codes and a few rarer objects show as labelled boxes in the preview. You can still edit them.
- Adding or removing something rewrites that one YAML entry, and comments inside it are lost. Changing a value keeps them.

## Also worth a look

[openhasp-config-manager](https://github.com/markusressel/openhasp-config-manager) is a desktop and command-line tool with templates, shared parts and themes. It's a better fit if you want to build layouts from reusable pieces on a computer.

## Contributing

Bug reports, screenshots from other plates and pull requests are all welcome. There's no build step:

- `openhasp_editor/app/server.py`: the server, in Python with PyYAML
- `openhasp_editor/app/www/`: the page, in plain HTML and JavaScript with no libraries
- `tests/`: run `python3 tests/test_yaml.py`
- `example/`: a made-up kitchen plate to experiment with

## Built with AI

Claude, Anthropic's AI assistant, wrote the code and documentation for this app. I decide what goes in and try it on my own plates. If you'd rather not run AI-written code, that's fair. If you'd like to check it, it's all here, and reviews are welcome.

## Support

The app is free, and everything in it is included. If it saves you some time, you can [buy me a coffee](https://buymeacoffee.com/joey90).

## Licence and credits

[AGPL-3.0](LICENSE). Symbols are from [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0) and the plate font is Roboto Condensed (SIL Open Font License).

This is an independent project. It isn't made or endorsed by openHASP or Home Assistant.
