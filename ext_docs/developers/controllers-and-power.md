---
audience: developer
summary: Resolve controller models and cells, distinguish boot checks from transitions, trace charge accounting and follow Nexus key state.
---

# Controller selection, boot and power

[Application](../../src/Application.php) validates the product ID as a UUID, checks the release against BETA, RC-1 and RC-2 and checks the lowercase product name against [ControllerHelper::getControllers()](../../src/classes/helpers/ControllerHelper.php). The helper resolves `VersionHelper::getObjectParams()['name']` to a controller instance. Its Generic fallback does not by itself admit an unlisted product through validation.

The controller ID scopes settings, stats, reservoirs and [history](controller-history.md). `fetchController()` may insert a record for the current account. Use existing-row lookups on read paths where creation would be a side effect.

## Model and source selection

[AbstractBaseController::getPowerSource()](../../src/classes/controllers/AbstractBaseController.php) selects from the controller's `internalPowerSourceType()`. An internal source is looked up by class. A normal lookup can attach a new plugin using the root object key. `optionalPowerSource(create: false)` only reads an existing one.

Use the product name and release from the owner message in [AbstractKorState::on_system_init()](../../src/classes/states/AbstractKorState.php). The first column is the catalog key used in validation. The storage column identifies the prim returned for `ControllerPrimEnum::STORAGE`, used by the [installer](../../src/classes/modules/InstallerModule.php).

