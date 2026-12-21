---
audience: developer
summary: Trace fluid holdings, loss, filtering, rate limits and diagnostics across a running controller and its active profile.
---

# Fluid storage and transfers

Start with [RunningState::on_stopping()](../../src/classes/states/RunningState.php) for automatic transfers. The framework calls this hook as a running request finishes, before finalization. It uses elapsed seconds since the preceding update. Fluid processing runs in this order.

1. Apply loss to the lubricant and coolant reservoirs.
2. Convert same-type batches to the profile's fluid, then apply each reservoir's filter.
3. Move disposal offers into components with room.
4. Draw from retainers into reservoirs with room and prune depleted retainer entries.

Space freed by disposal can be used for intake in the same pass. Newly received fluid reaches the filter on a later pass. Walking and flying consume lubricant separately in `RunningState::on_agent_changed()`.

## Ownership and initialization

| Scope | Stored data | How it is created |
|---|---|---|
| Controller | `kor_controller_reservoirs`, unique by controller and reservoir type | [ReservoirHelper::fetchReservoirOf()](../../src/classes/helpers/ReservoirHelper.php) creates a missing tank with capacity 1,000 mL, rate 5 mL/s and `filter.ignored`. |
| Profile | `kor_profile_components`, unique by profile and component name | [AccountHelper](../../src/classes/helpers/AccountHelper.php) adds `component.consumer` when it creates a missing profile. [Other profile creation paths](account-and-profiles.md) can leave the list empty. [ComponentHelper::createComponentOn()](../../src/classes/helpers/ComponentHelper.php) defaults to 10 mL and 0.1 mL/s. |
| Profile fluid definition | `ProfileFluidModelImpl` holds the current type and properties | [FluidsHelper::fetchProfileFluidSnapshotOf()](../../src/classes/helpers/FluidsHelper.php) supplies a default definition when missing and resolves or creates a `kor_fluid_snapshots` row using the profile definition's hash. |
| Holding | `kor_controller_reservoir_fluids` or `kor_profile_component_fluids` | Each row pairs one container and snapshot, with an amount in mL. Transfer calculations group amounts by snapshot hash. |

The [Mount dialog](../../src/classes/prefabs/dialogs/fluids/CreateProfileComponentDialog.php) validates 100–10,000 mL and `0.0001 < rate <= 10` mL/s, despite a prompt displaying a 10 mL minimum. The [component](../../src/classes/prefabs/dialogs/ManageComponentsDialog.php) and [reservoir](../../src/classes/prefabs/dialogs/ManageReservoirsDialog.php) rate selectors subsequently allow 1, 2, 5, 10, 15 or 20 mL/s. A confirmed reservoir flush clears that tank's holdings. The component removal dialog requires zero total volume.

## Trace the controls

The running controller's **Manage → Fluids** opens [ManageFluidsDialog](../../src/classes/prefabs/dialogs/ManageFluidsDialog.php). When simulation is off it hides the following controls and leaves the profile toggle available.

| In-world path under **Fluids** | Effect and verification |
|---|---|
| **Components → Mount** or **Components → number → Rate** | Creates or updates a profile component. Check **Diagnostics → Fluids → Fluid components** for its capacity and nominal rate. |
| **Reservoirs → number → Rate** or **Filter** | Updates the controller tank. Verify the rate in Diagnostics and reopen **Filter** to check the policy. **Fluid(s)** lists the individual snapshots. |
| **Define → Coolant** or **Lubricant** | [DefineProfileFluidDialog](../../src/classes/prefabs/dialogs/fluids/DefineProfileFluidDialog.php) collects color, scent and flavor. Confirmation changes the profile definition. Existing holdings change through later processing. |
| **Refresh** | Renders the current in-world totals again. Processing still follows the running request lifecycle. |

## Loss and movement

`FluidsHelper::isEnabled()` requires both the application and profile settings named `fluids.enabled`. Both default to false. The application switch gates profile changes through this helper. Disabled simulation skips automatic transfers, fluid cooling and movement lubrication. Independent inventory operations can still change stored amounts.

