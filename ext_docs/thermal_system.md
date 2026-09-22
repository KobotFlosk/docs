### Thermal and Fluid Simulation System

This document outlines the implementation, physics, and logic of the KOR thermal management system, including its integration with fluid reservoirs.

---

#### 1. Core Physics: `ThermalStat`
The system uses a physically-inspired model rather than simple linear temperature changes.

- **Energy Conservation**: Each component has a `ThermalStat` defined by `Mass (kg)`, `Specific Heat (J/kg°C)`, and `Temperature (°C)`. Total energy is tracked in Joules.
- **Newton's Law of Cooling**: Heat transfer between two objects (or an object and the environment) uses exponential decay towards equilibrium:
  `dT = (T_equilibrium - T_initial) * (1 - exp(-k * dt))`
  where `k` is a conductivity coefficient and `dt` is the elapsed time.
- **Time Scaling**: All calculations are scaled by the actual time passed between requests (`AbstractKorState::getElapsedTime()`), ensuring consistent behavior regardless of request frequency.

##### 1.1 Thermal Configuration
- **Body Mass**: 70 kg
- **Body Specific Heat**: 100 J/kg°C (high thermal inertia - system can "tank" heat without mass increase)
- **Body Thermal Capacity**: 70 kg × 100 J/kg°C = **7000 J/°C**
- **Design Target**: System reaches ~90°C without fluids in ~33 minutes at 313W input (0°C ambient)
- **Thermal Inertia**: Very high capacity makes system resistant to temperature changes (e.g., 5000W for 1s = +0.71°C)

#### 2. HVAC Service Architecture (`HvacService`)
The `HvacService` acts as the central thermal regulator. Its `on_finalize` loop performs the following steps:

1.  **Fluid Cooling**: Calculates heat exchange between the robot's body and its internal fluid reservoirs.
2.  **Environmental Exchange**: Exchanges heat with the ambient weather temperature (provided by `ErisService`).
3.  **Component Aggregation**: Polls all `HvacSubscriber` components (devices, internal systems) to calculate the unit's weighted average temperature.
4.  **Reporting & Internal Exchange**: Distributes the unit's thermal state back to components. During this step, components exchange heat with the main body based on their individual conductivity.
5.  **Persistence**: Saves the robot's core temperature to the global stats system (`StatTypeEnum::TEMPERATURE`).

##### 2.1 Critical Order of Operations
**Heat transfer order matters!** The system uses a two-step process:

**STEP 1: Body → Fluids (Heat Absorption)**
- Body transfers heat to coolant and lubricant FIRST
- Allows fluids to absorb thermal energy from the system

**STEP 2: Fluids → Environment (Heat Dissipation)**
- Coolant and lubricant dissipate heat to radiator/environment SECOND
- Fluids carry away absorbed heat, completing the cooling cycle

⚠️ **WARNING**: If radiator cooling happens BEFORE body→fluid transfer, the coolant cools to ambient temperature before it can absorb heat from the body, rendering the cooling system ineffective!

#### 3. Fluid Reservoirs
Fluids provide significant thermal mass and active cooling capabilities.

##### 3.1 Fluid Properties
- **Dynamic Heat Capacity**: Capacity is calculated based on volume (in milliliters), density, and specific heat.
  - **Coolant**: Primary heat sink
    - Density: 1.0 kg/L
    - Specific Heat: 5000 J/kg°C (high thermal capacity)
    - Example: 1000ml = 1.0 kg × 5000 = 5000 J/°C capacity
  - **Lubricant**: Secondary buffer
    - Density: 0.9 kg/L
    - Specific Heat: 2500 J/kg°C
    - Example: 1000ml = 0.9 kg × 2500 = 2250 J/°C capacity

##### 3.2 Volume-Dependent Behavior
- **Proportional Cooling**: All heat transfer rates are multiplied by fluid level (0.0 to 1.0 ratio)
  - 100% full = 100% cooling effectiveness
  - 50% full = 50% cooling effectiveness
  - 0% full = 0% cooling (same as disabled)
- **Temperature Rise Rate**: Smaller volumes heat up faster (inversely proportional to mass)
  - 1.0L coolant = 5000 J/°C (heats slowly)
  - 0.5L coolant = 2500 J/°C (heats 2× faster)
  - 0.25L coolant = 1250 J/°C (heats 4× faster)
- **Critical Volume Warning**: Very low fluid levels (< 100ml) provide minimal cooling and can't buffer heat effectively, potentially allowing system to overheat even with functioning hardware.

##### 3.3 Flow Rate Limited Cooling
The reservoir's **flow rate** dictates how much fluid can participate in cooling per time interval. This models the physical constraint that fluid must flow through the cooling system to absorb heat.

**Formula**: `effectiveVolume = min(flowRate × elapsedTime, totalVolume)`

**Example**: If flow rate is 5 ml/s and 10 seconds have elapsed:
- Effective volume = 5 ml/s × 10s = 50 ml
- Only 50 ml of fluid participates in cooling, regardless of total reservoir volume
- The thermal capacity is calculated from this effective volume, not the total

**Impact**:
- **Low Flow Rate**: Limits cooling capacity even with full reservoir
  - 1 ml/s rate, 5s interval = 5 ml effective (25 J/°C from coolant)
- **High Flow Rate**: Allows more fluid to participate
  - 20 ml/s rate, 5s interval = 100 ml effective (500 J/°C from coolant)
- **Volume Limited**: Cannot exceed available fluid
  - 100 ml/s rate, 5s interval with only 200 ml = 200 ml effective (not 500 ml)

**Default Flow Rate**: 5.0 ml/s (configurable range: 1-20 ml/s per reservoir/component)

