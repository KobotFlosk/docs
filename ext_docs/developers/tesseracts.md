---
audience: developer
summary: Trace travel from an agent change through account history, destination selection, QTT viewer rules and energy accounting.
---

# Tesseracts and location history

Keep three events distinct when investigating a trip. Selecting a destination requests viewer travel. The agent change callback charges for a reported teleport. Only an arrival that also changes regions creates a history row. See the [player workflow](../players/tesseracts.md).

## Record an arrival

[AbstractKorState](../../src/classes/states/AbstractKorState.php) sets the region and teleport change filters. NueKryL's `ChangeListen::hasChangeFlags()` requires **all** flags in a call. [RunningState](../../src/classes/states/RunningState.php) handles energy first, then delegates to the base state's `on_agent_changed()`.

| Flags | Running-state energy | Base-state result |
|---|---|---|
| Region and teleport | −118,800 J | Log a teleport and persist one arrival. |
| Teleport only | Scale the debit by `clamp(distance, 1, 5000) / 5000` | No travel row. |
| Region only | No teleport debit | Log a region change. |

Running state calls the controller's `on_teleported()`, queues the negative adjustment through [PowerService](../../src/classes/services/PowerService.php) and emits a notice. The text uses `W` but the adjustment is energy in joules. For a 500 m local jump the queued debit is 11,880 J. The local [position delta](environment.md#movement-and-power) uses the previous reported position. A missing baseline gives zero distance before clamping.

The debit is a request to the power system. [PowerSpringDevice](../../src/classes/devices/PowerSpringDevice.php) substitutes its own movement-based discharge, adding one sixth of capacity when both region and teleport flags are present.

[LocationHistoryModelImpl](../../src/classes/models/LocationHistoryModelImpl.php) maps `kor_location_history`. Each insert records a UUID, account, raw region header, local vector string and server timestamp. The account relation cascades on account deletion. [LocationHistoryRepository](../../src/classes/repos/LocationHistoryRepository.php) filters by the current account and `timestamp > now − P6M`, newest first. The six-month query window is independent of [controller history](controller-history.md) and does not purge older rows.

## Select a destination

[TesseractHelper](../../src/classes/helpers/TesseractHelper.php) is registered with the API service by the base state. In the browser, open **Tesseracts** (`/tesseracts`) and select a calendar entry, **Recent visits** row, **Previous region** or **Latest visit**. These selections open **Destination** for the chosen visit ID without requesting travel.

| Request | Behavior |
|---|---|
| **Tesseracts** → `tesseract-helper` GET | Returns an object keyed by visit ID. Each entry has `regionName`, `regionUri`, `landmarkUri`, `position` and an ATOM `timestamp`. |
| **Destination → Tesseract** → `tesseract-helper` POST with `action=tesseract` and `id` | Resolves the selected history model and calls [LocationHelper::teleportTo()](../../src/classes/helpers/LocationHelper.php). There is no arrival acknowledgement in this handler. |
| **Destination → Share publicly** → `output-helper` POST | Sends `action=notice` with `public: true` and the browser's formatted visit time and landmark. |
| **Destination → Copy link** | Writes `landmarkUri` to the browser clipboard locally. Both copy and share require a nonempty landmark. |

The region URI uses a cleaned name and Z + 0.5. The map landmark uses the original position. The URI helpers format integer coordinates. Viewer travel passes the named region and coordinates with the half-meter offset to `RlvTpTo`. Keep the ID supplied by the list with the selected visit. A stale ID can yield a missing model, and the travel helper expects a resolved object.

In `kor-ui-nextjs/src/app/tesseracts/`, `page.tsx` requests history every 20 seconds. `history.ts` drops unparseable dates and sorts by descending instant. Filtering changes the calendar, latest visit and 12 recent rows. Previous region scans the full sorted history for a strictly earlier, different region. Calendar blocks have a default 30-minute duration because history stores no departure time. Read-only mode permits copying but disables public sharing and travel.

[ManageMindDialog](../../src/classes/prefabs/dialogs/ManageMindDialog.php) opens [TesseractHistoryDialog](../../src/classes/prefabs/dialogs/TesseractHistoryDialog.php) from **running controller → Core → QT History**. It checks dialog access for both selection and confirmation. [LightBusService](../../src/classes/services/LightBusService.php) handles `warp` in its command listener. Without a head selector it opens that dialog. The `head~0` selector takes the first row, `head^` takes index 1, and `head~N` accepts up to two digits for a positive index. These shortcuts request travel immediately. A missing row produces an owner notice.

## QTT and viewer restrictions

[SystemQtt](../../src/classes/systems/SystemQtt.php) stores `subsys.qtt` on the profile and reports 100 W while running. **Dashboard → System Controls → QTT** sends `system-service` a `toggle` action for `SystemQtt` while online. The in-world **Subsystem → QTT** button toggles the same preference. The `qtt` command handler compares its boolean argument with the saved value before toggling. Other subsystem handlers can consume words from the shared command cursor, so verify changes against the displayed state.

- Offline state enforces travel restrictions. Running state reconciles them with the saved preference. Default QTT policy manages `sittp`, `tplm`, `tploc` and `tplure`. Viewer policy and the preference can differ while the viewer handshake is pending.
- The separate `tethers` policy runs on system initialization and UUID events. It reads nonexpired `trust.tier3` rows for the active profile, releases obsolete QTT-held `accepttp` rules and applies the current set. During a pending viewer probe the policy name is queued so evaluation uses the latest trust records on reply.
- [ACS travel](integrity-and-acs.md) applies servo restrictions. It supplies no confirmation of a `tpto` result.

## Verification

[Reconnect coverage](../../tests/e2e/cases/RlvStartupReconnectRechecksTetherTrustTest.php) changes trust while the viewer reply is pending. [Boot coverage](../../tests/e2e/cases/RlvStartupBootReleasesOfflineRestrictionsTest.php) checks release of offline restrictions. In the UI checkout run `node --test tests/ui/tesseracts.test.mjs` for repeated regions, timestamp ties and filters. These checks leave actual viewer landing behavior to in-world testing.

[Developer reference](README.md) · [RLV and relay](rlv-and-relay.md) · [Subsystems](systems.md)
