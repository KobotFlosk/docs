---
audience: developer
summary: Trace an HVAC cycle from charging and heat exchange through cooling telemetry, model persistence, component hooks and tests.
---

# Thermal regulation and fluid cooling

[HvacService](../../src/classes/services/HvacService.php) owns the chassis temperature, warm-up latch, cooling state and fan list. It updates the chassis during `on_finalize()`. A dashboard GET reads the resulting state. See [Temperature and cooling](../players/thermal-system.md) for the in-world controls and browser labels.

- To debug a reading, start with [telemetry and persistence](#telemetry-and-persistence).
- To change the model, follow [one update](#one-update), then check [fan control](#fan-control), [fluid exchange](#fluid-exchange) and [charging](#charging-and-discharging).
- To add a heat source, see [component integration](#component-integration) and [verification](#verification).

## Telemetry and persistence

**Dashboard → Thermal Monitor → Cooling** opens **Diagnostics → Thermal** (`/diagnostics?view=thermal`). In `kor-ui-nextjs/src/components/diagnostics/thermal.tsx`, **Thermal profile** selects 15, 30 or 60 minutes of chassis and cell history. **Cooling system** renders the latest fan state. **Device sensors** appears only for devices with a thermal stat. The time buttons affect the chart alone.

To compare enabled and disabled states, touch the running controller in Second Life, open **Manage → HVAC** and toggle the **HVAC** button. Recheck **Diagnostics → Thermal** with **Refresh diagnostics**. With `hvac: null` the dashboard omits **Thermal Monitor**, while Diagnostics still renders the profile with other available sensors and shows **Cooling telemetry unavailable**. An enabled service reporting an empty fan list gives **No fans reported**.

`HvacService::isEnabled()` requires both the application setting `hvac.enabled` (defaults to false) and the controller setting of the same name (reads as true when absent). [ManageHvacDialog](../../src/classes/prefabs/dialogs/ManageHvacDialog.php) calls `enabled(true)` to toggle the controller value and notify subscribers. The framework's `toggleValue()` defaults a missing key to false, so the first toggle on an unset controller can store true even when the dialog already displayed **on**. The application gate still determines availability.

Request the `hvac` segment of an [interface-service](../../src/classes/services/InterfaceService.php) GET. Disabled HVAC returns `null`. An enabled response contains these fields.

| Path under `hvac` | Meaning |
|---|---|
| `thermalStat.objectMass`, `thermalStat.energyJoules`, `thermalStat.temperature` | Chassis mass in kg, integer energy in J and current temperature in °C. |
| `thermalStat.temperatureHistory` | Minute means keyed by Unix seconds at minute start. The chassis retains a rolling 60-minute sample window. Missing minutes have no entry. |
| `cooling.state` | `idle`, `engaged` or `committed` from the most recent cooling decision. |
| `cooling.target`, `cooling.releaseBelow`, `cooling.committedUntil` | Target and release threshold in °C, then a nullable deadline in Unix seconds. The comparison at the release threshold is inclusive. |
| `cooling.fans[]` | Each fan returns `rpm`, `maxRpm` and `cfm`. Idle forces the reported RPM and airflow to zero while preserving the fan object's last setpoint. An empty list means no registered fans. |

`cooling` is GET-only. Compare `eris.temperature` and `eris.condition` for weather, `power.source.thermalStat` for the cell and `devices` for individual sensors. [OverheadDevice](../../src/classes/devices/OverheadDevice.php) reads the fan objects directly and can display a retained speed while the dashboard reports idle.

Distinguish three sources of temperature data when investigating discrepancies.

1. **Service state.** `getThermalStat()` returns the mutable chassis. `getTemperature()` reads a scalar initially set to zero and refreshed at the end of the cycle or by `hvac set temp <°C>`. This command changes the live temperature and writes the controller stat. It can affect subsequent observations. The boolean argument to `getTemperature(true)` selects Fahrenheit.
2. **Controller and reservoir storage.** At creation, HVAC seeds the chassis from [StatsHelper](../../src/classes/helpers/StatsHelper.php) using `fetchStatByQuantity(TEMPERATURE)`. Finalization calls `defineStatByQuantity()`, which divides by `round(quantity × ratio)` and clamps the stored fraction to 0–1. With the default quantity of 25 and ratio of 1, a live 40 °C writes 100% and reads back as 25 °C on reconstruction. Inspect the controller's quantity and ratio if a rebuilt service differs from a running session. Each reservoir stores its own °C in `kor_controller_reservoirs.cr_temperature`.
3. **Diagnostic history.** `ThermalStat::getHistory()` averages logged samples within each minute, including intermediate updates. [Controller history](controller-history.md) independently records available `chassis`, `cell` and `ambient` readings on pings. A cell can report an instantaneous temperature without local history because [AbstractPowerDevice](../../src/classes/devices/AbstractPowerDevice.php) creates its stat with the default zero-minute history.

## One update

`on_created()` constructs a 70 kg body with specific heat 100 J/(kg·°C), giving a heat capacity of 7,000 J/°C. It registers one fan and subscribes to commands and [ErisService](../../src/classes/services/ErisService.php). Weather starts at 0 °C with no condition. The weather listener updates it and a ping resets expired readings to dry, 0 °C.

`on_finalize()` clears any saved HVAC overlay, then returns early if HVAC is disabled. The HVAC tint is temporarily disabled. With HVAC enabled it proceeds in this order.

1. Read elapsed seconds from `AbstractKorState::getElapsedTime()` and backdate the body's last application time. Read ambient temperature and run the initial warm-up if armed.
2. Resolve the cooling state once from the post-warm-up temperature. Save the deadline and the `activeCoolingThisCycle` flag.
3. Exchange heat with coolant and lubricant, then exchange heat between those fluids and the environment. Mix returning coolant into its reservoir.
4. Sample the body again, calculate fan speed if active and exchange heat with the air. The service saves this **post-fluid, pre-air** sample as `previousTemp` for the next cycle.
5. Poll `on_report_temperature()` on HVAC subscribers. Compute their aggregate, then send the mutable body to `on_temperature_report()` for component exchange.
6. Copy the final body temperature into the service scalar and write it through `StatsHelper`.

The cooling decision precedes several exchanges. A reading just below 40 °C alongside `engaged` can be consistent with this order.

### Heat exchange

[ThermalStat](../../src/classes/types/ThermalStat.php) stores integer capacity and energy, with floating-point temperature. A direct `applyJoules(Q)` raises temperature by `Q / capacity` for positive capacity. A 5,000 J input alone raises the chassis by about 0.71 °C. The energy counter truncates each applied delta to an integer, so computing temperature from that counter can lose precision.

`applyStat()` computes a shared equilibrium and moves partway toward it. The inputs are two capacities `C1` and `C2`, temperatures `T1` and `T2`, conductivity `k` and elapsed seconds `dt`.

```text
equilibrium = (C1 × T1 + C2 × T2) / (C1 + C2)
Q = C1 × (equilibrium − T1) × (1 − exp(−0.1 × k × dt))
```

The first body receives `Q`, the second receives `−Q`. A nonpositive combined capacity exits early. The environment uses a temporary 1,000,000 kg stat. Air hotter than the chassis can heat it even with fans running.

Pass `dt` explicitly for repeatable exchanges. Without it, `applyStat()` uses time since the last application and substitutes 0.1 s for intervals below 0.001 s. With explicit `dt`, the exchange leaves both timestamps unchanged. HVAC imposes no upper bound on the elapsed interval.

### Warm-up and baseline losses

`MAINTENANCE_TEMP` and `WARMUP_TARGET_TEMP` are 40 °C. Below target, `applyWarmUpHeat()` injects `max(40 − ambient, 1) × capacity / 90` watts for the elapsed interval. This is about 3,111 W at 0 °C. `WARMUP_TIME_SECONDS` is a nominal 90 s and `WARMUP_TAPER_BAND` is zero. Long updates can overshoot. Nonpositive elapsed time or capacity skips heating.

The `warmUpComplete` latch sets when the body reaches target. It re-arms only at or below ambient plus `WARMUP_REARM_DELTA` (5 °C). This prevents a low-load dip from triggering repeated warm-up bursts. `PASSIVE_ENV_CONDUCTIVITY` is always 0.01333 during an enabled cycle. At 40 °C above ambient it removes about 373 J in one second, the `NORMAL_USE_W` calibration point.

## Fan control

`resolveCoolingState()` returns `[state, committedUntil, active]`. Its inputs include the current time, the target, the floor and the commitment duration.

| Previous state | Decision sample | Next state and effect |
|---|---|---|
| Any | Above 40 °C | `engaged`, active, clear deadline. |
| `idle` | At or below 40 °C | Stay idle, inactive. |
| `engaged` | At or below 40 °C | `committed`, active, deadline = now + 30 s. |
| `committed` | At or below 37 °C and deadline reached or absent | `idle`, inactive, clear deadline. |
| `committed` | Any other reading at or below 40 °C | Remain active with the same deadline. |

The 37 °C floor is `MAINTENANCE_TEMP − HYSTERESIS_DELTA` and 30 s is `COMMITMENT_SECONDS`. Only the fan follows the committed flag. The fluid paths test current temperatures separately.

[SystemFan](../../src/classes/types/SystemFan.php) defaults to 5,000 RPM, 500 CFM and a minimum of 5% of maximum RPM. HVAC constructs its default with `minSpeed: 1.0` for a much smaller minimum. Use `addFan()`, `getFans()` and `removeFan(index)`. Removal reindexes the array.

For active fans, `calculateTargetFanSpeed()` requests one speed for all fans. Each clamps to its own limits. A request of zero at or below target therefore produces minimum speed while committed.

```text
requested RPM = required k × highest maxRPM / (0.035 × sum(maxCFM))
actual CFM per fan = maxCFM × actual RPM / maxRPM
body-to-air k = 0.01333 + weather × sum(0.035 × actual CFM)
```

The active term vanishes when idle, when no fans exist or when elapsed time is nonpositive. The weather multiplier is 0.7 for wet conditions and 1 for dry or unknown. HVAC also applies it to the entire radiator term, including passive radiator exchange.

### Dynamic conductivity

`calculateTargetFanSpeed()` and `calculateFluidConductivity()` compare three requests above target. Let `T` be the current temperature for the circuit, `E` its receiving temperature, and `ΔT` the change in body temperature against `previousTemp`. Fluid circuits use the body change before reservoir exchange. Fans use the change after reservoir exchange. The first cycle uses zero change.

```text
tCool = max(3 × timeAboveTarget, 30 s)
time term = −10 × ln((40 − E) / (T − E)) / tCool
rate term = 0.5 × (ΔT / dt) / (0.1 × (T − E))   if ΔT > 0 and dt > 0, else 0
excess term = min((T − 40) / 60, 1) × ceiling
required k = max(time term, rate term, excess term)
```

`getTimeAboveTarget()` looks back to the most recent minute average at or below target and uses at least 1 s. If none qualifies, it uses the oldest entry's age with a 60 s minimum, or 60 s for no history. `COOLING_TIME_FACTOR` is 3 and `RATE_BOOST_MULTIPLIER` is 0.5. The proportional ceilings are 0.08 for fans and 0.1 for the two fluid circuits. The 100 °C point saturates the excess term. There is no chassis temperature clamp here. When `T > 40` and `E ≥ 40`, the helper requests maximum effort instead of evaluating the logarithm.

## Fluid exchange

`applyFluidCooling()` requires `FluidsHelper::isEnabled()`. It exits when both circulating coolant and stored lubricant are absent. Exceptions are logged with `Fluid cooling skipped` and the rest of HVAC continues. [Fluid processing](fluid-processing.md) covers collection, transfers, filtering and capacity.

Define the coolant volume for this cycle as `Vc = min(rate × dt, stored mL)`. Lubricant uses its full stored volume `Vl`. Each circuit's level, `Lc` or `Ll`, is that participating volume divided by `max(tank capacity, 1)`. Apply the following exchanges in order.

| Pair | Conductivity passed to `applyStat()` |
|---|---|
| Body → coolant | Dynamic 0.5–170 times `Lc` when the body exceeds both 40 °C and coolant temperature. Otherwise zero. The coolant temperature is `E`. |
| Body ↔ lubricant | `0.05 × Ll` in either direction regardless of target. |
| Coolant ↔ air | Dynamic 0.05–70 if `max(body, coolant)` after the two exchanges exceeds 40 °C. Otherwise 0.0001. Multiply either value by `Lc × weather`. The hotter of body and coolant sets `T`, and ambient sets `E`. |
| Lubricant ↔ air | `0.01 × Ll` through the reservoir walls. |

For example, a 1,000 mL tank with at least 50 mL at 5 mL/s over 10 s contributes **50 mL** and `Lc = 0.05`, even when full. The constructor defaults to 5 mL/s, while the mapped column default is 0.1. Read the actual rate. [ManageReservoirsDialog](../../src/classes/prefabs/dialogs/ManageReservoirsDialog.php) offers 1, 2, 5, 10, 15 and 20 mL/s.

### Composition and mixing

`getFluidThermalStat()` weights density and specific heat separately by snapshot amounts. An empty collection falls back to the reservoir type.

| Fluid | Density in kg/L | Specific heat in J/(kg·°C) | Capacity for 1 L |
|---|---:|---:|---:|
| Coolant | 1.0 | 5,000 | 5,000 J/°C |
| Lubricant | 0.9 | 2,500 | 2,250 J/°C |
| Other | 1.0 | 1,000 | 1,000 J/°C |

Mass is participating liters times weighted density. For 70% coolant and 30% other fluid the weighted specific heat is 3,800. At 50 mL this gives 190 J/°C, versus 250 for pure coolant. Composition enters through mass and specific heat without another purity factor. The helper floors its local capacity estimate at 1 for energy initialization. `ThermalStat` recomputes integer capacity from mass and integer specific heat, so very small samples can still have zero capacity.

After exchange, `saveFluidThermalStat()` writes the stat temperature directly for full-volume, zero-volume or empty cases. A partial return uses a volume-weighted average.

```text
final = (circulated × returnTemperature + (stored − circulated) × originalTemperature) / stored
```

If 1 mL returns at 100 °C to 999 mL at 25 °C, the reservoir becomes 25.075 °C. The full lubricant volume takes the direct path.

## Temperature and fluid loss

[RunningState::on_stopping()](../../src/classes/states/RunningState.php) applies attrition separately from HVAC whenever fluids are enabled. [FluidsHelper](../../src/classes/helpers/FluidsHelper.php) starts at `rate / 10,000` mL/s. The lubricant reservoir can adjust this base for arousal as described in [fluid processing](fluid-processing.md). For each stored fluid entry, subtract at most its available amount using `base × multiplier × elapsed seconds`, then prune depleted entries. The rate applies per entry without prorating by volume.

For reservoir temperature `T` in °C, let `x = max(T − 20, 0) / 40`.

| Snapshot type | Multiplier | At 140 °C |
|---|---|---:|
| Coolant | `0.01 × (1 + 0.2 × min(max(T − 80, 0), 120) / 120)` | 0.011 |
| Lubricant or unknown | `0.1 × (1 + x)` | 0.4 |
| Organic | `1 + 1.5 × x` | 5.5 |

A single coolant entry at 60 °C and 5 mL/s loses 0.018 mL per hour to this calculation alone. Circulated volume returns to the tank. Transfers and other consumption can change the level independently.

## Charging and discharging

When the device and HVAC are enabled, `AbstractPowerDevice::applyCharge()` calculates thermal loss **after** the optional `limitCharge()` and **before** bounding stored charge to cell capacity. Let `A` be the absolute post-limit transfer in joules. [PowerService](../../src/classes/services/PowerService.php) uses 5% on charge and 2% on discharge.

```text
rawHeat = A × lossCoefficient
applied = min(rawHeat, A × chassisCapacity / 1,000,000)
```

`rateCappedChargeHeat()` returns zero for zero transfer, nonpositive raw heat or nonpositive capacity. The amount already includes elapsed time. With a 7,000 J/°C chassis, a 1 MJ charge produces 50,000 J raw heat and applies 7,000 J **each** to the body and cell. The direct chassis rise is 1 °C. The cell uses its own mass and 1,000 J/(kg·°C) specific heat. With no body stat only the cell receives raw heat.

The cap limits this contribution alone. Component exchange and warm-up can still raise the measured temperature. `maximumThermalCharge()` estimates headroom to 100 °C with the raw loss coefficient. `applyCharge()` does not call that estimator.

## Component integration

Prefer [AbstractBaseDevice](../../src/classes/devices/AbstractBaseDevice.php) or [AbstractBaseSystem](../../src/classes/systems/AbstractBaseSystem.php). The base handlers add positive `on_report_power() × elapsed` joules to their own stat and then exchange heat with the chassis. Devices subscribe on attach and unsubscribe on detach. Subsystems register through [SystemService](../../src/classes/services/SystemService.php), which also exchanges heat while folding subsystem reports. Preserve those parent lifecycle calls and avoid adding device heat twice.

### Register a standalone component

1. Implement [HvacSubscriber](../../src/interfaces/services/HvacSubscriber.php), use [ThermalStatTrait](../../src/traits/types/ThermalStatTrait.php) and initialize a stat with `ThermalStat::fromTemperature($massKg, $initialCelsius, $specificHeat)`.
2. Subscribe to `HvacService::getInstance()` during setup, unsubscribe on teardown and implement `on_service_enabled()` for controller toggles.
3. Return the local stat or `null` from `on_report_temperature()`. The aggregate uses capacity-weighted temperatures, but `on_finalize()` never assigns the returned aggregate to the body. A returned stat on its own cannot heat the chassis.
4. Exchange heat in `on_temperature_report(ThermalStat $body)`. For a powered component with a custom conductivity, the core of that callback can look like this.

```php
$dt = AbstractKorState::getElapsedTime();
$local = $this->getThermalStat();
$local?->applyJoules(max(0, $watts) * $dt, false);
$local?->applyStat($body, $conductivity, $dt);
```

The [Light Bus](light-bus.md) sends the temperature it sees in this callback. [Widgets](widget-api.md#thermal-payload) receive a snapshot. Another subscriber can change the shared body before the final scalar is saved.

## Verification

Run from the repository root. Setting `BASEPATH` keeps the framework logger under the checkout during isolated fluid tests.

```sh
BASEPATH="$PWD" php vendor/bin/phpunit --configuration phpunit.xml.dist \
  --filter 'Thermal|ChargeHeatRateCap|FanHysteresis|SystemFan|WeatherCooling|FluidAttrition|FluidFlowCalculation'
php tests/e2e/execute.php tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php
```

| Change | Coverage under [tests/unit](../../tests/unit/) |
|---|---|
| Exchange, warm-up or history | `ThermalCalculationTest`, `ThermalWarmUpTest`, `ThermalStatHistoryTest` |
| Fan transitions, speed and wet weather | `FanHysteresisTest`, `SystemFanTest`, `WeatherCoolingTest` |
| Charge cap and sustained load | `ChargeHeatRateCapTest`, `ThermalDurationTest`, `ThermalMaintenanceTest` |
| Mixtures, flow and losses | `ThermalFluidCoolingTest`, `FluidFlowCalculationTest`, `FluidAttritionTest` |

[ThermalMaintenanceTest](../../tests/unit/ThermalMaintenanceTest.php) uses one-second steps, 0 °C ambient and a full liter of coolant. It applies device heat directly and simulates conductivity inline. It omits reservoir flow limits, lubricant and subscriber dispatch. Use its assertions as regression checks for that fixture.

- At 373 W the body must reach 39 °C within 120 s. The last minute of the 30-minute run must average 35–45 °C with a range under 10 °C.
- The 20-minute trials at 313, 373 and 500 W must give increasing final-minute means.
- A pre-warmed chassis charging at 1 MJ/s for 120 s must peak above 70 °C and below 100 °C in this simulation.

The [restored-session case](../../tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php) verifies the enable gates, GET shape, fan masking and preservation of speed on read. It sets cooling states directly. Use `FanHysteresisTest` for transition logic.

### Troubleshooting

| Symptom | Check first |
|---|---|
| Lower device power raises the mean or produces repeated heat bursts | Check the latch, ambient + 5 °C re-arm threshold, elapsed seconds and zero body-to-coolant transfer below target. |
| Charging produces no visible change or an extreme spike | Trace the post-limit amount and both heat applications. Compare body capacity, fan minimum RPM, dynamic floors and actual rate terms. |
| Fan switches repeatedly near target | Inspect the previous state, deadline and `activeCoolingThisCycle`. Read the pre-fluid sample when reproducing a transition. |
| Chassis warms while coolant stays cold | Compare `THERMAL: Coolant flow-limited`, `THERMAL: Fluid stat` and `THERMAL: Reservoir mixing` logs. Check the transfer guard and the order of the two exchanges. |
| Unexpected drop during venting | [HelixController::doExhaust()](../../src/classes/controllers/HelixController.php) moves a hotter chassis halfway toward ambient when HVAC is enabled. |
| Intermittent history average mismatch | Sample keys use six decimal places of wall-clock time. Two writes can share a key or straddle a minute boundary in `testHistoryLogging`. Inspect raw timestamps before changing the formula. |

[Developer reference](README.md) · [Fluid processing](fluid-processing.md) · [Controller history](controller-history.md)
