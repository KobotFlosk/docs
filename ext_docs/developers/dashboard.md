---
audience: developer
summary: Follow the HUD launch, Next.js proxy, live telemetry, edit controls and media positioning.
---

# Dashboard and HUD sessions

The PHP controller owns in-world state. The separate `kor-ui-nextjs` project renders the [browser dashboard](../players/dashboard.md). Paths starting with `kor-ui-nextjs/` below refer to that repository.

## Trace a control from the UI

Open the HUD as the wearer. The header in `src/components/app-layout.tsx` renders the main routes and the separate **Account menu**. On small screens open **Navigation**. Each route below maps to its `src/app` directory and `page.tsx` in `kor-ui-nextjs`. The PHP column names the upstream class or segment reached through `/api`.

| UI path | Browser route | PHP dispatch and verification |
| --- | --- | --- |
| **Dashboard → System Controls** | `/` | `interface-service` reads `running,systems,power,boot`. Boot and shutdown post to the state. [Subsystem switches](systems.md) post to `system-service` while online. Recheck the refreshed switch and power draw. |
| **Dashboard → Devices** → device row or **View all** | `/devices#<encoded handle>` or `/devices` | The summary uses the `devices` segment. The full page reads and posts to `plugin-service`. Verify the [device's advertised actions](devices-and-attachments.md) and any in-world reply. |
| **Controller → Storage** or **Sensory** | `/controller` | The two lists read `storage` and `sensor,follow` independently. Only Sensory offers a write here. Check [Follow and Stop following](access-and-follow.md#following) on the next scan. |
| **Diagnostics → Overview**, **Thermal**, **Power & boot**, **Integrity**, **Fluids** | `/diagnostics` with optional `view` set to `thermal`, `power`, `integrity` or `fluids` | Live segments refresh every 10 seconds while visible. Overview and Integrity also request `history-helper` with `type=events`. Inspect `src/components/diagnostics/event-log.tsx` for the fallback. |
| **Diagnostics → History** | `/diagnostics?view=history` | [HistoryHelper](controller-history.md) serves `type=telemetry` with the selected window. The input and temperature links add `metric=inputs` or `metric=thermal` to select the chart. |
| **ACS** or **Diagnostics → ACS monitor** | `/acs` | [ACS](integrity-and-acs.md) reads `acs-service` and separately requests `history-helper` with `type=acs`. Filters act on the displayed records. |
| **Tesseracts** → visit | `/tesseracts` | [Travel](tesseracts.md) uses `tesseract-helper`. **Share publicly** posts a notice through `output-helper`. **Copy link** uses the local clipboard. |
| **Settings → Operators** or **Personas** | `/settings` | Operators reads `trusts` and scans `sensor` on **Add nearby**. **Save changes** posts the full trust map. Personas filters `storage` by `persona.` and posts the original name on **Load**. |
| **Settings → RLV** | `/settings` | [Relay settings](rlv-and-relay.md#browser-contract) use `rlv-relay-helper`. Only a GET 404 selects the legacy `rlv` segment. |
| **Account menu → Profile** | `/profile` | [Profile edits](account-and-profiles.md) post `affect=settings` with a `profile` body and refresh identity. Use the in-world `!menu profiles` to switch profiles. |

Settings tabs are component state. A fresh visit opens **Operators**. Diagnostics reads its selected view from the URL. For the complete service list and in-world controls, see the [service directory](services.md).

Run `node --test tests/ui/*.test.mjs` in `kor-ui-nextjs` for the UI checks. For a manual check, open **Dashboard → Power Core → Power draw → Power & boot diagnostics** and verify `/diagnostics?view=power` shows **Boot readiness** without posting a boot request. Repeat with **System Controls** hidden to isolate browser layout from server availability.

## Trace a launch

1. [HeadsUpDevice::touch_buttons()](../../src/classes/devices/HeadsUpDevice.php) routes mapped buttons and gauges before the general browser toggle. The open path checks ownership and issues a one-minute HS256 launch token using `jwt.secret` with the HUD owner's UUID, name, issue time and expiry.
2. [WebUiHelper](../../src/classes/helpers/WebUiHelper.php) constructs `/?token=…` from `UI_PROTOCOL` and `UI_HOST`. Defaults are HTTPS and `localhost:3000`. Test domains add `test.` to the host. Check the [URL contract](../../tests/integration/helpers/WebUiHelperTest.php) when switching environments.
3. `kor-ui-nextjs/src/proxy.ts` verifies the token, removes it from the URL on redirect and sets an HTTP-only cookie. The UI's `JWT_SECRET` must agree with PHP. Active requests renew the one-hour session. Image, sign-out and expired-session routes are passive. An invalid page session redirects to `/session-expired` and an invalid API session returns 401.
4. `kor-ui-nextjs/src/app/api/route.ts` proxies to `API_URL`. It derives the upstream UUID from the verified claims, forwards bearer authorization and a trace ID, and disables caching. The proxy reports 502 on connection failure and 504 after a 30-second timeout. Correlate requests by trace ID and keep tokens out of reports.

The UI refreshes `account,identify,profile,notify` once a minute. In `src/config/app-settings.tsx` missing identity, unavailable access checks or a profile owner different from the acting user lock editing. Treat that as UI state. Backend handlers own authorization for their operations.

## Inspect a read

The UI asks `/api?class=interface-service&segments=running,power,boot` for a small snapshot. [InterfaceService::on_api_g()](../../src/classes/services/InterfaceService.php) maps comma-separated segment names to keys under `data`. Unknown names get an empty value object. The main dashboard requests a broader snapshot every 20 seconds.

| Segment | Source or interpretation |
| --- | --- |
| `account`, `identify`, `profile`, `trusts` | Active identity, designation, [profile](account-and-profiles.md) and [operator map](access-and-follow.md). `notify` holds up to ten recent notifications. |
| `running`, `boot`, `power` | State flag, [boot checks](controllers-and-power.md) and current watts with device/system usage and a non-creating source lookup. |
| `systems`, `devices`, `browser` | [Subsystems](systems.md) keyed by short class name, plugin data and optional HUD state. **Devices** also queries `plugin-service` directly. |
| `hero`, `hvac`, `eris`, `fluids` | [Integrity](integrity-and-acs.md), [cooling](thermal-system.md), [environment](environment.md) and [fluid inventory](fluid-processing.md). Diagnostics supplies `includeStoredFluids=1` for existing tanks even with simulation disabled. |
| `inputs`, `logs` | Input counters and session messages. Use `history-helper` for [saved reports](controller-history.md). |
| `sensor`, `follow`, `storage` | An in-world 20 m scan, current target and notecard inventory. These can involve in-world work. |
| `rlv`, `teleport`, `interact`, `status` | Access-gated [RLV](rlv-and-relay.md), travel history, item service and formatted status. |

The live input buffer starts with 60 zeroes per stream. Each ping appends the counter delta or zero after a reset or first observation. The stored history omits an unmeasured delta. `kor-ui-nextjs/src/components/dashboard/panel-layout.ts` stores tile order and width locally under `kor.dashboard.v2`. A hidden tile does not disable its underlying service.

## Inspect a write

| Request | Dispatch |
| --- | --- |
| `interface-service` with `affect=state` and `action=boot` or `shutdown` | Delegates to the active state. Read `running` and `boot` again to determine the outcome. |
| `interface-service` with `affect=settings` | Routes JSON body keys such as `profile` and `trusts`. Legacy `rlv` writes are checked before other segments. |
| `interface-service` with `segments=storage&action=persona` and `notecard` | The POST path reuses the segment dispatcher with the original POST event. [StorageHelper](../../src/classes/helpers/StorageHelper.php) queues an inventory read. The callback confirms activation. |
| `interface-service` with `segments=follow` | [FollowHelper](../../src/classes/helpers/FollowHelper.php) handles `action=follow` with `target` or `action=unfollow`. |
| `system-service` or `plugin-service` | Subsystem toggles target `service`. Device actions specify `by=handle`, `handle` and `action`. |

A successful response can mean an action was queued. Verify the next snapshot and the in-world outcome. The UI clears pending GET references after writes so the next read starts fresh.

## Check HUD shortcuts

[HeadsUpDevice::createTouchButtons()](../../src/classes/devices/HeadsUpDevice.php) maps two rows on the menu face. In `touch_buttons()`, 01 opens Manage, 02 Mind, 03 Resources with the helper, 04–07 Subsystem, 08 Devices, 09 Follow and 10 HERO. Positions 11–12 have no action. The management shortcuts check `AuthHelper::hasOwnerKey()` and offline state. The Resources shortcut calls `showHelper()` directly. Use the [wearer’s button layout](../players/dashboard.md#open-a-dialog-from-the-hud) to check individual touches.

Battery and integrity touches use public output when a source or enabled HERO reading is available. Check the browser toggle on a separate surface. Inspect [HeadsUpTouchButtons](../../src/classes/actions/interact/HeadsUpTouchButtons.php) for compatibility with older track registrations.

## Check the embedded window

[MediaModule](../../src/classes/modules/MediaModule.php) keeps the companion drag surface aligned with the media prim during show and resize. Hiding returns the companion to its resting position. The close button saves position before closing. `!reset ui` recenters the media and `!hud menu` shows the browser dialog only while it is open.

Use the [media geometry test](../../tests/integration/devices/HeadsUpMediaTrackTest.php), [reconnect scenario](../../tests/e2e/cases/HeadsUpMediaTrackingReconnectDeliveryTest.php) and [read-only telemetry scenario](../../tests/e2e/cases/TelemetryRestoredSessionReportsReadOnlyStatusTest.php) for PHP changes. Check browser rendering and viewer input separately.

[Architecture](architecture.md) · [Developer reference](README.md)
