---
audience: developer
summary: Match player commands to controller dialogs, dashboard actions and PHP handlers, then trace parsing, output and notecard loading.
---

# Command dispatch and notecards

Start with [the player command list](../players/command-line-tooling.md) to reproduce a report. Capture the input path, state and active profile. They determine both the parser and the available handlers.

## Trace a browser action

The [HUD dashboard](dashboard.md) calls feature APIs directly. Compare the state change or response from each path. A player can use these controls without typing a command.

| Browser entry point | Request from `kor-ui-nextjs/src` | In-world comparison |
| --- | --- | --- |
| **Dashboard → System Controls → Boot System** or **Shut Down** | `app/page.tsx` posts `interface-service` with `affect=state` and `action=boot` or `shutdown`. | Touch → **Boot** or **Shutdown**, or use `!boot` or `!shutdown`. Only the browser adds a shutdown confirmation. Check `running` and [boot readiness](controllers-and-power.md). |
| **Dashboard → System Controls** switches | The same page posts `system-service`, `service=<key>`, `action=toggle`. | `!menu subsys` → **Servos** offers Half in addition to Full and Halt. Check the [individual communication policies](systems.md) when comparing Comms. |
| **Account menu → Profile → Unit colors** | `app/profile/page.tsx` saves `profile` through `interface-service`, `affect=settings`. | **Manage → Color** or `!color secondary blue` updates the active profile. `!menu profiles` selects a different profile in-world. |
| **Controller → Sensory → Stop following** | `components/controller/sensory-panel.tsx` posts `interface-service`, `segments=follow`, `action=unfollow`. | **Follow → Unfollow** calls [FollowHelper](../../src/classes/helpers/FollowHelper.php) with a null target. `!unfollow` only pushes a null-key action. Check both actual motion and the next target reading. |
| **Settings → RLV → Chat redirection** | `utils/rlv-api.ts` posts `redirect` to `rlv-relay-helper` on current sessions. | `!freechat` and `!grabchat` reach the redirect service. Check enforcement as well as the saved switch. Use the owner channel to restore routing when redirected commands stop. |
| **Devices** → a device action | `components/dashboard/device-card.tsx` posts `plugin-service` with `by=handle`, the handle and action. | `!menu devices` opens the device selector. The separate `!device` path dispatches registered accessory commands by name. Verify the peripheral's response. |
| **Tesseracts** → a visit → **Tesseract** | `app/tesseracts/page.tsx` posts `tesseract-helper`, `action=tesseract`, `id=<trip>`. | `!warp` opens **Core → QT History**. Select a visit and request travel. Confirm the region or position changed. |

## Match the input path

| Source | Path |
| --- | --- |
| Redirected local chat | [AbstractKorState::on_rlv_redirect()](../../src/classes/states/AbstractKorState.php) strips a leading `!` or `\|`, splits on literal spaces and calls `CommandLineService::doCommand()`. A false result produces the invalid-command notice. A leading dot looks up a persona phrase. Other text takes the speech path. |
| Owner command listener | NueKryL's `CommandLineService` filters by wearer and uses `service.command-line.channel` (default `CHAN_LISTEN_INPUT = 4288069`). For `/4288069 menu profiles`, the listener parses `menu profiles` with `CommandHelper::parseParams()`. This parser groups quoted arguments and strips surrounding quotes. The service API parses `message` the same way. |
| Serial listener | Use the final segment of the [account serial](../../src/classes/helpers/AccountHelper.php) as the channel. `serial_listen()` checks self, profile owner or tier 3 trust. Other than its special `relay` branch it passes space-split words and the speaker key directly to the state's `executeCommand()`. Commands owned by services, such as `widget list`, do not run through this path. |
| Peripheral | [Light Bus](light-bus.md) parses its own verbs. Its `kor` branch can forward the remaining words to `doCommand()`. On the public bus the source must be a registered plugin. |
| Widget | [WidgetService](../../src/classes/services/WidgetService.php) handles `widget` management and offers other commands to [installed hooks](widget-api.md). |

The command service calls every top-level subscriber with a fresh command cursor and combines boolean results with OR. A true result means at least one handler claimed the command. A handler can return true after opening a dialog, reporting an error or doing nothing.

