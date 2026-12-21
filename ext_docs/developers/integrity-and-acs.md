---
audience: developer
summary: Follow controller stats through HERO impacts, shield checks and offline repair, then trace ACS charging, interference and monitor data.
---

# HERO integrity, stats and ACS

[HeroService](../../src/classes/services/HeroService.php) translates collision and repair events into controller integrity changes. [AcsService](../../src/classes/services/AcsService.php) handles station messages and timed interference. A [ShieldDevice](../../src/classes/devices/ShieldDevice.php) can affect both paths. See the [player guide](../players/integrity-and-acs.md) for menu labels and recovery steps.

## Controller stats

[ControllerStatsModelImpl](../../src/classes/models/ControllerStatsModelImpl.php) maps `kor_controller_stats`. The composite key is `cs_object_id` (controller), `cs_type` and `cs_metric`. [StatsHelper](../../src/classes/helpers/StatsHelper.php) handles `stat.integrity`, `stat.arousal` and `stat.temperature`. Read-only instances supply missing defaults without creating rows. Normal reads can create missing rows.

| Metric | Meaning |
|---|---|
| `metric.percent` | Current fraction, default 1.0. Definitions and adjustments clamp to [0, 1]. |
| `metric.quantity` | Base quantity. Temperature defaults to 25 and other types use `stats.default`, falling back to 1,000. |
| `metric.ratio` | Capacity multiplier, default 1.0. |

`calcStatQuantity()` rounds base quantity × ratio to an integer maximum. `fetchStatByQuantity()` multiplies that maximum by the current fraction. A relative quantity change divides the delta by the maximum before adding it to the fraction. For example, base 1,000 and ratio 1.2 give 1,200 maximum points. At 75%, 900 points remain. A 60-point hit leaves 840 points, or 70%.

[StatsService::defineStat()](../../src/classes/services/StatsService.php) publishes new fraction, previous fraction, difference and supplied amount to `on_stat_change`. Direct helper writes follow their own callers' notification paths. HERO publishes `on_integrity` with a signed amount and metric. At stopping, the running stats service subtracts `0.01 × elapsed seconds` from arousal. For chassis temperatures in °C, read [HVAC telemetry](thermal-system.md), since normalized stat storage clamps quantities.

## From collision to shutdown

