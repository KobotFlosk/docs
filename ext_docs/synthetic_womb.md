# Synthetic Womb

The Synthetic Womb is a KOR device with a small set of functions: manual egg laying, egg visibility controls, particle effects, and an internal fluid retainer. Once paired/connected to KOR, open **Devices → the womb's entry → Lay Egg** from the running-state menu.

## Menu controls

| Button | Behavior |
| --- | --- |
| **Lay Egg** | Rezzes the inventory object named `Egg` through the `VO` prim, with physical and temporary flags, a collision sound, and a randomly selected laying sound. Also hides one of the two displayed eggs. |
| **Hide Eggs** | Hides both displayed eggs (`E1` and `E2`). Available when at least one is visible. |
| **Show Eggs** | Restores both displayed eggs. Available when fewer than two are visible. |
| **Refresh** | Refreshes the device menu. |
| **Remove** | Disconnects the device plugin from KOR. |

The menu also displays power usage and the associated component's fluid contents.

**The two displayed eggs are not a supply limit.** The counter starts at two and only controls visibility. `Lay Egg` remains available at zero; the handler still requests another egg rez. `Show Eggs` restores the display without producing or replenishing a tracked resource. The linked object must provide the expected `Egg` inventory object and named prims for these actions to work in-world.

## Other implemented behavior

- **Fluid storage:** On connection, the device reuses a `uterus` retainer component or requests creation of one labelled `Uterus` with a default capacity of **100 ml**. Existing component settings are retained.
- **External fluid input:** An `external` event with `action=climax` collects organic fluid when its target component matches the womb's component. The target defaults to `uterus`; the requested amount defaults to **10 ml**, is converted to an absolute value, and is capped at **15 ml** before collection.
- **Power:** The device reports `100 + (arousal fraction × 1000)` while not offline: **100–1100 W** across 0–100% arousal. Its base draw is **0 W** offline. It participates in the shared [thermal system](thermal_system.md).
- **Visual effects:** State changes configure ovum particles on the left/right prims, using profile primary and secondary colors. Entering offline sets their burst count to zero; other state changes use a fixed intensity of `0.5`.
- **Dripping particles:** While not offline, stat-change callbacks enable dripping above a supplied fraction of `0.4` and clear it otherwise. Although the helper names refer to arousal, the current callback does **not** filter the stat type, so other stat changes can affect this effect too.

## Current limits

The womb device code contains no pregnancy, fertilization, gestation, hatching, automatic egg production, laying cooldown, or fluid cost for laying. Its ovulation-related methods produce visual particles. The egg-laying handler does not check fluid level, arousal, or the visible egg count before requesting a rez.

This describes the PHP implementation; it does not verify in-world assets or any scripts inside the rezzed egg.

## Implementation references

- [SynthWombDevice.php](../src/classes/devices/SynthWombDevice.php): device handle `device.synth-womb`, menu actions, component setup, effects, power, and external events.
- [Application.php](../src/Application.php): registers the device handle with the plugin system.
- [RunningState.php](../src/classes/states/RunningState.php) and [ManageDevicesDialog.php](../src/classes/prefabs/dialogs/ManageDevicesDialog.php): expose connected devices through the main menu.
- [AbstractBaseDevice.php](../src/classes/devices/AbstractBaseDevice.php): shared menu controls and service subscriptions.
- [Fluid processing](fluid_processing.md): shared retainer and reservoir behavior.

*Last checked against source: 2026-09-21.*
