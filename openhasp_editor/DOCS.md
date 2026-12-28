# openHASP Editor

## Get started

1. Start the app, turn on **Show in sidebar** and open it.
2. Choose **Add plate**. Plates the openHASP integration knows about are listed at the top.
3. Get the plate's pages from the plate itself, or upload its `pages.jsonl`.
4. Pick the plate's Home Assistant YAML file. The app works on a copy.

Nothing on your plate or in Home Assistant changes until you turn on the settings below and choose to send or save.

## Settings

These are on the **Configuration** tab. Restart the app after changing them.

- **Allow changes to plates** (`allow_deploy`): send pages, and use the backlight, page and restart controls.
- **Allow saving to Home Assistant** (`allow_yaml_write`): save a plate's YAML to your config folder.

## Edit an object

Select it on the preview or in the list.

- **Actions** is what Home Assistant does with it: the values it shows, and what happens when it's used.
- **Look** is its text, size, position, alignment and colours.
- **Code** is the raw line from the plate file, beside its YAML.

### Choose what it shows

Under **Actions**, choose **Add a setting**, or **Edit** on one that's there, and pick an entity.

- **Show the value** shows it as it is, or as a percentage, rounded number, time or tidier words, with text or a symbol around it.
- **Choose which states to show** gives each state its own text, symbol or colour.
- **Uses > Change** switches from the entity's state to one of its other values, such as a volume or battery level.

If a state isn't listed, type it exactly as Home Assistant has it and choose **Add state**.

### Volume sliders

On a slider or dial, choose **Add an action > Set a volume**. **Loudest it can go** becomes the far end of the slider. The limit only applies to that slider.

## Copy and replace

- **Copy to…** copies the selected object, everything inside it and its YAML to another page or plate. **Copy this page** does the same for a page. You choose which entities to use instead.
- **Replace** finds and replaces across the YAML, the page file or both. It lists every match first, and one Undo reverses it.

## Send pages to a plate

Choose **Save and send**. The app:

1. copies the pages that are on the plate now
2. asks first if they aren't the ones it last saw
3. sends the new pages and tells the plate to reload them
4. runs the plate's `boot.cmd` and `online.cmd`, as a restart would, and sends the current values.

## Save YAML to Home Assistant

Choose **Save YAML to Home Assistant**. The app:

1. shows every difference from the file as it is now, including changes made elsewhere
2. copies the current file
3. saves the new one, and asks Home Assistant to check its whole config
4. reloads the plate if the config is valid. If it isn't, nothing is reloaded and you can put the old file back.

## Go back to an earlier version

Open **History**, choose a version and bring it back. Then send it or save it again. The version you started from is always there.

The app also keeps the files it replaced, in its own storage: `/data/plate_backups` for pages and `/data/yaml_backups` for YAML.

## Your YAML

- The plate's name must match its name in the openHASP integration, in lower case with underscores.
- Each entry must start with `- obj:`. A comment after it becomes the object's name in the app.
- Several plates can share a file, including `configuration.yaml`. Only the plate you save is changed.

```yaml
openhasp:
  plate_kitchen:
    objects:
      - obj: "p1b1" # Ceiling light
```

## Known limits

- The preview is close to the plate, not exact. Its colours don't follow the plate's theme. **Plate > Take a screenshot** shows the real thing.
- Changing one value keeps your comments. Adding or removing something rewrites that one entry, and comments inside it are lost.

## Your data

- Everything stays on your own Home Assistant.
- Your work, its history and the plates' web passwords are kept in the app's own storage. The passwords aren't in the version history, but they are in Home Assistant backups that include this app.
- Uninstalling the app deletes its storage, so download anything you want to keep.

## Help and licence

Report problems at <https://github.com/joey-90/openhasp-editor/issues>.

If the app saves you some time, you can [buy me a coffee](https://buymeacoffee.com/joey90).

The code and documentation were written with Claude, Anthropic's AI assistant.

AGPL-3.0. Symbols: Material Design Icons by Pictogrammers (Apache 2.0). Plate font: Roboto Condensed (SIL Open Font License).