##### 3.4 Fluid Purity and Composition
The cooling effectiveness depends on the **type** of fluid in the reservoir. If the fluid is contaminated or mixed with other substances, cooling efficiency is reduced.

**Weighted Specific Heat**: The thermal capacity is calculated using weighted average specific heat based on fluid composition:
- **Coolant**: 5000 J/kg°C (most effective)
- **Lubricant**: 2500 J/kg°C (moderate)
- **Other fluids**: 1000 J/kg°C (least effective)

**Example - 70% Coolant, 30% Other**:
- Weighted specific heat = (0.7 × 5000) + (0.3 × 1000) = 3800 J/kg°C
- Cooling capacity reduced to 76% of pure coolant

**Combined Effect**: Flow rate AND purity both reduce effective cooling:
- 1 ml/s rate × 5s = 5 ml effective volume
- 70% coolant purity = 0.7 effectiveness multiplier
- Result: Significantly reduced cooling compared to full reservoir of pure coolant

##### 3.5 Fluid Attrition Based on Type and Temperature (Closed System Model)
This is a **CLOSED SYSTEM** (like an automobile) - fluids are recirculated and don't simply disappear. Attrition represents only minimal losses from evaporation, micro-leaks, or chemical degradation.

**Base Rate Formula**: `baseRate = flowRate / 10000` (0.01% of flow rate per second)
- Example: 1.0 ml/s flow rate → 0.0001 ml/s base attrition rate
- This severely limits attrition to realistic closed-system levels

**Type-Based Multipliers** (applied to base rate):

**Coolant**: Fully recirculated, minimal evaporation
- **Base multiplier**: 0.01x (99% reduction from base rate)
- **Temperature effect**: 1.0x up to 80°C, scales to 1.2x at 200°C (capped)
- **Final multiplier**: 0.01 to 0.012 (essentially no loss)
- **Real-world impact**: 1L coolant at 60°C loses ~0.0036 ml/hour (~31 years to empty)
- Formula: `0.01 × (1.0 + min((temp - 80), 120) / 120 × 0.2)` for temp > 80°C

**Lubricant**: Mostly recirculated, minor consumption
- **Base multiplier**: 0.1x (90% reduction from base rate)
- **Temperature effect**: Scales from 1.0x at ≤20°C, +1.0x per 40°C above baseline
- **Final multiplier at temps**: 0.1 at 20°C, 0.2 at 60°C, 0.3 at 100°C, 0.4 at 140°C
- Formula: `0.1 × (1.0 + (temp - 20) / 40 × 1.0)` for temp > 20°C

**Organic**: Biological fluids degrade/evaporate naturally (NOT a closed system)
- **Base multiplier**: 1.0x (full base rate - no reduction)
- **Temperature effect**: Scales from 1.0x at ≤20°C, +1.5x per 40°C above baseline
- **Final multiplier at temps**: 1.0 at 20°C, 2.5 at 60°C, 4.0 at 100°C, 5.5 at 140°C
- **Real-world impact**: 100ml organic fluid at 100°C loses ~1.44 ml/hour
- Formula: `1.0 × (1.0 + (temp - 20) / 40 × 1.5)` for temp > 20°C

**Unknown**: Conservative estimate (same as lubricant)
- **Base multiplier**: 0.1x (90% reduction)
- Uses lubricant temperature scaling formula

**Attrition Comparison at 140°C**:
| Fluid Type | Base | Temp Mult | Final Mult | Description |
|------------|------|-----------|------------|-------------|
| Coolant    | 0.01 | 1.10      | 0.011      | Closed system, stable |
| Lubricant  | 0.10 | 4.00      | 0.400      | Closed system, low loss |
| Unknown    | 0.10 | 4.00      | 0.400      | Conservative estimate |
| Organic    | 1.00 | 5.50      | 5.500      | Full degradation |

**Impact**: Coolant essentially never needs topping up (closed system). Lubricant has very low loss. Only organic fluids degrade noticeably, which is realistic for biological substances.

##### 3.6 Thermal Mixing (Reservoir Inertia)
When heated fluid returns to the reservoir after absorbing heat from the system, it mixes with the remaining cooler fluid. The reservoir's **thermal inertia** (resistance to temperature change) is directly proportional to its volume.

**Formula**: `T_final = (V_effective × T_heated + V_remaining × T_original) / V_total`

**Example - High System Temp, Low Flow Rate**:
- System temperature: 150°C (suddenly very hot)
- Reservoir: 1000 ml at 25°C
- Flow rate: 0.1 ml/s × 10s = 1 ml effective
- Heated fluid returns at 100°C

Calculation:
- T_final = (1 × 100 + 999 × 25) / 1000 = **25.075°C**
- Temperature rise: only **0.075°C** per cycle!

**Reservoir Size Impact**:
| Reservoir | Final Temp | Temp Rise | Relative Inertia |
|-----------|------------|-----------|------------------|
| 100 ml    | 25.75°C    | 0.75°C    | 1x               |
| 500 ml    | 25.15°C    | 0.15°C    | 5x               |
| 1000 ml   | 25.075°C   | 0.075°C   | 10x              |
| 2000 ml   | 25.0375°C  | 0.0375°C  | 20x              |

**Key Behaviors**:
- **Larger reservoirs** = more thermal inertia = **slower temperature rise**
- Temperature rise is **inversely proportional** to reservoir volume
- Multiple cooling cycles accumulate heat gradually with **diminishing returns**
- As reservoir approaches heated fluid temp, each cycle adds less heat

**Implementation**: `HvacService::saveFluidThermalStat()` calculates thermal mixing when the effective volume is less than the total reservoir volume.