- **Attrition** starts at `reservoir rate / 10000` mL/s. In the lubricant tank, arousal above `fluid.arousal.minimum` (default 0.4) adds up to `fluid.arousal.rate` (default 0.004 mL/s), scaled linearly over the remaining range. Each snapshot loses up to its own amount based on the adjusted rate, elapsed seconds and [temperature and fluid type](thermal-system.md#temperature-and-fluid-loss). The loss is calculated independently for each entry.
- **Movement** uses [MovementHelper](../../src/classes/helpers/MovementHelper.php). The default demand is 0.01 mL per meter (`fluid.lubricant.movement.rate`). The helper counts the entire lubricant tank and removes fluid proportionally across its contents. Uncovered distance adds heat at `fluid.lubricant.movement.heat_rate` (default 0.001 °C per meter) when a thermal stat exists.
- **Heat exchange** uses volume-weighted specific heat and density for the mixture. [HVAC](thermal-system.md) uses the circulating volume of the coolant tank and full volume of the lubricant tank. Circulation itself does not subtract that volume.

## Filters and disposal

Two comparisons matter. A snapshot can differ from the current profile definition while still matching the reservoir's fluid **type**. For example, a second coolant formulation counts as matching in the coolant gauge. All filters convert such batches toward the current profile snapshot.

`FluidsHelper::calcContainerFluidAmountsByRate()` computes a sample of `min(rate × seconds, total volume)` and allocates it in proportion to each snapshot's share of the tank. Conversion credits the profile snapshot and debits the selected entries by the same amounts.

| Filter | Handling of other fluid types |
|---|---|
| `filter.ignored` | Leave them in place. |
| `filter.convert` | Convert their shares of the sample as well. In a 90% coolant, 10% organic tank, a 10 mL sample converts 1 mL of organic fluid. |
| `filter.dispose` | Offer up to `min(foreign volume, rate × seconds)`, apportioned among the wrong types only. The same mixture can offer 10 mL of organic fluid if that much remains. |

Disposal components store the transferred fluid. Each one requests `min(component rate × seconds, free space)` in the proportions of the combined offer. For each hash, `determineRetainedFluidAmount()` takes the lesser of the combined offer and request. Debits and credits are split in proportion to each participant's contribution for that hash.

For a single tank offering 10 mL in ten seconds, a disposal rated at 0.5 mL/s requests 5 mL if it has room. With 3 mL free it requests only 3 mL. A higher tank rate cannot raise either limit.

## Retainer intake

[FluidContainerItem](../../src/classes/items/FluidContainerItem.php) routes **Consume** to a retainer, limited by free space. The automatic pass uses the following rules even when several retainers hold the same snapshot.

1. Each retainer offers a proportional sample limited by its volume and rate × elapsed seconds. Sum the offers by hash.
2. Divide this pool among non-full reservoirs in proportion to their rates, before checking types.
3. Exclude types assigned to other installed reservoirs, including full ones. With both standard tanks present, only the coolant tank accepts coolant and only the lubricant tank accepts lubricant. Organic and Unknown have no dedicated tank and can enter either.
4. Limit each tank's accepted share by its rate × seconds and free space. Reconcile the totals per hash against the retainer offers. Unclaimed shares stay in the retainers.

For example, a retainer offers 8 mL coolant and 2 mL organic. Two equally rated reservoirs that can each take 5 mL receive an allocation of 4 mL coolant and 1 mL organic apiece. The coolant tank accepts its 5 mL. The lubricant tank accepts 1 mL organic. The remaining 4 mL coolant stays in the retainer for a later pass.

## Inspect a discrepancy

**Dashboard → Fluids → Details** opens **Diagnostics → Fluids** (`/diagnostics?view=fluids`). Both pages include `fluids` in the `interface-service` segment list and set `includeStoredFluids=1`. The dashboard's `src/utils/fluids.ts` offers the panel when there is a reservoir, or a component with simulation enabled or a positive amount. Diagnostics shows the reported components even when the dashboard hides the panel.

To reproduce the read in isolation, request `segments=fluids&includeStoredFluids=1`. [InterfaceService](../../src/classes/services/InterfaceService.php) selects `FluidsHelper::storedReadings()`, which looks up the current account's existing controller and active profile without creating default containers. It returns the following fields.

- `simulation` is `server_disabled`, `profile_disabled` or `enabled`, in that precedence order.
- `reservoirs` is keyed by reservoir type and `components` by component name. Each entry includes type, capacity, rate, temperature and `reading.amount`. Empty collections can serialize as `[]`.
- `reading.foreign` on reservoirs counts wrong types only and is included in `reading.amount`. For 625 mL total and 25 mL foreign, the UI calculates 600 mL matching. [Controller history](controller-history.md) records tank totals.

Stored readings omit raw holdings. Without the flag, the ordinary `fluids` segment returns `null` when disabled and includes individual entries when enabled. To adjust a test fixture, `reservoir fluids adjust coolant <snapshot-uuid-or-hash> --amount 200` resolves an existing snapshot before creating a tank and caps the addition at the remaining capacity.

## Verification

Run the focused helper tests from the project root. Setting `BASEPATH` directs the framework logger to the project logs directory.

```sh
BASEPATH="$PWD" php vendor/bin/phpunit --configuration phpunit.xml.dist --filter 'FluidFlowCalculationTest|FluidAttritionTest|MovementHelperTest'
```

[Flow calculations](../../tests/unit/FluidFlowCalculationTest.php) exercise ratios, capacity caps and simulated exchanges. They do not execute the full running-state loop. For changes to that loop, check mixed intake, a missing or full disposal, and per-hash totals before and after persistence. Account separately for attrition, conversion and pruning below 0.00001 mL. The [stored diagnostics](../../tests/e2e/cases/StoredFluidDiagnosticsReportReservoirsWithoutEnablingSimulationTest.php) and [snapshot adjustment](../../tests/e2e/cases/ReservoirAdjustmentByUuidOrHashUpdatesOneFluidTest.php) scenarios cover the two read modes and UUID/hash lookup.

[Player guide](../players/fluid-processing.md) · [Developer reference](README.md)
