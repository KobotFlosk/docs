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

0.  **Warm-Up Regulator** (§2.1): Injects synthetic heat below `MAINTENANCE_TEMP` so the system reaches operating temperature within ~`WARMUP_TIME_SECONDS`. Gated by the `$warmUpComplete` latch — only fires during the initial boot climb.
1.  **Cooling State Machine** (§4.0): Resolves the IDLE / ENGAGED / COMMITTED state up-front so every downstream circuit decides consistently.
2.  **Fluid Cooling** (§2.3, §4.1, §4.2): Two-step body↔fluid then fluid↔environment heat exchange via coolant + lubricant reservoirs.
3.  **Environmental Exchange** (§2.2, §4.3, §4.6): `PASSIVE_ENV_CONDUCTIVITY` baseline runs always; active fan output (§4.4) is *added* on top when the state machine is ENGAGED/COMMITTED, and active fan + radiator outputs are scaled by the weather-aware multiplier (§4.6).
4.  **Component Aggregation**: Polls all `HvacSubscriber` components (devices, internal systems) to calculate the unit's weighted average temperature.
5.  **Reporting & Internal Exchange**: Distributes the unit's thermal state back to components. During this step, components exchange heat with the main body based on their individual conductivity.
6.  **Persistence**: Saves the robot's core temperature to the global stats system (`StatTypeEnum::TEMPERATURE`).

##### 2.0 Operating Constants Quick-Reference

| Constant | Value | Purpose |
|---|---|---|
| `MAINTENANCE_TEMP` | 40.0 °C | Warm-up target and cooling-engage threshold |
| `WARMUP_TIME_SECONDS` | 90.0 s | Nominal cold-start time |
| `WARMUP_TAPER_BAND` | 0.0 °C | Full power right up to target (no asymptote) |
| `WARMUP_REARM_DELTA` | 5.0 °C | Latch re-arms when body is within this of ambient |
| `PASSIVE_ENV_CONDUCTIVITY` | 0.01333 | Always-on body↔env baseline; balances `NORMAL_USE_W` at target |
| `NORMAL_USE_W` | 373.0 W | Nominal "normal use" device load (calibration point) |
| `HYSTERESIS_DELTA` | 3.0 °C | Commit floor = target − this (37 °C) |
| `COMMITMENT_SECONDS` | 30.0 s | Min fan runtime after dropping below target |
| `COOLING_TIME_FACTOR` | 3.0 | t_cool = COOLING_TIME_FACTOR × t_heat (clamped ≥ 30 s) |
| `RATE_BOOST_MULTIPLIER` | 0.5 | Rate-based cooling pushback (<1.0 damps, >1.0 reverses) |
| `PROPORTIONAL_MAX_K_FAN` | 0.08 | Fan proportional-excess ceiling |
| `PROPORTIONAL_MAX_K_FLUID` | 0.1 | Fluid-circuit proportional-excess ceiling |
| `HUMID_COOLING_MULTIPLIER` | 0.7 | Active cooling output multiplier under WET weather |
| `PowerService::CHARGE_RATE_LIMIT_W_PER_DEG` | 1 000 000 | Charge thermal-smoothing rule: ΔT/s ≤ inputPower_W / this |
| `AbstractPowerDevice::BATTERY_SPECIFIC_HEAT` | 1000 J/kg°C | Battery cell specific heat |

##### 2.1 Internal Warm-Up Regulator
Real systems don't sit at 0 °C — they self-warm to operating temperature. The regulator injects synthetic heat into the body whenever its temperature is below the maintenance target *during the initial boot climb only*.

- **`MAINTENANCE_TEMP` = 40 °C** is the single operating-temperature constant; both the warm-up regulator (below) and the cooling state machine (above) reference it.
- **`WARMUP_TIME_SECONDS` = 90 s** ("within a minute or two" from cold start under normal use).
- **Base power**: `(target − ambient) × capacity / time`. For 70 kg × 100 J/kg°C body, 90 s, and 0 °C ambient this is ≈ **3111 W**.
- **No taper (`WARMUP_TAPER_BAND` = 0)**: the regulator runs at full power right up to the target and switches off when the body crosses `MAINTENANCE_TEMP`.
- **One-shot latch (`$warmUpComplete`)**: the regulator latches off the moment the body first reaches the target. From that point on, device power alone drives temperature dynamics. Without this latch, lower device power left the body briefly below target → triggered another full warm-up burst → mean temperature drifted *upward* with lower power (opposite of intuition).
- **Auto-rearm**: if the body cools to within `WARMUP_REARM_DELTA = 5.0` °C of ambient (extended shutdown), the latch resets so a subsequent boot still gets a fast climb.
- **Ambient-aware**: `baseW` re-scales against the current ambient so the regulator never injects more than necessary in a warm environment.
- **Cold-start behaviour**: body climbs from 0 °C to ~40 °C in ~95 s. After the latch fires, body settles on whatever device-power-vs-cooling balance applies.

Implemented as a pure static helper `HvacService::applyWarmUpHeat(ThermalStat, ambient, elapsed)`; the latch state lives on the service instance.

##### 2.2 Passive Body↔Environment Conductivity
`HvacService::PASSIVE_ENV_CONDUCTIVITY = 0.01333` is the always-on baseline for body↔env heat exchange. It's not a fan output — it represents chassis radiation, convection, and incidental conductive losses. The value is sized so `NORMAL_USE_W` (373 W) balances passive loss at exactly `MAINTENANCE_TEMP` above ambient:

