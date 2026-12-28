# 0.1.0

First public beta. The versions below were private tests.

- Clear names and explanations for the two settings on the Configuration tab.
- New documentation.

# 0.0.10

- **Volume sliders.** Choose **Add an action > Set a volume** on a slider or dial, pick the speaker and set the loudest it can go. The limit becomes the far end of the slider and is checked again before anything is sent. It can act when you let go or while you drag.
- **Edit** on an existing volume slider opens the same editor.

# 0.0.9

- **Edit** on a setting opens the visual editor. **Edit the template** is there for the code, and templates too custom for the visual editor still open as code.
- **Align text** left, centre or right on the Look tab, for labels and buttons. On a button, openHASP also needs `mode` set to `break`, so the editor adds that.
- The preview no longer moves a button's text when only `align` is set, because the plate doesn't either.

# 0.0.8

- **Backlight, page number and restart** on the Plate page, using the entities the openHASP integration makes. Changing them needs `allow_deploy`.
- **Text in the preview matches the plate.** It now uses openHASP's own default text size for your screen (32 on 800 × 480) and its real symbol widths and line spacing.
- **Checks** warns when text is too wide for its box and would be cut off, and suggests a size that fits.

# 0.0.7

- **Change how a value looks.** Show 0.33 as 33%, round it, do sums on it, or show it as minutes and seconds, a time or tidier words. Add text or a symbol before and after, and choose what shows when there's no value.
- Spots when the name of a value, such as `volume_level`, has been used as a state, and offers to put it right.
- An entity's other values are listed straight away, including common ones that are missing while it's off.

# 0.0.6

- **Choose states.** Pick which of an entity's states to show, and the text, symbol, colour or number for each. Also sets which states show, hide or turn on an object.
- Use an entity's other values, such as a battery level, instead of its state.

# 0.0.5

- Several plates can share one YAML file, including `configuration.yaml`. Only the plate you save is changed.
- **Suggest a fix** for templates that fail, tested in Home Assistant before you accept it.
- The preview draws dials, bars, switches, tick boxes, rollers, gauges and more. Portrait screens fit properly.
- Add switches, dials and drop-downs.

# 0.0.4

- Clearer Actions tab: settings and actions in plain words, with templates tucked behind Edit.
- Add settings and actions, including held, released and changing.
- Every entity an object uses is listed, and can be replaced there or everywhere on the plate.
- Template errors show on the object, in Checks and by line in the YAML, including templates inside actions.
- Save YAML to Home Assistant, with a backup, a config check and a reload. Off by default.
- View menu: colours, compact or comfortable spacing, and text size.
- Checks: missing entities are grouped, checks can be ignored, and the bg-color check no longer suggests a fix that changes the look.
- Live values refresh every minute.

**Permission change:** the app now has write access to the Home Assistant config folder.

# 0.0.3

- The save panel floats over the page and closes itself after saving or sending.
- Messages float too, and no longer push the page down.
- Drag the bar under the preview to resize it.
- Choosing something on the preview brings it into view in the object list.
- On a touch screen, swiping over the preview scrolls. Tap an object first to drag it.

# 0.0.2

- Copy objects, cards and pages between plates, with entities swapped and sizes adjusted.
- Find and replace, with a preview of every match.
- After sending pages, the plate also returns to its start page and runs boot.cmd and online.cmd.

# 0.0.1

First test version: add plates, edit pages with a live preview, edit the linked YAML, symbol and colour pickers, checks, version history, dark mode, and optional sending to the plate.
