---
audience: developer
summary: Trace a Second Life request through KOR, find the owner of a setting and choose a test suite.
---

# KOR architecture

KOR runs the logic for a synthetic character in Second Life. In-world scripts send events to PHP and execute the actions PHP returns. The browser reads the same active unit through the API. A browser refresh, a system ping and a controller boot enter different parts of the application.

## Follow one request

1. [public/sl.app.php](../../public/sl.app.php) passes the HTTP method, query parameters and raw body to `Application::handle()`. The NueKryL framework handles the request envelope and session lifecycle.
2. [Application::doConfigure()](../../src/Application.php) binds Doctrine models and repositories, configures PostgreSQL and sets the initial state to [OfflineState](../../src/classes/states/OfflineState.php). A restored session can already be running.
3. [AbstractKorState](../../src/classes/states/AbstractKorState.php) wires services and helpers to the API, command line and in-world events. Check `on_system_init()` for a new controller, `__unserialize()` for existing sessions and `on_state_entry()` for subscriptions that follow the current state. A read can reach a restored session without running initialization again.
4. The active state and subscribers process the event. For example, a redirected `!boot` reaches `OfflineState::doBoot()`. It checks installation, integrity and available power before transitioning to [RunningState](../../src/classes/states/RunningState.php). A dashboard POST to `interface-service` with `affect=state&action=boot` delegates to that same state. Reading the `boot` segment only calls `bootReadiness()`.
5. `Application::doInitialize()` maps action classes to in-world scripts. Dialogs target `KOR.dialogs` and RLV commands target `KOR.restrict`. Communication uses `KOR.comms` before version `26.6.20` and separate `KOR.input` and `KOR.output` destinations from that version onward. The secondary Light Bus listener has its own mapping. Check the client version when an action is present in a response but absent in-world.

## Check request latency

NueKryL’s `RequestProfile` runs by default when `ENVIRONMENT=test`. Set the PHP process environment variable `NKL_PROFILE_REQUESTS` to `1` to enable it elsewhere or `0` to disable it. NueKryL logs one summary at INFO after the session queue releases the request. In Logs Explorer, filter by

```text
log_id("KOR")
resource.labels.bucket_name="kor-php-test"
jsonPayload.message="Request profile"
```

Use `labels.request_id` to match the summary with `EXIT SUCCESS` and any `REQUEST WAITED` warning. The top-level `queries` counts SQL executions through the configured Doctrine connection, including writes. Compare `queue_wait_ms` with `session_lock_ms` to separate waiting for the session lock from work performed while holding it. If admission fails, check `phases.queue_admission.ms` because `queue_wait_ms` stays zero. `http_requests` and `http_ms` cover outbound attempts through NueKryL’s ClientHelper.

The `phases` map includes dispatch, session access and lifecycle timings. Each entry in `hooks` gives the phase, class, elapsed milliseconds and SQL count of a callback, including its subscribers. The `RunningState` stopping entry covers fluid processing. Timings overlap, so avoid adding hooks to their parent phase. The profiler omits SQL text, URLs and parameter values.

## Identify the owner of a value

| Scope | Examples and entry points |
| --- | --- |
| Account | The resident, active profile and account settings. [AccountHelper](../../src/classes/helpers/AccountHelper.php) resolves the account. |
| Profile | Appearance, trusts, fluid definitions, components and ordered [widget installs](widget-runtime.md). Start at [ProfileHelper](../../src/classes/helpers/ProfileHelper.php) and [ProfileSettingHelper](../../src/classes/helpers/ProfileSettingHelper.php). |
| Controller | Hardware identity, settings, reservoirs and auxiliary power. [ControllerHelper](../../src/classes/helpers/ControllerHelper.php) selects a class from object metadata and resolves the controller ID. `fetchController()` can create a row. Use a non-creating lookup for reports. |
| Session | State, service subscriptions and live readings. [History](controller-history.md) is stored separately by account and controller so reports survive a new session. |

During initialization KOR tracks the last and previous controller IDs per model. On first seeing a replacement ID, it can copy missing controller settings from the previous unit. This does not merge the two histories.

## Trace an integration

Find the [UI control and route](dashboard.md#trace-a-control-from-the-ui), then check the [service directory](services.md) for its subscriber and lifecycle. A class mentioned in an in-world initialization notice can participate in several UI requests.

- [InterfaceService](../../src/classes/services/InterfaceService.php) builds selected dashboard segments such as `running,power,boot,hero,hvac,fluids`. Check the individual service for each segment. `includeStoredFluids=1` takes the read-only [stored fluid path](fluid-processing.md).
- [AbstractBaseController](../../src/classes/controllers/AbstractBaseController.php) resolves the power source. Use `optionalPowerSource(create: false)` for a read that must leave the plugin list unchanged.
- The plugin factory in `Application::doInitialize()` maps device handles to implementations, falling back to `NaniteDevice`. [Light Bus](light-bus.md) handles peripheral messages. [Widget subscribers](widget-api.md) can observe selected events.
- [RunningState](../../src/classes/states/RunningState.php) processes fluid transfers during `on_stopping()`. [HvacService](../../src/classes/services/HvacService.php) coordinates [thermal exchange](thermal-system.md). These are elapsed-time updates. A chart point can aggregate multiple updates.

## Run local checks

Use PHP 8.5 with the extensions in [composer.json](../../composer.json), Composer access to the private NueKryL dependency, and development dependencies installed with `composer install`. Run from the repository root. Set `BASEPATH` to keep the framework's cache and log paths under the checkout.

```sh
export BASEPATH="$PWD"
php vendor/bin/phpunit --configuration phpunit.xml.dist
php tests/integration/run.php
php tests/e2e/run.php
```

`composer test` runs these suites in order. Use unit tests for calculations, integration tests for contracts between classes, and end-to-end cases for actions and restored state. The latter call the application in isolated subprocesses with SQLite. They do not validate PostgreSQL migrations, the browser or Second Life delivery. See the [test guide](../../tests/README.md) and [suite conventions](../../tests/AGENTS.md).

For a service environment, configure `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER` and `DATABASE_PASS` for PostgreSQL. The [DDL directory](../../ddl/) contains targeted additions for history and widgets. Start from a compatible KOR schema, for example a [test-to-local clone](database-cloning.md), before applying missing additions.

[Developer reference](README.md)