```
1 − exp(−0.1 × k) = NORMAL_USE_W / (capacity × ΔT) ≈ 0.001332
→ k ≈ 0.01333 for 7000 J/°C body at 40 °C delta
```

The fan now **adds** to this baseline rather than replacing it (previous logic discarded the passive value when the fan engaged). Even at minimum CFM the body is still bleeding heat to env at the calibrated baseline rate.

##### 2.3 Critical Order of Operations (Fluid Cooling)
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

The system maintains `MAINTENANCE_TEMP` (40 °C). When the body temperature exceeds this threshold the cooling state machine (§4.0) engages active circuits — body→coolant (§4.1), coolant→radiator (§4.2), and body→env fan (§4.3 / §4.4). Below the target everything falls back to passive baselines (`PASSIVE_ENV_CONDUCTIVITY` baseline runs always — see §2.2) and the warm-up regulator (§2.1) takes over until the latch fires.

The dynamic-conductivity math driving the three active circuits is shared (§4.5). The weather multiplier scales fan + radiator outputs (§4.6). End-to-end performance numbers are in §4.7.

##### 4.0 Cooling State Machine (Hysteresis & Commitment)

Active cooling is gated by a small state machine so the fan doesn't chatter at the 40 °C boundary. The resolver `HvacService::resolveCoolingState()` is a pure static helper consumed once per cycle:

- **IDLE**: body ≤ target; only passive baselines run.
- **IDLE → ENGAGED** when body > target. Fan engages, runs at a speed derived from `calculateTargetFanSpeed()`.
- **ENGAGED → COMMITTED** the instant body ≤ target. `committedUntil = now + COMMITMENT_SECONDS` (30 s) is latched; the fan keeps running.
- **COMMITTED → ENGAGED** if body crosses back above target — commit deadline cleared, fresh ENGAGED phase.
- **COMMITTED → IDLE** *only* when `now ≥ committedUntil` AND `bodyTemp ≤ target − HYSTERESIS_DELTA` (37 °C). Either condition alone keeps the fan running.

The resolver returns `[state, committedUntil, isActiveCooling]`; the boolean is cached on `HvacService::$activeCoolingThisCycle` and drives the **fan** branch in `on_finalize`. Body→coolant and coolant→radiator dynamic conductivities are gated on **actual excess** (`bodyTemp > target`, not the commitment flag) — otherwise the fluid circuit pulls the body well below ambient demand during the commit window and the warm-up regulator has to fight it.

##### 4.1 Body ↔ Fluid Transfer

**Coolant is the PRIMARY cooling circuit** — lubricant acts as passive thermal mass.

**Body → Coolant (ACTIVE COOLING)** — `HvacService::applyFluidCooling()`:
- **Below target (body ≤ 40 °C)**: conductivity = **0** (fully decoupled). The cold coolant reservoir does *not* siphon body heat during steady-state operation. This was changed from 0.08 in the 2026-05-21 (rev. 3) tuning so that lower device power produces lower body temperature (see §9 changelog).
- **Above target (body > 40 °C AND body > coolant)**: dynamic conductivity via `calculateFluidConductivity()` clamped to **[0.5, 170.0]**. The 0.5 floor is intentionally gentle (was 5.0 previously) so charging produces visible heating before the fluid circuit clamps the rise.
- **Reverse case (coolant > body)**: no transfer (the `bodyTemp > coolantTemp` guard short-circuits).
- **Flow-rate limited**: only `flowRate × elapsedTime` ml of coolant participates per cycle (see §3.3).
- Output scaled by `coolantLevel` (effective volume / capacity).

**Body ↔ Lubricant (PASSIVE THERMAL MASS)** — `HvacService::applyFluidCooling()`:
- **Constant conductivity**: 0.05 — heat conducts through reservoir walls.
- **Full volume**: entire lubricant reservoir acts as thermal mass (not flow-rate limited).
- **Bidirectional**: heat flows from hotter to cooler; lubricant temperature naturally follows body temperature.
- **Effect**: a full lubricant tank means the system can "tank" more heat because it must also heat up the lubricant reservoir.

**Coolant vs Lubricant comparison:**
| Aspect | Coolant (Active) | Lubricant (Passive) |
|--------|------------------|---------------------|
| Purpose | Active cooling above target | Thermal inertia (always) |
| Volume used | Flow-rate limited | Full reservoir |
| Conductivity below target | 0 | 0.05 (constant) |
| Conductivity above target | 0.5–170 (dynamic) | 0.05 (constant) |
| Heat dissipation to env | Active radiator (§4.2) | Passive wall conduction (§4.2) |

##### 4.2 Fluid → Environment (Radiator + Lubricant Walls)

**Coolant → Environment (Active Radiator)** — `HvacService::applyFluidCooling()`:
- **Below target (max(body, coolant) ≤ 40 °C)**: conductivity = **0.0001** (minimal passive radiator).
- **Above target**: dynamic conductivity via `calculateFluidConductivity()` clamped to **[0.05, 70.0]**. The 0.05 floor was lowered from 0.35 (rev. 2 tuning) to keep coolant→env from instantly dumping 4 kJ/s the moment the body crosses target.
- Uses `max(bodyTemp, coolantTemp)` as the reference for the conductivity calculation.
- **Scaling**: `× coolantLevel × weatherMultiplier` (humidity reduces radiator effectiveness — see §4.6).