##### 3.7 Disabled Fluids
- **Check**: System respects `FluidsHelper::isEnabled()` flag
- **Behavior**: If fluids are disabled OR both reservoirs are empty, fluid cooling is completely skipped
- **Result**: System behaves identically to having zero fluid volume

##### 3.8 Persistence
Fluid temperatures are stored directly on reservoir models (`ControllerReservoirModelImpl`), separate from global stats to reduce overhead.

#### 4. Smart Regulation & Active Cooling
The system is tuned to maintain an operating temperature target of **60°C**. When the temperature exceeds this threshold, the system transitions from a passive state to an active cooling state, which explains the sudden steep temperature drop-offs seen on thermal graphs.

##### 4.1 Progressive Cooling (Smooth Scaling)
To prevent temperature oscillations, conductivity scales smoothly with temperature excess. **Coolant is the PRIMARY cooling circuit** - lubricant acts as passive thermal mass.

**Body → Coolant Transfer (ACTIVE COOLING):**
- **Baseline** (< 60°C): 0.08 conductivity (passive circulation)
- **Active** (> 60°C): Dynamic conductivity using `calculateFanConductivity()` (see §4.4)
  - Range: 5.0 (baseline) → 170.0 (emergency maximum)
  - Uses coolant temperature as the environment reference for the formula
  - Includes rate-based boost when temperature is rising rapidly
- **Flow-Rate Limited**: Only `flowRate × elapsedTime` ml participates in cooling
- **Reverse Flow Protection**: 0.001 when coolant is hotter than body (prevents backflow heating)

**Body ↔ Lubricant Transfer (PASSIVE THERMAL MASS - Heat Induction):**
Lubricant does NOT actively cool the system. Instead, it provides **thermal inertia** through heat induction:
- **Constant Conductivity**: 0.05 (heat conducts through reservoir walls)
- **Full Volume**: Entire lubricant reservoir acts as thermal mass (not flow-rate limited)
- **Bidirectional Heat Flow**: Heat naturally flows from hotter to cooler
- **Effect**: A full lubricant tank means the system can "tank" more heat because it must also heat up the lubricant reservoir

**Key Differences - Coolant vs Lubricant:**
| Aspect | Coolant (Active) | Lubricant (Passive) |
|--------|------------------|---------------------|
| Purpose | Active cooling | Thermal inertia |
| Volume Used | Flow-rate limited | Full reservoir |
| Conductivity | Variable (0.08-170.0) | Constant (0.05) |
| Heat Dissipation | Active radiator | Passive through walls |
| Effect on Body | Reduces temperature | Adds thermal mass |

⚠️ **Design Note**: Lubricant temperature will naturally follow body temperature through heat conduction. This is expected behavior - the lubricant is absorbing some of the system's thermal energy, slowing down overall temperature changes.

##### 4.2 Radiator Cooling
**Coolant → Environment (Active Radiator):**
- **Passive** (< 60°C): 0.0001 conductivity (minimal passive radiator)
- **Active** (> 60°C): Dynamic fan speed using `calculateFanConductivity()` (see §4.4)
  - Range: 0.35 (baseline) → 70.0 (maximum)
  - Conductivity is calculated to return system to target in ~1.5× the heating time, with rate-based boost
  - Uses the highest temperature between body and coolant as the reference
- **Scaling**: Automatically scales by fluid level (`× fluidLevel`)
  - Prevents overcooling of small fluid volumes
  - Balances dissipation with available thermal mass

**Lubricant → Environment (Passive Dissipation):**
- **Constant**: 0.01 conductivity (heat dissipates through reservoir walls)
- **Not Pumped**: Lubricant is not circulated through a radiator circuit
- **Scaling**: Scales by lubricant level (`× lubricantLevel`)
- **Effect**: Much slower heat dissipation than coolant (35x less)

⚠️ **Design Note**: Radiator conductivity is now dynamically calculated via `calculateFluidConductivity()` (see §4.5) rather than using static emergency boost thresholds. The conductivity range (0.35–70.0) allows proportional cooling response based on both time above target and rate of temperature change.

##### 4.3 Environmental Body Cooling
- **Passive** (< 60°C): 0.00045 conductivity (natural convection)
- **Active** (≥ 60°C): `SystemFan`-based CFM cooling (see §4.4)
  - HvacService manages zero or more `SystemFan` instances (default: one fan)
  - Target fan speed is calculated via `calculateTargetFanSpeed()` to return to target in ~1.5× the heating time
  - Conductivity is derived from the fans' CFM output: `conductivity = 0.035 × CFM`
  - Default fan: 5000 RPM max, 500 CFM max → conductivity range 0.875 (min speed) to 17.5 (max speed)

##### 4.4 SystemFan Class & CFM-Based Cooling

The `SystemFan` class (`src/classes/types/SystemFan.php`) encapsulates fan properties and derives cooling effectiveness from airflow (CFM) rather than abstract conductivity values.

**SystemFan Properties**:
| Property | Default | Description |
|----------|---------|-------------|
| `maxSpeed` | 5000 RPM | Maximum fan speed |
| `minSpeed` | 250 RPM (5% of max) | Minimum allowed speed; auto-calculated if not provided |
| `maxCfm` | 500 CFM | Maximum airflow at max speed |
| `currentSpeed` | starts at `minSpeed` | Current speed, set via `setSpeed()` (clamped to [min, max]) |

**CFM Calculation**: `currentCfm = maxCfm × (currentSpeed / maxSpeed)` (linear scaling)

**Conductivity from CFM**: `conductivity = 0.035 × currentCfm` (`CFM_CONDUCTIVITY_FACTOR`)

