---
audience: developer
summary: Trace Eris weather readings and agent changes into HVAC, dashboard data, movement power, lubricant consumption and heat.
---

# Eris weather and movement

[ErisService](../../src/classes/services/ErisService.php) holds the current local weather in the KOR session. [RunningState](../../src/classes/states/RunningState.php) handles agent displacement. The two paths meet at the chassis thermal stat. For the displayed controls see [Weather and movement](../players/environment.md).

## Receive and expire weather

1. Creation calls `listenWeather()` on [CHANNEL_WEATHER](../../src/interfaces/Constants.php) (`-78838783`) with delay 4 and batch 4. Initial conditions are `null` and 0 °C. A system ping broadcasts `report` to the region. The receiver ignores that verb.
2. `weather_listen()` normalizes a single message or batch, splits on spaces and reads condition, temperature in °C and lifetime in seconds. For example, `wet 28.5 15` sets a 15-second sample. The condition maps to `dry`, `wet` or `null` for an unknown token. Missing temperature defaults to zero. Missing or nonpositive duration defaults to 10 seconds.
3. Each report replaces the previous sample and timestamp. The update flag compares the latest condition and temperature with the immediately preceding values. In a batch the last assignment wins. A repeated final reading can suppress an earlier change notification.
4. On a ping after `updated + duration` the service resets stale weather to dry and 0 °C. In this checkout the field is a float and the guard compares it strictly with integer zero (`!== 0`). A zero reading can therefore also expire. There is no separate region check or freshness flag on the temperature returned by the API.
5. During finalization an update dispatches `on_environment_changed` to subscribers. [Widgets](widget-api.md#power-weather-damage-and-stats) receive the scalar condition and Celsius temperature. `getWeather(true)` converts the reading to Fahrenheit.

`reportWeather()` whispers the condition with integer temperature and duration. [HelixController](../../src/classes/controllers/HelixController.php) uses it to announce `dry 100 10` when venting. With HVAC enabled and a hotter chassis, venting also moves body temperature halfway toward ambient.

The Kori `ErisService` event supports `action=apply` and `apply=temp`. The result is `(oldTemperature + clamp(area, 0, 1) × temp) / 2`, with area defaulting to zero. It sets the update flag and returns `temp`. The event leaves the report timestamp, lifetime and weather condition alone.

## Read weather in HVAC and the UI

[HvacService](../../src/classes/services/HvacService.php) reads Eris directly at finalization. Its environment callback is empty. Ambient temperature participates in warm-up, passive exchange and active cooling. Wet weather multiplies the fan conductivity contribution and the radiator transfer coefficient by 0.7. Dry or unknown conditions use 1.0. Passive body conductivity stays separate. The [thermal reference](thermal-system.md) owns the remaining equations.

[InterfaceService](../../src/classes/services/InterfaceService.php) provides the read-only `eris` segment with `condition` and `temperature`. Compare the following displays after a weather update.

- **Diagnostics → Overview → Thermal profile** (`/diagnostics`) and **Diagnostics → Thermal** (`/diagnostics?view=thermal`) render **Ambient** from `eris` independently of `hvac`. The dashboard's **Thermal Monitor** requires the `hvac` segment and only adds ambient when `eris` is present.
- **View temperature history** opens `/diagnostics?view=history&metric=thermal`. [HistoryHelper](../../src/classes/helpers/HistoryHelper.php) samples ambient on pings when Eris exists. The short chart in `src/components/diagnostics/thermal.tsx` only plots chassis and cell.
- In Second Life, **running controller → Report** calls [RenderHelper::renderStatus()](../../src/classes/helpers/RenderHelper.php) and whispers weather in Celsius and Fahrenheit along with power and plugin details.

## Region and parcel information

The base state's agent-change callback requests a parcel lookup when the region-change flag is **absent**. The framework's `SimulatorHelper` reads the parcel key from the headers. It reuses a record with a description updated within one day unless a caller requests fresh data. Refresh occurs on demand.

When a probe is needed, the helper requires a local position and region. It checks that the returned parcel ID matches the request and that both name and description are strings. [SimulatorRepositoryImpl](../../src/classes/repos/SimulatorRepositoryImpl.php) updates [kor_simulators](../../src/classes/models/SimulatorModelImpl.php) by parcel key and preserves unrelated metadata. A later application flush writes the row. This cache provides parcel descriptions independently of Eris and account travel history. The [simulator integration test](../../tests/integration/helpers/SimulatorHelperTest.php) covers cache hits, expiry, forced refresh and parcel isolation.

## Movement and power

[AbstractKorState](../../src/classes/states/AbstractKorState.php) records agent change and information flags in state metadata. Region and teleport flags control [arrival history](tesseracts.md#record-an-arrival). In **Diagnostics → Overview → System event log**, filter by **Transition** for flying or sitting and **Movement** for always-run. [LoggingService](../../src/classes/services/LoggingService.php) records these changes at **Notice** severity. Compare a row's UTC time with **Diagnostics → History → Power draw** or **Reservoirs** to check whether the corresponding interval changed.

`RunningState::on_agent_changed()` passes the local position header to [MovementHelper::calculatePositionDelta()](../../src/classes/helpers/MovementHelper.php). The first observation defaults the previous position to the current one. Each call stores the current vector under `position` for the next straight-line distance calculation. The calculation uses region-local coordinates without a grid offset. Avoid treating it as a continuous odometer across region boundaries.

With servos enabled, `RunningState::on_report_power()` adds **all** applicable flags from the stored sample. The [constants](../../src/interfaces/Constants.php) give the following contributions.

| Flag | Rate adjustment |
|---|---:|
| Walking | +20 W |
| Always run | +101 W |
| In air | +101 W |
| Flying | +303 W |
| Sitting | Subtract the current servo rate |

For example, flying and in-air together add 404 W. These adjustments belong to the state and need not appear as separate device or subsystem entries. [PowerSpringDevice](../../src/classes/devices/PowerSpringDevice.php) substitutes its own calculation. It limits elapsed time to 60 seconds, starts with 1,000 per second, and multiplies by 2 for always-run, 1.5 for walking, 0.5 for sitting and 3 for flying. Region teleports have an additional spring cost.

## Movement lubrication

The movement callback invokes lubrication when walking **or** flying, independently of the servo power check. It skips nonpositive distance or lubricant rate and disabled fluid simulation. [SettingsHelper](../../src/classes/helpers/SettingsHelper.php) looks up controller, profile and account overrides before using defaults.

| Setting | Default |
|---|---:|
| `fluid.lubricant.movement.rate` | 0.01 mL/m |
| `fluid.lubricant.movement.heat_rate` | 0.001 °C/m uncovered |

`calculateUsage()` takes the minimum of `distance × rate` and nonnegative available volume. The [reservoir reading](../../src/classes/helpers/ReservoirHelper.php) totals all contents of the lubricant tank. [FluidsHelper](../../src/classes/helpers/FluidsHelper.php) deducts the consumed amount proportionally across its entries. This is separate from [time-based attrition](thermal-system.md#temperature-and-fluid-loss).

Uncovered distance equals `(required − consumed) / rate`. For a positive heat rate and an existing thermal stat, `applyMovementHeat()` adds `uncovered distance × heat rate × heat capacity` joules. At default rates 100 m with 0.6 mL available leaves 40 m uncovered and adds 0.04 °C before other heat exchange.

[MovementHelperTest](../../tests/unit/MovementHelperTest.php) covers sufficient, absent and partial lubricant. [WeatherCoolingTest](../../tests/unit/WeatherCoolingTest.php) compares simulated dry and wet cooling. Neither exercises receipt of a live region weather message.

[Developer reference](README.md) · [Controller power](controllers-and-power.md) · [Fluid processing](fluid-processing.md)