**Lubricant → Environment (Passive Dissipation)** — `HvacService::applyFluidCooling()`:
- **Constant conductivity**: 0.01 — heat dissipates slowly through reservoir walls.
- Not pumped through any radiator circuit.
- **Scaling**: `× lubricantLevel` (no weather multiplier — passive wall conduction).
- ~10× slower than active coolant radiator at the same temperature.

##### 4.3 Body ↔ Environment (Passive Baseline + Active Fan)

The body's exchange with the weather is **additive**: passive chassis radiation/convection runs continuously, and active fan output is added on top when the cooling state machine is ENGAGED or COMMITTED.

- **Passive baseline** (always present): `PASSIVE_ENV_CONDUCTIVITY = 0.01333` — see §2.2. At 7000 J/°C body and 40 °C ΔT to ambient this dissipates exactly 373 W (= `NORMAL_USE_W`), so the body equilibrates at `MAINTENANCE_TEMP` above ambient with no fan engagement.
- **Active fan** (only when `$activeCoolingThisCycle` is true): sum of CFM-based conductivities across all fans, scaled by the humidity multiplier — see §4.4 and §4.6.
- Combined: `fanConductivity = PASSIVE_ENV_CONDUCTIVITY + activeFanConductivity`.

##### 4.4 SystemFan Class & CFM-Based Cooling

The `SystemFan` class (`src/classes/types/SystemFan.php`) encapsulates fan properties and derives cooling effectiveness from airflow (CFM) rather than abstract conductivity values.

**SystemFan Properties**:
| Property | Class default | Description |
|----------|---------------|-------------|
| `maxSpeed` | 5000 RPM | Maximum fan speed |
| `minSpeed` | 250 RPM (5% of max), auto-calculated | Minimum allowed speed |
| `maxCfm` | 500 CFM | Maximum airflow at max speed |
| `currentSpeed` | starts at `minSpeed` | Set via `setSpeed()` (clamped to [min, max]) |
| `CFM_CONDUCTIVITY_FACTOR` | 0.035 | Conductivity = factor × CFM |

**CFM Calculation**: `currentCfm = maxCfm × (currentSpeed / maxSpeed)` (linear scaling).
**Conductivity from CFM**: `conductivity = CFM_CONDUCTIVITY_FACTOR × currentCfm`.

**HvacService default fan**: `new SystemFan(minSpeed: 1.0)`. The explicit `minSpeed = 1.0` (much lower than the class default of 250) lets the fan trickle-cool at near-zero CFM during steady-state maintenance — at the class default 250 RPM minimum the fan would dump ~23 kJ/s of cooling whenever the state machine was engaged, drowning the 373 W normal-use load.

**Fan management API** on `HvacService`:
- `addFan(SystemFan)` — adds a cooling fan.
- `removeFan(int $index)` — removes a fan by index.
- `getFans()` — returns all fans.
- Multiple fans: target fan speed is computed once; each fan's CFM-derived conductivity is summed for total cooling.

##### 4.5 Dynamic Conductivity Calculation

`calculateTargetFanSpeed()` and `calculateFluidConductivity()` share the same math. Both take the **maximum** of three boost terms — time-based, rate-based, and proportional excess — then convert to either an RPM target or a clamped conductivity value.

**Time-based** (exponential cooling model):
```
t_heat = getTimeAboveTarget(target)                   // walks ThermalStat 60-min history
t_cool = max(COOLING_TIME_FACTOR × t_heat, 30.0)      // COOLING_TIME_FACTOR = 3.0
ratio  = (T_target − T_env) / (T_current − T_env)
k_time = −10 × ln(ratio) / t_cool
```

**Rate-based boost** (active only when body is rising):
```
k_rate = RATE_BOOST_MULTIPLIER × (ΔT / Δt) / (0.1 × (T_current − T_env))     // RATE_BOOST_MULTIPLIER = 0.5
```
`RATE_BOOST_MULTIPLIER < 1` means cooling *damps* the rise rather than reversing it — a value of 0.5 deliberately lets some heating through so charging produces a visible climb.

**Proportional excess boost** (active above target):
```
excessFraction       = min((T_current − T_target) / (T_maxAllowed − T_target), 1.0)   // T_maxAllowed = 100 °C
k_proportional_fan   = excessFraction × PROPORTIONAL_MAX_K_FAN                       // 0.08
k_proportional_fluid = excessFraction × min(PROPORTIONAL_MAX_K_FLUID, maxConductivity) // 0.1
```
The proportional ceilings are intentionally well below each circuit's absolute max so steady-state cooling doesn't drown the heat input at small excess. The time-based and rate-based terms still escalate to the absolute max under emergency conditions.

**Final conductivity**: `k = max(k_time, k_rate, k_proportional)`, then clamped per circuit.

**Per-circuit clamps**:
| Circuit | Min k | Max k |
|---------|-------|-------|
| Fan (body → env) — converted to RPM | — (no floor; runs at fan's `minSpeed` clamp) | — (capped at fan's `maxSpeed`) |
| Body → Coolant (fluid) | 0.5 | 170.0 |
| Radiator (coolant → env) | 0.05 | 70.0 |