**Fan Management** (`HvacService`):
- `addFan(SystemFan)` — Adds a cooling fan to the system
- `removeFan(int $index)` — Removes a fan by index
- `getFans()` — Returns all fans
- Default: One `SystemFan` with default parameters is created in `on_created()`
- Multiple fans: Conductivity from all fans is summed for total cooling

##### 4.5 Dynamic Fan Speed & Fluid Conductivity Control

Fan speed and fluid conductivity are calculated dynamically based on how far above target the system is, how long it has been overheating, and the rate of temperature change.

**Fan Speed** (`HvacService::calculateTargetFanSpeed()`):
- Computes the required conductivity from the exponential cooling model, then converts to RPM:
  ```
  requiredConductivity = −10 × ln((T_target − T_env) / (T_current − T_env)) / t_cool
  targetSpeed = (requiredConductivity / (CFM_CONDUCTIVITY_FACTOR × totalMaxCfm)) × maxSpeed
  ```
- `SystemFan::setSpeed()` clamps the result to [minSpeed, maxSpeed]
- **Cooling time target**: 1.5× the heating duration (`COOLING_TIME_FACTOR = 1.5`)
- **Heating duration**: Estimated by `getTimeAboveTarget()`, which walks the `ThermalStat` 60-minute history backwards

**Fluid Conductivity** (`HvacService::calculateFluidConductivity()`):
- Used for body→coolant and radiator cooling circuits (not fan-based)
- Same exponential model and rate-based boost as fan speed, but returns conductivity directly
- Clamped to configured min/max bounds:

| Cooling Path | Min Conductivity | Max Conductivity |
|--------------|-----------------|------------------|
| Radiator (fluid) | 0.35 | 70.0 |
| Body → Coolant (fluid) | 5.0 | 170.0 |

**Rate-based Boost** (applied when temperature is rising, for both fans and fluids):
```
k_rate = 2 × (ΔT / Δt) / (0.1 × (T_current − T_env))
```
- The 2× multiplier ensures cooling not only halts the rise but actively reduces temperature
- The final value is the **maximum** of the time-based, rate-based, and proportional calculations

**Proportional Excess Boost** (applied when temperature exceeds target, for both fans and fluids):
```
excessFraction = min((T_current − T_target) / (T_maxAllowed − T_target), 1.0)
k_proportional = excessFraction × maxConductivity
```
- `T_maxAllowed` = 100°C (maximum allowed system temperature)
- Ensures fans ramp to max speed and fluids use max conductivity as temperature approaches the danger zone
- Critical for steady-state scenarios where `tempDelta ≈ 0` (rate-based boost inactive) but continuous heat input keeps temperature elevated
- At 100°C (40°C above 60°C target), all cooling circuits operate at maximum capacity

**Behavior**:
- If the system just crossed above target, cooling time is short → higher fan speed / conductivity
- If temperature is rising rapidly, rate-based boost kicks in → speed/conductivity scaled to counteract
- If the system has been above target with stable temps, proportional excess boost maintains high cooling output
- If the environment is hotter than the system, fans run at max speed / max conductivity
- Multiple fans sum their CFM-based conductivity for stronger cooling
- Under sustained 1MJ/s charging, system stabilizes below 100°C with default fan configuration

##### 4.6 Performance Targets
⚠️ *Note: Performance targets below predate the dynamic fan speed changes and may need re-validation.*
- **Normal Operation** (313W steady state): System reaches ~89.4°C without fluids, ~60°C with adequate coolant
- **High-Power Charging** (750W for 5 minutes): Peak temperature remains manageable with 1L coolant
- **Response Time**: System temperature rises ~5.4°C every 2 minutes at 313W input (0°C ambient, no fluids)
- **Equilibrium**: Body and coolant reach thermal equilibrium when heat input ceases (temperatures equalize)

#### 5. Energy to Heat Conversion
The system models the conversion of electrical energy into thermal energy with distributed logic:

- **Component Usage**: Every `AbstractBaseSystem` and `AbstractBaseDevice` converts **100%** of its electrical consumption (`on_report_power`) into internal heat during the thermal report phase.
- **Battery Efficiency (Internal Resistance)**: The `AbstractPowerDevice` (Battery) models thermodynamic losses:
  - **Discharge**: Generates **2%** additional heat based on the energy provided to the unit (98% efficiency).
  - **Charge**: Generates **5%** heat based on the energy received from external sources (95% efficiency).
  - ⚠️ *Updated 2026-02-09*: Reduced from 5%/15% to 2%/5% to support high-power charging (~58 MJ/s) without exceeding 200°C.
- **High-Power Charging**: At 58 MJ/s charge rate, heat generation is now ~2.9 MW (was ~8.7 MW at 15%).
- **Total Calibration**: These coefficients ensure manageable thermal loads during both normal operation and high-power charging scenarios.

#### 6. Integration Guide for New Components
To make a component part of the thermal system:
1.  Implement `HvacSubscriber`.
2.  Use `ThermalStatTrait`.
3.  In `on_plugin_attached` or constructor, initialize the stat: `$this->setThermalStat(ThermalStat::fromTemperature($mass, 0.0));`.
4.  In `on_temperature_report`, call: `$this->getThermalStat()->applyStat($bodyStat, $conductivity, $dt);`.
5.  In `on_report_temperature`, return `$this->getThermalStat();`.

---

#### 7. Testing & Validation

Comprehensive test suites validate thermal behavior:

