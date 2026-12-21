---
audience: developer
summary: Roll out controller event storage, query scoped reports and interpret telemetry aggregation and retention.
---

# Controller history

[HistoryHelper](../../src/classes/helpers/HistoryHelper.php) appends HUD events in PostgreSQL and exposes three read-only reports. The browser can be closed while the HUD is sending pings. See [the player guide](../players/controller-history.md) for how the dashboard displays the results.

## Rollout and recovery

1. Apply [kor_controller_events.sql](../../ddl/kor_controller_events.sql) once. Grant the application role `SELECT`, `INSERT` and `DELETE` on the table.
2. Deploy PHP, then the UI. [AbstractKorState](../../src/classes/states/AbstractKorState.php) subscribes the helper during initialization and adds it to older sessions during `__unserialize()`. Recording begins with new events. There is no backfill.
3. Wait for two controller pings so input counters have a baseline. Check **Diagnostics → History**, **Overview** and **ACS monitor**. Switch controllers and verify their reports are separate.

The additive table can remain during rollback. In an active transaction, `attempt()` wraps each history operation in the `kor_history` savepoint. On a query failure it rolls back to the savepoint and logs a warning. Live readings and in-session lists can continue. Missed writes are lost.

## Event ownership and expiry

Each row contains a UUIDv7 `ce_id`, numeric `ce_account_id`, controller UUID `ce_controller_id`, `ce_type`, Unix seconds `ce_time` from the server and a JSONB `ce_data` payload. Deleting an account cascades to its events. The controller ID can appear before its registry row. `scope()` uses a lookup that never creates a controller and rejects an existing controller owned by another account.

On each system ping the expiry query removes **all event types across the account's controllers** where `ce_time < now - 604800`. An event exactly seven days old is still in range. Inactive accounts may keep older rows on disk until the next ping. Read queries independently enforce the time range. The expiry index begins with account and time. The report index orders by account, controller, type, time and event ID.

| Event | Producer and payload |
| --- | --- |
| `telemetry` | [InterfaceService](../../src/classes/services/InterfaceService.php) supplies input deltas to `onPing()`. The helper gathers available sensor values, omitting null and nonfinite readings. |
| `acs` | [AcsService](../../src/classes/services/AcsService.php) records the channels applied in this event, each with intensity and expiry timestamp. Blocked signals are excluded. |
| `log` | [LoggingService](../../src/classes/services/LoggingService.php) records the message UUID, level, type, text and timestamp. |
| `impact` | [HeroService](../../src/classes/services/HeroService.php) captures the collision before damage resolution, including fractional time, source, region and estimated damage. |

A server-side producer can append a new type with `HistoryHelper::record('fan.state', ['rpm' => $rpm])`. Keep credentials, tokens and session objects out of payloads. A new event type stays private until the helper implements a bounded report for it.

## Read API

Send `GET` with `class=history-helper` through the HUD API. The helper verifies the signed authorization token with HS256, checks its `uuid` against the active account's agent key and takes the controller ID from the restored HUD. Query parameters cannot change that scope.

| Additional parameters | Fields inside `data` on success |
| --- | --- |
| `type=telemetry&window=24h` | `window`, `start`, `end`, `interval` and ascending `samples`. The times and interval are in seconds. |
| `type=events` | `logs` contains up to 100 log payloads. `collides` contains up to 100 impact payloads keyed by event ID. |
| `type=acs` | `events` contains up to 60 records with `id`, `time` and the channel map in `data`. |

Event lists use descending `ce_time` then `ce_id`. Success includes `ok: true` and the requested `type`, even for empty lists. Unsupported methods, types or windows, invalid authorization and unavailable storage return `ok: false` without report data. A backend without the subscriber can return 404.

## Match a report to the UI

In `kor-ui-nextjs`, `src/app/diagnostics/page.tsx` chooses loaders by view. While visible, the page polls the active report at the interval below. The **Refresh diagnostics** button requests the current view again.

| UI path | Browser route | Report and display |
|---|---|---|
| **Diagnostics → History** | `/diagnostics?view=history` | `telemetry` every 60 seconds. **Controller history** starts at **24h** and requests the selected window when it changes. |
| **Diagnostics → Overview → System event log** | `/diagnostics` | `events` every 10 seconds alongside the live `interface-service` snapshot. Search, category, severity and **Pause** only affect the displayed list. |
| **Diagnostics → Integrity → Impact history** | `/diagnostics?view=integrity` | Same request as Overview. The log renders only `collides`. |
| **ACS → Signal history** | `/acs` | `acs` every 10 seconds. Each affected channel becomes a row. See [ACS monitoring](integrity-and-acs.md#browser-contracts-and-verification) for the independent live sample. |

To open History on a specific graph, add the `metric` query parameter, for example `/diagnostics?view=history&metric=levels`. The values are `thermal` (**Temperature**), `power` (**Power draw**), `levels` (**Charge & integrity**), `fluids` (**Reservoirs**) and `inputs` (**Input activity**). Metric selection is local to `src/components/diagnostics/controller-history.tsx`. The API receives the window and returns all available metrics.

For HTTP 404 or `ok: false`, `event-log.tsx` falls back to the live session's messages and impacts, and `src/app/acs/telemetry.ts` switches to browser-tab observations. Check for **Current HUD session** or **Clear tab** before relying on these lists to verify persistence. The telemetry graph has no equivalent local fallback.

## Aggregate telemetry

| Window | Bucket size |
| --- | --- |
| `1h`, `6h` | 300 seconds |
| `24h` (default) | 600 seconds |
| `7d` | 3,600 seconds |

The query filters by actual event time, including both endpoints, before grouping by UTC bucket start. Partial first and last buckets can yield up to 169 points for a week. A sample includes `time` and ping `count`. Empty buckets are absent. Returned metrics are rounded to three decimals.

- Average each available gauge independently. `chassis`, `cell` and `ambient` are °C, `watts` is W, `charge` and `integrity` are percentages, and `coolant` and `lubricant` are mL.
- Sum measured counter changes for `system`, `lightBus`, `acs` and `hero`. A first observation or a reset supplies a baseline. A measured zero remains zero.

For example, if two pings contain 40 and 60 W but only the second reports an input delta of 3, the bucket has `count: 2`, `watts: 50` and that input total is 3. A live [thermal chart](thermal-system.md) can retain finer detail.

The end-to-end cases cover [session restore, expiry and scope](../../tests/e2e/cases/ControllerEventPingsExpireAccountHistoryAndScopeTelemetryReadsTest.php) and [saved events across sessions](../../tests/e2e/cases/ControllerHistoryReportsSignalsAndDiagnosticsAcrossSessionsTest.php). See [architecture](architecture.md) for running the suites.