**Fan speed conversion** (`calculateTargetFanSpeed`):
```
targetSpeed = (k / (CFM_CONDUCTIVITY_FACTOR × totalMaxCfm)) × referenceMaxSpeed
```
`SystemFan::setSpeed()` clamps the result to `[minSpeed, maxSpeed]`.

**Behaviour summary**:
- Just crossed above target → small `t_heat`, `t_cool` floors at 30 s, modest k.
- Temperature rising rapidly → rate-based boost dominates, scales with the heating rate.
- Sustained excess with stable temps → proportional boost provides a steady-state floor.
- Environment hotter than current/target → all paths short-circuit to max.

##### 4.6 Weather-Aware Active Cooling

`ErisService` exposes a `WeatherTypeEnum` (DRY/WET) and an ambient temperature. The body's thermal exchange uses the ambient temperature directly, and active fan + radiator outputs additionally scale by `HUMID_COOLING_MULTIPLIER = 0.7` under WET conditions (model: humid air carries less heat removal capacity per unit airflow, and evaporative effects diminish).

**Applied to:**
- Active fan conductivity (`HvacService::on_finalize` — body↔env).
- Active radiator conductivity (`HvacService::applyFluidCooling` — coolant→env).

**Not applied to:**
- Body ↔ coolant transfer (internal — unaffected by external humidity).
- Lubricant passive wall conduction.
- `PASSIVE_ENV_CONDUCTIVITY` baseline (chassis-level loss, treated as humidity-insensitive in the model).

##### 4.7 Performance Targets (current)

Measured from the inline simulator in `tests/ThermalMaintenanceTest.php` under default conditions (0 °C ambient, DRY, full coolant, default `SystemFan`):

| Scenario | Behaviour |
|---|---|
| Cold start, 373 W device load | Reaches 40 °C in ~95 s; peak hits 40.00 °C exactly. |
| Steady state, 373 W device load | Hovers at ~39.6–40.0 °C; range < 0.5 °C across the maintenance window. |
| Power response, 313 W vs 373 W vs 500 W (20-min steady state) | 313 W → ~34.5 °C, 373 W → ~39.0 °C, 500 W → ~39.4 °C (high end capped by fan engaging just above 40 °C). |
| 1 MJ/s charging from pre-warmed body, 60 s | +5 °C in 15 s, +21 °C in 60 s. Visible heat climb. |
| 1 MJ/s charging from pre-warmed body, 120 s | +36 °C, peak ~76 °C, fan at ~14 RPM (0.3 %). Approaching ~80 °C equilibrium. |
| Sustained 1 MJ/s charging | Stays below 100 °C ceiling indefinitely under default conditions (not guaranteed at >30 °C ambient or WET — disclaimer baked into design). |
| Charging without coolant (zero fluids) | Fan alone handles the rate-capped 7 kW effective body heat; peaks well under 100 °C. |

#### 5. Energy to Heat Conversion
The system models the conversion of electrical energy into thermal energy with distributed logic:

- **Component Usage**: Every `AbstractBaseSystem` and `AbstractBaseDevice` converts **100%** of its electrical consumption (`on_report_power`) into internal heat during the thermal report phase.
- **Battery Efficiency (Internal Resistance)**: The `AbstractPowerDevice` (Battery) models thermodynamic losses:
  - **Discharge**: Generates **2%** additional heat based on the energy provided to the unit (98% efficiency).
  - **Charge**: Generates **5%** heat based on the energy received from external sources (95% efficiency).
  - ⚠️ *Updated 2026-02-09*: Reduced from 5%/15% to 2%/5% to support high-power charging (~58 MJ/s) without exceeding 200°C.
- **High-Power Charging**: At 58 MJ/s charge rate, heat generation is now ~2.9 MW (was ~8.7 MW at 15%).
- **Total Calibration**: These coefficients ensure manageable thermal loads during both normal operation and high-power charging scenarios.

##### 5.1 Charge Heat Rate-Cap (Thermal Smoothing)
High-power charging used to spike the body temperature into hundreds-to-thousands of °C in a single cycle because the raw `chargeAmount × thermalLoss` was routed straight into the battery's tiny `ThermalStat` and aggregated into the body. The rate-cap enforces the rule:

> Body temperature rises no faster than **1 °C/s per 1000 kJ/s** of input power (i.e. `ΔT/s ≤ inputPower_W / 1_000_000`).

Because `chargeAmount` is already integrated over a cycle, the per-cycle joule cap simplifies to:

```
maxJoules = (chargeAmount / CHARGE_RATE_LIMIT_W_PER_DEG) × bodyCapacityJoules
appliedHeat = min(rawHeat, maxJoules)
```

`CHARGE_RATE_LIMIT_W_PER_DEG = 1_000_000.0` is a public constant on `PowerService`. The cap is implemented as the pure static helper `PowerService::rateCappedChargeHeat(float, float, float)` and invoked from `AbstractPowerDevice::applyCharge()`. The applied heat is added to **both** the HVAC body stat and the battery's own stat (capped value); the rejected portion is dropped — modelling the battery's internal heat-management hardware.

Example values (body capacity 7000 J/°C):

| chargeAmount/cycle | raw heat (5%) | maxJoules | applied | ΔT |
|---|---|---|---|---|
| 1 kJ | 50 J | 7 J | 7 J | 0.001 °C |
| 681 kJ | 34 050 J | 4767 J | 4767 J | 0.68 °C |
| 1 MJ | 50 000 J | 7000 J | 7000 J | 1.00 °C |
| 20 MJ | 1 000 000 J | 140 000 J | 140 000 J | 20.0 °C |

