---
audience: developer
summary: Trace widget storage, profile selection, compilation, event delivery and the checks required when extending the runtime.
---

# Widget runtime

[WidgetService](../../src/classes/services/WidgetService.php) owns catalog commands, revision changes, event dispatch and session variables. [WidgetSandbox](../../src/classes/widgets/WidgetSandbox.php) validates and executes restricted PHP. Notecard authors implement [hook functions](widget-api.md#hooks). The older `AbstractWidget` and `BatteryStatusWidget` classes are separate from this API.

## Provision the schema

For a database with `kor_profiles` but without widget storage, review and apply the repository's PostgreSQL definitions in this order. Both scripts create tables and indexes. Check existing installations before running either script.

1. [kor_widgets.sql](../../ddl/kor_widgets.sql) defines revisions, the creator/notecard/status lookup and indexes on status and predecessor ID.
2. [kor_profile_widgets.sql](../../ddl/kor_profile_widgets.sql) defines profile installs, their foreign keys, the unique profile/revision pair, lookup by revision and ordered lookup by profile.

Preserve the `DC2Type:datetime_immutable` column comments during schema comparison. [ProfileWidgetModelImpl](../../src/classes/models/ProfileWidgetModelImpl.php) declares `#[UniqueConstraint]` at class level for Doctrine ORM 2.20's attribute driver. Keep this form when changing the mapping. The two DDL files allow targeted review without relying on a whole-application schema update.

| Data | Storage and identifiers | Owner |
|---|---|---|
| Revision identity | `kor_widgets.w_id` is the UUID accepted by commands. `w_creator` identifies the uploader, `w_notecard` stores the full card name, `w_name` holds the logical name and `w_status` controls eligibility. | [WidgetModelImpl](../../src/classes/models/WidgetModelImpl.php) |
| Revision contents | `w_script` holds the loaded source, `w_cache` the prepared artifact and `w_upgrade` the predecessor UUID. `w_meta` stores optional JSON metadata up to 65,536 bytes and 32 levels. | [WidgetRepositoryImpl](../../src/classes/repos/WidgetRepositoryImpl.php) |
| Install | `kor_profile_widgets.pw_id` is an independent UUID. `pw_profile_id` points to `kor_profiles.p_id`, `pw_widget_id` to `kor_widgets.w_id`. `pw_position` orders one profile's installs. Both tables have creation and update timestamps. | [ProfileWidgetRepositoryImpl](../../src/classes/repos/ProfileWidgetRepositoryImpl.php) |
| Variables | `WidgetService::$widgetVariables` is serialized with the session in the [configured session store](operations.md#follow-a-session-across-requests). Its keys are revision UUID and variable name. The static sandbox contains closures and stays out of the session. | [Session variable rules](widgets.md#keep-state-across-calls) |

## Trace a load or upgrade

1. `on_command()` handles `widget` actions itself. For `load`, `flushParams(false)` preserves the name's case. The resident comes from the Second Life owner header and the install belongs to the profile returned by `AccountHelper`.
2. `uploadWidget()` reads `widget.<name>` through [StorageHelper](../../src/classes/helpers/StorageHelper.php). [WidgetCatalog](../../src/classes/widgets/WidgetCatalog.php) checks text and size. A throwaway sandbox compiles with the same function map as the execution runtime. Compilation errors occur before persistence.
3. `fetchDraft()` chooses the most recently updated draft for the creator/card pair. If present, KOR replaces its source and cache. Otherwise `fetchLatestRevision()` orders by creation time, and KOR creates a fresh draft with that predecessor ID and a copy of its metadata.
4. After saving the new revision, `upgradeInstalls()` rewrites each install of the immediate predecessor in place. If a profile already references the replacement it deletes the superseded install. Finally `install()` ensures the uploading profile has the revision. An existing install retains its position. New installs use zero or the previous maximum plus one.
5. `setWidgetStatus()` changes only the revision's status. [WidgetStatusEnum](../../src/classes/enums/WidgetStatusEnum.php) allows creators to install any of their revisions, including disabled ones. Nobody can execute a disabled revision. Other residents can install and execute only published revisions.

**The move happens before publication.** Other residents' installs can point at a draft they cannot execute. Consult the [release procedure](widgets.md#ship-a-revision) before loading over a published notecard. `removeWidget()` deletes referencing installs before deleting that revision.

Each persist or delete helper calls `wrapInTransaction()` separately. If a write fails mid-upgrade, inspect both the revision and the affected installs before retrying. For example, a profile at the 32-install limit can fail to append a new ID after the draft has been saved.

## Determine what actually runs

`!widget list` reads the active profile's installs. `!widget users <id>` queries installs in the reverse direction. Both describe persistence. The `(not running)` suffix comes solely from status and creator eligibility. It cannot diagnose an offline unit, duplicate name, exhausted budget or failed source load.

`getActiveWidgets()` reads rows in ascending position, using creation time for ties. It skips ineligible revisions, names already selected and scripts that would exceed 262,144 accumulated source bytes. After an oversized script the scan can still select a smaller one. A later duplicate cannot take over if the selected script subsequently fails to load.

`WidgetCatalog::MAX_ACTIVE_WIDGETS` is declared as 16, but the selector and sandbox do not enforce that count. The service enforces 32 installs per profile and the aggregate source limit. Time, memory and call budgets can further limit execution.

## Follow an event

[AbstractKorState](../../src/classes/states/AbstractKorState.php) obtains the widget service before the base state broadcasts system initialization. During creation, `WidgetService::$initializingInstance` lets service providers subscribe without recursively constructing the service. `on_initialized()` also registers [OutputHelper](../../src/classes/helpers/OutputHelper.php).

The service subscribes to command, RLV, ACS, attachment, Eris, HERO, HVAC, Light Bus, power, stats and system events. [AbstractKorService](../../src/classes/services/AbstractKorService.php) provides the Kori interface subscription. `on_commence()` rebuilds the runtime, `on_finalize()` releases it, and `on_destroy()` dispatches only to an existing runtime before unsubscribing. [Offline transitions](widgets.md#choose-the-right-hook) gate every hook.

The runtime records the revision ID, status and cache by logical name. During load and dispatch, service and sandbox guards suppress nested widget events and prevent recursive lifecycle calls from tearing down active code. `WidgetSandbox::dispatch()` copies arguments for each handler and returns successful results keyed by name. `WidgetService` then applies the [per-hook return rules](widget-api.md#hook-results).

### Incoming messages

| Listener | What reaches the widget |
|---|---|
| [LightBusService](../../src/classes/services/LightBusService.php) | `light_bus_listen()` trims each message, calls `processLight()`, then publishes a nonempty [LightBusEvent](../../src/classes/types/LightBusEvent.php). The local shortcut calls `processLight()` directly. Device attribution consults the plugin service only when it already exists. |
| [AcsService](../../src/classes/services/AcsService.php) | `acs_listen()` and `interface_listen()` publish an [AcsEvent](../../src/classes/types/AcsEvent.php) after their own handling. Recognized records targeting another unit return early. The per-device listener resolves its type before processing the batch so a disconnect cannot erase that information mid-batch. |

Both event types extend `CommandEvent`. Each service subscriber receives a fresh, rewound clone. `shiftParams()` and `collectParams()` advance the cursor, while `flushParams()` reads the remainder. Light Bus tokenizes quoted arguments with `CommandHelper::parseParams()`. ACS splits and rejoins on commas. The publishers log dispatch exceptions so later messages in a batch can still be processed.

Widgets receive only the fields actually returned by `jsonSerialize()`, copied into [detached snapshots](widget-api.md#values-and-snapshots). In particular, the Light Bus PHP event has a command cursor but its widget payload omits `command`, `params` and `timestamp`.

## Inspect the compiled artifact

`WidgetSandbox::compile()` parses the source, checks syntax nodes and call names, marks the original statement lines and inserts resource checks. It renders PHP source into `w_cache`. The current layout contains the following fields.

| Field | Purpose |
|---|---|
| `version` | Matches `WidgetSandbox::CACHE_VERSION`, currently the string `"2"`. |
| `hash` | SHA-256 of `w_script` for stale-cache detection. |
| `hooks` and `hookLines` | Supported hook names and positive declaration line numbers. |
| `lines` | One original source line number or `null` for each prepared line. |
| `source` | Prepared PHP with placeholders for the runtime namespace and checkpoint function. |

`isCompilationUsable()` checks the version, source hash, required placeholder, hooks and line maps. On a miss, `load()` recompiles in memory. Upload persists the artifact. When changing the prepared format, bump `CACHE_VERSION` and account for stored revisions that may keep recompiling until their cache is refreshed.

`load()` substitutes randomized runtime identifiers. The namespace also incorporates revision identity. The compiler reserves `__KOR_WIDGET_NAMESPACE__`, `__kor_widget_checkpoint__` and `__KOR_WIDGET_SOURCE_LINE__`. PHPSandbox still validates and evaluates the materialized source on a cache hit. The source hash detects changes to the script and provides no authenticity guarantee for the artifact. Keep the secondary validation in place.

The saved artifact avoids repeating KOR's parser pass. PHPSandbox still parses the generated text, and evaluation produces request-local functions outside file-based opcache. An earlier CLI benchmark used a 914-byte script with four hooks over 40 iterations, excluding sandbox construction. It measured 58.4 ms to compile, 115.3 ms to load cold and 58.9 ms to load with a cache hit. Those measurements predate the draft line map. Rebenchmark before using them for capacity planning.

## Diagnose a failure

- **Upload rejection** happens before a new source is saved if parsing or the KOR syntax policy fails. Check the card against the [PHP subset](widgets.md#stay-within-the-php-subset).
- **Load or hook failure** normally skips one source or result. `reportWidgetError()` logs the throwable. Only drafts include the exception type, message and mapped source location in the owner warning. If no line can be resolved the warning says so.
- **Resource warnings** distinguish a single operation from a combined limit. The compiler inserts checkpoints at top level, on function entry and inside loops. The first checkpoint establishes the per-operation memory baseline. Combined memory growth starts at runtime construction and includes initialization costs. KOR checks again when the operation returns.
- **Time limits** reserve one second per operation against a five-second total. Checkpoints use a 0.9-second deadline to allow a recoverable error ahead of PHP's hard timer. The sandbox requires a working `set_time_limit()`. A hard PHP timeout or out-of-memory fatal still ends the request. The shutdown handler can only attempt to report it.

This sandbox executes in the KOR PHP process. Its allowlist and PHPSandbox enforce application rules. Operating-system isolation remains a [separate project](../../TODO.md).

## Extend and verify the contract

For a new hook, add its lowercase name to `WidgetSandbox::SUPPORTED_HOOKS`, connect the service event in `WidgetService` and convert arguments into detached values. Specify the aggregation rule for results and test ordering, failure handling and offline behavior.

For a host function, implement [WidgetSubscriber](../../src/interfaces/services/WidgetSubscriber.php) and contribute a named callable through `getSandboxFunctions()`. Keep each operation narrow, validate arguments before charging the appropriate call allowance, and return only detached values. [WidgetFunctionMap](../../src/classes/widgets/WidgetFunctionMap.php) rejects case-insensitive duplicates. The sandbox also checks collisions with hooks and approved built-ins. Keep the author-facing [API](widget-api.md) in sync.

Run the focused tests from the repository root. `BASEPATH` gives the framework logger a writable project log directory.

```sh
BASEPATH="$PWD" php vendor/bin/phpunit --configuration phpunit.xml.dist --filter 'Widget(Catalog|Service|Sandbox)Test'
```

[Catalog tests](../../tests/unit/WidgetCatalogTest.php) cover validation. [Service tests](../../tests/unit/WidgetServiceTest.php) cover revision permissions, persistence, subscriptions and dispatch. [Sandbox tests](../../tests/unit/WidgetSandboxTest.php) cover compilation, boundary values and resource limits. For lifecycle or storage changes also run `php tests/integration/run.php` for [bootstrap ordering](../../tests/integration/states/WidgetServiceBootstrapTest.php) and `php tests/e2e/run.php` for the [SQLite upgrade scenario](../../tests/e2e/cases/WidgetUploadStoresRevisionRowsAndProfileInstallsTest.php). Exercise PostgreSQL DDL separately.

[Developer reference](README.md) · [Widget authoring](widgets.md) · [Widget API](widget-api.md)
