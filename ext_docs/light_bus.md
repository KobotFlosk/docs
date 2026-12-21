# Light Bus

The Light Bus is the primary communications channel between the KOR unit (acting as the
**main controller / MC**) and compatible peripheral hardware (batteries, shields, HUDs,
handles, docking stations, etc.). It implements the Nanite Systems / ARES *Light Bus
Protocol* as documented in the ARES-SDK (`protocols/light bus protocol.md`).

KOR's implementation lives in [`src/classes/services/LightBusService.php`](../src/classes/services/LightBusService.php).

---

## Architecture

| Concern | Location |
|---------|----------|
| Listening / dispatch | `LightBusService::listenLightBus()`, `light_bus_listen()` |
| Message routing | `LightBusService::processLight()` |
| Outbound helpers | `pushSayTo()`, `sayTalk()`, `sayLink()`, and the `command*()` methods |
| Device mapping | `LightBusService::mapDevice()` |

### Channels

- **Per-owner channel** — `NaniteHelper::getLightChannel()` (derived from the owner key).
  Used for private, unit-scoped traffic.
- **Public channel** — `Constants::CHANNEL_PUBLIC_LIGHTBUS`. Used for discovery-style
  messages (`ping`, `identify`, `charge`).
- **Battery channel** — `LightBusService::BATTERY_CHANNEL` for battery calibration finalize.

Two listeners are registered: a primary listener plus a rate-limited secondary listener
(`CommListenChannelSecondary`) guarded by a `FrequencyMonitor` for high-volume public
messages (`charge`, `ping`, `identify`).

### Debugging

- `!watch lightbus` / `!unwatch lightbus` — echo all RX/TX Light Bus traffic to the owner.
- `!lightbus stats` — report the number of processed Light Bus messages.

---

## Protocol Support Matrix

Legend: ✅ implemented · 🟡 partial / stub · ⬜ intentionally not handled (KOR is the sender,
not the receiver) · ❌ missing.

### Handshaking

| Message | Direction | Status | Notes |
|---------|-----------|--------|-------|
| `ping`  | dev → MC  | ✅ | Replies with identity payload (or `pong` on the agent bus). |
| `pong`  | MC → dev  | ⬜ | KOR sends this; not received. |

### Passive messages (system-originated)

These are broadcast **by KOR**. Incoming copies are generally no-ops.

| Message | Status | Notes |
|---------|--------|-------|
| `bolts on\|off` | ✅ | Sent via `commandBolts()`; queried by `bolts-q`. |
| `broken` / `fixed` | ✅ | `commandBroke()` / `commandFixed()`, tied to integrity thresholds. |
| `carrier <device> <key>` | ✅ | `commandCarrier()`; queried by `carrier-q`. |
| `charge start\|stop` | ⬜ | Handled by power/effects layer. |
| `color` / `color-2` / `color-3` / `color-4` | ✅ | `commandColor()` sends all four (keys from `ProfileHelper::getColors()`). |
| `device` | ⬜ | Deprecated in favor of `device-list`. |
| `error retry` | ⬜ | KOR does not currently emit retry backpressure. |
| `fan <level>` | ⬜ | Not modeled. |
| `follow <target>` | ✅ | Sent in response to `follow-q`. |
| `freeze` / `unfreeze` | ✅ | Driven via `internal … CHARGING freeze/unfreeze` → `SystemServos`. |
| `fx <effect>` (e.g. `spark`) | ⬜ | Emitted via effect/spark paths, not the bus verb. |
| `gender <topic> <value>` | ✅ | Response to `gender-q` (physical/mental/voice). |
| `integrity <cur> <chassis> <max>` | ✅ | `commandIntegrity()`; queried by `integrity-q`. |
| `interference-state <type>` | ✅ | `commandInterference()` from ACS interference events. |
| `light <frac>` | 🟡 | `commandLight()` sends `light 0.0/1.0` (obsolete peripherals). |
| `name <name>` | ❌ | Not currently broadcast on name change. |
| `on` / `off` | ✅ | `commandState()`; queried by `power-q`. |
| `persona <name>` | 🟡 | Sent as `default` on `persona-q` (no active-persona tracking). |
| `power <level>` | ✅ | `commandPower()`. |
| `rate <amount>` | ✅ | `commandRate()`. |
| `subsystem <SS> 0\|1` | 🟡 | `subsystem-q` scaffold present; state table not wired up. |
| `temperature <temp>` | ✅ | `commandTemperature()`. |
| `wait-teleport <time>` | ⬜ | Not modeled. |
| `weather <type> <temp>` | ⬜ | Not modeled. |
| `working` / `done` | ⬜ | Emitted by the cortex/vox layer. |

### Active — Device → MC