The cap also bumps the battery cell specific heat to `BATTERY_SPECIFIC_HEAT = 1000` J/kg°C (lithium-ion realism range 700–1500) so the battery's own thermal stat display remains sane even when uncapped scenarios occur.

#### 6. Integration Guide for New Components
To make a component part of the thermal system:
1.  Implement `HvacSubscriber`.
2.  Use `ThermalStatTrait`.
3.  In `on_plugin_attached` or constructor, initialize the stat: `$this->setThermalStat(ThermalStat::fromTemperature($mass, 0.0));`.
4.  In `on_temperature_report`, call: `$this->getThermalStat()->applyStat($bodyStat, $conductivity, $dt);`.
5.  In `on_report_temperature`, return `$this->getThermalStat();`.

---

#### 7. Testing & Validation

Comprehensive test suites validate thermal behaviour. All thermal tests run in PHPUnit isolation (no service bootstrap required) — they exercise the pure-function helpers (`HvacService::applyWarmUpHeat`, `::resolveCoolingState`, `PowerService::rateCappedChargeHeat`) directly and inline-simulate the cooling chain when end-to-end behaviour is being validated.

**`tests/ThermalWarmUpTest.php`** — Warm-up regulator (5 tests):
- Cold-start reaches target within `WARMUP_TIME_SECONDS`.
- At/above target → no heat applied (noop).
- Full power right up to target (no taper).
- Hot ambient still completes in time (`baseW` re-scales).
- Zero elapsed time is a noop.

**`tests/ChargeHeatRateCapTest.php`** — `PowerService::rateCappedChargeHeat` (7 tests):
- Low charge passes through uncapped.
- High charge clamps to `chargeAmount / 1e6 × bodyCapacity`.
- Hourly-full-charge scenario (~681 kJ/cycle → +0.68 °C).
- Zero / negative charge guard.
- Negative or zero capacity guard.
- Negative charge uses absolute value.
- Raw heat below cap passes unchanged.

**`tests/FanHysteresisTest.php`** — `resolveCoolingState` state machine (8 tests):
- IDLE → ENGAGED on first crossover.
- ENGAGED → COMMITTED when temp drops; commit deadline set.
- COMMITTED stays active during commitment window.
- COMMITTED → IDLE only when expired AND below `target − HYSTERESIS_DELTA`.
- COMMITTED stays active at expiry if still above floor.
- COMMITTED re-engages on temp rebound.
- IDLE stays IDLE when below target.
- Full lifecycle: fans hold for full commitment after a synthetic heat/cool curve.

**`tests/WeatherCoolingTest.php`** — Humidity multiplier (2 tests):
- WET vs DRY peak-temperature differential under sustained 1 MJ/s charging.
- `HUMID_COOLING_MULTIPLIER` is in the expected (0, 1) range.

**`tests/ThermalMaintenanceTest.php`** — End-to-end behaviour (3 tests):
- `testWarmUpAndMaintenanceFromColdStart` — body climbs 0 → 40 °C in ~95 s under 373 W normal use, then hovers within ±5 °C of target across the next 25 minutes.
- `testChargingPeakStaysBelow100UnderDefaultConditions` — 1 MJ/s charging for 120 s from a pre-warmed body climbs visibly (peak > 70 °C) and stays below the 100 °C ceiling.
- `testLowerDevicePowerProducesLowerBodyTemperature` — runs the simulator at 313 / 373 / 500 W and asserts monotonic temperature response.

**`tests/ThermalDurationTest.php`** — Sustained high-power duration (5 tests, inline simulator):
- 1 MJ/s for 60 s stays below 100 °C with default fan + fluid cooling.
- Fan reaches max RPM under extreme heat load.
- Max-fan conductivity provides ≥ 30 % of 1 MJ/s cooling at 100 °C.
- Temperature stabilizes under continuous 1 MJ/s for 120 s.
- `testRateCappedSustainedChargingClimbsAtMostOneDegreePerSecond` — body climbs no faster than 1 °C/s at 1 MJ/s input even without active cooling.

**`tests/SystemFanTest.php`** — SystemFan class unit tests (12 tests): construction, speed clamping, CFM linearity, conductivity, multiple-fan summing.

**`tests/ThermalCalculationTest.php`** — Core `ThermalStat` calculations: energy input → temperature, equilibrium, smooth cooling without oscillation, disabled-state behaviour.

**`tests/ThermalFluidCoolingTest.php`** — Flow-rate limiting, fluid purity, thermal mixing, lubricant heat induction, historical emergency radiator boost behaviour (31 tests).

**`tests/ThermalStatHistoryTest.php`** — `ThermalStat::getHistory()` minute-averaged history bookkeeping (3 tests). Note: `testHistoryLogging` is a known timing flake — it depends on `microtime(true)` returning distinct floats across two near-consecutive calls within microseconds. Passes on retry. Not related to thermal model correctness.

**`tests/FluidAttritionTest.php`** — Closed-system fluid attrition by type and temperature (22 tests).

**`tests/FluidFlowCalculationTest.php`** — Flow rate distribution math across multiple fluids in a reservoir.

**Full thermal-suite count**: 162 tests, 100 % passing (modulo the `ThermalStatHistoryTest::testHistoryLogging` flake described above, which passes on retry).