| Key | Implementation | Storage | Source | Behavior to check in-world |
|---|---|---|---|---|
| `echo` | [EchoController](../../src/classes/controllers/EchoController.php) | `K_Storage` | Plasma | `on_conclude()` varies ring speed and glow on movement changes. |
| `generic` | [GenericController](../../src/classes/controllers/GenericController.php) | `K_Storage` | Plasma | Optional power sounds and a `K_Surface` surface. |
| `helix` | [HelixController](../../src/classes/controllers/HelixController.php) | `K_Processor` | Plasma | [`!helix vent`](thermal-system.md#troubleshooting) requires an online controller and a clear `venting` flag. |
| `prisma` | [PrismaController](../../src/classes/controllers/PrismaController.php) | `K_Storage` | Plasma | `updatePowerIndicator()` uses the charge fraction for core glow. |
| `rk1` | [RubberKingdomController](../../src/classes/controllers/RubberKingdomController.php) | `K_Kore` | Plasma | RK1 animates the power indicator on face 5 of `K_Hologram` while running. |
| `wauf` | [FlowerController](../../src/classes/controllers/FlowerController.php) | `K_Storage` | Plasma | WAU Flower inherits standard touches and power behavior. |
| `fdm` | [FloppyDriveController](../../src/classes/controllers/FloppyDriveController.php) | `K_Floppy` | Internal battery | `getName()` returns `kor64fd`. State entry moves the disk. Online activity triggers drive sounds. |
| `ctm` | [CassetteTapeController](../../src/classes/controllers/CassetteTapeController.php) | `K_Cassette` | Internal battery | `getName()` returns `kor64ct`. While running, **Eject** enters OfflineState, **Stop** and **Play** call `SystemServos::doEnforce(false/true)`. Other media buttons announce touches only. |
| `trailblazer` | [TrailblazerController](../../src/classes/controllers/TrailblazerController.php) | `K_Memory` | Release-dependent | Only the exact string `RC-2` selects the internal battery. Other spellings can pass the case-insensitive release gate and still use external lookup. |
| `nexus` | [NexusController](../../src/classes/controllers/NexusController.php) | `K_Storage` | Spring | `canCharge()` returns false. The visitor menu handles [winding and key transfer](#the-nexus-key). |

[AbstractPlasmaController](../../src/classes/controllers/AbstractPlasmaController.php) selects `PowerInternalPlasmaDevice` (ionization) and rejects the external `PowerBatteryDevice` class. [AbstractBatteryController](../../src/classes/controllers/AbstractBatteryController.php) selects `PowerInternalBatteryDevice` (capacitive). Trailblazer's external path tries `PowerBatteryLinkDevice` before `PowerBatteryDevice`, then returns no source. [AbstractSpringController](../../src/classes/controllers/AbstractSpringController.php) selects `PowerSpringDevice` (mechanical tension) and rejects additional power-device subclasses in `canPlugin()`.

## Trace a power control

| UI entry | Implementation and observable result |
|---|---|
| **Dashboard → Power Core → Power draw** | `kor-ui-nextjs/src/components/dashboard/power-panel.tsx` displays `power.source` and lists positive system and device loads in descending order. The **Power & boot diagnostics** link opens `/diagnostics?view=power`. |
| **Diagnostics → Power & boot** | `src/components/diagnostics/power.tsx` in the UI renders **Stored energy**, **Boot readiness** and **Power distribution**. The distribution includes nonzero supplies and draws. `powerFlows()` prefers individual device readings and falls back to `power.usage.devices` if none have finite rates. |
| **Dashboard → System Controls → Boot System** or **Shut Down** | `systems-panel.tsx` requests a state transition. Shutdown requires a browser confirmation. Verify `running` on the next snapshot. The offline controller's **Boot** and the running controller's **Shutdown** dispatch directly from in-world menus. |
| Running controller → **Devices → Internal Power Cell → Adjust Power** or **Spring Power → Adjust Time** | The [device dialog](devices-and-attachments.md#dialogs-and-browser-requests) changes capacity. The browser displays charge and capacity. Plasma uses the plugin name **Internal Power Cell** in the menu and the rendered name **Plasma Power Cell** in the source reading. |
| HUD battery gauge | [HeadsUpDevice](../../src/classes/devices/HeadsUpDevice.php) calls `renderPowerDetail()` and sends a public notice. The browser derives its percentage from the source snapshot. For a spring, check the in-world movement-based time separately from the browser's charge divided by watts. |

## Boot checks and transitions

[OfflineState::bootReadiness()](../../src/classes/states/OfflineState.php) powers the `boot` segment of an [interface-service](../../src/classes/services/InterfaceService.php) GET. It reads the current source without creation and uses a read-only StatsHelper. Percentages here are fractions. The browser uses this snapshot to label readiness, independently of `running`.

| Check | Readiness rule |
|---|---|
| `installing` | Must be false. |
| `heroEnabled`, `integrity`, `minimumIntegrity` | When HERO is enabled, integrity must be at least 0.20. Otherwise the check passes with null integrity. |
| `sourcePresent`, `charge`, `minimumCharge` | A source must exist. Charge must exceed 0.05 or qualify for reserve. A missing source returns null charge. |
| `requiresAuxiliary`, `canUseAuxiliary` | An existing source at or below 0.05 requires reserve. A transfer needs an available reserve, an enabled `AbstractPowerDevice` and sufficient resulting charge. |
| `auxiliaryAvailable`, `auxiliaryFraction`, `auxiliaryRearmAbove` | Controller setting `auxiliary.power` defaults true. A transfer adds 0.10 of capacity. A system ping re-arms above 0.90. |

The dashboard posts `affect=state` with `action=boot` or `shutdown`. The current state's `on_api()` also accepts `power` for its corresponding transition. In-world Boot and the offline `boot` command call `doBoot()`. A successful `boot silent` or `boot quiet` writes the account's silent mode, and `boot verbose` clears it.

`doBoot()` checks installer, integrity and source in order, allowing creation of an internal source. Low charge invokes [PowerService::tryAuxiliary()](../../src/classes/services/PowerService.php), clears the available reserve and retries boot on a true return. This path checks availability but skips the readiness helper's transfer test. A disabled source ignores `setCharge()`, so the retry can fail after consuming the reserve. A running, enabled power device enters OfflineState on a ping **below** 5%. At exactly 5%, a running unit can continue but a fresh boot requires reserve.

## Charge accounting

1. `PowerService::on_finalize()` collects the next wattage from subscribers. With elapsed seconds `dt`, the net energy for the interval is `−previousWatts × dt + queuedJoules`. For example, 400 W for 5 s and a +3,000 J adjustment yield +1,000 J even if the new rate is 600 W.
2. `adjustCharge()` accumulates integer joules. Its efficiency argument is currently unused. The service stores the new rate, dispatches `on_power_report(newRate, dt, netJoules)` while online, and clears the queue even offline.
3. [AbstractPowerDevice](../../src/classes/devices/AbstractPowerDevice.php) applies the report with limiting enabled. Its default per-call bound is ±capacity / abs(`charge.limit`), with a default divisor of 100. [PowerPlasmaDevice](../../src/classes/devices/PowerPlasmaDevice.php) additionally scales positive limited transfers by `1 − clamp(charge / (0.7 × capacity), 0, 1)`. At 35% charge half the bounded input remains. At 70% the limited gain reaches zero.
4. `applyCharge()` skips disabled sources, computes [thermal loss](thermal-system.md#charging-and-discharging) on the post-limit amount and clamps stored energy to 0–capacity. Direct `setCharge()` only imposes a zero floor while enabled. Changing capacity alone leaves energy unchanged. **Adjust Power** adds or subtracts current watts × 3,600 × selected hours, and rejects nonpositive resulting capacity.

[ACS](integrity-and-acs.md) charger commands `setcharge+` and `chargeseconds` queue value × 1,000 J for the applicable charger and can abort when tested efficacy falls below 2%. Capability-specific `ionization` on plasma and `capacitive` on batteries call `applyCharge()` directly without the ordinary limit. Preserve this distinction when reproducing charging behavior.

The `power` segment contains `total`, `usage.systems`, `usage.devices` and `source`. Usage is keyed by short class name, so same-class devices can overwrite one another. The total includes [movement and subsystems](systems.md#account-for-the-total-draw) and other subscribers. The source includes `charge` and `chargeCapacity` in J, fractional `powerCharge`, `powerType`, `chargeCapabilities` and `render.powerLevel`. A missing source yields an empty value object.

### Cells and storage

- [Internal battery](../../src/classes/devices/PowerInternalBatteryDevice.php) and [internal plasma](../../src/classes/devices/PowerInternalPlasmaDevice.php) enable on attachment, default to 10,000,000 J capacity and charge, and save `charge.capacity` and `charge` to controller settings on enabled pings.
- [External batteries](../../src/classes/devices/PowerBatteryDevice.php) require offline attachment and a compatible controller. A non-Nanite battery discovers a [StandardBatteryItem](../../src/classes/items/StandardBatteryItem.php). The device reads the first matching item's charge and capacity and writes back charge on ping. [Light Bus](light-bus.md) covers Nanite calibration.
- [PowerBatteryLinkDevice](../../src/classes/devices/PowerBatteryLinkDevice.php) uses the `battery` linkset data entry. An array response enables the device and defaults missing `charge` or `capacity` to 60,000,000 J. Pings write both values.
- `item.battery.cell` and [item.plasma.cell](../../src/classes/items/PlasmaPowerItem.php) register with ItemService. Both `useDialog()` methods return null. Their creation prompts say kilojoules, but the handlers pass the entered value directly to capacity. Check units on imported fixtures. Internal devices bypass item discovery.

## The Nexus key

[PowerSpringDevice](../../src/classes/devices/PowerSpringDevice.php) defaults to 14,400,000 J and persists the same two controller settings as the internal cells. It replaces net joules in the report with its own drain. Start with 1,000 J/s for at most 60 s per report. Multiply by 2 for always run, 1.5 for walking, 0.5 for sitting and 3 for flying. The multipliers stack. When region change and teleport flags coincide, add one sixth of capacity to the drain. The spring bypasses ordinary transfer limiting. Its display divides projected energy by 60,000 to estimate turns, while a physical turn adds one sixth of capacity. **Adjust Time** changes capacity in 30- or 60-minute increments at the base rate.

[NexusController](../../src/classes/controllers/NexusController.php) separates the wearer menu from the **Doll Unit** dialog. With no holder, the lock hides Take Key, tier 3 trust exposes the visitor lock control, and offline hides Jam Key. With a holder, other visitors cannot open the menu. The holder gets Drop Key, Insert Key, Access Unit, RLV and Drag/Drop Doll, subject to the wearer-specific branch.

- **Turn Key** adds `capacity / 6`. When projected charge exceeds capacity plus 99% of that increment, `random_int(0, 100) < 20` applies a negative double increment and break warning. Other over-winds warn and apply the usual capped increment.
- **Take Key** hides the installed key, rezzes `KEY`, registers the listener and requests attachment. Removal applies teleport restrictions. Attach commencement records the holder and grants single access. Drop detaches the held object and rezzes a replacement at its previous transform, requesting deletion after 60 s if unclaimed.
- **Insert Key** and a matching conclusion call `doKeyReturned()`, restoring visibility, releasing the controller's teleport rules, revoking single access and clearing the holder. A missed pong instead clears holder metadata, removes the listener, shows the key and requests detachment. That branch does not call the full return routine. Verify access and restrictions separately on lost-key recovery.
- **Jam Key** requests Halt, Optics and Audio restrictions, and an animation. Unjam releases those overrides. **Drag Doll** starts [follow](access-and-follow.md) with a servo halt, and Drop Doll releases that follow.

## Verification

[ControllerCatalogTest](../../tests/integration/controllers/ControllerCatalogTest.php) guards catalog keys and concrete classes. [TelemetryRestoredSessionReportsReadOnlyStatusTest](../../tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php) checks readiness, thresholds, reserve flags and side-effect-free polling. Recheck in-world rez permissions, holder handoff and key return separately when changing Nexus behavior.

```sh
BASEPATH="$PWD" php tests/integration/run.php
php tests/e2e/execute.php tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php
```

[Developer reference](README.md) · [Player power guide](../players/controllers-and-power.md) · [Device plugins](devices-and-attachments.md)