1. [ManageHeroDialog](../../src/classes/prefabs/dialogs/ManageHeroDialog.php) toggles controller setting `hero.enabled`, which reads as false when missing. At commencement, enabled and non-offline HERO registers `PhysicsCollide` with batch 4, delay 0.75, minimum 8.0 and pass-through names `atos` and `vice`. Finalization removes the listener if disabled or offline.
2. `physics_collide()` requires enabled HERO and positive integrity before processing a batch. It increments the input counter and dispatches a [ProjectileEvent](../../src/classes/types/ProjectileEvent.php) for each collision. HERO's own subscriber stores the event under its fractional Unix timestamp and records an `impact` for [controller history](controller-history.md) **before** the damage check.
3. The event uses positive source mass capped at target mass, falling back to target mass for a nonpositive input. With two moving objects the effective velocity is source speed plus target speed times the angle factor `(angle − π/2) / (π/2)`. With one moving object it uses that speed. Default damage is `limited mass × effective velocity × material factor / 80`. This is the `collideDamage` estimate in the [snapshot](widget-api.md#projectile-payload).
4. Only effective velocity above 1 reaches `calcAffect()`. An ATOS name can carry a signed amount. VICE uses its type or numeric amount rules. The `meleedamage` prefix yields 30. Other nonempty names use default damage. Positive results pass through the shield check and quantity damage. Zero or negative results follow quantity repair.
5. `doDamage()` takes the negative absolute value, `doRepair()` the positive absolute value. Both update only when HERO is enabled. [RunningState](../../src/classes/states/RunningState.php) handles a nonpositive notification by checking for zero integrity, marking the unit broken and transitioning offline if depleted. It also requests a spark effect.

[LightBusService](../../src/classes/services/LightBusService.php) accepts `shield-state` from an attached shield. State 0 offers no defense. State 1 blocks ACS interference only. States 2 and above also reduce eligible HERO projectile damage to zero. The half-damage branch in `doDefend()` is unreachable for ordinary state-1 projectile handling because `canDefend(HeroService)` is false there. Direct HERO adjustments do not run this projectile check.

### Warnings and repair

[ChangeMonitor](../../src/classes/utils/ChangeMonitor.php) initializes its previous value to the first observed fraction. On later changes, HERO takes only the first matching branch. Crossing below 5% or 10% selects a cracked overlay. Moving from below 10% to above 10% removes it. Downward crossings to 25%, 50% or 75% can produce public warnings. A return to full integrity can issue a restoration notice. [Light Bus](light-bus.md) also sends integrity updates and can report broken below 50% on damage or fixed above 75% on repair.

| Path | Units and result |
|---|---|
| Kori `repair` event | [EventHelper::doRepair()](../../src/classes/helpers/EventHelper.php) accepts `metric` and `amount`. Percent is the fallback and caps at 0.1. Quantity caps at 10% of raw base quantity. Returns base `quantity` and updated `percent`. |
| Light Bus | Numeric `heal` divides the value by 100. Numeric `repair` already expects a fraction. `repair start` and `repair stop` report integrity. |
| Widget | [doRepair](widget-api.md#power-weather-and-stats) defaults to quantity. Widgets cannot run during offline recovery. |
| Offline timer | [OfflineState](../../src/classes/states/OfflineState.php) marks damage below 20% during shutdown. With HERO enabled, commencement consumes the broken marker and schedules four `repair_timer` callbacks at five-second intervals. |

Each timer callback below 0.2 reports the **pre-repair** value and adds 0.05. A callback that starts at or above 0.2 attempts boot. From zero the final callback can reach the threshold with no automatic retry. The normal [boot checks](controllers-and-power.md) still apply. `HeroService::isRepairing()` currently returns false independently of that timer.

## ACS station protocol

The shared listener uses [CHANNEL_ACS](../../src/interfaces/Constants.php) (360). Incoming records are comma-separated. Recognized systems are `ACS`, `NS` and `SXD`. The shared listener accepts unaddressed records or verbs prefixed by the owner key and `^`. The device listener also accepts root and object keys. A verb can carry a colon argument. Incoming records reach [on_acs](widget-api.md#acs-message-payload) after handling.

- `hello,charger` elicits a welcome including capabilities when a power source is available. `hello,scanner` can receive a welcome, but the scanner `interface` branch has no registration logic.
- `interface,charger` with a power source replaces the prior charger listener. KOR returns the new channel, electrical power type, capacity divided by 1,000 and capability messages. The listener is filtered to the sending object. `on_stopping()` sends `chargeticks` with current charge divided by 1,000.
- `chargersummary` returns running state, percentage and absolute charge difference divided by 1,000. `charging` transitions set the flag and announce start or stop publicly. Starting clears the abort flag and stopping sets it.
- `setcharge+` and `chargeseconds` queue integer input × 1,000 through the power service with a registered, non-aborting charger. Efficacy below 0.02 requests `stopcharge` and suppresses further ticks. Capability-gated `capacitive` applies input × 1,000 directly. `ionization` uses input × 1,000 for plasma and input / 2 otherwise.
- `travel` updates the ACS travel flag and its servo hold on a state change. The Kori `travel` action changes the servo hold without setting that flag. `disconnect` removes the listener and responds with `goodbye`. The `charge release` and `charger release` commands clear charging, remove the charger interface and release the ACS servo hold. They leave the stored travel flag unchanged.

## Interference lifecycle

`applyInterferences()` uppercases the supplied codes, removes duplicates and unknowns and limits duration to 1–10 whole seconds. An eligible shield returns early without adding a signal or writing history. For applied channels the service replaces intensity and expiry, records the affected subset as one `acs` event, publishes commencement for newly active codes, then an update per code. At the next commencement where `now > timestamp`, it publishes conclusion before removing expired entries.

| [Code](../../src/classes/enums/InterferenceTypeEnum.php) | Current response |
|---|---|
| `M` Motor | Running state requests Half servos. Recovery removes its hold. |
| `N` Sensory | Running state enforces Optics. The in-world message calls it Input. |
| `Y` Memory | Running state enforces Audio. |
| `C` Cortex | [AbstractKorState::tryCommOutput()](../../src/classes/states/AbstractKorState.php) reports interrupted communication. |
| `S` Speaker | `processText()` applies output interference after persona and filter processing. |
| `P` Power | Recorded and shown in ACS. Running state has no specific power adjustment for this code. |

Existing [subsystem holds](systems.md) can remain after recovery. Kori `interference` defaults to intensity 1 and duration 10. [Widgets](widget-api.md#acs-interference) validate intensity in [0, 1] and default to five seconds. For a controlled chat test supply all three arguments, as in `!interference M 0.5 5`. The command handler's numeric `shiftParams()` arguments occupy the lowercase parameter, so they supply no fallback values.

## Browser contracts and verification

| UI path | What to check |
|---|---|
| **Running controller → Manage → HERO** | The **HERO** toggle changes the controller setting. **Stats** sends a public notice. Use Diagnostics for a private read. |
| **Dashboard → HERO Integrity → Impacts** or **Diagnostics → Integrity** (`/diagnostics?view=integrity`) | The **Impacts** count uses the live `hero.collides` map. **Impact history** can use the separate saved `events` report, so counts can differ. Open a row for the source ID, UTC time and pre-shield estimate. |
| **Diagnostics → Power & boot → Boot readiness** (`/diagnostics?view=power`) | Compare **HERO integrity** with the minimum before selecting **Dashboard → System Controls → Boot System**. Only the latter attempts a boot. |
| **ACS** or **Diagnostics → ACS monitor** (`/acs`) | **Interference** and **Interface status** show live samples. **Signal history → All channels** filters recorded rows locally. **Refresh ACS** requests both sources. The page has no charger release or signal reset control. |

- `interface-service` returns `hero: null` while disabled. A GET reads `integrity.percent`, raw `quantity`, `maximumPoints`, `currentPoints` and `collides`. The dashboard falls back to **Base points** if current points are missing. Diagnostics can use persisted impacts instead of the session list.
- GET `acs-service` includes device and handle maps, `interferences`, `charging`, `canTravel`, `serverTime` and `connections` flags for charger and scanner. The UI displays connection state without listener handles. Signal timestamps are absolute Unix expirations. Out-of-range intensity is unavailable in the UI.
- In `kor-ui-nextjs/src/app/acs/`, live polling uses two seconds. A failed poll or six seconds without a fresh sample marks the display stale. Remaining time uses server time plus local elapsed time when possible. History refreshes every ten seconds via `history-helper` with `type=acs`. The fallback keeps up to 60 changed channel observations per unit in the tab. A transient network failure keeps the last controller data.

[History scenarios](../../tests/e2e/cases/ControllerHistoryReportsSignalsAndDiagnosticsAcrossSessionsTest.php) exercise repeated channels, ignored codes and saved impacts. [Telemetry coverage](../../tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php) checks restored reads. In the UI checkout run `node --test tests/ui/acs.test.mjs tests/ui/events.test.mjs tests/ui/diagnostics.test.mjs`. These tests do not simulate physical station replies or viewer overlays.

[Developer reference](README.md) · [Device protocol](light-bus.md) · [Diagnostics](controller-history.md)