---

#### 8. Troubleshooting Guide

**Symptom**: Lower device power produces *higher* body temperature

**Cause**: This was a real bug fixed in the 2026-05-21 (rev. 3) tuning. If you see it now, check:
1. **`$warmUpComplete` latch not being set** — the warm-up regulator should latch off once the body first reaches `MAINTENANCE_TEMP`. Confirm `HvacService::on_finalize()` is setting `$this->warmUpComplete = true` after the threshold check.
2. **Latch is auto-rearming inappropriately** — re-arm condition is `body ≤ ambient + WARMUP_REARM_DELTA` (5 °C). If ambient is unexpectedly high or `WARMUP_REARM_DELTA` was bumped, the latch may rearm in normal operation.
3. **Body↔coolant passive conductivity is non-zero below target** — the fix relies on this being 0; the cold coolant siphoning body heat is what re-introduced the warm-up burst loop.

**Symptom**: Body doesn't reach 40 °C with 373 W normal use

**Likely Causes**:
1. **`PASSIVE_ENV_CONDUCTIVITY` mis-calibrated** — should be 0.01333 for a 7000 J/°C body to equilibrate at 40 °C above 0 °C ambient under 373 W. Check the `1 − exp(−0.1 × k) = 0.001332` derivation in §2.2.
2. **`NORMAL_USE_W` constant doesn't match actual device power consumption** — if the system's idle device load is higher or lower than 373 W, the passive baseline won't balance at exactly 40 °C.
3. **Lubricant heat induction draining the body** — full lubricant adds thermal mass and at startup pulls the body slightly below target until lubricant warms.

**Symptom**: Charging produces no visible heat (body sits at ~40 °C during 1 MJ/s)

**Likely Causes**:
1. **Proportional ceilings too high** — `PROPORTIONAL_MAX_K_FAN` and `PROPORTIONAL_MAX_K_FLUID` should be 0.08 and 0.1 respectively. Higher values clamp the body at +1 °C above target.
2. **`RATE_BOOST_MULTIPLIER` reverted to 2.0** — should be 0.5. Values ≥ 1.0 cancel the rise instead of damping it.
3. **`COOLING_TIME_FACTOR` reverted to 1.5** — should be 3.0. Lower values make time-based cooling dominate in the first 30 s of charging.
4. **Active baseline floors too high** — body→coolant `min` should be 0.5 (not 5.0); radiator `min` should be 0.05 (not 0.35). Higher floors siphon kJ/s the moment the body crosses target.

**Symptom**: Charging spikes to hundreds-to-thousands of °C

**Cause**: Charge rate-cap not engaged. Verify `AbstractPowerDevice::applyCharge()` routes capped heat through `PowerService::rateCappedChargeHeat()` to the *body* stat, not just the battery. Check `CHARGE_RATE_LIMIT_W_PER_DEG = 1_000_000`.

**Symptom**: Fan chatters on/off at the 40 °C boundary

**Cause**: Cooling state machine bypass. The fan branch in `on_finalize` should consult `$activeCoolingThisCycle` (set by `resolveCoolingState()`), not check `bodyTemp > target` directly. The state machine provides the hysteresis + commitment that keeps the fan engaged for `COMMITMENT_SECONDS` past the down-crossing.

**Symptom**: Temperature oscillates wildly during steady state

**Likely Causes**:
1. **Body→coolant passive non-zero below target** — see "lower power → higher temp" above; the cold coolant pulls body below target, warm-up regulator fires, overshoots, body crosses target → cooling engages → over-cools → cycle.
2. **`WARMUP_TAPER_BAND` set high** — at 0 (current), warm-up runs at full power right up to target and switches off cleanly. Non-zero taper bands cause asymptotic approach + overshoot.

**Symptom**: Coolant cools while body heats (inverse relationship)

**Likely Causes**:
1. **Wrong operation order** (historical): body→fluid must happen BEFORE radiator dissipation. Confirm `applyFluidCooling()` runs steps in the order documented in §2.3.
2. **Extremely low coolant**: with tiny volumes, the radiator can overpower heat absorption. Refill coolant.

**Symptom**: Temperature changes seem unrealistic in either direction

**Likely Causes**:
1. **Body thermal capacity unexpected** — should be 7000 J/°C (70 kg × 100 J/kg°C). Adjust `ThermalStat::fromTemperature` arguments in `HvacService::on_created` if changed.
2. **Time delta accuracy** — `AbstractKorState::getElapsedTime()` should return raw seconds since last request, no artificial cap.

---

#### 9. Key Changes Log

