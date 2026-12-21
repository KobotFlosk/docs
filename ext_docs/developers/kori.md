---
audience: developer
summary: Understand how in-world objects request KOR data, how replies are assembled and which operations have partial implementations.
---

# Kori object interface

Use [KoriService](../../src/classes/services/KoriService.php) to trace structured requests from in-world objects. The browser uses [HTTP and InterfaceService](dashboard.md). Nanite peripherals can also speak the separate [Light Bus](light-bus.md) text protocol.

## Where the wearer sees a request

A request requiring approval opens an in-world [object permission dialog](../players/devices-and-attachments.md#review-an-object-request). There is no Kori approval page in the browser. **Settings → RLV → Permissions** manages relay decisions, and **Devices** lists plugins. To verify a Kori operation, inspect the reply and the affected feature, for example **Diagnostics → Fluids** for stored tank readings.

## Request and reply lifecycle

KOR supplies the channel, preauthorized owner list and widget subscription. The installed NueKryL `AbstractInterfaceService` supplies the wire format and dispatch. Check the pinned framework version in [composer.lock](../../composer.lock) when changing this contract.

1. The listener on [CHANNEL_KORI](../../src/interfaces/Constants.php) collects the sending object's creator and owner, with range 15, batch 3 and delay 1. The request `id` for ordinary operations is the final hyphen-separated segment of the controller owner's UUID.
2. An `auths` request is handled separately. Names are trimmed and lowercased. Known approvals are associated with the object UUID. For a new request that needs confirmation, the wearer sees the requested permissions, object and owner in a ten-second dialog. The responses are `APPROVED`, `REJECTED` or `TIMEOUT`. Review authorization in the receiving handler for each operation.
3. A data request can carry a `fetch` list of segment names or single-key objects, a `store` list of single-key objects, and one `event` object. The dispatcher processes them in that order. Later results with the same segment name replace earlier ones in the merged response. Verify writes in a separate fetch.
4. Each segment becomes an `InterfaceEvent` containing the name, parameters and object details. Subscribers implement `on_api_fetch`, `on_api_store` and `on_api_event`. A value object represents a named result. Multiple array contributions can form a list. The dispatcher applies optional `include` and `exclude` projections.
5. The response targets the sending object. A valid explicit reply channel overrides the default listener channel plus one. The optional `handle` is limited to 15 bytes. The `size` request is clamped to 10–768 and measured against the Base64 length of a proposed chunk.

For example, a device checking unit state can request a small projection. Replace the illustrative ID with the intended controller owner's suffix.

```json
{
  "id": "0123456789ab",
  "handle": "panel-01",
  "fetch": ["identify", {"diagnostics": {"include": ["enabled", "integrity"]}}]
}
```

For multipart replies, group by sender and handle, check the reported `size` (part count) and concatenate `data` in one-based `part` order. Intermediate parts use status 206 and the last uses 200. Single-part replies omit both counters. Parse the assembled JSON after reassembly. Handle `BAD_REQUEST` or `FORBIDDEN` error objects separately. A transport success alone says nothing about whether a particular subscriber made a change.

## Find the segment owner

| Segment | Handler and behavior |
| --- | --- |
| `identify`, `colors`, `diags` or `diagnostics` | [AbstractKorState](../../src/classes/states/AbstractKorState.php) returns controller ID, serial, model and designation, profile colors or HERO state and integrity. |
| `power`, `PowerService` | The state supplies source properties and consumption metrics. [PowerService](../../src/classes/services/PowerService.php) also exposes a service-specific report and charge event. Check [power units](controllers-and-power.md) before comparing these with browser percentages. |
| `devices`, `subsystems`, `services` | [Devices](../../src/classes/devices/AbstractBaseDevice.php), [systems](../../src/classes/systems/AbstractBaseSystem.php) and [services](../../src/classes/services/AbstractKorService.php) contribute entries when subscribed. |
| `rlv` | The state returns relay information and enforced restrictions. See [RLV and relay](rlv-and-relay.md) for viewer state. |
| `config`, `setting` | Configuration reads controller JSON. The scoped setting path is described below. |
| `AcsService`, `ErisService` | [ACS](integrity-and-acs.md) reports active interference and handles interference and travel events. [Eris](environment.md) handles a temperature adjustment event. |
| `interact` | [InterfaceService](../../src/classes/services/InterfaceService.php) discovers the owner's items and can open the requested item's in-world dialog. |
| Widget contributions | [WidgetService](../../src/classes/services/WidgetService.php) dispatches detached [interface snapshots](widget-api.md) and uses the last array result from the widget hooks, with the parent behavior as fallback. |

The common [EventHelper](../../src/classes/helpers/EventHelper.php) handles `charge` and `repair`. Supply a positive charge amount because efficacy divides the applied delta by the request. Percent repairs cap at 0.1 and quantity repairs at 10% of the current quantity. The returned quantity is sampled before repair and the percentage afterward. Read the current state again for a consistent pair.

## Scoped settings

The `setting` fetch and store handlers choose `account`, `profile` or `controller` from `store` inside the segment parameters. [SettingsHelper::makeKey()](../../src/classes/helpers/SettingsHelper.php) prefixes the key path with the object creator, owner, combined creator/owner or `global` according to `scope`. Values live in the selected store's `settings` JSON.

Fetch accepts `def` or `default`. Store accepts `val` or `value`. Omitting both has no implemented delete operation. An unsupported store such as `stereotype` may still produce a positive acknowledgement. Check the value with the same scope and store on a fresh request.

## Fluid exchange boundaries

[ComponentHelper](../../src/classes/helpers/ComponentHelper.php) lists `components` and handles `extract` by ID and amount. [FluidsHelper](../../src/classes/helpers/FluidsHelper.php) can read component contents and define an external snapshot. The definition path excludes native coolant and lubricant types, falling back to Unknown. Defining a snapshot does not fill a reservoir.

[FluidsExchangeHelper](../../src/classes/helpers/FluidsExchangeHelper.php) exports a timestamp and snapshot ID/amount pairs, combining like IDs. The optional total suffix is formatted to five decimal places. Do not assume a complete round trip. The importer expects array-shaped decoded data, the extraction calculation divides by the remaining total, and a fully drained mixture needs separate handling. The generic `fluids` and `install` event methods lack complete return paths. Component deposit is a stub. Use the [implemented fluid processing paths](fluid-processing.md) for ordinary gameplay.

[Developer reference](README.md)
