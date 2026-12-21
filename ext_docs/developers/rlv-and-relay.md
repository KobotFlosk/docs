---
audience: developer
summary: Trace viewer discovery, subsystem rule ownership, relay consent and reconnection, and the browser's relay API.
---

# RLV startup, restrictions and relay

KOR supplies the current subsystem policies and account context. The installed `nuefox/nuekryl` package implements viewer discovery, rule tracking, chat redirection, relay dialogs and the object protocol. For a reported restriction, identify the viewer session, which subscribers hold the rule, and any relay sources mapped to it.

## Viewer discovery and restore

1. NueKryL's `RlvService::on_created()` starts an asynchronous `versionnum` query. `on_system_uuid()` drops output queued for the previous viewer and probes again. While pending, local `isEnabled()` is false. The default `rlv.version.timeout` is 30 seconds per attempt. A fallback timer runs one second later, with at most two attempts.
2. Only a positive numeric reply from the current probe enables the viewer. An invalid reply leaves the timer active. After the final timeout the service stores version zero and reports disabled. A late or duplicate callback cannot reapply startup policies.
3. [AbstractBaseSystem](../../src/classes/systems/AbstractBaseSystem.php) uses `RlvPolicyTrait`. During detection, `updateRlv()` remembers the setting name. On resolution it calls `getRlvCommands()` against the **current** holders and applies any pending clear filters. A full clear cancels the pending set. A disabled viewer receives no new restrictions.
4. On reconnect, the service flushes releases, gives subscribers a chance to retire obsolete rules and reapplies remaining local rules. Relay rules use separate object checks. [AbstractKorState::__unserialize()](../../src/classes/states/AbstractKorState.php) migrates legacy overlay registration and restores missing API subscribers, including `RlvRelayHelper`, for older saved sessions.

[OfflineState::doShutdown()](../../src/classes/states/OfflineState.php) restricts Audio, Comms, Optics and QTT, halts Servos and releases the Core bolts policy. [RunningState::setRlv()](../../src/classes/states/RunningState.php) reapplies current profile settings on entry and UUID refresh. The boot logo has its own overlay lifetime. The running state schedules removal of the offline overlay after three seconds.

## Identify the holder

Each [subsystem](systems.md) tracks holders per setting. The viewer service also tracks subscribers per rule. A release from one subscriber leaves any other subscriber's claim intact.

