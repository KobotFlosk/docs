---
audience: developer
summary: Trace operator grants, profile ownership, menu authorization, QTT teleport tethers and the follow target.
---

# Operator access, tethers and following

KOR stores the designated Master, operator grants, prompt preferences and follow target separately. Changing one does not reset the others.

| State | Scope | Reader |
| --- | --- | --- |
| `p_owner_key` | Active profile, nullable | [AuthHelper](../../src/classes/helpers/AuthHelper.php) uses this Master or falls back to the wearer. [Relay edits](rlv-and-relay.md) check the operator against the effective owner. |
| `kor_profile_trusts` | Profile and agent UUID | [ProfileTrustModelImpl](../../src/classes/models/ProfileTrustModelImpl.php) records an optional name, tier, addition, last access and expiry. The [tier enum](../../src/classes/enums/TrustLevelEnum.php) maps `trust.tier1` to Basic, `trust.tier2` to Power and `trust.tier3` to Owner. |
| `policy.consent`, `access.blacklist`, `access.whitelist` | Account settings | [SettingsHelper::policyConsent()](../../src/classes/helpers/SettingsHelper.php) and `AuthHelper::authorize()` control whether to prompt. |
| `single.access`, `access.log`, `follow.target` | Application metadata | Tracks temporary menu grants, access notices and movement independently of the persisted operator list. |

## In-world authorization

[RunningState::dialogMainMenu()](../../src/classes/states/RunningState.php) calls `authorize()` to open the menu. The effective owner, administrators and agents passing the trust check can proceed. For another visitor, consent on (default) excludes blacklisted agents. Consent off requires whitelist membership. The 20-second prompt carries the pending action.

- **One Time** stores the agent in `single.access`. The guard checks membership without consuming it. **Revoke** clears single access and removes any trust row for that agent.
- **15 Minute** adds an expiring Power row. **Permanent** adds an Owner row.
- **Blacklist** updates the account list and denies the request. **Whitelist** updates the list and resumes the pending action. Later dialog responses still run through their own guards.

`guardAccess()` checks each guarded response. Owners and administrators pass directly. Untiered checks accept single access or any valid tier. A requested tier uses equality. [ManageUsersDialog::users_dialog()](../../src/classes/prefabs/dialogs/ManageUsersDialog.php) requests tier 3. For other agents, the access notice is eligible on first use or after a five-minute gap. Power and Owner entries normally suppress **Revoke** on that notice.

Selecting **Master** as the wearer and confirming writes `p_owner_key`. [RogueDialogConfirm](../../src/classes/prefabs/dialogs/RogueDialogConfirm.php) clears it and notifies the former Master on the wearer's confirmed `go-rogue` command. Neither operation rewrites the trust list. [AbstractKorState::serial_listen()](../../src/classes/states/AbstractKorState.php) accepts the wearer, the designated Master or a current tier-3 operator. Serial admission and dialog guards are separate checks.

## Browser and menu edits

Reproduce a grant via **Settings → Operators → Add nearby → Add operator**. That last button changes the draft. **Save changes** sends the request. In-world, compare **Manage → Users → Add User**. Only the in-world assignment flow offers **Master**. To check the resulting viewer rule after reconnect, open **Settings → RLV → Active restrictions**.

[InterfaceService](../../src/classes/services/InterfaceService.php) serves `segments=trusts` as a map keyed by agent UUID with `agentName`, `trustLevel`, `lastAccessed`, `accessExpires` and `dateAdded`. The browser's `src/app/settings/page.tsx` scans `segments=sensor` within 20 m, filters listed operators, stages additions and submits the **complete** map under `trusts` with `affect=settings`. The transaction deletes omitted UUIDs, inserts new ones and updates existing levels and supplied dates. Reload before editing stale data.

The add form converts local time to an ISO UTC date and submits `accessExpires` as an object with `date` and `timezone`. A null value on an existing row skips the date setter. The browser only offers an expiry field on creation. Verify replacement by removing, saving and then re-adding.

In-world **List Users** and the public **Report** include only nonexpiring rows. **Add User** reuses an existing entry and clears its expiry without assigning a new level to that existing object. **Clear Users** clears the inverse collection. The [profile mapping](../../src/classes/models/ProfileModelImpl.php) lacks orphan removal for trusts, so verify a fresh database read before treating this as persisted deletion. **Load Users** has a button but no matching branch in `users_dialog()`.

## Expiration and QTT

[TrustHelper](../../src/classes/helpers/TrustHelper.php) normally compares expiry with the current timestamp. `fetchTrustsByTier()` returns all rows at that level. [SystemQtt](../../src/classes/systems/SystemQtt.php) filters expired tier-3 grants explicitly. The **Bolts** visibility check in [ManageProfileDialog](../../src/classes/prefabs/dialogs/ManageProfileDialog.php) uses the tier collection directly. `AuthHelper::levelAccess()` compares expiry with the previously recorded access timestamp before refreshing it. These paths can disagree at expiration. Verify each path independently when changing access policy.

`AbstractKorState` requests tethers at system init and UUID refresh. QTT recomputes `accepttp:<agent>` rules from active Owner grants and releases obsolete rules held by QTT. Master assignment alone does not create a tier-3 row. The [reconnection scenario](../../tests/e2e/cases/RlvStartupReconnectRechecksTetherTrustTest.php) changes the grants during viewer detection and checks the release and replacement on reply.

## Following

[FollowTargetDialog](../../src/classes/prefabs/dialogs/FollowTargetDialog.php) scans agents within the framework default of 15 m. Selection stores `follow.target` through [FollowHelper](../../src/classes/helpers/FollowHelper.php), pushes a follow action with timer 0.1 and tau 0.5 and notifies both parties. **Unfollow** passes `null` to clear the metadata. [Nexus](../../src/classes/controllers/NexusController.php) also uses this helper for its doll controls.

**Controller → Sensory** requests `segments=sensor,follow` on entry, on **Refresh Sensory** and once a minute while visible. **Follow** or **Stop following** triggers an immediate rescan after a successful request. The browser posts `segments=follow` with `action=follow&target=<uuid>` or `action=unfollow`. POST dispatch reaches the helper through the interface segment renderer. Browser unfollow sends the Second Life null UUID through the helper. Its nonempty string can leave the metadata key present even when movement stops. The browser's `src/components/controller/sensory-panel.tsx` normalizes that UUID to no target. When testing both interfaces, check the follow action, displayed target and subsequent in-world menu separately.

[Player guide](../players/access-and-follow.md) · [Profiles](account-and-profiles.md) · [Subsystems](systems.md) · [Developer reference](README.md)
