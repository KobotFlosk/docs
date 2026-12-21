# Controller history

[HistoryHelper](../src/classes/helpers/HistoryHelper.php) stores time-stamped HUD events and serves the saved reports in Diagnostics and ACS. The HUD collects readings even while the Next.js UI is closed.

## Rollout

1. Apply [ddl/kor_controller_events.sql](../ddl/kor_controller_events.sql) once to the KOR PostgreSQL schema. The application role needs SELECT, INSERT and DELETE on the new table.
2. Deploy PHP, then the UI. Existing HUD sessions register the history endpoint on restore. Collection starts with new events. There is no backfill.
3. After two controller pings, open Diagnostics → History. Check the signal list in ACS and the log in Diagnostics → Overview. Switching controllers starts a separate history for that device.

The migration is additive. The previous release can run while the table remains in place. If the table is unavailable, a savepoint protects the surrounding HUD transaction from history query failures. Live readings and legacy session lists remain available. Missed writes are not queued.

## Storage and retention

Each row in `kor_controller_events` carries a UUIDv7 event ID, the account's numeric ID, the controller UUID, a type, server Unix seconds and a JSONB payload. The account foreign key cascades on deletion. A HUD can report before its controller row exists, so the controller UUID is stored independently. If the controller has a registry entry, its owner must match. Reads and writes use the active HUD identity.

On every system ping, the helper deletes rows for the **whole account** with `ce_time < time() - 604800`, including other controllers and all event types. A row exactly seven days old remains until it crosses the boundary. An inactive account can keep expired rows on disk until its next ping. All reports apply the same seven-day limit even before cleanup. One index supports account expiry and another supports controller, type, time and event ID queries.

| Type | Producer | Stored values |
| --- | --- | --- |
| `telemetry` | InterfaceService on each system ping | Available chassis, cell and ambient temperatures in °C, power draw in W, charge and integrity percentages, coolant and lubricant totals in mL, and input deltas for System, LightBus, ACS and HERO |
| `acs` | AcsService when applying interference | Only the channels in that application, their intensity and expiry time. Blocked signals are excluded. |
| `log` | LoggingService when adding a HUD message | Message ID, level, type, text and timestamp |
| `impact` | HeroService when receiving a collision | The HERO event as displayed in Diagnostics, including its fractional timestamp, source, region and estimated damage |

To add an event, call `HistoryHelper::record('fan.state', ['rpm' => $rpm])` from the server-side producer. Record only the values needed for reporting. Keep tokens, user credentials and raw session objects out of payloads. Each write appends a row. A new type remains private until the helper explicitly exposes a bounded report for it.

## Read API

The Next.js proxy forwards the signed HUD token. The helper verifies the signature and matching account, then resolves the active controller from the restored session. Request parameters cannot override either identifier. Only GET is supported.

| Query | Result inside `data` |
| --- | --- |
| `class=history-helper&type=telemetry&window=24h` | `window`, `start`, `end`, `interval` in seconds and ascending `samples`. Each sample includes `time`, ping `count` and available metrics. |
| `class=history-helper&type=events` | Latest 100 `logs` and latest 100 HERO `collides` keyed by impact event ID |
| `class=history-helper&type=acs` | Latest 60 `events`, newest first. Each has `id`, `time` and the channel map in `data`. |

Successful responses include `ok: true` and the requested `type`. An empty list is a successful result. An unsupported request, unauthorized session or unavailable store returns `ok: false` with no event data. Older PHP releases may return 404.

Telemetry defaults to 24 hours. The 1h and 6h ranges use 5-minute intervals, 24h uses 10 minutes and 7d uses one hour. Each timestamp marks the UTC start of its interval. The first and last intervals can be partial. Queries filter actual event times to the selected window before grouping, producing at most 169 points.

Gauges average the readings available for each metric. Input counts sum measured changes since the previous ping. The first observation and any counter reset establish a baseline. Missing values stay absent, a measured zero remains zero and intervals without pings leave gaps. Live thermal charts retain the HUD's more detailed minute averages.