**`tests/ThermalCalculationTest.php`** - Core thermal calculations:
- **Energy Input Tests**: Verify 313W reaches target temperatures in specified timeframes
- **Fluid Volume Tests**: Confirm temperature rise is inversely proportional to fluid volume
- **Equilibrium Tests**: Body and coolant reach expected thermal equilibrium
- **High-Power Tests**: System handles 750W charging loads without exceeding 120°C
- **Smooth Cooling Tests**: No temperature oscillations during cooling cycles
- **Disabled State Tests**: Zero fluids and disabled fluids produce identical behavior

**`tests/ThermalFluidCoolingTest.php`** - Flow rate, fluid purity, thermal mixing, lubricant heat induction, and emergency radiator boost (31 tests):
- **Effective Volume Tests**: Verify `min(flowRate × elapsedTime, totalVolume)` formula
- **Purity Ratio Tests**: Confirm fluid composition affects cooling proportionally
- **Combined Effect Tests**: Both flow rate and purity multiply to reduce capacity
- **Heat Absorption Tests**: Flow-limited coolant absorbs less heat
- **Comparison Tests**: Different flow rates produce different cooling capacities
- **Realistic Scenario Tests**: End-to-end validation with mixed fluids and flow limits
- **Thermal Mixing Tests**: Verify heated fluid mixes correctly with reservoir
  - Large reservoir = slow temperature rise (more thermal inertia)
  - Small reservoir = faster temperature rise
  - Temperature rise inversely proportional to reservoir volume
  - Multiple cooling cycles accumulate with diminishing returns
- **Lubricant Heat Induction Tests**: Verify passive thermal mass behavior
  - Lubricant warms up through heat conduction (not active cooling)
  - More lubricant = more thermal inertia = slower system heating
  - At thermal equilibrium, no heat flows (passive, not active)
  - Lubricant uses full volume (not flow-rate limited like coolant)
- **Emergency Radiator Boost Tests**: Verify high-temperature cooling
  - Progressive conductivity scaling from 100°C to 200°C (pre-dynamic fan speed; tests may validate legacy thresholds)
  - High-power charging scenario (58 MJ/s) heat calculations
  - Reduced charging heat coefficients (5%/2% vs old 15%/5%)

**`tests/SystemFanTest.php`** - SystemFan class unit tests (12 tests):
- **Construction Tests**: Default and custom parameters, auto-calculated min speed
- **Speed Clamping Tests**: Speed clamped to [minSpeed, maxSpeed] range
- **CFM Tests**: Linear scaling of CFM with speed, edge cases (zero max speed)
- **Conductivity Tests**: CFM-to-conductivity conversion, proportional scaling, zero elapsed time
- **Multiple Fan Tests**: Two fans produce 2× the cooling conductivity of one

**`tests/ThermalDurationTest.php`** - Sustained high-power duration tests (4 tests):
- **Sustained Charging Test**: 1MJ/s for 60 seconds stays below 100°C with default fan + fluid cooling
- **Max Speed Test**: Fan reaches max RPM under extreme heat load (200°C+)
- **Max Conductivity Test**: Fan at max speed provides ≥30% of 1MJ/s cooling requirement
- **Stabilization Test**: Temperature stabilizes (last 10s range < 20°C) under continuous 1MJ/s for 120s

**`tests/FluidAttritionTest.php`** - Fluid attrition by type and temperature (22 tests):
- **Coolant Stability Tests**: Verify coolant remains stable (1.0x-1.2x) across all temperatures
- **Lubricant Scaling Tests**: Confirm lubricant attrition increases with temperature
- **Organic Sensitivity Tests**: Verify organic fluids have highest temperature sensitivity
- **Unknown Default Tests**: Confirm unknown fluids use lubricant-like behavior
- **Comparison Tests**: Different fluid types at same temperature produce correct ordering
- **Edge Case Tests**: Negative temperatures and extreme high temperatures handled correctly

---

#### 8. Troubleshooting Guide

**Symptom**: System overheating (>500°C) while coolant stays cool (~10°C)

**Likely Causes**:
1. **Low Coolant Level**: Check reservoir levels. Below ~100ml provides minimal cooling.
2. **Fluids Disabled**: Verify `FluidsHelper::isEnabled()` returns true.
3. **Order Bug** (historical): Ensure HVAC applies body→fluid transfer BEFORE radiator cooling.

**Symptom**: Temperature oscillations (rapid up/down)

**Likely Causes**:
1. **Threshold-Based Conductivity** (historical): System now uses smooth progressive scaling.
2. **Radiator Too Powerful** (historical): Conductivity reduced from 10.0 to 2.0.

**Symptom**: Coolant cools while body heats (inverse relationship)

**Likely Causes**:
1. **Wrong Operation Order** (historical): Fixed - body→fluid now happens before radiator.
2. **Extremely Low Coolant**: With tiny volumes, radiator can overpower heat absorption.

**Symptom**: System won't cool below ambient + 89°C at 313W

**Expected Behavior**: Without fluids, body thermal capacity (7000 J/°C) naturally equilibrates here. Add coolant for lower operating temperatures.

**Symptom**: Temperature changes seem too slow or too fast

**Likely Causes**:
1. **Time Delta Not Factored**: System now accurately tracks elapsed time without artificial caps
2. **Thermal Capacity Mismatch**: Body thermal capacity is 7000 J/°C - adjustments may be needed
3. **Expected Behavior**: With 7000 J/°C capacity, 5000W for 1s adds 0.71°C (very resistant to change)

---

#### 9. Key Changes Log

**2026-03-19**: Moved `getCoolingConductivity()` from SystemFan to HvacService
- **Refactored**: `getCoolingConductivity()` removed from `SystemFan` and added to `HvacService` as a private method accepting `SystemFan` as a parameter
- **SystemFan** is now a pure data/state class (speed, CFM) with no thermal conductivity logic
- **HvacService** owns the CFM-to-conductivity conversion: `getCoolingConductivity(SystemFan $fan, float $elapsedTime)`
- **Tests Updated**: `SystemFanTest` and `ThermalDurationTest` updated to use `SystemFan::CFM_CONDUCTIVITY_FACTOR × getCfm()` directly