| Message | Status | Notes |
|---------|--------|-------|
| `add <device> [version] [PIN]` | ✅ | Probes object details and attaches via `PluginService`. |
| `add-command <command>` | ✅ | Registers a federated `@` command on the device. |
| `auth <device> <key>` | ✅ | `AuthHelper::authorize()` → `accept <key>`. |
| `auth-compare <device> <u1> <u2>` | 🟡 | Authorizes `u2`; explicit rank comparison still TODO. |
| `carrier` / `carrier-q` | ✅ | Stored/echoed via `commandCarrier()`. |
| `color-q` | ✅ | Replies with all four colors. |
| `command <user> <outs> <command>` | 🟡 | Parsed; ARES command execution deferred (security-sensitive). |
| `conf-get <setting>` | ✅ | Returns `conf <setting> <value>` (incl. synthetic `boot.*` keys). |
| `conf-set <setting> <value>` | ✅ | **New** — persists each directive to `conf.<name>`. |
| `conf-delete <setting>` | ✅ | **New** — removes each `conf.<name>`. |
| `devices` | ✅ | Emits `device-list` (+ `weapon-active`). |
| `follow-q` | ✅ | **Updated** — returns the real follow target. |
| `gender-q <topic>` | ✅ | Physical / mental / voice. |
| `integrity-q` | ✅ | `commandIntegrity()`. |
| `internal <device> <n> <key> <msg>` | ✅ | Companion bridge (charging, force-sit, power-load, damage, effects…). |
| `load <device> <task> <W>` | ✅ | `AbstractBaseDevice::setTaskLoad()`. |
| `persona-q` | ✅ | **New** — replies `persona default`. |
| `policy-q <policy>` | ✅ | **New** — replies `policy <name> <state>` (`bolts` mapped; empty otherwise). |
| `port` / `port-connect` / `port-disconnect` | 🟡 | Parsed; particle/port host routing TODO. |
| `power-q` | ✅ | Replies with `power` + `on`/`off`. |
| `remove <device>` | ✅ | Detaches via `PluginService` (guards battery-while-powered). |
| `remove-command <command>` | ✅ | **New/Fixed** — now calls `AbstractBaseDevice::removeCommand()`. |
| `subsystem-q <subsystem>` | 🟡 | Scaffold present; response table not populated. |
| `version <device> <version> <PIN>` | 🟡 | Parsed; firmware registration TODO. |
| `weapon …` | ✅ | active / info / inactive / reload / fire (combat protocol). |

### Active — MC → Device

Most of these are **outbound** from KOR; inbound copies are parsed as stubs for
completeness.

| Message | Status | Notes |
|---------|--------|-------|
| `accept <key>` | ✅ (out) | Emitted by auth flow. |
| `add-confirm` / `add-fail` | ✅ (out) | Plugin attach/reject. |
| `remove-confirm` / `remove-fail` | ✅ (out) | Plugin detach / battery guard. |
| `command <user> <cmd> <params>` | ✅ (out) | Federated command dispatch from `AbstractBaseDevice`. |
| `conf` | ✅ (out) | Response to `conf-get`. |
| `defend` | ✅ | `commandDefend()` when a shield is present. |
| `denyaccess <key>` | 🟡 | Parsed stub. |
| `device-list` | ✅ (out) | `commandDeviceList()`. |
| `peek <id>` / `poke <id>` | ✅ (out) | `commandPeek()` / `commandPoke()`. |
| `policy <name> <state>` | 🟡 | Parsed stub inbound; emitted by `policy-q`. |
| `probe` | ✅ (out) | `commandProbe()`. |
| `integrity` / `weapon-active` | ✅ | Combat protocol. |

### Device ↔ Device

| Message | Status | Notes |
|---------|--------|-------|
| `connected` / `reconnected <device>` | ✅ | Battery → channel + socket aperture setup. |
| `disconnected <device>` | 🟡 | Parsed stub. |
| `icon <uuid>` / `icon-q` | 🟡 | Parsed stubs (HUD icon routing). |
| `block-holo` | 🟡 | Parsed stub (holo-blocker list). |
| `port-*` | 🟡 | Parsed stubs. |

### Device-specific

| Group | Status | Notes |
|-------|--------|-------|
| Screen Console Manager (`add-section`, `add-button`, `config-q`, …) | 🟡 | Parsed stubs. |
| Hatch (`hatch-blocked`, `hatch-blocked-q`) | 🟡 | `hatch-blocked-q` replies `hatch-blocked 0`. |
| Shield (`shield`, `interference`) | 🟡 | `shield` parsed; `interference` response not yet routed to ACS. |
| SuperBit (`sign`) | 🟡 | Parsed stub. |

---

## Recent Updates & Fixes

The following handlers were implemented or corrected to close gaps against the reference
protocol:

- **`conf-set`** — now parses newline-separated `<setting> <value>` directives and persists
  each through `AccountSettingHelper::setValue('conf.<name>', <value>)`, mirroring the
  existing `conf-get` read path. (Previously an empty stub.)
- **`conf-delete`** — now removes each newline-separated setting via
  `setValue('conf.<name>', null)` (the setting helper deletes on a null value).
  (Previously an unimplemented TODO.)
- **`follow-q`** — now responds with the actual follow target from
  `FollowHelper::getFollowTarget()` (falling back to `NULL_KEY`) instead of always
  returning `NULL_KEY`.
- **`persona-q`** — now replies with a proper `persona <name>` message (`default`, since no
  single active-persona name is tracked yet).
- **`policy-q`** — now replies with `policy <name> <state>`, mapping the `bolts` policy to
  `SystemCore`'s state and returning an empty state for unsupported policies (as the spec
  requires).
- **`remove-command`** — now calls the new `AbstractBaseDevice::removeCommand()` to
  unregister the federated command. Previously it called `addCommand(null)`, which was both
  logically wrong (it *added* rather than removed) and a type violation, since `addCommand()`
  requires a non-null string.
- **`AbstractBaseDevice::removeCommand(string $command): static`** — new method that
  unregisters a previously added federated `@` command, complementing `addCommand()`.

### Intentional non-changes

- **MC → device passive notifications** (`on`/`off`, `power`, `rate`, `color`, `temperature`,
  `name`, `subsystem`, `persona`, `weather`, …) are things KOR *sends*. Their inbound
  `case` blocks remain documented no-ops by design.
- **`command <user> <outs> <command>`** (ARES federated command execution) and the shield
  **`interference`** response were intentionally left as stubs; implementing them correctly
  requires command-execution / ACS security decisions beyond the clearly-specified gaps.

---

## Reference

- ARES-SDK: `protocols/light bus protocol.md`
- Implementation: `src/classes/services/LightBusService.php`
- Device base: `src/classes/devices/AbstractBaseDevice.php`