| Symptom or rule | Check |
| --- | --- |
| `sendchat` or `sendim` persists | Audio and Comms Tx can hold the same rule. Rx has no corresponding command in `SystemComms::getRlvCommands()`. |
| Location, maps or names hidden | Comms GPS and Radar. Optics also controls name tags, camera and sphere effects. |
| Movement, seating or teleporting limited | Servos and QTT share teleport rules. QTT also recomputes [Owner tethers](access-and-follow.md#expiration-and-qtt). |
| `detach` persists | Core handles `policy.bolts` separately from Core speech. |
| `redirchat` and `rediremote` | `RlvRedirectService` requires an enabled viewer, an enabled preference and subscribers. It refreshes the two channels together. |

[AbstractKorState::on_system_init()](../../src/classes/states/AbstractKorState.php) applies `rlv.redirect` from controller configuration, default on. The [command path](command-line-tooling.md) uses `freechat` and `grabchat` to request a change. The browser uses the same `enable-redirect` handler. A requested preference and active viewer enforcement are separate values.

## Object access and release

`RlvRelayService` defaults to disabled, `access.simple` and safeword `RED`. When enabled with a confirmed viewer, it installs the listener before sending any reconnect pings. It parses messages for the wearer, splits the command list on pipes and records each valid command once before the permission decision. The most recent 200 entries belong to the session. Restoring it retains that history.

- Temporary and stored denials take precedence over an approval or `access.public`. Otherwise an approval or Public mode permits execution. Simple and Advanced modes queue undecided requests by object.
- `RlvRelayAccessDialog` gives an active prompt 60 seconds to complete. A queued prompt can wait up to 300 seconds. The wearer chooses approval or denial, then temporary or permanent duration. `access.extend` also selects an available scope. The service limits pending work to 16 sources and 256 commands.
- Permanent decisions use [account-scoped permissions](../../src/classes/models/RelayPermissionModelImpl.php) and [object details](../../src/classes/models/RelayObjectModelImpl.php). Scopes are `source.uuid`, `source.name`, `source.region`, `source.owner` and `source.creator`. An edit governs subsequent requests. It does not retroactively release a rule.
- The relay tracks each object holding a rule. Object release cancels its pending work and removes its claim. On reconnect the relay checks source liveness and current permissions before restoring its commands. The ping timeout is ten seconds.
- The case-sensitive `relay <word>` command calls the relay's `releaseAll()`. Disabling the relay releases its restrictions and removes the listener. Both paths end temporary approvals, retain temporary denials until session reset and leave permanent decisions intact. The offline state's `clear` command invokes the broader viewer clear and falls through to a detach request.

The running **Manage → RLV** menu imports NueKryL's `RlvRelayDialog`. The serial listener separately routes a bare `relay` from an authorized owner to [RlvRelayCommandDialog](../../src/classes/prefabs/dialogs/RlvRelayCommandDialog.php) for subsystem, Core, Bolts, Sit, Stand and Follow actions. The wearer can supply the safeword on the serial channel.

## Browser contract

Reproduce under **Settings → RLV** at `/settings`. In `src/components/settings/rlv-panel.tsx`, **Viewer RLV → Chat redirection** submits immediately. **RLV relay → Configuration** stages changes until **Save changes**. **Permissions** sends individual writes. Selecting a source under **Active restrictions** filters **History** by object UUID in the browser. Use **Refresh** to compare the next snapshot.

[RlvRelayHelper](../../src/classes/helpers/RlvRelayHelper.php) serves GET and POST at `rlv-relay-helper`. `editAccess()` rejects invalid, expired or mismatched account sessions. For an accepted session the operator defaults to the account. Only a match with the active profile's Master, or the account when no Master is assigned, permits writes. Other accepted sessions are read-only.

GET and successful edits return `ok`, `canEdit`, `settings`, `rlvEnabled`, `rlvVersion`, `redirect.{enabled,enforced}`, implementation and protocol versions, `restrictions`, `permissions`, `history` and `historyLimit`. Treat `settings.safeword` as private even on reads. A restriction holds a rule and relay source IDs. An empty source list renders as **HUD**. Pending requests stay out of this list. Check `ok: false` and `error` even on an HTTP success.

| POST action | Required payload alongside `action` |
| --- | --- |
| `settings` | `settings` containing boolean `enabled`, enum `access` and a nonempty `safeword` of ASCII letters, digits or underscores. The service updates the listener only when the enabled flag changes. |
| `redirect` | Boolean `enabled`. The response reports both the preference and actual enforcement. |
| `set-permission` | Existing `key`, matching `source` and boolean `allowed`. The desired state makes a retry idempotent. |
| `remove-permission` | Existing `key` and matching `source` within this account. A stale decision requires a refresh. |

The browser's `src/utils/rlv-api.ts` falls back to [InterfaceService](../../src/classes/services/InterfaceService.php) `segments=rlv` only on a missing endpoint (404). Legacy POST uses `affect=settings` and `rlv.relay` with the same access and settings checks. The modern panel polls every ten seconds while visible and active. Legacy mode exposes configuration only and skips polling.

## Verify changes

Run `php tests/e2e/run.php` from the repository root. The `RlvStartup*` cases use [RlvHud](../../tests/e2e/Support/RlvHud.php) to simulate viewer callbacks. They cover startup, failed reads, timeouts, boot, clears, [shared holders](../../tests/e2e/cases/RlvStartupPolicyChangesUseCurrentHoldersTest.php), [overlay changes](../../tests/e2e/cases/RlvStartupPendingBootUsesCurrentOverlayTest.php) and tether replacement. The [restored relay scenario](../../tests/e2e/cases/RlvRelayRestoredSessionManagesViewerAndPermissionsTest.php) checks both API paths, session access, redirect state, persisted permissions, history and release. Verify display and viewer behavior separately in-world.

[Player guide](../players/rlv-and-relay.md) · [Dashboard](dashboard.md) · [Developer reference](README.md)