**2026-03-19**: Proportional excess boost, CFM_CONDUCTIVITY_FACTOR tuning, and duration tests
- **Proportional Excess Boost** added to both `calculateTargetFanSpeed()` and `calculateFluidConductivity()`:
  - Scales conductivity/fan speed proportionally to temperature excess above target
  - Reaches maximum at 100°C (T_maxAllowed), ensuring full cooling under sustained heat loads
  - Solves steady-state issue where tempDelta ≈ 0 left rate-based boost inactive and fans at minimum speed
- **CFM_CONDUCTIVITY_FACTOR** increased from 0.001 to 0.035 (35× increase):
  - Max fan conductivity now 17.5 (was 0.5), sufficient to dissipate >400kJ/s at 100°C via fan alone
  - Made `public const` so HvacService references `SystemFan::CFM_CONDUCTIVITY_FACTOR` directly
- **New Duration Tests**: `tests/ThermalDurationTest.php` with 4 tests verifying sustained 1MJ/s charging stays below 100°C
- **Verified**: System stabilizes at ~47°C with fan at 100% under sustained 1MJ/s charging (60s)

**2026-03-19**: SystemFan class and CFM-based cooling
- **New Class**: `SystemFan` (`src/classes/types/SystemFan.php`) encapsulates fan details:
  - Tracks `currentSpeed`, `maxSpeed`, `minSpeed` (RPM) and `maxCfm` (CFM)
  - `setSpeed()` clamps to [minSpeed, maxSpeed]; `getCfm()` derives airflow linearly from speed
  - `getCfm()` returns current airflow; conductivity calculation (`0.035 × CFM`) moved to `HvacService::getCoolingConductivity()`
- **HvacService Refactored** to use `SystemFan` instances:
  - Added `$fans` array, `addFan()`, `removeFan()`, `getFans()` methods
  - One default `SystemFan` (5000 RPM max, 500 CFM max) initialized in `on_created()`
  - Body fan cooling now uses `calculateTargetFanSpeed()` → fan speed → CFM-based conductivity
  - `calculateFanConductivity()` renamed to `calculateFluidConductivity()` for fluid-only circuits
- **New Tests**: `tests/SystemFanTest.php` with 12 tests covering construction, clamping, CFM, conductivity
- **Documentation**: Updated §4.3–4.5 with SystemFan class, CFM model, and fan management API

**2026-03-19**: Rate-based cooling boost and increased conductivity bounds
- **Rate-Based Cooling Boost** in `HvacService.php`:
  - `calculateFanConductivity()` now accepts `tempDelta` and `elapsedTime` parameters
  - When temperature is rising, calculates rate-based conductivity: `k = 2 × (ΔT/Δt) / (0.1 × (T_current − T_env))`
  - Uses the **maximum** of time-based and rate-based conductivity for fastest cooling response
  - Added `previousTemp` property to track temperature change between cycles
- **Increased Max Conductivity Bounds** in `HvacService.php`:
  - Body fan: 0.05 → 0.5 (10× increase)
  - Radiator fan: 7.0 → 70.0 (10× increase)
  - Body→Coolant: static 5.0–17.0 → dynamic 5.0–170.0 via `calculateFanConductivity()` (10× max increase)
- **Body→Coolant Now Dynamic**: Body-to-coolant conductivity now uses `calculateFanConductivity()` with coolant temperature as environment reference, instead of static progressive scaling
- **Documentation**: Updated sections 4.1–4.4 with new conductivity bounds, rate-based formula, and body-to-coolant dynamic behavior

**2026-03-18**: Charge-limiting safeguard removal and dynamic fan speed control
- **Removed Charge-Limiting Safeguard** in `AcsService.php`:
  - Removed `limitChargeAmount()` method, `overheat` property, and all associated logic
  - Charge amounts now pass directly to `PowerService::adjustCharge()` and `PowerSourceInterface::applyCharge()` without thermal limiting
  - Previously, the system reduced charge amounts when temperature reached ≥100°F to prevent overheating; this is no longer needed due to improved cooling
- **Improved Cooling Conductivity** in `HvacService.php`:
  - Body→Coolant conductivity increased from 2.5–8.5 to 5.0–17.0 (2× increase for faster heat transfer)
  - Radiator fan conductivity increased from 0.35–3.5 to 0.70–7.0 (2× increase for faster heat dissipation)
  - Body fan conductivity increased from static 0.005 to 0.02 (4× increase for faster active cooling)
- **Dynamic Fan Speed Control** in `HvacService.php`:
  - Added `COOLING_TIME_FACTOR` constant (1.5) for cooling time target
  - Added `getTimeAboveTarget()` — walks ThermalStat 60-minute history to find heating duration
  - Added `calculateFanConductivity()` — solves exponential cooling equation to derive required conductivity
  - Body fan: now dynamic (0.005–0.05) instead of static 0.02
  - Radiator fan: now dynamic (0.35–7.0) instead of static progressive scaling with emergency boost thresholds
  - Formula: `conductivity = −10 × ln((T_target − T_env) / (T_current − T_env)) / t_cool` where `t_cool = 1.5 × t_heat`
- **Documentation**: Updated sections 4.1–4.4 with new conductivity values and added section 4.4 (Dynamic Fan Speed Control)