**2026-05-22**: Documentation audit — reconciled doc with implementation
- Fixed duplicate `§2.1` section number (Critical Order of Operations is now `§2.3`).
- Added `§2.0` "Operating Constants Quick-Reference" table — all tunable constants in one place.
- Rewrote `§4.0`–`§4.7` to match current values and reorder sections (`§4.7` Performance Targets was previously interleaved before `§4.1`).
- `§4.1 Body↔Fluid Transfer`: updated body→coolant baseline to **0** below target (was "0.08 (passive circulation)"), updated dynamic range to **[0.5, 170]** (was [5, 170]), removed the historical "reverse flow protection 0.001" note.
- `§4.2 Fluid→Environment`: updated radiator dynamic range to **[0.05, 70]** (was [0.35, 70]).
- `§4.3 Body↔Environment`: rewrote to describe the **additive** model — `PASSIVE_ENV_CONDUCTIVITY = 0.01333` always present, fan adds on top (was "passive 0.00045 below 60 °C, active replaces passive above 60 °C").
- `§4.4 SystemFan`: clarified that `HvacService` overrides the class default `minSpeed = 250 RPM` with an explicit `minSpeed = 1.0` so the fan can trickle-cool.
- `§4.5 Dynamic Conductivity Calculation`: updated `COOLING_TIME_FACTOR` to **3.0** (was 1.5), introduced `RATE_BOOST_MULTIPLIER = 0.5` and `PROPORTIONAL_MAX_K_FAN / FLUID = 0.08 / 0.1` ceilings (were `2.0` and `0.5 / 2.0`).
- `§4.7 Performance Targets`: replaced the stale "313 W → 89.4 °C" note with the current measured values from `tests/ThermalMaintenanceTest.php`.
- `§7 Testing & Validation`: added inventory entries for `ThermalWarmUpTest`, `ChargeHeatRateCapTest`, `FanHysteresisTest`, `WeatherCoolingTest`, `ThermalMaintenanceTest`, `ThermalStatHistoryTest`, `FluidFlowCalculationTest`. Total thermal-suite count is now 162 tests.
- `§8 Troubleshooting`: replaced the historical-bug-centric entries with diagnostics for the current behaviour (lower power → higher temp regression, charging produces no visible heat, fan chatter, etc.).
- No code changes — implementation is unchanged from 2026-05-21 (rev. 3).

**2026-05-21 (revision 3)**: Power-response direction — less device power now produces a lower body temperature
- **Symptom**: with 313 W of device load (lower than the calibrated 373 W), the mean body temperature drifted *upward* instead of downward. Cause: the warm-up regulator was a permanent thermostat firing at full power (3111 W) any time the body dipped below 40 °C. With less device power, the body spent more time below target → more frequent warm-up bursts → higher mean temperature than at 373 W.
- **`$warmUpComplete` latch** added to `HvacService`. The warm-up regulator now only fires during the initial boot climb. Once the body first reaches `MAINTENANCE_TEMP`, the regulator latches off and device power alone drives temperature dynamics. Re-arms automatically if the body cools to within `WARMUP_REARM_DELTA = 5.0` °C of ambient (extended shutdown scenario).
- **Body→coolant passive transfer suppressed below target** (was 0.08, now 0). The cold coolant reservoir was siphoning body heat continuously, which both depressed body temperature in steady state and disguised the device-power response. Coolant's role re-emerges fully when body crosses target via the dynamic conductivity path — charging behaviour is unchanged.
- **New test**: `testLowerDevicePowerProducesLowerBodyTemperature` runs the simulator at 313 / 373 / 500 W and asserts monotonic temperature response. Observed (20-minute steady state at 0 °C ambient): **313 W → 34.5 °C, 373 W → 39.0 °C, 500 W → 39.4 °C** (high end capped by the fan engaging just above 40 °C).
- **Maintenance**: body still reaches 40 °C during initial warm-up, then settles at ~39.6 °C in steady state under 373 W (no fan engagement). The slight asymptote below target is the residual lubricant heat induction (not simulated in the inline test) and the brief dynamic body→coolant transfer that fires while body overshoots target during warm-up.

**2026-05-21 (revision 2)**: Visible charging graduation — body climbs to ~75 °C under sustained 1 MJ/s
- **Goal**: users need to see the system *doing something* during charging. The earlier tuning made the cooling response so aggressive that 1 MJ/s sustained charging only nudged the body ~1 °C above 40 °C — invisible.
- **`COOLING_TIME_FACTOR` 1.5 → 3.0** — the time-based term was the dominant cooler in the first 30 s of charging; stretching `t_cool` from 1.5× to 3× the heating duration lets the body climb visibly while the term still catches eventually.
- **`RATE_BOOST_MULTIPLIER` (new) = 0.5** (was hard-coded 2.0) — rate-based cooling now *damps* a rising body rather than *reversing* it. Combined with the time-factor change this is the main "visible heating" lever.
- **`PROPORTIONAL_MAX_K_FAN` 0.2 → 0.08** and **`PROPORTIONAL_MAX_K_FLUID` 0.8 → 0.1** — the proportional excess boost now ramps gently from 40 °C upward and only reaches its ceiling near 100 °C. The combined cooling power still exceeds 1 MJ/s of effective body heat at the upper end, so the body is steered toward ~80 °C equilibrium rather than getting clamped at 41 °C.
- **Body→coolant floor 5.0 → 0.5** and **radiator floor 0.35 → 0.05** — both were "active baseline" minimums that fired immediately on crossing target, siphoning ~5 kJ/s into coolant the moment the body warmed above 40 °C. Lowering them to gentle baselines lets the dynamic conductivity terms drive the response.
- **Result**: 1 MJ/s charging from a pre-warmed 40 °C body now produces +5 °C in 15 s, +21 °C in 60 s, +35 °C in 120 s, settling toward ~80 °C equilibrium with the fan at ~14 RPM. Maintenance behaviour is unchanged (mean 40.10 °C, 0.40 °C range).

