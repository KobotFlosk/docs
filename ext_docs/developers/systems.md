---
audience: developer
summary: Trace profile switches, active restrictions, subsystem power reports, travel permissions and speech processing.
---

# Subsystems, power and speech

[SystemService](../../src/classes/services/SystemService.php) lazily constructs one [AbstractBaseSystem](../../src/classes/systems/AbstractBaseSystem.php) per class with `getSystem()`. It dispatches commands, HVAC callbacks, power reports and API calls across those objects. Each instance subscribes to SystemService, RLV and Kori, binds the current account and profile settings, and initializes its own thermal stat.

## Reproduce a control change

In **Dashboard → System Controls**, wait for **Online** and select a switch. In `kor-ui-nextjs/src/components/dashboard/systems-panel.tsx`, the displayed state comes from `enabled`. Watts prefer `power.usage.systems[key]` and fall back to the enabled system’s `powerRate` while online. Inspect the raw usage map when testing temporary restrictions.

To reproduce a partial setting, touch the running controller and choose **Subsystem → Servos → Half** or **Subsystem → Unit Comm. → Radar**. Check the menu again after a dashboard toggle. **Core → Filters** on the main menu opens speech configuration, while **Subsystem → Core** toggles the subsystem.

## Saved settings and active restrictions

The distinction explains why a dashboard switch can be on while a function is unavailable.