**2026-02-09**: High-power charging thermal improvements
- **Reduced Charging Heat Coefficient** in `AbstractPowerDevice.php`:
  - Charging: 15% → 5% heat loss (67% reduction)
  - Discharging: 5% → 2% heat loss (60% reduction)
  - **Impact**: System can handle ~58 MJ/s charging without exceeding 200°C
- **Emergency Radiator Boost** in `HvacService.php`:
  - Progressive radiator conductivity scaling at high temperatures
  - 60-100°C: Base conductivity (0.35)
  - 100-200°C: Progressive scaling from 0.35 → 3.5 (10x boost)
  - >200°C: Maximum conductivity (3.5, capped)
  - **Formula**: `conductivity = 0.35 + boostFactor × (3.5 - 0.35)` where `boostFactor = min((temp - 100) / 100, 1.0)`
- **New Tests**: 3 tests added to `ThermalFluidCoolingTest.php` (now 31 tests):
  - `testEmergencyRadiatorBoostCalculation` - Verifies conductivity scaling at various temps
  - `testRadiatorBoostHighPowerCooling` - Simulates high-power charging scenario
  - `testChargingHeatCoefficients` - Verifies reduced heat coefficients

**2026-02-09**: Lubricant changed from emergency cooling to passive thermal mass (heat induction)
- **MAJOR CHANGE**: Lubricant no longer acts as emergency backup cooling
- **New Model**: Lubricant provides **passive thermal mass** through heat induction
  - Heat conducts from body to lubricant through reservoir walls
  - Full lubricant tank = more thermal inertia = system "tanks" heat better
  - Lubricant temperature naturally follows body temperature
- **Key Differences from Previous Model**:
  - Before: Lubricant only absorbed heat in emergencies (coolant < 10% OR body > 90°C)
  - After: Lubricant always participates as passive thermal mass
- **Implementation Changes in `HvacService.php`**:
  - Lubricant uses **full volume** (not flow-rate limited like coolant)
  - Constant conductivity: 0.05 (heat induction through walls)
  - Passive radiator dissipation: 0.01 (not pumped through radiator circuit)
- **Thermal Mass Effect**:
  - 500ml lubricant adds ~1125 J/°C thermal capacity
  - 1000ml lubricant adds ~2250 J/°C thermal capacity
  - System heats up slower with more lubricant (thermal inertia)
- **New Tests**: 4 lubricant heat induction tests added to `ThermalFluidCoolingTest.php` (now 28 tests)
- **Documentation**: Updated sections 4.1 and 4.2 with new lubricant behavior

**2026-02-08**: Flow rate defaults and lubricant secondary cooling
- **Flow Rate Changes**:
  - Default flow rate increased from 0.1 ml/s to 5.0 ml/s (more realistic)
  - Configurable range changed from 0.1-10 ml/s to 1-20 ml/s
  - Updated dialogs for both reservoirs and components
