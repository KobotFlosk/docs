---
audience: developer
summary: Write a widget notecard, test a private draft, and publish updates without surprising existing users.
---

# Write a notecard widget

A KOR widget is a Second Life notecard containing a restricted set of PHP functions. Pick the events you need from the [widget API](widget-api.md). KOR calls your functions in response to those events while the unit is online.

For the resident's commands, see [Use notecard widgets](../players/widgets.md). For service wiring, schema and compilation, see [Widget runtime](widget-runtime.md).

## Try a weather monitor

Create a notecard named `widget.Weather Monitor` in your KOR object's inventory. Use the following script to add a weather command and a wet-weather warning.

```php
<?php

function on_command(array $params): bool
{
    if (($params[0] ?? '') !== 'weathercheck') {
        return false;
    }

    $weather = getWeather();
    $count = fetchVariable('checks', 0) + 1;
    storeVariable('checks', $count);
    doNotice(getName() . ' #' . $count . '  '
        . $weather['temperature'] . ' ' . $weather['unit']);
    return true;
}

function on_environment_changed(?string $condition, float $temperature): void
{
    if ($condition === 'wet') {
        doWarning('Wet weather detected at ' . $temperature . ' C');
    }
}
```

In the browser, check **Account menu → Profile** for the active profile. Use **Controller → Storage → Refresh Storage** to verify the full card name and **Settings → RLV → Viewer RLV** to check chat routing. The browser lists inventory. The [widget commands](command-line-tooling.md) handle compilation and installation.

1. With KOR chat redirection active, type `!widget load Weather Monitor`. Use the exact name after `widget.`, without quotes. KOR validates the source, saves a draft and installs the revision on your current profile.
2. Type `!widget list` to confirm the ID. If offline, boot the unit.
3. Type `!weathercheck` twice. Expect two notices with increasing counts and the current ambient temperature. The command is case-sensitive in this script. Returning `false` for other commands keeps the widget from claiming them.
4. Edit the text in `doNotice`, save the card, and run `!widget load Weather Monitor` again. The draft keeps its ID. The next `!weathercheck` uses the new wording and continues the counter within the same session.

The weather hook fires on a change to the environment. It can fire repeatedly while conditions stay wet if the temperature changes. `getWeather()` reads the surroundings, while `getTemperature()` reads the unit.

## Ship a revision

KOR groups uploads by the uploading resident and the full inventory notecard name. Editing the card alone leaves the stored copy unchanged.

| Action | What happens to existing installs |
|---|---|
| Load while a draft exists | Replaces the draft's script and compiled copy in place. Its creation time, ID, install order and stored variables survive. |
| Load with no draft | Creates a fresh draft with a new ID. It inherits metadata from the latest revision and records that revision as its predecessor. Every profile installed on that predecessor moves to the new ID in the same position. |
| `!widget status <id> review` | Keeps installs in place. Only the creator can install or run the revision, and warnings omit draft diagnostics. |
| `!widget status <id> publish` | Makes this revision available to all residents and eligible to run on existing installs. |
| `!widget status <id> disable` | Retains the installs and prevents this revision from running for anyone. |
| `!widget remove <id>` | Deletes the revision and all of its installs. There is no automatic rollback to its predecessor. |

**An upgrade takes effect at upload.** If you load a successor to a published revision, other residents on that revision lose its behavior until you publish the new ID. Check `!widget users <id>` first. Test changes under a separate card name if availability matters, then load the release card and publish the ID returned by that upload. Use `!widget mine` to distinguish revisions.

## Choose the right hook

- Put behavior in top-level hook declarations. Setup statements outside hooks run on each source load, which can happen more than once. They are a poor place for a one-time charge or notification.
- KOR takes a snapshot of eligible installs for each fresh runtime. A catalog command cannot replace a hook already in progress. Hooks run in install order. Unimplemented hooks are skipped.
- If a widget action causes another event synchronously, the nested event skips widget dispatch. KOR does not replay it later. For example, read the value returned by `adjustStat()` instead of waiting for a nested `on_stat_change()`.
- Use `on_state_leave()` for a final action before shutdown. KOR switches state between leave and entry. On Running → Offline only `on_state_leave('OfflineState')` reaches the widget. On Offline → Running expect `on_state_entry('OfflineState')` followed by `on_state_change('RunningState', 'OfflineState')`.
- While offline, KOR skips every widget hook, including `on_created()`, command and API events. Widget power is zero and widgets contribute no heat capacity. Catalog commands remain available. Booting builds a fresh runtime as soon as a hook needs one.

## Keep state across calls

Local variables disappear after the function returns. `storeVariable()` saves a value under the current revision ID in the KOR session and returns that value. `fetchVariable()` takes an optional default. It uses the default only for an absent name and leaves storage unchanged.

For example, after `storeVariable('mode', null)`, `fetchVariable('mode', 'automatic')` returns `null`. The name still occupies a slot. There is no delete function. Writes take effect immediately, even if the hook later fails. Resetting the session clears the values. A new revision starts with its own empty store, even when it takes over the old revision's installs.

Names are case-sensitive. Start with an ASCII letter or underscore and continue with ASCII letters, digits or underscores. Store only the [values allowed across the widget boundary](widget-api.md#values-and-snapshots).

## Stay within the PHP subset

Use scalar literals, `null`, arrays, local variables, named property access on snapshots, arithmetic, comparisons, branches and loops. The opening `<?php` tag is optional. Omit the closing tag. The loader joins lines with `\n` and removes an initial UTF-8 byte-order mark. It preserves case, comments, blank lines and indentation.

Only declare top-level functions named in the [hook list](widget-api.md#hooks). Call the [host functions](widget-api.md#host-functions) directly with unqualified names. The only available native PHP functions are `json_encode()` and `json_decode()`. Even `count()` and `strlen()` are unavailable.

The compiler rejects unsupported syntax, including nested or helper functions, classes, methods, dynamic calls and properties, namespaces, closures, references, casts, constants, globals, static variables, exception handling and PHP output statements. Use `doNotice()` or `doDebug()` for output. There is no direct access to settings, requests, environment variables, files, processes, networking or databases.

## Check limits and diagnostics

| Resource | Allowance |
|---|---|
| Widget and inventory names | 1–255 UTF-8 bytes for the logical name, 262 with the prefix. No blank names or control characters. |
| Notecard source | 1–65,536 nonblank UTF-8 bytes per source, 262,144 bytes across selected scripts |
| Installs | 32 per profile, one selected script per exact logical name |
| Session variables | 64 names of 1–64 bytes per revision, 262,144 serialized bytes per revision, 1,048,576 serialized bytes per session |
| One source load or hook invocation | 1 second and 2 MiB of memory growth |
| All scripts in a runtime | 5 seconds and 8 MiB of memory growth |
| Calls shared by all scripts in a runtime | 20 output calls and 20 separate [system changes](widget-api.md#shared-call-limits) |

If an upload fails validation, fix the reported issue and reload. A runtime warning identifies the widget and phase. Draft warnings add the exception type, message and original card line when available. If the warning names a hook, check that its parameter types match the API. If it names a memory or time limit, check for a growing array or string and loops that lack a stopping condition.

An individual failure discards that operation's result. Other widgets can still run. A combined limit stops remaining widget work. KOR reserves a full second before starting each operation, so it can stop before five seconds have elapsed.

[Developer reference](README.md) · [Widget API](widget-api.md) · [Widget runtime](widget-runtime.md)
