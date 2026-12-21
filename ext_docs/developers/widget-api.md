---
audience: developer
summary: Look up widget hook signatures, event fields, return rules and the functions available to a notecard.
---

# Widget API

Declare only the hooks you use. KOR calls them in profile install order while the unit is outside `OfflineState`. For a complete notecard, see [Write a notecard widget](widgets.md). For the PHP implementation, see [Widget runtime](widget-runtime.md).

## Hooks

The signatures below show the argument order and typical return types. KOR ignores return values on `void` hooks. See [results](#hook-results) for how multiple widgets contribute to the same event.

### Lifecycle and commands

| Signature | When KOR calls it |
|---|---|
| `on_created(): void` | Widget service creation, after building its initial runtime. |
| `on_commence(): void` | Start of an execution, after rebuilding the runtime. |
| `on_starting(): void` | Start phase following commencement. |
| `on_system_init(): void` | The system receives initialization. |
| `on_system_ping(): void` | A system ping arrives. |
| `on_system_uuid(): void` | KOR receives the object's identity event. |
| `on_stopping(): void` | The execution enters its stopping phase. |
| `on_conclude(): void` | The execution concludes. |
| `on_finalize(): void` | The widget service finalizes, just before discarding its runtime. |
| `on_destroy(): void` | Widget service destruction, if a runtime already exists. |
| `on_state_leave(string $nextState): void` | Before changing state. Receives the destination's short class name. |
| `on_state_entry(string $pastState): void` | After changing state. Receives the previous state's short class name. |
| `on_state_change(string $nextState, string $pastState): void` | After the transition. [Offline transitions](widgets.md#choose-the-right-hook) suppress some hooks. |
| `on_system_state(bool $running): void` | The system service reports its running state, subject to the same offline rule. |
| `on_command(array $params): bool` | A command other than `widget` arrives. The array preserves word order and case, with the verb at index 0. |

### Power, weather, damage and stats

| Signature | Event |
|---|---|
| `on_report_power(): int` | Power service requests this widget's current rate. |
| `on_power_report(int $rate, float $time, float $charge): void` | Resolved system rate, elapsed seconds and net charge change for the interval. |
| `on_environment_changed(?string $condition, float $temperature): void` | Eris reports a weather change. The condition is `'dry'`, `'wet'` or `null`. Temperature is in °C. |
| `on_report_temperature(): array` | HVAC requests a thermal declaration. |
| `on_temperature_report(object $thermal): void` | HVAC sends a [body snapshot](#thermal-payload). |
| `on_projectile(object $projectile): void` | HERO reports a [collision](#projectile-payload). |
| `on_integrity(string $metric, int\|float $amount): void` | HERO reports a signed change in `metric.percent` or `metric.quantity`. |
| `on_service_enabled(string $service, bool $enabled): void` | HERO or HVAC changes availability. The service is the short class name. |
| `on_stat_change(string $stat, float $percent, float $before, float $change, float $amount): void` | Stat identifier, new fraction, previous fraction, difference and amount supplied to the setter. |

### Devices, ACS and RLV

| Signature | Event |
|---|---|
| `on_attachment(object $attachment): void` | An [attachment](#attachment-payload) connects. |
| `on_detachment(object $attachment): void` | An attachment disconnects. |
| `on_light_bus(object $event): void` | A [Light Bus message](#light-bus-payload) arrives on a monitored channel. |
| `on_acs(object $event): void` | An [ACS message](#acs-message-payload) arrives. |
| `on_interferences_commenced(array $types, float $intensity): void` | ACS begins one or more effects identified by [interference codes](#acs-interference). |
| `on_interferences_concluded(array $types): void` | Effects end for the supplied codes. |
| `on_interference(string $type, float $intensity): void` | ACS updates one effect. |
| `on_rlv_enabled(bool $enabled): void` | Viewer RLV availability changes. |
| `on_rlv_enforce_command(object $command): void` | KOR enforces an [RLV command](#rlv-command-payload). |
| `on_rlv_release_command(object $command): void` | KOR releases a command. |
| `on_rlv_handled_command(object $command): void` | KOR receives a response. The payload includes `message`. |

### Kori interface

The three interface hooks share an [event payload](#kori-interface-payload). Use `?array` as the return type if your handler needs to decline an unfamiliar segment by returning `null`.

| Signature | Event |
|---|---|
| `on_api_fetch(object $event): ?array` | Read a segment. |
| `on_api_store(object $event): ?array` | Write a segment. |
| `on_api_event(object $event): ?array` | Invoke an action. |

## Hook results

**Commands.** KOR offers the command to each loaded widget that implements `on_command`. A single strict `true` marks it handled. For any other verb, return `false`.

**Kori.** The last array returned by a widget wins, even if empty. If no widget returns an array, `WidgetService` falls back to the parent implementation. The outer Kori service can still combine the result with other subscribers' responses.

**Power.** Positive values represent consumption and negative values represent charging. KOR takes integer or float results, truncates floats toward zero, and clamps each contribution and the running total to ±1,000,000. Other result types are ignored. The previous rate determines elapsed use. The rate collected during finalization applies to the next interval.

**Temperature.** Return an array like the following to declare a mass of 2 kg at 50 °C with a specific heat of 100 J/(kg·°C).

```php
<?php

function on_report_temperature(): array
{
    return array('mass' => 2.0, 'temperature' => 50.0, 'specificHeat' => 100);
}
```

KOR accepts finite numbers for each field, with `0 < mass ≤ 10000` kg, `−273.15 ≤ temperature ≤ 10000` °C and `1 ≤ specificHeat ≤ 1000000`. It accepts `objectMass` as a fallback for `mass`. Specific heat defaults to 10. Invalid declarations are skipped independently.

The widget service weights temperature by heat capacity. Combining the example with 1 kg at 20 °C and the same specific heat gives 40 °C. During [HVAC finalization](thermal-system.md#component-integration) KOR calculates the subscriber aggregate for reporting. The body keeps its own thermal state. Neither declaring mass here nor editing the detached report object directly changes body temperature.

## Values and snapshots

Inputs and results crossing the widget boundary can be `null`, booleans, integers, finite floats, strings up to 65,536 bytes, arrays with integer or string keys, and plain `stdClass` objects. Containers can have up to 256 entries each and nest up to eight levels.

Use `object` for a snapshot parameter. Each widget receives a separate copy. Read `$attachment->label` as a property and `$command->command['behavior']` as an array element. Backed enums become their scalar values and unit enums become case names. Objects have no application methods. KOR drops cycles and substitutes `null` at the service's recursion cutoff.

### Attachment payload

Both attachment hooks receive these properties.

| Property | Type | Value |
|---|---|---|
| `type` | `string` | The attachment's service-specific type identifier. |
| `name` | `string` | The attachment's implementation name. |
| `label` | `string` | The attachment's display label. |
| `debug` | `bool` | Whether debug mode is enabled for the attachment. |

### Projectile payload

The two velocity fields are scalar magnitudes. `collideDamage` gives the default calculation. Special damage rules and shields can change the eventual integrity loss.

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
| `directionalPercent` | `int\|float` | From `-1` (same direction) to `1` (opposite). Zero indicates perpendicular motion or a stationary participant. |
| `collideVelocity` | `float` | Direction-adjusted collision velocity used by HERO. |
| `collideForce` | `float` | HERO's calculated collision-force value. |
| `collideDamage` | `int\|float` | Calculated default damage after the material factor and damage dampeners are applied. |
| `materialFactor` | `float` | Damage multiplier for the reported source material. |
| `materialName` | `string` | Material enum case name, such as `PRIM_MATERIAL_METAL` or `PRIM_MATERIAL_UNKNOWN`. |
| `timestamp` | `float` | Unix timestamp with fractional seconds from when KOR created the projectile event. |

### Light Bus payload

The [Light Bus](light-bus.md) listener publishes incoming messages after it has processed them. Outgoing messages, including `doLightBus()`, and the local `!lightbus` shortcut do not trigger this hook.

| Property | Type | Value |
|---|---|---|
| `message` | `string` | The whole message with leading and trailing whitespace trimmed. |
| `sourceUuid` | `string\|null` | Key of the object that sent it, or `null` when the listener could not attribute it. |
| `publicBus` | `bool` | `true` on the shared public bus. Other listeners, including the owner and battery channels, report `false`. |
| `channel` | `int` | The channel the message was heard on. |
| `deviceHandle` | `string\|null` | Handle of the attached device that sent it, or `null` when the sender is not a device this unit has attached. |

Compare the entire `message` or check the metadata. A widget receives no parsed verb or parameter list for this bus. Treat public messages from unknown objects as untrusted. A missing `deviceHandle` means KOR could not match the sender to an attached plugin.

### ACS message payload

ACS publishes received messages after processing. For recognized ACS protocols it filters records addressed to a different unit before dispatch. Unlike the Light Bus event, this snapshot includes the parsed verb and its argument.

| Property | Type | Value |
|---|---|---|
| `message` | `string` | The whole comma-separated record as received. |
| `sourceUuid` | `string\|null` | Key of the object that sent it, or `null` when the listener could not attribute it. |
| `interfaceBus` | `bool` | `true` for a per-device interface channel, `false` for the shared ACS channel. |
| `channel` | `int` | The channel the message was heard on. |
| `system` | `string` | Leading system identifier, such as `ACS`, `NS`, or `SXD`. |
| `command` | `string` | The verb, lowercased, without any addressing prefix or argument. |
| `argument` | `string\|null` | The value after the verb's colon, such as `5` in `chargeticks:5`, or `null` for an empty or absent argument. |
| `deviceType` | `string\|null` | `charger` or `scanner` for interface traffic, `null` on the shared channel. |
| `deviceHandle` | `string\|null` | Handle of the interface the message arrived on, or `null` on the shared channel. |

The interface handle identifies the listener. Treat shared-channel records as untrusted and check the originating object before responding.

### Thermal payload

`on_temperature_report` receives a snapshot of the body at the point the widget service receives the report.

| Property | Type | Value |
|---|---|---|
| `mass` | `float` | Combined object mass in kilograms. |
| `energyJoules` | `int` | Total thermal energy in joules. |
| `capacityJoules` | `int\|float` | Total heat capacity, `mass * specificHeat`, in joules per degree Celsius. |
| `specificHeat` | `float` | Heat capacity per kilogram in joules per kilogram-degree Celsius, or `0.0` when mass is zero. |
| `temperature` | `float` | Combined temperature in degrees Celsius. |

### RLV command payload

All three RLV command hooks use these fields. Only the handled-command response includes `message`.

| Expression | Type | Value |
|---|---|---|
| `$command->command` | `array` | The normalized command components described below. |
| `$command->command['type']` | `string` | The prefix is `@` for an RLV command or `!` for a meta command. |
| `$command->command['behavior']` | `string` | Lowercase RLV behavior name, such as `detach` or `camdistmax`. |
| `$command->command['option']` | `string\|null` | Lowercase value between `:` and `=`, or `null` when the command has no option. |
| `$command->command['param']` | `string\|null` | Lowercase value after `=`, such as `n`, `y`, `add`, `rem`, `force`, or a response channel. |
| `$command->enforcing` | `bool` | Whether the normalized command represents enforcement (`true`) or release (`false`). |
| `$command->message` | `string\|null` | Response data. This property exists only for `on_rlv_handled_command()`. |

### Kori interface payload

| Property | Type | Value |
|---|---|---|
| `segment` | `string` | Interface route/segment being fetched, stored, or invoked. |
| `params` | `array` | Caller-supplied data for that segment. A fetch named without parameters supplies an empty array. |
| `detail` | `array` | Identity details for the Second Life object that called the Kori interface. |

For a Second Life caller, inspect these keys in `$event->detail`.

| Key | Type | Value |
|---|---|---|
| `OBJECT_NAME` | `string` | Name of the calling Second Life object. |
| `OBJECT_CREATOR` | `string` | UUID of the calling object's creator. |
| `OBJECT_OWNER` | `string` | UUID of the calling object's owner. |

## Host functions

Call these functions by name without a prefix. Pass actual numeric and boolean values where required. A numeric string such as `'1'` fails the service's numeric checks.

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
| `doLightBus(string $message, bool $public = false, ?string $target = null): void` | Light Bus | Send one message on the private light bus, or on the public bus when `$public` is `true`. Supply `$target` to address a single object. |
| `isCharging(): bool` | ACS | Report whether an ACS charger is currently charging the unit. |
| `canTravel(): bool` | ACS | Report whether ACS currently permits the unit to travel. |
| `getInterference(string $type): float` | ACS | Return one interference type's intensity, or `0.0` when it is not active. |
| `getInterferences(): array` | ACS | List the interference types currently active. |
| `doInterference(array $types, float $intensity = 1.0, float $duration = 5.0): array` | ACS | Raise interference and return the types active afterward. |

The two permitted native functions use PHP's JSON conventions. Use default or literal flags because symbolic constants are unavailable.

| Function | Description |
|---|---|
| `json_encode(mixed $value, int $flags = 0, int $depth = 512): string\|false` | Encode a boundary-safe value as JSON. |
| `json_decode(string $json, ?bool $associative = null, int $depth = 512, int $flags = 0): mixed` | Decode JSON. Pass `true` for `$associative` to produce nested arrays instead of objects. |

### Shared call limits

All widgets share two allowances in each runtime.

- **Output** allows 20 calls to `doDebug`, `doNotice` and `doWarning` combined. Output goes to the owner unless `$public` is true. Messages truncate at 512 bytes. Empty messages still count. Silent mode can suppress output during state changes.
- **System changes** allow 20 calls across `adjustPower`, `setStat`, `adjustStat`, `doDamage`, `doRepair`, `doLightBus` and `doInterference`. A call over the limit fails the current operation. Reads and [session variables](widgets.md#keep-state-across-calls) use neither allowance.

### Power, weather and stats

- `adjustPower` accepts integer joules within ±1,000,000 and an efficiency between 0 and 1. It returns the requested joules. `PowerService::adjustCharge()` currently queues that full amount regardless of efficiency.
- `getWeather()` returns `condition`, `temperature` and `unit`. The unit is `celsius` by default or `fahrenheit` when the flag is true. `getTemperature()` uses the same flag.
- Stats accept `integrity`, `arousal` and `temperature`, or the event values `stat.integrity`, `stat.arousal` and `stat.temperature`. Metrics accept `percent` and `quantity`, with or without the `metric.` prefix.
- `setStat` takes values from 0 to 1 for percent and 0 to 1,000,000 for quantity. `adjustStat` accepts a signed delta up to the same magnitude and clamps the new value to that range. Both return the resulting stat in the requested metric.
- `doDamage` and `doRepair` take a nonnegative magnitude up to 1,000,000. HERO supplies the sign and applies the change when enabled.

### Light Bus messages

`doLightBus($message)` uses the unit's private nanite channel. Pass `true` as the second argument to use the public channel. To address a single object on the private channel, call `doLightBus($message, false, $target)` with a valid, nonzero object UUID. Omitting the target or passing `null` broadcasts on that channel.

KOR trims whitespace, rejects a blank message or one over 512 bytes, and sends literal percent signs unchanged. Broadcasts use a whisper. Targeted messages use region-say-to. A successful call queues a message without confirming delivery.

### ACS interference

Use the single-letter codes reported in hooks or their case-insensitive enum names.

| Code | Name |
|---|---|
| `M` | `MOTOR_CONTROL` |
| `C` | `CORTEX_OPERATION` |
| `S` | `SOUND_OUTPUT` |
| `N` | `SENSORY_FUNCTION` |
| `Y` | `MEMORY_ACCESS` |
| `P` | `POWER_SOURCE` |

`getInterference('M')` returns the same intensity as `getInterference('motor_control')`, or `0.0` when inactive. `doInterference` takes one to six entries, intensity 0–1 and duration 1–10 seconds. It validates the list, removes duplicate codes and consumes one system call. The returned list reflects active effects after any shield defense. Nested events skip widgets, so inspect the return value directly. Expired effects clear at the next ACS commencement.

[Developer reference](README.md) · [Authoring guide](widgets.md) · [Runtime](widget-runtime.md)
