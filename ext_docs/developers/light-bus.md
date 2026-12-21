---
audience: developer
summary: Trace KOR Light Bus messages from discovery through attachment, queries, status broadcasts and widget delivery.
---

# Light Bus protocol

KOR acts as the main controller (MC) for peripherals using the Nanite Systems / ARES Light Bus protocol. The ARES-SDK describes the protocol in `protocols/light bus protocol.md`. The tables below describe the subset handled by [LightBusService](../../src/classes/services/LightBusService.php). For the in-world controls, see [Connect and check devices](../players/light-bus.md).

## Trace the player controls

| Player action | Path to verify |
|---|---|
| Type `!probe` in Second Life | [AbstractKorState](../../src/classes/states/AbstractKorState.php) calls `commandProbe()` on command, system initialization and system UUID events. Look for an incoming `add` and the plugin callback. **Devices → Refresh** only reads the plugin list. |
| Running controller → **Devices → accessory → Info** or **Access** | [AbstractBaseDevice::device_dialog()](../../src/classes/devices/AbstractBaseDevice.php) calls `doCommandPeek()` or `doCommandPoke()`. Watch for the outgoing `peek` or `poke` and an in-world response. |
| Browser → **Devices → Device Info** or **Access Device** | [Card actions](devices-and-attachments.md#dialogs-and-browser-requests) send `device.info` or `device.access` to the same methods through `on_api()`. Power-device GETs omit these actions. |
| **Dashboard → Input Activity → LightBus** | [InterfaceService::on_system_ping()](../../src/classes/services/InterfaceService.php) samples `LightBusService::getCounter()`. The `inputs` segment exposes recent deltas. **View input history** opens `/diagnostics?view=history&metric=inputs` for [saved totals](controller-history.md). |

## Follow a received message

`on_created()` subscribes to the relevant services, opens listeners with `listenLightBus()` and broadcasts color and power state. The normal listeners share `light_bus_listen()`.

| Input | Listener setup |
| --- | --- |
| Owner channel | [NaniteHelper::getLightChannel()](../../src/classes/helpers/NaniteHelper.php) derives the channel from the owner key. Owner source filter, range 10, delay 1, batch 5. |
| Public, ordinary | [CHANNEL_PUBLIC_LIGHTBUS](../../src/interfaces/Constants.php) (`-9999999`), excluding `charge`, `ping` and `identify`. Range 10, delay 1, batch 1. |
| Public, high volume | Only those three verbs. [CommListenChannelSecondary](../../src/classes/actions/comm/CommListenChannelSecondary.php) uses delay 2, batch 6 and a frequency monitor configured with 15 and `threshold.requests.lightbus` (default 40). A tripped threshold triggers an ignore action and a warning. |
| Battery calibration | `connected battery` or `reconnected battery` opens a listener for that object on `BATTERY_CHANNEL` (`-15161418`), delay 2 and batch 8. |

1. The listener normalizes single and batched entries, trims each message, increments the receive counter and optionally echoes RX to the owner.
2. `processLight()` splits on spaces and dispatches by verb. `publishLightBus()` then delivers nonempty messages to subscribers. [LightBusEvent](../../src/classes/types/LightBusEvent.php) exposes message, source, public flag and channel, uses a quote-aware parameter parser and gives each subscriber a fresh cursor. A widget sees the result after native handling and cannot veto it.
3. For output, `pushSayTo()` queues a `sayTalk()` action linked to `others`. With a target it uses region-say-to, otherwise a whisper. An explicit channel override takes priority over the public or derived channel. `sayLink()` builds a linked message.

The operator path `!lightbus <message>` (or `!lightbus public <message>`) runs `processLight()` locally and sends the message. It skips the receive counter and subscriber event. For an end-to-end check use an actual peripheral. `!watch lightbus` and `!unwatch lightbus` toggle owner RX/TX echoes. `!lightbus stats` sums metadata from the owner and ordinary public listeners and sends the result to nearby chat. [Input history](controller-history.md) uses deltas of the receive counter, so the two counts can differ.

## Discover and register equipment

| Request to KOR | Expected behavior |
| --- | --- |
| `ping` | Sends `pong`. With a reply channel, returns the absolute Light Bus channel, KOR version, owner key, model and vendor on that channel. |
| `identify <channel> [kor]` | Sends `identification` with integrity, temperature, repair flag, serial, system name and version, null group key and profile name, then announces colors. The `kor` variant reports HERO and the current version. |
| `add <device> [version]` | A known object gets `add-confirm`. Otherwise KOR probes the name, owner and creator, builds a plugin and requests attachment. The handler makes no use of a trailing PIN. |
| `devices` | Sends `device-list` with newline-separated handle and object key pairs, plus `weapon-active`. |
| `remove <device>` | Requests detach by handle. A battery removal while running returns `remove-fail`. Successful Nanite detach emits `remove-confirm`. |
| `add-command <name>`, `remove-command <name>` | Register or unregister a command on the sending plugin. [AbstractBaseDevice](../../src/classes/devices/AbstractBaseDevice.php) forwards a matching `!device <name> …` as `command <owner> <name> <parameters>` to that object. |
| `auth <device> <key>` | For a handled plugin, successful authorization produces `accept <key>`. `auth-compare <device> <u1> <u2>` authorizes the second user without comparing ranks. |

`mapDevice()` resolves `battery`, `shield`, `switch` and `dock` to their device handles. Both `horns` and `handle` resolve to the handle device. Other names become `device.<name>`. The plugin callbacks send `add-confirm` for a successful Nanite attach and `add-fail` on rejection. KOR can initiate discovery with `probe`. Device **Info** and **Access** send `peek <key>` and `poke <key>` respectively.

For a battery, the connection handshake announces `channel` and can send `socket-aperture` when both position and rotation are available. `spec <current> <maximum>` enables the battery and fills in its charge and capacity. At finalization an enabled Nanite battery receives `=<charge>` on the battery channel.

## Queries and notifications

| Request | Reply or related update |
| --- | --- |
| `power-q` | `power <fraction>` followed by `on` or `off`. State transitions also send the state. Power reports send `rate <watts>` and `power`. Spring power and a missing source both yield zero for these two numeric bus values. |
| `integrity-q` | `integrity <fraction> <chassis> <maximum>`. Chassis strength defaults to 10. Damage below 50% integrity emits `broken` and repair above 75% emits `fixed`. |
| `color-q` | `color`, `color-2`, `color-3` and `color-4` with RGB components from [ProfileHelper](../../src/classes/helpers/ProfileHelper.php). |
| `carrier-q`, `follow-q` | `carrier <device> <key>` echoes the last `carrier` update. `follow <key>` uses the current follow target or the null key. |
| `bolts-q`, `policy-q <name>` | `bolts on` or `bolts off`. The `bolts` policy uses `1` or `0`. Other policy names return an empty state. |
| `gender-q <topic>` | `gender <topic> <value>` uses the physical or mental profile for the respective pronoun list. `voice` returns the physical gender label. |
| `persona-q`, `hatch-blocked-q` | Fixed replies `persona default` and `hatch-blocked 0`. |

Thermal reports emit `temperature <celsius>`. ACS changes emit `interference-state` with the distinct active codes and can emit `fixed` when the last interference ends. Legacy `commandLight()` sends `light 0.0` or `light 1.0`. Receiving a status verb such as `temperature`, `power` or `color` does not apply a new local reading.

## Configuration storage

- `conf-get` accepts newline-separated names and returns a `conf` response with name/value lines. The synthetic keys `boot.model`, `boot.vendor`, `boot.version`, `boot.authority` and `boot.name` come from the controller and account.
- `conf-set` processes one directive per line, splitting at the first space. Empty lines are skipped. `conf-delete` accepts one name per line and passes null as the value.
- **Read and write paths differ.** The setters use `AccountSettingHelper::setJsonPath('conf', …, $name)`. Ordinary reads use `getValue('conf.' . $name)`, an exact key lookup in [AccountSettingRepositoryImpl](../../src/classes/repos/AccountSettingRepositoryImpl.php). A write to the JSON document need not appear in a subsequent query. Check both storage locations when diagnosing stale configuration.

## Power, effects and combat

| Message | Behavior and limits |
| --- | --- |
| `load <device> <task> <W>` | An attached sender can update a named task on a handled device. Reusing the task replaces its wattage. Set it to zero when finished. |
| `charge <amount>` | Passes integer kJ × 1,000 to the power service for non-spring sources. |
| `internal <device> <number> <key> <message>` | Routes handled devices by [NaniteChannelEnum](../../src/classes/enums/NaniteChannelEnum.php). Includes charging adjustments, servo freeze and unfreeze, force sit, loads, authorized power switching, damage and spark effects. Charging start, stop and query cases do no work. |
| `heal`, `repair` | Numeric `heal` takes the absolute percentage divided by 100. Numeric `repair` passes its value directly as a fraction. `repair start` and `repair stop` return integrity. `repair malfunctions-q <channel>` returns two zeroes. |
| `shield-state`, `defend` | A recognized shield can update its state. KOR can issue `defend` with a shield present. A `shield` message alone does not apply ACS interference. |
| `weapon active`, `info`, `inactive`, `reload`, `fire` | Active stores sender, shot energy, capacity, current energy, temperature and maximum temperature. Info updates that record, inactive clears it, and reload uses the capacity difference and sends `weapon charge`. Fire only reads a parameter. |

## Compatibility limits

Inbound `command` is parsed without executing the request. `subsystem-q` has no populated response table. Firmware registration (`version`), port routing (`port` and `port-*`), Sentinel flags, icon exchange, `block-holo`, `disconnected`, screen console sections/buttons/configuration, hatch status and `sign` lack complete handlers. Do not rely on retry backpressure, fan, name-change, teleport-wait, weather or working/done notifications.

For widget sends and receives see the [widget API](widget-api.md). [WidgetServiceTest](../../tests/unit/WidgetServiceTest.php) checks argument limits, event parsing and cursor isolation. Verify physical accessory behavior separately from those tests.

[Developer reference](README.md)