Within [SystemService](systems.md#command-dispatch), subsystems share a cursor. `shiftParams()` lowercases a token by default. Pass `false` for a case-sensitive identifier. `flushParams()` rejoins the remaining words with spaces, preserving case and leaving the cursor in place. `collectParams()` consumes options such as `--output local`. A token starting with a dash is treated as another option, which can prevent a negative number reaching an amount field.

On the redirected path, quotes around a multiword widget name remain in the name. Use `!widget load Weather Monitor` for the inventory card `widget.Weather Monitor`.

## Locate a handler

Examples below show the words **after** the redirect prefix. Brackets denote optional arguments. The [player tables](../players/command-line-tooling.md) give exact examples and visible results. Some entries here are maintenance or test handlers with persistent effects.

### State commands

| Handler | Commands and behavior |
| --- | --- |
| [OfflineState](../../src/classes/states/OfflineState.php) | `boot [quiet]`, `boot silent`, `boot verbose` run `doBoot()`. Explicit notice preferences persist on success. `detach` requests RLV detachment. `clear` releases RLV controls and falls through to detachment. |
| [RunningState](../../src/classes/states/RunningState.php) | `shutdown` transitions immediately. `menu` accepts `subsys`, `devices`, `profiles`, `profile`, `users`, `mind` and `attach`. Unknown menu arguments fall back to the common main menu, as do submenu requests while offline. |
| [HiveModule](../../src/classes/modules/HiveModule.php) via RunningState | `hive <message>` sends the first 300 bytes to `broadcast.url` when `broadcast.enabled` permits. The special `hive enabled` branch reads this setting without persisting a change. |
| [AbstractKorState](../../src/classes/states/AbstractKorState.php) dialogs and reporting | `menu`, `items`, `id`, `status`, `probe`, `update [force]`. The updater flag skips the version check. Look for a satellite response after discovery. The legacy `power <boolean>` handler requests a direct state transition and does not exercise the boot checks. |
| Common speech and preferences | `say`, `w` / `whisp`, `s` / `shout`, `mute passive`, `unmute passive`, `color <slot> <value>`, `mood <text>`, `set user` / `set account`, `load <card>`. Color slots are secondary (`b`, `s`), tertiary (`c`, `t`), quaternary (`d`, `q`), `all` or primary by default. Mood stores up to 40 bytes on the controller. Defined settings belong to the account. |
| Common access and routing | `go-rogue` opens a wearer confirmation when a profile owner is assigned. `unfollow` sends the stop action. `freechat` / `releasechat` and `grabchat` / `procurechat` forward off and on to NueKryL's redirect service. `delegate` and `authorize` re-enter state command handling with an agent context. |
| Maintenance and administration | `admin` and `vend-product` check the account's admin flag. `prsxyz` saves object parameters. `generate profile` produces profile detail. `debug-kor` / `debug-core`, `throw` and `state` are diagnostic or test paths. `setting prsxyz` returns true without saving. |

### Services, devices and controller models

| Subscriber | Commands and checks |
| --- | --- |
| NueKryL [RLV services](rlv-and-relay.md) | `relay <word>` compares the exact safeword. Check active restrictions even if the command returns true. `redirect <boolean>` and `enable-redirect <boolean>` refresh routing. |
| [HeadsUpDevice](../../src/classes/devices/HeadsUpDevice.php) | `show hud`, `hide hud`, `hud show`, `hud hide`, `hud menu`, `reset ui`, `hud reset ui`. Both reset forms also accept `interface`. The menu requires visible media. |
| [AbstractBaseDevice](../../src/classes/devices/AbstractBaseDevice.php) and [AttachmentService](../../src/classes/services/AttachmentService.php) | `device <name> [arguments]` matches each device's case-sensitive registration and sends to that object's key. `attach <identifier>` / `detach <identifier>` change the active profile's managed list. Avoid `detach` offline because the state handler also requests detachment. |
| [Controller base](../../src/classes/controllers/AbstractBaseController.php), [Helix](../../src/classes/controllers/HelixController.php) and [Nexus](../../src/classes/controllers/NexusController.php) | `<model> size` stores the prim size where the model delegates to the base. `helix vent` requires a running unit without a vent in progress. Nexus observes passive mute changes and returns false without delegating to the size handler. |
| [SystemService](systems.md#command-dispatch) | `audio`, `bolts`, `qtt` take boolean arguments. `servos` accepts `full`, `half` or `halt` and defaults to Halt. Test with the shared subsystem cursor and compare the in-world menu. |
| [LightBusService](../../src/classes/services/LightBusService.php) | `watch lightbus`, `unwatch lightbus`, `lightbus stats` also accept `bus` or `light`. Stats use public debug output. `lightbus <message>` processes and sends a message, with `public` / `pub` selecting the public bus. `spark` triggers an effect, while `zap` / `jolt` can spend charge. Bare `warp` opens history. A matching `head` expression can request travel directly. |
| [AcsService](../../src/classes/services/AcsService.php) and [HvacService](../../src/classes/services/HvacService.php) | `watch acs`, `unwatch acs`, `charge release` / `charger release`. Other charger verbs forward a token to a connected charger. `interference <codes> <intensity> <duration>` applies signals. `hvac set temp <°C>` writes the measured temperature and stat directly. |
| [WidgetService](../../src/classes/services/WidgetService.php) | `widget` owns `load`, `install`, `uninstall`, `list`, `mine`, `users`, `status` and `remove`. Check [catalog versus running hooks](widget-runtime.md) and the [command tests](../../tests/unit/WidgetServiceTest.php). |

### Fluid commands

Use **Manage → Fluids** for normal edits and **Diagnostics → Fluids** to compare readings. The following handlers operate directly on [stored fluid data](fluid-processing.md).

- [ReservoirHelper](../../src/classes/helpers/ReservoirHelper.php) and [ComponentHelper](../../src/classes/helpers/ComponentHelper.php) accept singular and plural nouns. `reservoir list` and `component list` default to owner chat. `--output local` switches either to nearby chat. `component fluids` lists contents.
- `reservoir fluids adjust <tank> <UUID-or-hash> --amount <mL>` targets a snapshot in a controller tank. The [UUID/hash scenario](../../tests/e2e/cases/ReservoirAdjustmentByUuidOrHashUpdatesOneFluidTest.php) checks unknown snapshots, both identifiers and capacity clamping. `component fluids adjust <name> <hash> --amount <mL>` targets a profile component by name.
- `component remove <name>` requires an empty component. The current `component insert` call passes name, capacity and rate in a different order from `createComponentOn()`. Use **Components → Mount** to reproduce normal creation.
- [FluidsHelper](../../src/classes/helpers/FluidsHelper.php) handles `fluids create`, `container`, `combine` and `export` for snapshots, items and exchange strings. The `list` branch falls through into `analyze`, which reads a local parameter array initialized in another branch. Use the reservoir or component list commands for reports.

## Follow speech output

For ordinary redirected speech and explicit say, whisper or shout, `processText()` expands [pronoun placeholders](../../src/classes/helpers/FuncHelper.php), applies the account filter and then sound interference. A valid regex key is used directly. Other filter keys are placed inside a case-insensitive word-boundary expression. Persona phrases use exact lookup and pronoun expansion before output.

`tryCommOutput()` checks cortex interference, Core status and the offline state. `doCommOutput()` attaches the persona's `talk` sound when set and adjusts charge by `-100 × strlen(message data)` after a send. Count bytes for multibyte text. `!status` and the **Report** button emit [rendered status](../../src/classes/helpers/RenderHelper.php) as a whisper. [OutputHelper](../../src/classes/helpers/OutputHelper.php) uses owner chat for notices by default, with an explicit public option. Check the final output class when reviewing visibility.

## Pick the correct notecard loader

| Intended content | Loader and scope |
| --- | --- |
| Configuration | `!load config` reads a single lowercased name through [StorageHelper::loadNotecard()](../../src/classes/helpers/StorageHelper.php) and replaces the controller's JSON under that name. It trims lines, ignores blanks and leading `#` comments and parses dotted or word keys with an optional equals sign. Later duplicate string keys win. |
| Persona or filter | Inventory callbacks parse pipe-separated pairs into account JSON. See [profiles](account-and-profiles.md). |
| Widget source | `loadRawNotecard()` joins lines with newlines and strips an initial UTF-8 BOM. The [widget runtime](widget-runtime.md) handles validation and revisions. |

[ConfigHelper](../../src/classes/helpers/ConfigHelper.php) reads the controller's `config` for `rlv.redirect` at initialization. [SettingsHelper::getConfig()](../../src/classes/helpers/SettingsHelper.php) searches controller, profile, then account for values such as `fluid.lubricant.movement.rate`. A load replaces the stored document. The empty `on_config_loaded()` hook does not reinitialize running services. A `Loaded` count reflects parsed keys.

## Server command-line tools

Run these from the PHP checkout in a shell. The in-world command parser never receives them.

| Task | Entry point and checks |
| --- | --- |
| Verify behavior | [Unit, integration and end-to-end suites](architecture.md#run-local-checks) cover different levels of dispatch. |
| Preview schema changes | Check the configured connection before [`php bin/doctrine ddl:sync --dump-sql`](operations.md#review-a-schema-change). |
| Prepare a local database | [`php bin/clone-database.php`](database-cloning.md) uses its own connection prompts. Verify the destination before confirming a restore. |
| Check deployment messages and release tags | [Preview notifications](deployment-notifications.md#preview-both-messages-locally) with `bin/render-deploy-notifications.php`. [Merge tagging](deployment-notifications.md#how-merge-tags-are-assigned) uses `bin/tag-merged-pr.php` and can create a remote tag. |

[Architecture](architecture.md) · [Developer reference](README.md)