**2026-05-21**: Maintenance-temp reachability — body actually hits 40 °C
- **`PASSIVE_ENV_CONDUCTIVITY` = 0.01333** introduced as a public constant. Sized so `NORMAL_USE_W = 373 W` of device load balances passive body↔env loss at exactly `MAINTENANCE_TEMP` above ambient. The previous baseline (0.00045) was so weak that 373 W against it would have driven the body well past 100 °C in steady state — only the warm-up regulator's diminishing taper held things in check, which is why the body never quite reached 40 °C.
- **Passive baseline is now additive with the fan**: `on_finalize` does `passive + active` instead of overwriting passive with the fan-derived value. The fan adds on top of chassis conduction/radiation; even at min CFM the calibrated baseline runs.
- **`WARMUP_TAPER_BAND` = 0** (was 2.0). With passive loss now balancing 373 W at the target, the regulator can run at full power right up to crossing — no asymptote.
- **`NORMAL_USE_W = 373.0`** introduced as a public constant on `HvacService` so tests and external docs can reference the calibration point.
- **Result**: 0 °C cold start reaches 40 °C in ~95 s, peaks at exactly 40.00 °C, mean **39.91 °C** with **0.25 °C** range across the steady-state window. 1 MJ/s charging from a pre-warmed body still peaks at ~40.7 °C with the fan barely engaged.

**2026-05-14 (revision 2)**: Maintenance-target rework — lowered set-point, gentler steady-state cooling
- **`MAINTENANCE_TEMP` constant** introduced; both the warm-up regulator and the cooling state machine now reference it (single source of truth at **40 °C**, dropped from 50 °C warm-up + 60 °C cooling).
- **`WARMUP_TIME_SECONDS` 60 → 90** — "within a minute or two" cold-start expectation.
- **`HYSTERESIS_DELTA` 5 → 3** so the commit floor is 37 °C (close to maintenance).
- **`PROPORTIONAL_MAX_K_FAN = 0.5`** / **`PROPORTIONAL_MAX_K_FLUID = 2.0`** — replace the previous "proportional × full max" boost which over-engaged at +1 °C excess and caused thermostat-bang oscillation around the set-point.
- **Default fan `minSpeed: 1.0`** in `HvacService` — lets the fan trickle-cool at near-zero CFM when the body sits just above target.
- **Active body→coolant and radiator dynamic conductivity gated on `bodyTemp > target`** (not the state-machine commitment flag). The fan still rides the commitment for hysteresis, but cranking fluid circuits while the body is already below target was pulling it well under maintenance demand.
- **New tests**: `tests/ThermalMaintenanceTest.php` (2 tests):
  - `testWarmUpAndMaintenanceFromColdStart` — body climbs from 0 °C to ~40 °C in 90 s and hovers within ±5 °C of target across the next 4 minutes under 373 W normal-use load.
  - `testChargingPeakStaysBelow100UnderDefaultConditions` — under default conditions, 1 MJ/s charging for 60 s peaks at ~41 °C with the fan barely engaged (≈ 1 % of max), well below the 100 °C ceiling.

**2026-05-14**: Thermal dynamics rework — warm-up regulator, charge rate-cap, hysteresis, humidity-aware cooling
- **Internal Warm-Up Regulator** in `HvacService.php`:
  - New static helper `applyWarmUpHeat(ThermalStat, ambient, elapsed)` injects synthetic heat below `WARMUP_TARGET_TEMP` (50 °C) so the system reaches operating temp in ~`WARMUP_TIME_SECONDS` (60 s) under normal idle use.
  - Base power = `(target − ambient) × capacity / time`; linear taper across `WARMUP_TAPER_BAND` (2 °C) prevents overshoot.
- **Charge Heat Rate-Cap** in `PowerService.php` / `AbstractPowerDevice.php`:
  - New `PowerService::rateCappedChargeHeat()` enforces `ΔT/s ≤ inputPower_W / 1_000_000`.
  - `AbstractPowerDevice::applyCharge()` now routes the capped heat to **the HVAC body stat** (not just the battery) so the system temperature reflects actual charging-induced heat without runaway.
  - Battery cell specific heat bumped from default 10 → `BATTERY_SPECIFIC_HEAT = 1000` J/kg°C for display sanity.
- **Fan Hysteresis & Commitment** in `HvacService.php`:
  - New cooling state machine `resolveCoolingState()` (IDLE → ENGAGED → COMMITTED) with `COMMITMENT_SECONDS = 30.0` and `HYSTERESIS_DELTA = 5.0`. Fans/coolant ride below the target instead of chattering.
  - The cached `activeCoolingThisCycle` flag drives both the on_finalize fan branch and the body→coolant + radiator branches.
- **Weather-Aware Active Cooling** in `HvacService.php`:
  - New `getWeatherCoolingMultiplier()` returns `HUMID_COOLING_MULTIPLIER = 0.7` under WET conditions (DRY = 1.0). Applied to fan + radiator paths only.
- **New Tests**:
  - `tests/ThermalWarmUpTest.php` (5 tests) — warm-up regulator behaviour.
  - `tests/ChargeHeatRateCapTest.php` (7 tests) — rate-cap math at the boundaries.
  - `tests/FanHysteresisTest.php` (8 tests) — state-machine transitions.
  - `tests/WeatherCoolingTest.php` (2 tests) — DRY vs WET peak temp delta.
  - `tests/ThermalDurationTest.php`: added `testRateCappedSustainedChargingClimbsAtMostOneDegreePerSecond`.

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
*Last Updated: 2026-05-22*
