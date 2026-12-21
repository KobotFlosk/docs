---
audience: developer
summary: Trace plugin handles to devices, integrate equipment with the dashboard and Light Bus, and inspect item and profile attachment lifecycles.
---

# Device plugins, items and attachments

[Application](../../src/Application.php) wires three separate paths. NueKryL's `PluginService` manages connected hardware. `ItemService` discovers typed objects and opens their use dialogs. [AttachmentService](../../src/classes/services/AttachmentService.php) selects handlers for accessories managed by the current profile.

## Device factory

`PluginService::onCreatePlugin()` selects the class by advertised handle. Plugin persistence uses [DeviceModelImpl](../../src/classes/models/DeviceModelImpl.php) and [DeviceRepositoryImpl](../../src/classes/repos/DeviceRepositoryImpl.php).

| Handle | Class and responsibility |
|---|---|
| `plugin.device.battery` | [PowerBatteryDevice](../../src/classes/devices/PowerBatteryDevice.php) handles external battery readings and calibration. |
| `plugin.device.battery.link` | [PowerBatteryLinkDevice](../../src/classes/devices/PowerBatteryLinkDevice.php) handles a linked battery. |
| `plugin.device.hud.v1` | [HeadsUpDevice](../../src/classes/devices/HeadsUpDevice.php) renders gauges. **Maximize** and **Minimize** correspond to **Show HUD** and **Hide HUD** in the browser. The separate API action `close` closes media. |
| `plugin.device.overhead.v1` | [OverheadDevice](../../src/classes/devices/OverheadDevice.php) renders [overhead text](#overhead-text). In-world **Title** and **Colors** configure it. The card edits the running title. |
| `device.horns.kobot` | [KobotHornsDevice](../../src/classes/devices/KobotHornsDevice.php) exposes **Solid**, **Coils**, **Wired** and **Charge** after **Connect** in the device dialog. |
| `plugin.ext.project-arousal` | [ProjectArousalDevice](../../src/classes/devices/external/ProjectArousalDevice.php) requires a running unit for attachment. Use **Direction** and inspect **Receive** and **Transmit** in-world. |
| `device.synth-womb` | [SynthWombDevice](../../src/classes/devices/SynthWombDevice.php) mounts a retainer and subscribes to stats. The visible count controls **Show Eggs** and **Hide Eggs**. **Lay Egg** remains available. |
| `plugin.device.switch.power` | [SwitchDevice](../../src/classes/devices/SwitchDevice.php) provides a power switch handle with the base controls. |
| `plugin.device.handle` | [HandleDevice](../../src/classes/devices/HandleDevice.php) presence affects the [servo sit restriction](systems.md). |
| `plugin.device.dock` | [DockingDevice](../../src/classes/devices/DockingDevice.php) reports `sustain` watts, initially zero. |
| `plugin.device.shield.v1` | [ShieldDevice](../../src/classes/devices/ShieldDevice.php) applies state-dependent [HERO and ACS defenses](integrity-and-acs.md). |
| Other handles | [NaniteDevice](../../src/classes/devices/NaniteDevice.php) stores generic properties and declares `plugin.generic`. |

[AbstractBaseController](../../src/classes/controllers/AbstractBaseController.php) installs three more device types directly according to [model and version](controllers-and-power.md#model-and-source-selection). The external factory has no dedicated case for [WeaponDevice](../../src/classes/devices/WeaponDevice.php) or [PowerPlasmaDevice](../../src/classes/devices/PowerPlasmaDevice.php). See [Light Bus](light-bus.md#power-effects-and-combat) for weapon messages.

| Internal handle | Implementation | Running controller → Devices |
|---|---|---|
| `plugin.device.battery.internal` | [PowerInternalBatteryDevice](../../src/classes/devices/PowerInternalBatteryDevice.php) | **Internal Power Cell → Adjust Power** |
| `plugin.device.plasma.internal` | [PowerInternalPlasmaDevice](../../src/classes/devices/PowerInternalPlasmaDevice.php) | **Internal Power Cell → Adjust Power** |
| `plugin.power.spring` | [PowerSpringDevice](../../src/classes/devices/PowerSpringDevice.php) | **Spring Power → Adjust Time**. `canDetach()` hides **Remove**. |

## Attach, reconnect and remove

1. `PluginService::tryAttachByType()` checks for an existing handle. A successful `attemptReattach()` checks `canAttach()`, updates the object binding and plugin type, then calls `on_plugin_reattach()`. Rebuild object-specific listeners here.
2. For a new handle, the service constructs the selected class, checks `canAttach()`, registers it and calls `on_plugin_attached()`. [AbstractBaseDevice](../../src/classes/devices/AbstractBaseDevice.php) subscribes to command, Kori, power, HVAC and API services. An item-backed device without an item passes the first result of `itemType()::findItems(true)` to `on_item_discovered()`. Reattachment repeats discovery.
3. `on_report_power()` adds the sum of keyed task loads to `reportPower()` only when `isNanite()` is true. That predicate compares the plugin root and object IDs for equality, independently of the factory class. The base rate is zero. Positive reports feed the [component heat calculation](thermal-system.md#component-integration).
4. Removal by handle calls the plugin's `on_plugin_detached()` and notifies service subscribers. Call the parent from overrides and pair each extra subscription with its cleanup. Check `ShieldDevice` in particular when debugging callbacks after removal. Its detach override currently calls `HeroService::subscribe()` again.

## Dialogs and browser requests

[RunningState](../../src/classes/states/RunningState.php) opens [ManageDevicesDialog](../../src/classes/prefabs/dialogs/ManageDevicesDialog.php) from **Devices** or `!menu devices`. Selecting a short name resolves the handle and passes through `AuthHelper`. In-world buttons combine device-specific choices with **Refresh**, **Remove** for detachable devices and **Access** and **Info** for Nanites.

**Dashboard → Devices** reads the `devices` segment from [InterfaceService](../../src/classes/services/InterfaceService.php). **View all** goes to `/devices`. Clicking a name appends `#` and the encoded handle so the matching card scrolls into view and receives focus.

The **Devices** page (`kor-ui-nextjs/src/app/devices/page.tsx`) reads `plugin-service` by GET on load, on **Refresh** and every 20 seconds. The response maps each class handle to `{name, type, data}`. Check for duplicate class handles when comparing generic peripherals with the in-world list. Two entries using `plugin.generic` share one response key.

In `kor-ui-nextjs/src/components/dashboard/device-card.tsx`, check these conditions when a button is missing or disabled.

- The card takes its title from `data.deviceName`, falling back to `name`, then the handle. The base implementation supplies `actions`, `thermalStat`, `powerRate` and `isNanite`. Only Nanites advertise the common browser actions. Removal depends on `canDetach()` and requires **Remove Device → Remove**.
- [AbstractPowerDevice](../../src/classes/devices/AbstractPowerDevice.php) returns its own value object for GET, omitting the common actions. The browser shows readings. Capacity changes use the in-world dialog.
- The UI adds `show` and `hide` for the HUD handle. `doMaximize()` returns immediately while offline. Other editable controls come from `data.fields`. **Reset** clears the local draft. **Save changes** sends `action=update` and a body keyed by the full field names.
- [Read-only access](dashboard.md#trace-a-launch) or a pending write disables the card's controls. After a successful request the UI refreshes the list. Verify the accessory's response separately.

Target one device by POST with `by=handle`, `handle` and `action`. For example, these parameters request the overhead accessory's information when that action is available.

```json
{"by":"handle","handle":"plugin.device.overhead.v1","action":"device.info"}
```

`device.info` sends `peek`, `device.access` sends `poke` and `device.remove` requests detachment. A successful dispatch can precede the accessory's response. For dynamic verbs, `!device <verb> <args>` checks registrations and forwards a matching command to the plugin object over [Light Bus](light-bus.md).

## Overhead text

The `update` action reads `status.running.title` from request content. Field metadata declares a multiline limit of 2,540 characters. In-world **Title** and **Colors** also edit the running display. Account settings under `overheaddevice.settings` keep `status.running.title`, `status.running.colors`, `status.offline.title` and `status.offline.colors` separately. `overheaddevice.tags` holds per-tag format strings.

`updateTitleText()` prepends the controller configuration's `overhead.manufacturer` line. Tag replacement uses [bracketed tokens](../players/devices-and-attachments.md#customize-overhead-text). `[date:time]` falls through to an empty string and `away:text` is absent from the replacement list. `[shield]` reports presence only. `[hvac:fans]` multiplies retained speed fractions and sums CFM across fans.

Updates run on save and `on_stopping()`. `toastText()` compares serialized `ToastTextHelper::buildParams()` results by index and pushes only changed entries across ten objects. When testing a shorter title, verify that old lines clear.

## Accessory behavior

- **Kobot horns.** The plugin repository stores mode (Coils by default), connected state, direction (Rx by default) and the rendered state. Charge cycles through `rx`, `tx` and null. During `on_conclude()`, Rx queues 1,000 J per elapsed second regardless of the connected flag. Tx resolves LightBusService without sending energy.
- **Project Arousal.** Account settings store `direction` under the handle. The default null value selects both directions, as does `bi`. On attach or reattach the device listens to the plugin root on `ProjectArousalHelper::INSTRUCT_CHANNEL_2` within 10 m. When Rx is enabled it counts each incoming entry before matching `arousal<owner UUID>`. Matching reports set the arousal fraction to `value / max(maximum, 1)` with a source guard against feedback. The Tx callback can send a changed fraction, but this class has no explicit StatsService subscription. Check delivery of `on_stat_change()` and the transmit counter before assuming two-way sync. Going offline detaches it.
- **Synth Womb.** The device reuses the profile's `uterus` retainer or creates a 100 mL one and subscribes to StatsService. Its base draw is zero offline and otherwise `int(100 + 1000 × arousal fraction)` watts. A [Kori](kori.md) `external` event with `action=climax` and matching component (default `uterus`) requests up to 15 mL of organic fluid using the absolute amount, default 10. See [fluid processing](fluid-processing.md) for container behavior. **Show Eggs** and **Hide Eggs** set a visible count of two or zero. **Lay Egg** decrements that count and requests a temporary physical inventory object named `Egg` independently of the retainer.

## In-world items

`ItemService::setItemClasses()` registers [StandardBatteryItem](../../src/classes/items/StandardBatteryItem.php) (`item.battery.cell`), [PlasmaPowerItem](../../src/classes/items/PlasmaPowerItem.php) (`item.plasma.cell`) and [FluidContainerItem](../../src/classes/items/FluidContainerItem.php) (`item.container.fluid`). `!items` opens the framework's discovery dialog. The two power items return null from `useDialog()`.

The fluid container disables repository storage. Follow **KOR Fluid Container → Consume → destination number** in the item dialog to call `transferFluidsTo()` on the selected retainer. Empty or unreachable containers omit **Consume**. On a successful read the dialog hides **Collect** for non-admins. That branch offers coolant or lubricant using the container volume. **Release** and **Refresh** have no dedicated cases in `main_menu_dialog()`.

## Managed attachments

Use `!menu attach` on a running unit, then **Attach → accessory → Attach**. Reopen the same dialog and select an existing entry for **Test** or **Detach**. These are profile actions in Second Life. The browser's **Devices** page manages plugins separately.

[ProfileModelImpl](../../src/classes/models/ProfileModelImpl.php) stores selections through `kor_profile_attachments`. [ManageAttachDialog](../../src/classes/prefabs/dialogs/ManageAttachDialog.php) lists them, opens the catalog and guards the action callback. `AttachmentService::doAttach()` checks for duplicates and the configured maximum (default five). `doDetach()` removes membership. These operations change the profile selection. The accessory must be worn for management to affect it.

NueKryL's attachment service loads the selected classes and calls `on_attachment()` and `on_detachment()`. **Test** requires a loaded instance for `getAttachment($class)->testDialog()`. For an empty catalog or a missing test dialog, compare [repository entries](../../src/classes/repos/AttachmentRepositoryImpl.php), the active profile's collection and the installed handler classes. [AbstractKorAttachment](../../src/classes/attachments/AbstractKorAttachment.php) is the local base class.

The service subscribes to CommandLineService and WidgetService on creation and unsubscribes on destruction. It exports no sandbox functions. While active, its `attach` and `detach` commands resolve the first catalog class whose `getIdentifier()` matches the supplied argument.

## Verification

Run `BASEPATH="$PWD" php tests/integration/run.php` for the [overhead rendering cases](../../tests/integration/devices/OverheadToastTextTest.php). In a test session, reconnect a device with the same handle and a new object ID. Verify that **Info** reaches the new object and that detaching removes the device's power contribution. Separately, switch profiles to check attachment membership and shared overhead settings.

[Developer reference](README.md) · [Player device controls](../players/devices-and-attachments.md) · [Controller history](controller-history.md)