- `isEnabled()` normally reads a profile preference with default true. Toggling writes the preference and calls `doEnforce()` with its inverse and the system itself as holder.
- `doEnforce()` tracks holders by **class** under each setting, using `default` for a missing setting. A boolean restriction lasts until all holders release it. A second instance of a class shares the same entry. Enum policies store the class's current value. Releasing one class leaves the others intact.
- `isRunning()` normally checks that the corresponding holder list is empty. `on_report_power()` returns zero when inactive. Positive reported watts also heat the subsystem on its [HVAC callback](thermal-system.md#component-integration).
- [OfflineState::doShutdown()](../../src/classes/states/OfflineState.php) enforces Audio, Comms, Optics and QTT restrictions, halts Servos and releases the Core's Bolts policy. [RunningState::setRlv()](../../src/classes/states/RunningState.php) restores these settings on entry. It restores Bolts, but does not independently rebuild the Core's default holder list from the speech setting.

[ManageSubsysDialog](../../src/classes/prefabs/dialogs/ManageSubsysDialog.php) calls the individual policy methods. [InterfaceService](../../src/classes/services/InterfaceService.php) returns the `systems` segment keyed by short PHP class name with `systemName`, `powerRate` and `enabled`. The dashboard sends `service=SystemAudio&action=toggle`, for example, to `system-service` by POST. The matching system toggles and the dashboard reloads. Kori's separate `subsystems` fetch exposes `id`, `name`, `powerRate` and `running`.

### Command dispatch

NueKryL's `CommandLineService` clones a command for each top-level subscriber. Inside `SystemService::withSubSystems()`, the iterator passes the **same mutable command** to successive subsystems and combines their results without stopping at the first match. Audio, Core, QTT and Servos each shift a token before testing their verb. A clone passed to a parent fallback does not rewind the shared cursor. Registration order can therefore affect `audio`, `bolts`, `qtt` and `servos`. Test these with the complete service assembled. Use **Subsystem** or **Manage → Bolts** for direct control when isolating a dispatch issue.

## Subsystem reference

| Class and profile key | Reported draw | Behavior |
|---|---:|---|
| [SystemAudio](../../src/classes/systems/SystemAudio.php) · `subsys.audio` | 38 W | Enforces `sendchat` and `sendim`. TX policy overlaps these rules. |
| [SystemCore](../../src/classes/systems/SystemCore.php) · `subsys.core` | 60 W | Gates normal speech. `policy.bolts` inverts the stored boolean for the displayed state and controls the detach restriction separately. |
| [SystemOptics](../../src/classes/systems/SystemOptics.php) · `subsys.optics` | 30 W | Applies resolution divisor 8, sphere, camera and name-tag restrictions. Release restores divisor 1 when the system owns the sphere restriction. |
| [SystemQtt](../../src/classes/systems/SystemQtt.php) · `subsys.qtt` | 100 W | Controls sit teleport, landmarks, locations and lures. The distinct `tethers` policy reconciles automatic teleport acceptance for unexpired tier 3 trusts. It releases obsolete rules before adding current ones. |
| [SystemServos](../../src/classes/systems/SystemServos.php) · `subsys.servos` | 60 / 30 / 0 W | `servos.full`, `servos.half`, `servos.halt`. Full releases that holder's override. Halt takes precedence over Half. |
| [SystemComms](../../src/classes/systems/SystemComms.php) · four `policy.comm.*` keys | 0–85 W | Enabled when any policy is enabled. A group toggle writes the new target to each differing policy. |

The communications policy `rx` contributes 10 W and has no receive-blocking RLV command. `tx` contributes 15 W and applies chat and IM send restrictions. `gps` contributes 30 W and controls location, minimap and world map. `radar` contributes 30 W and controls names, name tags and world hover text. Each term uses its own active holder list. A dashboard group toggle can overwrite a partial configuration.

For servos, `setServos()` without a value reads the profile enum, default Full. A dashboard toggle selects Halt unless the saved level is Halt, in which case it selects Full. `doEnforce(true)` maps to Full, false to Halt. Half and Halt suppress running, flying and jumping. Halt adds movement controls, far-touch, teleport and unsit restrictions. The sit restriction depends on being online without a Handle device. See [RLV](rlv-and-relay.md) for the viewer boundary.

## Account for the total draw

All six unrestricted subsystems total **373 W**. [RunningState::on_report_power()](../../src/classes/states/RunningState.php) adds the matching agent flags when the saved servo setting is enabled. The terms stack.

| Agent flag | Change |
|---|---:|
| Walking | +20 W |
| Always run | +101 W |
| In air | +101 W |
| Flying | +303 W |
| Sitting | Subtract the current servo draw |

For example, flying and in air add 404 W to an otherwise idle 373 W unit. The current total includes other power subscribers and can differ from the sum of displayed subsystem rows. `power.usage.systems` omits disabled preferences. [PowerService](controllers-and-power.md) integrates the preceding rate against elapsed time and applies explicit adjustments separately.

[ACS interference](integrity-and-acs.md) uses RunningState as an additional holder. Motor control requests Half, sensory function enforces Optics, and memory access enforces Audio. Recovery releases only those overrides, so an existing user-selected Halt survives. Cortex operation and sound output affect speech separately.

## Filters and personas

[Loading a speech notecard](account-and-profiles.md#load-speech-notecards) populates the account's `notecard.filter` or `notecard.persona` map. **QT History** in the same menu opens [Tesseracts](tesseracts.md).

[AbstractKorState](../../src/classes/states/AbstractKorState.php) handles redirected speech.

1. Leading `!` or `|` dispatches a command. `say`, `w`/`whisp` and `s`/`shout` call `processText()` directly. Ordinary text also passes through `processText()`, then splits into output messages.
2. `processText()` expands pronoun placeholders via [FuncHelper::arabesque()](../../src/classes/helpers/FuncHelper.php), applies filter replacements, then scrambles words during sound interference. Keys accepted as regexes are used directly. Other keys are wrapped in case-insensitive word boundaries without escaping regex metacharacters. Pronoun prefixes `m`, `p`, `i` and `e` all resolve against the profile gender with suffixes `abs`, `pos`, `subj`, `obj` or `refl`, for example `$m_subj$`.
3. Leading `.` looks up the full redirected line in the persona map, expands pronouns and splits output. This path skips filter replacement and word scrambling. A missing key gives an invalid-command message.
4. `tryCommOutput()` checks cortex interference, Core and offline state in that order. `doCommOutput()` uses the persona's optional `talk` sound at 0.2, 0.5 or 1.0 volume for whisper, say or shout. After sending, it queues −100 J per byte of returned message text. The `interface-service` POST branch for `affect=output` calls `doCommOutput()` directly.

## Verification

Run the [offline-to-running restriction case](../../tests/e2e/cases/RlvStartupBootReleasesOfflineRestrictionsTest.php) and [tether reconciliation case](../../tests/e2e/cases/RlvStartupReconnectRechecksTetherTrustTest.php) after changes to state transitions.

```sh
php tests/e2e/execute.php tests/e2e/cases/RlvStartupBootReleasesOfflineRestrictionsTest.php
php tests/e2e/execute.php tests/e2e/cases/RlvStartupReconnectRechecksTetherTrustTest.php
```

Also exercise Half → temporary Halt → release, mixed Comms settings before and after a group toggle, and one ordinary phrase versus its persona shortcut. Compare saved preference, effective draw and viewer command separately.

[Developer reference](README.md) · [Player controls](../players/systems.md) · [Trust and follow](access-and-follow.md)
