---
audience: developer
summary: Locate the KOR service, framework subscriber or helper behind a browser action, in-world dialog or background update.
---

# Service directory

Start with the [UI routes](dashboard.md#trace-a-control-from-the-ui) for a browser request or the [command dispatcher](command-line-tooling.md) for chat. For an initialization notice, look up its class below. The [player service guide](../players/services.md) describes what the wearer can check.

## State and reporting

| PHP service | Responsibility | How to observe it |
| --- | --- | --- |
| [InterfaceService](../../src/classes/services/InterfaceService.php) | Dispatches `interface-service` reads and writes. On a ping it samples gateway, Light Bus, ACS and HERO counters and passes deltas to [HistoryHelper](../../src/classes/helpers/HistoryHelper.php). | **Dashboard → Input Activity** reads `inputs`. The header bell reads `notify`. Test the [segment contract](dashboard.md#inspect-a-read) separately from ping delivery. |
| [LoggingService](../../src/classes/services/LoggingService.php) | Prepends entries to a 100-entry session list and calls `HistoryHelper::record('log', …)`. | **Diagnostics → Overview** uses [stored events](controller-history.md) when available and falls back to session `logs` and HERO impacts. Check which source supplied the row. |
| [StatsService](../../src/classes/services/StatsService.php) | Provides widget access to integrity, temperature and arousal via [StatsHelper](../../src/classes/helpers/StatsHelper.php). `defineStat()` publishes `on_stat_change`. Other callers can write through the helper directly. | **Diagnostics → Integrity** and **Thermal** display the HERO and HVAC projections. There is no generic stat editor. Check the metric type and controller ID when comparing widget output with a display. |
| [SystemService](../../src/classes/services/SystemService.php) | Creates [subsystems](systems.md) on demand and forwards command, thermal, power and API callbacks. | **Dashboard → System Controls** posts a class key to `system-service`. The in-world **Subsystem** dialog calls individual policies. Boot and shutdown go to the active state via `interface-service`. |
| [WidgetService](../../src/classes/services/WidgetService.php) | Builds the [runtime](widget-runtime.md) from eligible installs, binds event sources and runs sandbox hooks. | Compare **Controller → Storage** with `!widget list` on the active profile. Only the latter lists installations. Check the [hook and function reference](widget-api.md) before exposing new behavior. |

## Simulation and signals

| PHP service | Responsibility | How to observe it |
| --- | --- | --- |
| [PowerService](../../src/classes/services/PowerService.php) | Integrates the preceding rate with elapsed time, combines queued adjustments and distributes power reports in `on_finalize()`. The [controller](controllers-and-power.md) selects the source. | **Dashboard → Power Core → Power draw** projects `power`. **Diagnostics → Power & boot** also reads `boot` from [OfflineState](../../src/classes/states/OfflineState.php). |
| [ErisService](../../src/classes/services/ErisService.php) | Listens for [weather](environment.md) and publishes `on_environment_changed` to subscribers including HVAC. | Compare `eris` in **Diagnostics → Thermal** with the in-world **Report**. Ambient and chassis temperatures have different sources. |
| [HvacService](../../src/classes/services/HvacService.php) | Coordinates [thermal exchange](thermal-system.md) and fan regulation. `isEnabled()` requires both server and controller settings. | **Manage → HVAC** toggles the controller setting. A disabled service returns null for `hvac`. Check **Diagnostics → Thermal** after a fresh read. |
| [HeroService](../../src/classes/services/HeroService.php) | Handles projectiles, damage, repairs and [integrity](integrity-and-acs.md). The controller setting defaults off. | **Manage → HERO** changes the setting. Check `hero` under **Diagnostics → Integrity** and the separate `boot` checks. |
| [AcsService](../../src/classes/services/AcsService.php) | Receives ACS and device messages, manages charging and travel signals, and publishes interference changes to the active state. | **ACS** calls `acs-service` directly. Compare its live state with [persisted signals](integrity-and-acs.md) and the affected subsystem. |

[Fluid processing](fluid-processing.md) spans helpers and the running state. **Manage → Fluids** calls [FluidsHelper](../../src/classes/helpers/FluidsHelper.php) for the server-gated profile setting. [RunningState::on_stopping()](../../src/classes/states/RunningState.php) processes transfers. Both Dashboard and Diagnostics request `includeStoredFluids=1`, so stored tanks alone cannot establish that processing ran.

## Equipment and object requests

| PHP service | Responsibility | How to observe it |
| --- | --- | --- |
| [LightBusService](../../src/classes/services/LightBusService.php) | Discovers peripherals, handles [Light Bus messages](light-bus.md) and relays unit events to accessories. | **Devices → Device Info** on a supported plugin requests an in-world reply. Check plugin registration and the peripheral response independently. |
| [AttachmentService](../../src/classes/services/AttachmentService.php) | Extends the framework attachment service. Selects managed objects from the active profile and handles attach and detach operations. | `!menu attach` opens [ManageAttachDialog](../../src/classes/prefabs/dialogs/ManageAttachDialog.php). Check the profile collection and the worn [attachment](devices-and-attachments.md) separately. |
| [KoriService](../../src/classes/services/KoriService.php) | Configures the framework object interface channel and preauthorization. Subscribers implement fetch, store and event handlers. | Exercise an [in-world request](kori.md) and inspect the reply. Kori permission dialogs are independent of **Settings → RLV → Permissions**. |

## Framework services

The installed NueKryL package supplies these services. Check its pinned version in [composer.lock](../../composer.lock) when tracing behavior beyond the KOR sources.

| Service | KOR integration |
| --- | --- |
| `ApiService` | Routes the class requested by the [browser proxy](dashboard.md). Helpers such as [HistoryHelper](../../src/classes/helpers/HistoryHelper.php), [TesseractHelper](../../src/classes/helpers/TesseractHelper.php) and [RlvRelayHelper](../../src/classes/helpers/RlvRelayHelper.php) can subscribe directly. |
| `CommandLineService` | Dispatches [commands](command-line-tooling.md) to state, service and helper subscribers. `RlvRedirectService` supplies redirected chat and emotes. |
| `PluginService` | Uses the [application factory](../../src/Application.php) to resolve [device handles](devices-and-attachments.md). The browser requests `plugin-service` directly on **Devices**. |
| `ItemService` | Uses the battery, plasma and fluid item classes registered by the application. `!items` opens its discovery dialog. |
| `RlvService` and `RlvRelayService` | Handle viewer detection and rule holders, and external object approvals respectively. Compare **Settings → RLV → Viewer RLV** with **RLV relay** using the [relay contract](rlv-and-relay.md). |
| `RlvOverlayService` | NueKryL prioritizes the boot logo and HERO damage effects. [AbstractKorState](../../src/classes/states/AbstractKorState.php) restores overlay settings from older KOR sessions. |

## Check registration and restoration

1. For a fresh session, trace [AbstractKorState](../../src/classes/states/AbstractKorState.php) through `on_initialized()` and `on_system_init()`. Also inspect each service’s `on_created()`. For example, ACS registers itself with the API there.
2. Check the direction of subscriptions. [AbstractKorService](../../src/classes/services/AbstractKorService.php) normally registers providers with the widget and Kori services. In the other direction, `WidgetService::EVENT_SERVICE_CLASSES` identifies event sources to which the widget service subscribes. An initialization message from `hasService()` reflects the controller's capability check. Inspect the feature's own enablement check as well.
3. For a state change, check `on_state_entry()` for the new state's subscriptions. For restored sessions, check `__unserialize()` for the overlay migration and missing relay and history API subscriptions. A read can skip normal initialization.
4. Reproduce on a fresh and a restored session. Compare the initiating control, returned value and next in-world event. Use the [PHP checks](architecture.md#run-local-checks) and the [dashboard checks](dashboard.md#trace-a-control-from-the-ui) for the layers involved.

[Architecture](architecture.md) · [Developer reference](README.md)
