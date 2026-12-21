# Notecard Widgets

KOR widgets are restricted PHP scripts loaded from Second Life notecards. A widget can
implement selected KOR service hooks, such as lifecycle, power, and environment events,
without becoming part of the deployed PHP application.

This document is divided by audience:

- **[Part 1 — Using widgets](#part-1--using-widgets)** is for KOR users. It covers the
  `!widget` commands, who is allowed to run a revision, and what to check when a widget is not
  doing anything.
- **[Part 2 — Authoring widgets](#part-2--authoring-widgets)** is for third-party developers
  writing notecard scripts. It covers the hooks, the callable API, the PHP subset the sandbox
  accepts, and the budgets a script runs under.
- **[Part 3 — Working on KOR](#part-3--working-on-kor)** is for developers of this application.
  It covers the implementation map, storage schema, sandbox enforcement, compilation caching,
  and how to extend the widget API.

Part 1 is self-contained. Part 2 assumes Part 1, because an author also has to load and install
their own work. Part 3 assumes both.

---

# Part 1 — Using widgets

A widget is a script somebody wrote on a notecard. You put the notecard in the KOR object's
inventory, load it, and it starts responding to KOR events — power draw, weather changes,
collisions, commands, and so on. Nothing runs until you explicitly install it, and a widget can
only reach the small set of operations KOR deliberately exposes to it.

## Commands

Run these through the normal KOR command channel:

| Command | Effect |
|---|---|
| `!widget load <name>` | Read `widget.<name>`, store it as your draft revision, and install it. |
| `!widget install <id>` | Choose to run an existing revision on this profile. |
| `!widget uninstall <id>` | Stop running a revision without deleting it. |
| `!widget status <id> draft\|review\|disable\|publish` | Move one of your own revisions through its lifecycle. |
| `!widget remove <id>` | Delete one of your own revisions and uninstall it everywhere. |
| `!widget list` | Show this profile's installs in execution order, with status and identifier. |
| `!widget mine` | Show every revision you have uploaded. |
| `!widget users <id>` | Show which profiles are running a revision. |

These examples use KOR's usual public-chat `!` redirect. `<name>` is the logical name after the
`widget.` prefix: use `demo` in the command for the inventory notecard `widget.demo`. Names may
contain spaces because the entire remainder of the command is reconstructed as the name. Do
**not** add the `widget.` prefix or quotes on the redirected `!` or `|` command path; those
characters would become part of the logical name. Widget names are case-sensitive, while the
command action is not.

`<id>` is the widget identifier reported by `load`, `list`, and `mine`. `install` and
`uninstall` take an identifier rather than a name because several revisions of one widget can
coexist.

Installation is scoped to the KOR unit's profile.

Every change is persisted immediately, but the runtime already executing keeps its original
snapshot. The change is used when the next execution builds a fresh runtime.

`load` reports validation problems directly. A notecard whose PHP is invalid or that breaks a
sandbox rule is rejected at upload time and never stored, so you find out immediately rather
than waiting for the next execution.

## Status and who may run a revision

| Status | Runs for creator | Runs for others | Installable by others |
|---|---|---|---|
| `draft` | yes | no | no |
| `review` | yes | no | no |
| `publish` | yes | yes | yes |
| `disable` | no | no | no |

Only the creator may change status or delete a revision. If somebody publishes an update to a
widget you are running, your install follows it forward automatically and keeps its place in
your run order; see [Revisions and upgrades](#revisions-and-upgrades) for the details.

Drafts also run in developer error mode. When a draft fails, its owner-facing warning includes
the error type, error message, and original notecard line. Review and published revisions keep
the generic warning so implementation details are not exposed to their users.

## Run order

Installs travel with the active profile. At runtime KOR reads them in install order and:

1. Drops any revision whose status does not permit this resident to run it.
2. Skips a revision whose widget name a preceding one already claimed, so two revisions of one
   widget can never both own its hook names.
3. Executes at most 16 widgets, subject to the combined source budget.

Installation is explicit and fail-closed. A stored widget does not run merely because it
exists; a profile has to install it.

You may install up to 32 widgets per profile, of which at most 16 are executed.

## Widgets while KOR is offline

Widgets are only operational while KOR is outside its offline state. While the system is
offline no widget code runs at all: power contributions count as `0`, thermal contributions are
ignored, and no widget sees commands or other events.

Catalog commands stay available while offline, so widgets can be prepared before booting. They
simply do not execute until KOR leaves the offline state. A widget stored while offline starts
running at the boot transition rather than waiting for the following KOR execution.

## Troubleshooting

- **No widget runs at all:** widgets are operational only while KOR is outside its offline
  state. Boot the system, then use `!widget list`.
- **A loaded widget does not run:** wait for the next KOR execution, then use `!widget list`.
  It marks anything installed but not running, which is nearly always a status problem: a
  `draft` or `review` revision runs only for its creator, and a `disable`d one never runs.
- **Somebody else's widget will not install:** only a `publish`ed revision can be installed by
  anyone other than its creator.
- **A notecard cannot be loaded:** for `!widget load demo`, confirm that the inventory asset is
  named exactly `widget.demo`; the command itself uses only `demo`.
- **Loading reports a validation failure:** the notecard's PHP is invalid or breaks a sandbox
  rule, and nothing was stored. The message names the problem; the notecard's author has to fix
  it.
- **A widget vanished from `!widget list`:** its row may have been removed while an install
  list still referenced it. Missing identifiers are skipped silently by design.
- **Two revisions of one widget are installed:** only the first runs, because they share a
  widget name. Uninstall the one you do not want.
- **A widget warns about a limit:** it exceeded one of the execution budgets. That result is
  discarded and other widgets keep running; report it to the widget's author.

---

# Part 2 — Authoring widgets

This part is the third-party authoring contract: what you may write, what KOR will call, and
what your script may call back.

## Quick start

Create a notecard in the KOR object's inventory named `widget.Weather Monitor` with this
content:

```php
<?php

function on_commence(): void
{
    doDebug('Starting ' . getName());
}

function on_environment_changed(?string $condition, float $temperature): void
{
    if ($condition === 'wet') {
        doWarning('Wet weather detected at ' . $temperature);
    }
}

function on_report_power(): int
{
    return 5;
}
```

Load it into the current profile:

```text
!widget load Weather Monitor
```

`Weather Monitor` is the logical widget name supplied to commands. `load` reads the prefixed
inventory notecard `widget.Weather Monitor`, stores it as a draft revision owned by the
resident who ran the command, and installs it for this profile. The new source starts running
on the next KOR execution, not partway through the command that loaded it.

The stored source is a snapshot. Editing the inventory notecard does not update an already
loaded widget; run `load` again with the same name. While a revision is still a draft, each
upload overwrites it in place instead of accumulating revisions.

The `<?php` opening tag is optional. A closing tag is unnecessary and should be omitted.

The notecard loader preserves source indentation, comments, blank lines, and case. It removes
an initial UTF-8 byte-order mark and joins inventory lines with `\n`, so the stored source is
semantically raw but not guaranteed to be byte-for-byte identical to the asset.

## Revisions and upgrades

`(creator, notecard)` identifies a line of revisions. Uploading behaves as follows:

1. If you already have a **draft** for that notecard, the upload overwrites it. Its identifier,
   creation time, and install position are unchanged.
2. Otherwise a new draft row is created, it points at your newest previous revision as the one
   it supersedes, and that revision's metadata is carried forward.
3. Every install of the superseded revision is repointed at the new one, keeping its position,
   so an upgrade never changes anybody's execution order. The uploading profile installs the
   new revision if it was not already running the old one.

A creator therefore always runs their own newest draft without an explicit install step. Any
other resident keeps running the published revision until they choose to install a newer one.
Because step 3 rewrites the install rather than the widget, an upgrade reaches every profile
running the old revision, not just the creator's.

## Execution model

For a normal KOR execution outside the offline state, KOR does the following:

1. Reads and normalizes the install list and resolves it to widget revisions.
2. Drops any revision whose status does not permit this resident to run it.
3. Creates a fresh, transient sandbox runtime.
4. Loads each resolved source in order. Top-level setup code, if any, runs during this step.
5. Calls each implemented hook as the corresponding KOR service event occurs.
6. Discards the runtime after finalization.

Ordinary variables are still local to the current function call, and globals and static
variables are blocked. A widget that needs a value to survive the transient runtime can use
`storeVariable()` and `fetchVariable()`. Those values live in the KOR session rather than the
sandbox or widget database; see [Persistent variables](#persistent-variables).

Keep top-level setup statements minimal and put event behavior in hooks. Setup runs whenever
the source is loaded into a rebuilt runtime, so it must not assume that it executes exactly
once.

A notecard may implement any subset of the hooks. Missing hooks are simply skipped. Hook names
are isolated in a generated namespace, so multiple notecards may declare the same hook without
colliding.

Failures are isolated per notecard and per operation. If one source fails to load, KOR logs the
error, skips that source, and continues loading the remaining widgets. If a hook fails, that
widget's result is discarded and later widgets still receive that hook. KOR sends the user a
warning naming the widget and phase. For a draft, that warning additionally identifies the
error and original script line for its developer; for every other status, the full exception
still goes only to the application log.

Syntax and sandbox-policy errors are reported at `load` time and the source is not stored, so a
stored revision has already passed validation.

Hook dispatch is deliberately non-reentrant. While any widget source is loading or any hook is
running, a synchronous application event that would dispatch another widget hook is suppressed
and returns no widget results. Nested hooks are not queued for later execution. The original
hook continues normally, including its remaining widgets, and a later independent event can
dispatch hooks again.

### Offline behavior

Every hook is suppressed while KOR is offline: `on_report_power()` contributes `0`,
`on_report_temperature()` contributes nothing, and the command and API hooks never see an
event. The `isRunning()` host function reports whether KOR is outside its offline state, so
running widget code never observes `isRunning()` as `false`.

Shutting down discards the runtime, and booting rebuilds it lazily from the current catalogs.

The state hooks straddle a transition, because KOR installs the new state between
`on_state_leave` and `on_state_entry`:

| Transition | Hooks the widget receives |
|---|---|
| Running to offline | `on_state_leave('OfflineState')` only. |
| Offline to running | `on_state_entry('OfflineState')`, then `on_state_change('RunningState', 'OfflineState')`. |

A widget that must react to a shutdown does so in `on_state_leave()`; `on_created()` is
likewise skipped when the widget service is created while KOR is already offline.

## Supported hooks

Use the signatures below. Hook declarations must be top-level functions; arbitrary helper
functions are not permitted. Every hook is suppressed while KOR is offline.

| Hook | Meaning | Return handling |
|---|---|---|
| `on_created(): void` | The widget service and its initial widget runtime were created. | Ignored. |
| `on_commence(): void` | A normal KOR execution commenced. The fresh runtime is built immediately before this hook. | Ignored. |
| `on_starting(): void` | The normal execution-start phase follows `on_commence`. | Ignored. |
| `on_system_init(): void` | KOR received the system initialization event. | Ignored. |
| `on_system_ping(): void` | KOR received a system ping event. | Ignored. |
| `on_system_uuid(): void` | KOR received the system UUID/object identity event. | Ignored. |
| `on_stopping(): void` | The normal execution is entering its stopping phase. | Ignored. |
| `on_conclude(): void` | The normal execution is concluding. | Ignored. |
| `on_finalize(): void` | Services are finalizing; the widget runtime is discarded afterward. | Ignored. |
| `on_destroy(): void` | The widget service is being destroyed. This does not lazily create a missing runtime. | Ignored. |
| `on_state_entry(string $pastState): void` | KOR entered a state; the prior state's short class name is supplied. | Ignored. |
| `on_state_leave(string $nextState): void` | KOR is leaving a state; the next state's short class name is supplied. | Ignored. |
| `on_state_change(string $nextState, string $pastState): void` | A state transition completed. | Ignored. |
| `on_command(array $params): bool` | The command service received a non-`widget` command. Parameters retain their current order and casing. | The command is handled when any widget returns strict `true`. |
| `on_interferences_commenced(array $types, float $intensity): void` | ACS began one or more interference effects. Types are enum string values. | Ignored. |
| `on_interferences_concluded(array $types): void` | ACS concluded interference effects. | Ignored. |
| `on_interference(string $type, float $intensity): void` | ACS published one interference update. | Ignored. |
| `on_acs(object $event): void` | A message was heard on the shared ACS channel or on a device interface channel. See [Object hook payloads](#object-hook-payloads). | Ignored. |
| `on_attachment(object $attachment): void` | An attachment was attached. See [Object hook payloads](#object-hook-payloads). | Ignored. |
| `on_detachment(object $attachment): void` | An attachment was detached. It has the same payload as `on_attachment`. | Ignored. |
| `on_report_power(): int` | The power service polls the widget's current power contribution. | Numeric results from all widgets are summed. |
| `on_power_report(int $rate, float $time, float $charge): void` | The power service publishes the resolved rate, elapsed time, and charge result. | Ignored. |
| `on_environment_changed(?string $condition, float $temperature): void` | Eris publishes a weather or temperature change. `$condition` is `'dry'`, `'wet'`, or `null`. | Ignored. |
| `on_projectile(object $projectile): void` | HERO published a projectile/collision snapshot. See [Object hook payloads](#object-hook-payloads). | Ignored. |
| `on_integrity(string $metric, int\|float $amount): void` | HERO changed integrity. The metric is `metric.percent` or `metric.quantity`. | Ignored. |
| `on_service_enabled(string $service, bool $enabled): void` | HERO or HVAC changed its enabled state. | Ignored. |
| `on_light_bus(object $event): void` | A message was heard on the private or public light bus. See [Object hook payloads](#object-hook-payloads). | Ignored. |
| `on_temperature_report(object $thermal): void` | HVAC published the combined thermal state. See [Object hook payloads](#object-hook-payloads). | Ignored. |
| `on_report_temperature(): array` | HVAC polls widgets for thermal mass contributions. | Valid declarations are combined into one `ThermalStat`. |
| `on_stat_change(string $stat, float $percent, float $before, float $change, float $amount): void` | The stats service changed a controller stat. | Ignored. |
| `on_system_state(bool $running): void` | The system service changed running/offline state. | Ignored. |
| `on_rlv_enabled(bool $enabled): void` | The RLV service changed availability. | Ignored. |
| `on_rlv_enforce_command(object $command): void` | The RLV service enforced a command. See [Object hook payloads](#object-hook-payloads). | Ignored. |
| `on_rlv_release_command(object $command): void` | The RLV service released a command. It has the same payload as `on_rlv_enforce_command`. | Ignored. |
| `on_rlv_handled_command(object $command): void` | The RLV service received a handled-command response. Its RLV payload also contains `message`. | Ignored. |
| `on_api_fetch(object $event): array` | Kori dispatched an interface fetch event. See [Object hook payloads](#object-hook-payloads). | The last array result replaces the default response. |
| `on_api_store(object $event): array` | Kori dispatched an interface store event. It has the same payload as `on_api_fetch`. | The last array result replaces the default response. |
| `on_api_event(object $event): array` | Kori dispatched an interface action event. It has the same payload as `on_api_fetch`. | The last array result replaces the default response. |

## Object hook payloads

Object-shaped hook arguments are recursive, detached `stdClass` snapshots. Read their fields
with normal property syntax, such as `$attachment->label` or `$event->params`. Array-valued
fields remain arrays and use array syntax; for example, an RLV behavior is read as
`$command->command['behavior']`. The original service object and its class identity never
enter the sandbox, and every widget receives its own copy. Nested source objects are reduced
to `stdClass` values, backed enums become their scalar values, and unit enums become their
case names. Widgets may declare these arguments with the built-in `object` type, but named
class types, object construction, dynamic property names, and method calls remain unavailable.

### Attachment payload

`on_attachment()` and `on_detachment()` receive the same shape:

| Property | Type | Value |
|---|---|---|
| `type` | `string` | The attachment's service-specific type identifier. |
| `name` | `string` | The attachment's implementation name. |
| `label` | `string` | The attachment's display label. |
| `debug` | `bool` | Whether debug mode is enabled for the attachment. |

### Projectile payload

`on_projectile()` receives these scalar collision values. The velocity properties are
magnitudes, not vector objects.

| Property | Type | Value |
|---|---|---|
| `regionName` | `string` | Name of the Second Life region where the collision was reported. |
| `sourceUuid` | `string` | UUID of the colliding source object or agent. |
| `sourceName` | `string` | Reported name of the collision source. |
| `sourceDesc` | `string` | Reported description of the collision source. |
| `sourceMass` | `float` | Source mass used by HERO's calculation. A non-positive reported mass falls back to `targetMass`, and the result is capped at `targetMass`. |
| `targetMass` | `float` | Reported mass of the collision target. |
| `sourceVelocity` | `float` | Magnitude of the source velocity in meters per second. |
| `targetVelocity` | `float` | Magnitude of the target velocity in meters per second. |
| `directionalPercent` | `float` | Relative direction from `-1` to `1`: negative is the same direction, `0` is perpendicular, and positive is the opposite direction. |
| `collideVelocity` | `float` | Direction-adjusted collision velocity used by HERO. |
| `collideForce` | `float` | HERO's calculated collision-force value. |
| `collideDamage` | `int\|float` | Calculated default damage after the material factor and damage dampeners are applied. |
| `materialFactor` | `float` | Damage multiplier for the reported source material. |
| `materialName` | `string` | Material enum case name, such as `PRIM_MATERIAL_METAL` or `PRIM_MATERIAL_UNKNOWN`. |
| `timestamp` | `float` | Unix timestamp with fractional seconds from when KOR created the projectile event. |

### Light bus payload

`on_light_bus()` receives one message as it was heard. The hook fires for received traffic only,
after KOR's own handling of the message has finished, so the widget observes the resulting
state. Messages the unit sends — including a widget's own `doLightBus()` call — do not raise it.

| Property | Type | Value |
|---|---|---|
| `message` | `string` | The whole message as received, before any verb parsing. |
| `sourceUuid` | `string\|null` | Key of the object that sent it, or `null` when the listener could not attribute it. |
| `publicBus` | `bool` | `true` for the shared public bus, `false` for this unit's private nanite channel. |
| `channel` | `int` | The channel the message was heard on. |
| `deviceHandle` | `string\|null` | Handle of the attached device that sent it, or `null` when the sender is not a device this unit has attached. |

Anything within range can talk on the public bus, so `publicBus` and `deviceHandle` together are
what tells a widget whether the message is trustworthy. A `deviceHandle` of `null` on the public
bus means an arbitrary nearby object said it.

The snapshot carries the whole `message` and not a split verb and argument list. The permitted
PHP subset has no string functions, so a widget cannot split it either; matching a whole message
with `==`, or reacting to `channel` and `deviceHandle` alone, is what the hook currently
supports.

### ACS message payload

`on_acs()` receives one ACS message as it was heard. The hook fires for received traffic only,
after ACS's own handling of the message has finished, so the widget observes the resulting state.
A message addressed to another unit is never raised, and neither is anything this unit sends.

| Property | Type | Value |
|---|---|---|
| `message` | `string` | The whole comma-separated record as received. |
| `sourceUuid` | `string\|null` | Key of the object that sent it, or `null` when the listener could not attribute it. |
| `interfaceBus` | `bool` | `true` for a per-device interface channel, `false` for the shared ACS channel. |
| `channel` | `int` | The channel the message was heard on. |
| `system` | `string` | Leading system identifier, such as `ACS`, `NS`, or `SXD`. |
| `command` | `string` | The verb, lowercased, without any addressing prefix or argument. |
| `argument` | `string\|null` | The value after the verb's colon, such as `5` in `chargeticks:5`, or `null` when it had none. |
| `deviceType` | `string\|null` | `charger` or `scanner` for interface traffic, `null` on the shared channel. |
| `deviceHandle` | `string\|null` | Handle of the interface the message arrived on, or `null` on the shared channel. |

Anything within range can talk on the shared ACS channel, so `interfaceBus` and `deviceHandle`
together are what tells a widget whether the message is trustworthy. A `deviceHandle` of `null`
means an arbitrary nearby object said it rather than a device this unit opened an interface with.

Unlike the light bus payload this one does carry the parsed `system`, `command`, and `argument`.
An ACS record's interesting part is a value inside it, so matching the whole `message` with `==`
would rarely work, and the PHP subset has no string functions to split one out.

### Thermal payload

`on_temperature_report()` receives the combined HVAC state in Celsius:

| Property | Type | Value |
|---|---|---|
| `mass` | `float` | Combined object mass in kilograms. |
| `energyJoules` | `int` | Total thermal energy in joules. |
| `capacityJoules` | `int\|float` | Total heat capacity, `mass * specificHeat`, in joules per degree Celsius. |
| `specificHeat` | `float` | Heat capacity per kilogram in joules per kilogram-degree Celsius, or `0.0` when mass is zero. |
| `temperature` | `float` | Combined temperature in degrees Celsius. |

### RLV command payload

All three RLV command hooks receive the following shape. `command` is deliberately an array
inside the top-level snapshot, so its members use square-bracket access.

| Expression | Type | Value |
|---|---|---|
| `$command->command` | `array` | The normalized command components described below. |
| `$command->command['type']` | `string` | Command prefix: `@` for an RLV command or `!` for a meta command. |
| `$command->command['behavior']` | `string` | Lowercase RLV behavior name, such as `detach` or `camdistmax`. |
| `$command->command['option']` | `string\|null` | Lowercase value between `:` and `=`, or `null` when the command has no option. |
| `$command->command['param']` | `string\|null` | Lowercase value after `=`, such as `n`, `y`, `add`, `rem`, `force`, or a response channel. |
| `$command->enforcing` | `bool` | Whether the normalized command represents enforcement (`true`) or release (`false`). |
| `$command->message` | `string\|null` | Response data. This property exists only for `on_rlv_handled_command()`. |

### Kori interface event payload

`on_api_fetch()`, `on_api_store()`, and `on_api_event()` receive the same event shape:

| Property | Type | Value |
|---|---|---|
| `segment` | `string` | Interface route/segment being fetched, stored, or invoked. |
| `params` | `array` | Caller-supplied data for that segment. A fetch named without parameters supplies an empty array. |
| `detail` | `array` | Identity details for the Second Life object that called the Kori interface. |

The current Kori listener populates `detail` with these string-keyed values:

| Key | Type | Value |
|---|---|---|
| `OBJECT_NAME` | `string` | Name of the calling Second Life object. |
| `OBJECT_CREATOR` | `string` | UUID of the calling object's creator. |
| `OBJECT_OWNER` | `string` | UUID of the calling object's owner. |

For the API hooks, return an array to provide that widget's response. Non-array results are
ignored. When multiple widgets return arrays, the last result in widget execution order wins;
if none does, normal KOR response handling continues.

## Hook return values

`on_report_power()` may return an integer or float. Floats are truncated to integers and
non-numeric results are ignored. Each contribution and the combined widget total are clamped
to the inclusive range `-1,000,000` through `1,000,000`. Positive values add power use and
negative values can represent charging.

`on_report_temperature()` may return `array('mass' => <kg>, 'temperature' => <°C>,
'specificHeat' => <J/kg°C>)`. Invalid declarations are ignored. Valid contributions are
capacity-weighted and combined before they reach HVAC. Mass is limited to 10,000 kg,
temperature to -273.15 through 10,000°C, and specific heat to 1 through 1,000,000 J/kg°C.

## Functions available inside a widget

The callable API is explicit and deny-by-default. Host function names use the same camelCase
style as the rest of KOR and are not prefixed with `widget_`:

| Function | Provider | Description |
|---|---|---|
| `getName(): string` | Widget | Return the current logical widget name, such as `demo`. |
| `storeVariable(string $name, mixed $value): mixed` | Widget | Store a boundary-safe value for the current widget revision in this KOR session and return the value. |
| `fetchVariable(string $name, mixed $default = null): mixed` | Widget | Fetch a stored value, or return `$default` without storing it when the name is absent. |
| `doDebug(string $message, bool $public = false): void` | Output helper | Send prefixed debug output. |
| `doNotice(string $message, bool $public = false): void` | Output helper | Send prefixed notice output. |
| `doWarning(string $message, bool $public = false): void` | Output helper | Send prefixed warning output. |
| `isRunning(): bool` | System | Report whether KOR is outside its offline state. |
| `getPower(): int` | Power | Return the last resolved system power rate. |
| `adjustPower(int $joules, float $efficiency = 1.0): int` | Power | Queue up to ±1,000,000 joules for the current power cycle. |
| `getTemperature(bool $imperial = false): float` | HVAC | Return the current HVAC temperature. |
| `getWeather(bool $imperial = false): array` | Eris | Return `condition`, `temperature`, and `unit`. |
| `getStat(string $stat, string $metric = 'percent'): float` | Stats | Read an integrity, arousal, or temperature stat using `percent` or `quantity`. |
| `setStat(string $stat, string $metric, int\|float $value): float` | Stats | Set and publish a validated stat value. |
| `adjustStat(string $stat, string $metric, int\|float $amount): float` | Stats | Adjust and publish a validated stat value. |
| `doDamage(int\|float $amount, string $metric = 'quantity'): void` | HERO | Apply integrity damage. |
| `doRepair(int\|float $amount, string $metric = 'quantity'): void` | HERO | Apply integrity repair. |
| `doLightBus(string $message, bool $public = false, ?string $target = null): void` | Light Bus | Send one message on the private light bus, or on the public bus when `$public` is `true`; to one object key when `$target` is supplied. |
| `isCharging(): bool` | ACS | Report whether an ACS charger is currently charging the unit. |
| `canTravel(): bool` | ACS | Report whether ACS currently permits the unit to travel. |
| `getInterference(string $type): float` | ACS | Return one interference type's intensity, or `0.0` when it is not active. |
| `getInterferences(): array` | ACS | List the interference types currently active. |
| `doInterference(array $types, float $intensity = 1.0, float $duration = 5.0): array` | ACS | Raise interference and return the types active afterward. |

Two reviewed native PHP functions are also available:

| Function | Description |
|---|---|
| `json_encode(mixed $value, int $flags = 0, int $depth = 512): string\|false` | Encode a boundary-safe value as JSON. |
| `json_decode(string $json, ?bool $associative = null, int $depth = 512, int $flags = 0): mixed` | Decode JSON; pass `true` for `$associative` to produce nested arrays instead of objects. |

PHP constants are blocked, so use the default JSON flags or numeric literal flags.

### Persistent variables

The sandbox itself is recreated during KOR's lifecycle, so use the widget variable functions
for counters, preferences, and other state that must outlive one hook call or runtime:

```php
<?php

function on_command(string $command): bool
{
    $count = fetchVariable('commandCount', 0) + 1;
    storeVariable('commandCount', $count);
    doNotice('Command count: ' . $count);
    return true;
}
```

`fetchVariable()` does not create a variable when it returns its default. Call
`storeVariable()` when the new value should persist. A stored `null` is a real stored value, so
`fetchVariable('mode', 'automatic')` returns `null` when `mode` was explicitly stored as null;
the default is used only when the name is absent. `storeVariable()` returns the value it stored,
which permits expressions such as `return storeVariable('count', $count);`.

Names are case-sensitive PHP-style identifiers containing 1-64 ASCII bytes: they begin with a
letter or underscore and continue with letters, digits, or underscores. Values use the same
detached boundary as hook arguments and results: `null`, booleans, integers, finite floats,
strings, arrays, and plain `stdClass` values produced by a reviewed function such as
`json_decode()`. Resources, closures, and application objects cannot be stored.

Storage belongs to the immutable widget revision ID, not merely its display name. Rebuilding
the sandbox and serializing the KOR session preserve it. Re-uploading an existing draft also
preserves it because the draft keeps its ID. Creating a new revision starts with fresh variable
storage, even when installs automatically follow the previous revision forward. Different
widget revisions can therefore use the same variable name without seeing one another's values.

Writes take effect as soon as `storeVariable()` returns. They are not rolled back if later code
in the same hook fails. Stored values remain until the containing KOR session is reset; there is
currently no remove function, although storing `null` can represent an intentionally empty
value.

The output allowance is shared by all widgets in one runtime: 20 calls per execution and 512
bytes per message. Longer messages are truncated, and even an empty output call consumes one
call. Calls beyond the shared allowance fail the current hook, after which dispatch continues
with later widgets.

Mutating calls (`adjustPower`, stat changes, damage/repair, light bus messages, and
interference) share a separate 20-call allowance per runtime. Percent values and adjustments are
constrained to their natural 0–1 and ±1 ranges; quantities and power changes are limited to
1,000,000. Arguments use strict boundary types—strings such as `'1'` are not accepted where a
number is required.

`doLightBus()` transmits the message verbatim; it is never used as a format string, so a `%` in
the text is safe. A blank message and one longer than 512 bytes are both rejected rather than
truncated, because a light bus message is a command to another object and a shortened one would
be malformed. Leading and trailing whitespace is trimmed. The private bus is the unit's own
nanite channel and the public bus is the shared light bus channel, so `$public` decides who can
hear it.

`$target` decides addressing on that same channel. Left out or `null`, the message goes to
everything in light bus range. Supplied, it says the message to that one object key instead; the
key must be a well-formed UUID and may not be the null key, and anything else is rejected before
the call is charged against the budget. Because the target comes third, `$public` has to be
supplied explicitly to reach it. Targeting does not widen what a widget may say, and a targeted
message still fails silently if the object is out of range or no longer exists.

ACS interference uses the same identifiers as the interference hooks: a type is the enum's
single-letter value, such as `M` for motor control, and that is what `getInterferences()` returns
and `on_interference()` is handed. `getInterference()` also accepts the readable case name, so
`getInterference('M')` and `getInterference('motor_control')` are the same read, and a type
nothing is interfering with reads as `0.0`.

`doInterference()` takes an array of those type values, an intensity from 0 to 1, and a duration
of 1 to 10 seconds. Values outside those ranges are rejected rather than clamped, and the call
costs one mutating call however many types it names. It returns the types active once the call
returns, which is how a widget sees whether the request landed: a shield that defends against it
leaves that list unchanged. Interference a widget raises does not call the interference hooks
back into widgets, because hook dispatch is non-reentrant.

An expired interference is cleared when the next KOR execution commences, so a short duration
still reads as active until then.

There is no generic service dispatcher. Beyond the single `doLightBus()` message send and the ACS
interference call, widgets cannot issue arbitrary LSL, ACS, RLV, Light Bus, settings, database,
file, network, or external-service calls; only the named operations above cross the host boundary.

## The PHP subset

A direct function call is accepted only when its unqualified name is in the host-function map
or the reviewed built-in list shown above. Dynamic function names, first-class callables, the
PHP pipe operator, and syntax unknown to the allowlist are rejected.

Native PHP functions are denied by default. Only `json_encode()` and `json_decode()` are
currently allowed; ordinary helpers such as `strlen()` and `count()`, as well as
security-sensitive functions, remain unavailable. The accepted language subset provides no
widget path to external systems or host-process details. In particular, all of these are
blocked:

- cURL and HTTP client functions;
- URL and stream wrappers such as `file_get_contents('https://...')`;
- sockets, stream sockets, and DNS functions;
- PDO, mysqli, PostgreSQL, SQLite, and other database APIs;
- filesystem reads and writes;
- process execution, shell commands, and mail transport;
- environment, PHP configuration, extension/module, server, stack, and source-path
  introspection;
- request headers, superglobals, globals, predefined constants, and magic constants;
- `include` and `require`.

The PHP subset also blocks classes, object construction and method calls, interfaces, traits,
user namespaces and aliases, closures, generators, globals, static variables, superglobals,
constants, magic constants, references, casts, error suppression, shell backticks, `eval`,
`exit`/`die`, `try`/`catch`, `throw`, `echo`, and `print`. Only supported hook functions may
be declared, and nested function declarations are rejected. Named reads and writes on a
detached standard object's public properties are allowed.

Basic scalar values, arrays, variables, arithmetic, comparisons, conditionals, and loops are
available within those restrictions. Use `doDebug()`, `doNotice()`, or `doWarning()` instead
of PHP output statements.

Values crossing between KOR and a widget are restricted to `null`, booleans, integers,
finite floats, strings, arrays with integer or string keys, and exact `stdClass` objects.
Every standard object is recursively copied at the boundary; source-class objects and
resources are rejected. Boundary arrays and objects are limited to 256 items/properties,
nesting depth 8, and strings of at most 65,536 bytes.

## Execution budgets

Widget work is bounded on two axes. Each source load or hook call is one *operation*:

| Resource | Per operation | Combined per runtime |
|---|---:|---:|
| Execution time | 1 second | 5 seconds |
| Memory growth | 2 MB | 8 MB |

A widget that exceeds an individual limit has that operation's result discarded; later widgets
may still run. Reaching a combined safety boundary skips all remaining widget work. Every case
emits a warning to the user identifying the limit that was reached.

**Time.** The runtime reserves a full one-second allowance before starting each operation
because PHP's timer has whole-second precision. It may therefore skip remaining work shortly
before five measured seconds rather than risk exceeding the combined cap.

**Memory.** Both memory budgets measure *growth*, not absolute usage. The per-operation budget
is measured from the moment the widget's own code begins running, so a widget is never charged
for the runtime lazily loading the parser, building an AST, or regenerating the source. A large
notecard does not by itself consume the budget. For calibration: an ordinary widget hook
retains effectively nothing, and a loaded widget costs about 7 KB once the parser is warm. The
2 MB operation budget is roughly two orders of magnitude above normal use — if you hit it, look
for a loop accumulating into an array or string without bound.

## Limits

| Limit | Value |
|---|---:|
| Widget name | 1-255 bytes, valid UTF-8, nonblank, no control characters |
| Notecard name | Literal `widget.` prefix plus the exact name; at most 262 bytes |
| One widget source | 1-65,536 bytes, valid UTF-8 and nonblank |
| One encoded metadata object | At most 65,536 bytes and 32 JSON levels |
| Stored variable name | 1-64 ASCII bytes; PHP-style identifier |
| Stored variables per widget revision | 64 |
| Serialized variables per widget revision | 262,144 bytes |
| Serialized widget variables per session | 1,048,576 bytes |
| Installed widgets per profile | 32 |
| Effective widgets executed | 16 |
| Total executed source per request | 262,144 bytes |
| Memory growth per operation | 2,097,152 bytes |
| Memory growth per runtime | 8,388,608 bytes |

Malformed or out-of-limit entries encountered while reading an install list are ignored. Limits
on commands and writes produce an error instead of silently storing an invalid entry.

## Authoring troubleshooting

- **A function is reported as invalid:** native PHP functions are denied except for the two
  documented JSON functions. Use only the documented host functions, reviewed built-ins, and
  supported hook declarations; names are case-insensitive but the documented spelling is
  preferred.
- **An upload created a new revision instead of updating one:** the previous revision had left
  `draft`. Use `!widget mine` to see the chain; the older revision still exists and the install
  list has moved forward to the new one.
- **One hook fails:** KOR warns which widget and hook failed, discards only that result, and
  continues with later widgets. Draft warnings include the error type, message, and original
  notecard line because only the uploading developer can run that revision. Other statuses use
  a generic warning, while the full exception is retained in the application log. Fixing and
  reloading the notecard is not required for unrelated widgets to run.
- **A widget reports a memory limit:** it grew the heap by more than 2 MB in one load or hook
  call, which is far past normal use. Look for a loop accumulating into an array or string
  without bound.
- **A local value does not survive between executions:** ordinary hook-local variables are
  transient. Save the value with `storeVariable()` and read it later with `fetchVariable()`.
  A newly created widget revision has fresh storage even if it supersedes an installed revision.

---

# Part 3 — Working on KOR

This part is for developers of the KOR application itself.

## Implementation map

The main implementation is split across:

- [`WidgetService`](../src/classes/services/WidgetService.php), which manages commands,
  storage, lifecycle dispatch, and the functions exposed to scripts.
- [`WidgetModelImpl`](../src/classes/models/WidgetModelImpl.php) and
  [`WidgetRepositoryImpl`](../src/classes/repos/WidgetRepositoryImpl.php), which persist each
  widget revision in its own `kor_widgets` row.
- [`ProfileWidgetModelImpl`](../src/classes/models/ProfileWidgetModelImpl.php) and
  [`ProfileWidgetRepositoryImpl`](../src/classes/repos/ProfileWidgetRepositoryImpl.php), which
  record which profile runs which revision, and in what order.
- [`WidgetStatusEnum`](../src/classes/enums/WidgetStatusEnum.php), which owns the
  draft/review/disable/publish rules for who may run and install a revision.
- [`WidgetCatalog`](../src/classes/widgets/WidgetCatalog.php), which validates names, sources,
  and metadata.
- [`WidgetSandbox`](../src/classes/widgets/WidgetSandbox.php), which validates, compiles, and
  executes the restricted PHP source.

Status is owned by `WidgetStatusEnum`, not spread across the service, so both "may this
resident run it" and "may this resident install it" are answered in one place.

The older class-based `AbstractWidget` and `BatteryStatusWidget` files in
`src/classes/widgets/` are not the notecard authoring API described here. Notecard widgets are
plain restricted PHP functions managed by `WidgetService`, `WidgetCatalog`, and
`WidgetSandbox`.

## Storage model

Scripts do not live in settings. Each uploaded revision occupies one `kor_widgets` row:

| Column | Purpose |
|---|---|
| `w_id` | UUID primary key; the identifier commands accept. |
| `w_name` | Logical widget name, also used for the runtime hook namespace. |
| `w_notecard` | Prefixed inventory notecard the revision was read from. |
| `w_creator` | Agent key of the resident who uploaded it. |
| `w_status` | `draft`, `review`, `disable`, or `publish`. |
| `w_script` | The raw notecard source. |
| `w_cache` | Compiled artifact; see [Compilation and caching](#compilation-and-caching). |
| `w_upgrade` | Identifier of the revision this one supersedes, or null. |
| `w_meta` | Free-form JSON metadata; retained but inert today. |
| `w_created`, `w_updated` | Revision timestamps. |

Installation is a row too. One `kor_profile_widgets` row is one profile's decision to run one
revision:

| Column | Purpose |
|---|---|
| `pw_id` | UUID primary key. |
| `pw_profile_id` | The profile running the widget. |
| `pw_widget_id` | The revision it runs. |
| `pw_position` | Run order within the profile; lowest runs first. |
| `pw_created`, `pw_updated` | Install timestamps. |

`(pw_profile_id, pw_widget_id)` is unique, so a profile cannot install the same revision twice.
Widgets touch no profile or controller settings at all.

This shape is what makes the relationship answerable from both directions: `!widget list` reads
one profile's rows, and `!widget users` reads one widget's. The ordered JSON list it replaced
could only answer the first.

The surrogate primary key is deliberate. A later controller or controller-type dimension can be
added as another column without migrating a composite key. Controller-scoped installation was
removed along with the settings-backed storage it depended on; the install row is the place
that dimension would be added.

Deleting a widget deletes its installs first, so the foreign key never dangles.

Persistent widget variables are intentionally not another widget table. `WidgetService` keeps
them in its serializable `widgetVariables` instance field, keyed first by immutable widget
revision ID and then by author-supplied variable name. The service is part of the running state
stored in `kor_sessions`, so those detached values cross requests with the rest of the KOR
session. The static `WidgetSandbox` runtime still contains closures and remains excluded from
serialization.

## Event subscriptions

`WidgetService` subscribes to every concrete KOR event bus: command, RLV, ACS, attachments,
environment, HERO, HVAC, Light Bus, power, stats, system, and Kori/interface events.

`LightBusSubscriber::on_light_bus()` is raised from `LightBusService::light_bus_listen()`, once
per message in a batch and after `processLight()` has run, so subscribers see the state that
handling produced. It covers received traffic only; the operator's `!lightbus <command>` path
calls `processLight()` directly and does not raise it, and neither does anything the unit sends.
A subscriber that throws is logged and swallowed so the remaining messages in the batch are
still read.

The payload is [`LightBusEvent`](../src/classes/types/LightBusEvent.php), which extends
`CommandEvent`: the words of the message *are* the event's command parameters, so a subscriber
reads them with the same `shiftParams()`/`peekParams()`/`flushParams()`/`collectParams()` cursor
`processLight()` already uses instead of indexing an array by hand. The constructor splits with
`CommandHelper::parseParams()`, so a quoted argument survives as one parameter. Note that
`flushParams()` reads the remainder without consuming it, while `shiftParams()` and
`collectParams()` advance the cursor.

That cursor is mutable, so the dispatcher hands each subscriber its own `clone()` — the same
convention `CommandLineService` uses for `on_command`. `LightBusEvent::clone()` always rewinds
to the verb and ignores the `$original` flag the parent declares, so no subscriber can inherit
how far an earlier one read. `getMessage()`, `getCommand()`, and `jsonSerialize()` are derived
from the raw message rather than the cursor and are unaffected by how much has been consumed.

`CommandEvent`'s `newInstance()` and `clone()` both build via `new static(...)` against the
parent's array constructor, so `LightBusEvent` overrides both. The sending device is resolved
lazily and gated on `AbstractBaseState::hasService()`, so reading an event never instantiates
`PluginService` merely to answer.

`AcsSubscriber::on_acs()` follows the same shape from `AcsService`. It is raised at the end of the
per-message callback in both `acs_listen()` (the shared ACS channel) and `interface_listen()` (one
device's interface channel), so subscribers see the state ACS's own handling produced. Both
listeners `return` early for a record addressed to another unit, which is what keeps those from
being published. `publishAcs()` logs and swallows a throwing subscriber so the rest of the batch
is still read.

The payload is [`AcsEvent`](../src/classes/types/AcsEvent.php), also a `CommandEvent`, except that
ACS traffic is comma-separated so the *segments* are the parameters — the same
`explode(',', $data)` cursor `acs_listen()` walks. `flushParams()` is overridden to rejoin with
commas, because the inherited helper joins with spaces and would not reproduce a record.
`clone()` always rewinds, as the light bus event does, and `getSystem()`, `getCommand()`,
`getArgument()`, and `jsonSerialize()` are all derived from the raw message rather than the cursor.

Its device attribution needs no plugin lookup: ACS opens one interface channel per device, so
`interface_listen()` already knows the handle and the `AcsDeviceTypeEnum`. The device type is
resolved once before the batch, because a `disconnect` inside it drops the handle the remaining
messages still arrived on.

`WidgetService::isOperational()` reports whether widgets currently run; the `isRunning()` host
function returns the same value from inside a widget.

Recursive lifecycle callbacks cannot rebuild, finalize, or destroy the runtime that is
currently executing, and an unexpected sandbox-level dispatch failure is caught at the service
boundary so it cannot escape into the surrounding request lifecycle. User-facing warnings name
the widget and phase; the full exception is written only to the application log so internal
server details are not exposed in the response.

## Sandbox enforcement

`WidgetSandbox` validates every parsed PHP syntax node against an application-owned,
fail-closed allowlist before PHPSandbox sees or executes the source. PHPSandbox then applies a
second validation layer. The author-facing description of what that allowlist accepts is in
[The PHP subset](#the-php-subset).

### How the budgets are enforced

Neither limit uses `set_time_limit()` alone or `ini_set('memory_limit')` for the widget itself,
because PHP reports a real breach of either as an *uncatchable fatal* that ends the whole
request — the opposite of the per-widget isolation this runtime exists to provide. Instead the
compiler injects a checkpoint at source top level, at every function entry, and at every loop
iteration; each checkpoint tests both the deadline and the memory budget and raises a
recoverable exception. Because the permitted language subset has no bulk-allocating built-ins
and boundary values are size-capped, loops are the only way to accumulate memory, and every
loop is checkpointed. An operation that overshoots between two checkpoints is caught by a final
check when it returns.

PHP's own hard limits remain a backstop for an operation that cannot reach a checkpoint. If
either fatal backstop fires, a shutdown handler emits the matching warning, but PHP ends the
current request. If PHP cannot enforce the per-operation timer, widget execution fails closed
for that execution.

None of the four production limits can be disabled or relaxed; the memory budgets may be
tightened for testing but never widened.

The combined memory budget is measured from runtime construction and therefore includes the
one-time cost of lazily loading the parser and PHPSandbox, which is why it is set well above
the per-operation figure. A runaway allocator that previously grew the process by ~29 MB before
the timer caught it now stops at about 1.8 MB.

> **Security note:** `WidgetSandbox` still executes inside the KOR PHP process; it is not an
> operating-system or container security boundary. Its first-party syntax/callable policy and
> PHPSandbox's second validation layer deny network, filesystem, database, process,
> environment, request, and server-introspection APIs, while the host exposes only the
> reviewed callbacks. Infrastructure-level isolation requires a separate worker with
> its own network and resource restrictions. Server-level PHP memory and execution limits
> therefore remain part of the security model. This follow-up is tracked in the repository's
> [TODO](../TODO.md).

## Schema

`kor_widgets` and `kor_profile_widgets` must exist before any widget can be uploaded. Because
`kor_profile_attachments` is mapped both as an entity and as a `ManyToMany` join table,
`orm:schema-tool:update` cannot build the schema, and `ddl:sync` stops on pre-existing mapping
validation errors in seven unrelated entities. Create the tables directly:

```sql
CREATE TABLE kor_widgets (
    w_id       UUID         NOT NULL,
    w_name     VARCHAR(255) NOT NULL,
    w_notecard VARCHAR(262) NOT NULL,
    w_creator  UUID         NOT NULL,
    w_status   VARCHAR(20)  NOT NULL,
    w_script   TEXT         NOT NULL,
    w_cache    JSON         DEFAULT NULL,
    w_upgrade  UUID         DEFAULT NULL,
    w_meta     JSON         DEFAULT NULL,
    w_created  TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL,
    w_updated  TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL,
    PRIMARY KEY (w_id)
);
CREATE INDEX kor_widgets_source_idx ON kor_widgets (w_creator, w_notecard, w_status);
CREATE INDEX kor_widgets_status_idx ON kor_widgets (w_status);
CREATE INDEX kor_widgets_upgrade_idx ON kor_widgets (w_upgrade);
COMMENT ON COLUMN kor_widgets.w_created IS '(DC2Type:datetime_immutable)';
COMMENT ON COLUMN kor_widgets.w_updated IS '(DC2Type:datetime_immutable)';

CREATE TABLE kor_profile_widgets (
    pw_id         UUID     NOT NULL,
    pw_profile_id SMALLINT NOT NULL,
    pw_widget_id  UUID     NOT NULL,
    pw_position   SMALLINT NOT NULL,
    pw_created    TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL,
    pw_updated    TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL,
    PRIMARY KEY (pw_id)
);
CREATE INDEX IDX_65C96C1721640151 ON kor_profile_widgets (pw_profile_id);
CREATE INDEX kor_profile_widgets_order_idx ON kor_profile_widgets (pw_profile_id, pw_position);
CREATE INDEX kor_profile_widgets_widget_idx ON kor_profile_widgets (pw_widget_id);
CREATE UNIQUE INDEX kor_profile_widgets_profile_widget_uindex
    ON kor_profile_widgets (pw_profile_id, pw_widget_id);
COMMENT ON COLUMN kor_profile_widgets.pw_created IS '(DC2Type:datetime_immutable)';
COMMENT ON COLUMN kor_profile_widgets.pw_updated IS '(DC2Type:datetime_immutable)';
ALTER TABLE kor_profile_widgets ADD CONSTRAINT FK_65C96C1721640151
    FOREIGN KEY (pw_profile_id) REFERENCES kor_profiles (p_id) NOT DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE kor_profile_widgets ADD CONSTRAINT FK_65C96C17DD784C62
    FOREIGN KEY (pw_widget_id) REFERENCES kor_widgets (w_id) NOT DEFERRABLE INITIALLY IMMEDIATE;
```

The `DC2Type` comments are how Doctrine recognizes the `datetime_immutable` override from
`cli-config.php` on later diffs; do not drop them.

> **Mapping trap.** Doctrine 2.20's attribute driver reads `UniqueConstraint` only as its own
> class-level attribute. Passing it through `#[Table(uniqueConstraints: ...)]` is accepted by
> PHP and then silently ignored, so the constraint never reaches the schema.
> `ProfileComponentModelImpl` still declares its unique constraint that way and consequently
> has none in the database. Declare `#[UniqueConstraint]` alongside `#[Table]`, as
> `ProfileWidgetModelImpl` does.

## Compilation and caching

`w_cache` stores a **compiled artifact**, which is ordinary PHP source text — not bytecode, and
not anything opcache participates in. This section records what was measured, so the next
person does not have to rediscover it.

### What is cached

`WidgetSandbox::compile()` runs the expensive half of loading and returns the result:

```
{
  "version": "2",
  "hash": "<sha256 of the script>",
  "hooks": [...],
  "hookLines": { "on_commence": 3 },
  "lines": [null, null, 3, ...],
  "source": "<prepared PHP>"
}
```

Producing that means parsing the notecard to an AST, walking every node against the
first-party policy, injecting deadline checkpoints into each loop and function entry, and
pretty-printing back to source. Before instrumentation, each user statement receives an
internal line marker. The `lines` map translates the final eval line back to the marker's
original notecard line, which is how draft developer warnings remain accurate after formatting
and checkpoint injection. The stored text keeps two runtime placeholder tokens,
`__KOR_WIDGET_NAMESPACE__` and `__kor_widget_checkpoint__`, because both real names are
randomized per runtime; `load()` substitutes them with `strtr()`. A widget source that mentions
either token or the internal source-line marker is rejected at compile time, since those values
are owned by the compiler.

Compilation runs at upload, which is also why a broken notecard is rejected before it is
stored. The artifact is bound to its script by SHA-256, so a hash mismatch or a `CACHE_VERSION`
bump silently recompiles instead of executing stale output.

### Why opcache cannot help

`PHPSandbox::execute()` ends in `eval($this->generated_code)`. Opcache only caches compiled
*files*; eval'd code is never cached, regardless of `opcache.enable`. Getting genuine bytecode
caching would mean writing each widget to a file and `include`-ing it, which conflicts with the
per-runtime randomized namespace and would bypass PHPSandbox entirely. That trade was not made.

Related: each load permanently adds its functions to the process for the rest of the request,
and eval'd code is never freed. The retained cost is small — about 7 KB per widget once the
parser is warm, plus roughly 0.76 MB one-time for lazily loading php-parser and PHPSandbox on
the first load. A benchmark that exhausted 128 MB over 128 loads was dominated by constructing
128 separate `WidgetSandbox` instances, not by the eval'd widgets; one runtime loading many
widgets is far cheaper than that figure suggests.

### Measured effect

914-byte script, 4 hooks, 40 iterations, timing only the call and excluding sandbox
construction:

| Operation | Time |
|---|---:|
| `compile()` alone — the cached half | 58.4 ms |
| `load()` without a cached artifact | 115.3 ms |
| `load()` with a cached artifact | 58.9 ms |

So the cache removed about **49%** of load cost in that measurement. The artifact is now larger
than the measured version because it also carries the draft-error source-line map. Absolute
figures came from CLI, where `opcache.enable_cli` is off, so they overstate real per-request
cost; the ratio is the durable part.

### Why only half

The remaining ~59 ms is PHPSandbox doing its own equivalent work. `execute()` calls `prepare()`,
which calls `validate()`, which re-parses the prepared source with php-parser
(`PHPSandbox.php:6876`), runs its own visitors, regenerates code, and only then evals. Its API
accepts a string, so there is no way to hand it an AST we already built. Our pass and its pass
cost almost exactly the same, which is why the split lands so close to 50/50.

### If the other half is ever wanted

`prepare($code, $skip_validation = true)` skips PHPSandbox's validation, and
`getGeneratedCode()` exposes the final string it evals — either could be cached to get a warm
load close to bare eval cost.

The trade is a security one, so it was left alone deliberately. Today a cache hit skips the
first-party policy but still gets PHPSandbox's validation as a second layer. Skipping both
means a revision is validated once at upload and never again, making the `w_cache` column the
trust boundary: anyone able to write that column with a matching hash executes unvalidated
code. A plain hash detects staleness, not tampering. If this is pursued, bind the artifact with
an HMAC over an application secret so the database alone is not sufficient to forge one, and
note that `WidgetSandbox` documents its own policy as deliberately sitting *in front of*
PHPSandbox because PHPSandbox 3.1 does not recognize newer syntax nodes.

## Extending the widget API

Every local service implements `WidgetSubscriber` and subscribes to `WidgetService`. Trusted
helpers may implement and subscribe as well; the output functions currently come from
`OutputHelper`. A subscriber contributes its relevant callable map through
`WidgetSubscriber::getSandboxFunctions()`; the default service implementation is empty for
services without a sandbox capability. Services call `WidgetService::getInstance()->subscribe()`
unconditionally during creation, while helpers are registered by application initialization.
While `WidgetService` is bootstrapping, `getInstance()` resolves to the initializing instance to
avoid circular service construction. The service merges all subscriber maps with its small
runtime core whenever the runtime is rebuilt. Reviewed native functions are registered
separately through `WidgetService`'s built-in allowlist.

Function names are case-insensitive, and collisions between subscribers, core functions, or
reviewed built-ins reject the runtime instead of replacing an implementation. Every callback
must validate its arguments and return only boundary-safe scalar, array, detached `stdClass`,
or `null` values. Do not expose a generic callback such as `call_user_func`, raw service
objects, arbitrary settings access, file access, or an HTTP client, because doing so would
bypass the sandbox's deny-by-default boundary.

Adding a hook requires both adding its lowercase name to `WidgetSandbox::SUPPORTED_HOOKS`
and dispatching it from the appropriate `WidgetService` event with boundary-safe arguments.