- **Lubricant Now Secondary Cooling Only**:
  - Lubricant no longer absorbs heat during normal operation
  - Baseline conductivity reduced from 0.035 to 0.001 (minimal heat transfer)
  - Emergency activation only when: coolant level < 10% OR body temp > 90°C
  - Emergency conductivity: 0.5-2.0 (much lower than coolant's 2.5-8.5)
  - **Impact**: Lubricant temperature should remain stable when coolant is adequate
- **Files Changed**: `HvacService.php`, `ManageReservoirsDialog.php`, `ManageComponentsDialog.php`, `ControllerReservoirModelImpl.php`, `ProfileComponentModelImpl.php`

**2026-02-08**: Lubricant radiator efficiency increased
- **CHANGE**: Lubricant reservoir now has equal radiator cooling efficiency as coolant
- **Before**: Lubricant had 50% radiator efficiency (`$radiantConductivity * 0.5 * $lubricantLevel`)
- **After**: Lubricant has 100% radiator efficiency (`$radiantConductivity * $lubricantLevel`)
- **Impact**: Lubricant reservoir will now cool faster and run closer in temperature to coolant
- **Reason**: Previous design caused lubricant to consistently run hotter than coolant

**2026-02-08**: Closed system fluid attrition model
- **MAJOR CHANGE**: Attrition now models a closed system (like an automobile)
  - Fluids are recirculated, not consumed - attrition represents only minimal losses
  - Base rate changed from capacity-based to rate-based: `baseRate = flowRate / 10000`
- **Type-Based Multipliers** (severely limit attrition for recirculated fluids):
  - Coolant: 0.01x (99% reduction - essentially no loss in closed system)
  - Lubricant: 0.1x (90% reduction - mostly recirculated)
  - Organic: 1.0x (full attrition - biological fluids degrade naturally)
  - Unknown: 0.1x (conservative, same as lubricant)
- **Real-World Impact**:
  - 1L coolant at 60°C loses ~0.0036 ml/hour (~31 years to empty)
  - Lubricant has very low loss, only organic fluids degrade noticeably
- **Updated Tests**: `FluidAttritionTest.php` rewritten with 25 tests for closed system model
- **Documentation**: Section 3.5 updated with closed system formulas and comparison table

**2026-02-08**: Thermal mixing for reservoir inertia (BUG FIX)
- **Bug Fixed**: `saveFluidThermalStat()` was setting entire reservoir to heated fluid temperature
  - Previously: 1ml heated to 100°C would set 1000ml reservoir to 100°C (WRONG!)
  - Now: 1ml at 100°C mixes with 999ml at 25°C → reservoir becomes 25.075°C (CORRECT)
- **Thermal Mixing Formula**: `T_final = (V_eff × T_heated + V_remain × T_original) / V_total`
- **Reservoir Inertia**: Larger reservoirs now properly resist temperature changes
  - 100ml reservoir: 0.75°C rise per cycle
  - 1000ml reservoir: 0.075°C rise per cycle (10x more inertia)
- **New Tests**: 7 thermal mixing tests added to `ThermalFluidCoolingTest.php` (now 24 tests total)
- **Documentation**: Added section 3.6 (Thermal Mixing - Reservoir Inertia)

**2026-02-08**: Fluid attrition based on type and temperature
- **Temperature-Dependent Attrition**: Fluid dissipation rates now vary based on fluid type and reservoir temperature
  - Coolant: Thermally stable (1.0x up to 80°C, max 1.2x at 200°C+)
  - Lubricant: Moderate sensitivity (+1.0x per 40°C above 20°C baseline)
  - Organic: High sensitivity (+1.5x per 40°C above 20°C baseline)
  - Unknown: Uses lubricant behavior as default
- **New Methods**: 
  - `FluidsHelper::calcFluidAttritionMultiplier()` - Calculates attrition multiplier by type/temp
  - `FluidsHelper::reduceFluidContainerByRateAndTemperature()` - Per-fluid attrition with temp awareness
- **RunningState Update**: Reservoir attrition now uses temperature-aware method
- **New Tests**: `FluidAttritionTest.php` with 22 tests covering all fluid types and temperature ranges
- **Documentation**: Added section 3.5 (Fluid Attrition Based on Type and Temperature)

**2026-02-08**: Flow rate limited cooling and fluid purity
- **Flow Rate Limiting**: Cooling now respects reservoir flow rate setting
  - Only `flowRate × elapsedTime` ml of fluid participates in cooling per cycle
  - Formula: `effectiveVolume = min(flowRate × elapsedTime, totalVolume)`
  - Default flow rate: 0.1 ml/s (conservative)
  - Low flow rates significantly reduce cooling capacity even with full reservoirs
- **Fluid Purity/Composition**: Cooling effectiveness now depends on fluid type mix
  - Coolant: 5000 J/kg°C (most effective)
  - Lubricant: 2500 J/kg°C (moderate)
  - Other/foreign fluids: 1000 J/kg°C (least effective)
  - Mixed fluids use weighted average specific heat
  - Example: 70% coolant + 30% other = 3800 J/kg°C (76% of pure coolant effectiveness)
- **Combined Effect**: Both factors multiply to determine actual cooling capacity
- **New Tests**: `ThermalFluidCoolingTest.php` with 17 tests validating flow rate and purity calculations
- **Documentation**: Added sections 3.3 (Flow Rate Limited Cooling) and 3.4 (Fluid Purity and Composition)

**2026-01-18**: Restoration of environmental cooling power
- Increased environmental conductivity to balance 313W load at ~89°C without fluids
- Passive: 0.000075 → 0.00045
- Active: 0.00085 → 0.005
- Corrected documentation design target and response times for 7000 J/°C capacity

**2026-01-11**: High thermal inertia and time delta accuracy
- **REMOVED** elapsed time cap - system now tracks temperature changes accurately regardless of time delta
- Increased body specific heat from 10 to 100 J/kg°C (700 → 7000 J/°C capacity)
- System can now "tank" heat without mass increase - very resistant to temperature changes
- Scaled down fluid conductivity values by 10x to compensate for increased thermal capacity:
  - Coolant baseline: 0.8 → 0.08
  - Coolant progressive: 25.0-85.0 → 2.5-8.5
  - Coolant reverse protection: 0.01 → 0.001
  - Lubricant baseline: 0.35 → 0.035
  - Lubricant progressive: 8.5-35.0 → 0.85-3.5
  - Lubricant reverse protection: 0.01 → 0.001
  - Radiator passive: 0.001 → 0.0001
  - Radiator active: 3.5 → 0.35
- Coolant no longer vents heat too easily - reservoir stays fuller longer
- Note: Environmental conductivity was also scaled down 10x in this update, but was later restored on 2026-01-18.

**2026-01-06**: Thermal inertia improvements
- Increased body specific heat from 6 to 10 J/kg°C (420 → 700 J/°C capacity)
- Reduces temperature sensitivity to brief power fluctuations by 67%
- Adjusted all cooling conductivity values proportionally to maintain performance targets:
  - Coolant baseline: 0.5 → 0.8
  - Coolant progressive: 15.0-50.0 → 25.0-85.0
  - Lubricant baseline: 0.2 → 0.35
  - Lubricant progressive: 5.0-20.0 → 8.5-35.0
  - Radiator: 2.0 → 3.5
  - Body environmental: 0.00045/0.005 → 0.00075/0.0085

**2026-01-05 (Evening)**: Stability improvements (OBSOLETE - time cap removed 2026-01-11)
- Added elapsed time cap (5.0s maximum) to prevent wild temperature swings from irregular request timing
- Changed `applyJoules` calls to use `updateTime = false` to prevent timestamp conflicts
- Added warning logs when large time deltas are capped

**2026-01-05 (Afternoon)**: Major thermal system overhaul
- Fixed heat transfer order: body→fluids FIRST, then fluids→environment
- Reduced radiator conductivity from 10.0 to 2.0 to prevent overcooling
- Implemented smooth progressive conductivity scaling (eliminated oscillations)
- Added FluidsHelper::isEnabled() check
- Changed body mass from 100kg to 70kg, specific heat from 1000 to 6 J/kg°C
- Increased coolant specific heat from 3500 to 5000 J/kg°C
- Increased lubricant specific heat from 2000 to 2500 J/kg°C
- Comprehensive test suite added (13 tests covering all thermal scenarios)

**2025-12-30**: Initial documentation

---
*Last Updated: 2026-03-19*
