---
audience: developer
summary: Track the reviewed KOR revisions, guide ownership and the limits of local verification.
---

# Documentation coverage

The [player handbook](players/README.md) and [developer reference](developers/README.md) were reviewed for UI access and feature coverage against KOR PHP `85f59d3214a1468cd4db59f6f6cfc0987eff4000` on `develop`, installed NueKryL `26.12.19.1` and `kor-ui-nextjs` at `0cf31f9477c8a5f2a56ec16071bda9657fe9de92`.

The [feature index](README.md#find-a-control-or-implementation) pairs the two audiences. Check the [controller catalog](../src/classes/helpers/ControllerHelper.php), [plugin factory](../src/Application.php), [service directory](developers/services.md) and [command handlers](developers/command-line-tooling.md#locate-a-handler) when updating a guide. The [UI map](developers/dashboard.md#trace-a-control-from-the-ui) covers the seven primary routes and the profile page reached from the account menu.

## Original guides

The seven original guides remain in place for manual archiving. They retain older change logs and historical examples. Move those files to `docs/archive/` when ready. Keep the [documentation entry point](README.md) and this record at the top level. The links below point to current pages so the move does not change navigation.

| Original filename | Player handbook | Developer reference |
| --- | --- | --- |
| `controller-history.md` | [Using history](players/controller-history.md) | [Storage, API and rollout](developers/controller-history.md) |
| `database-cloning.md` | Operations only | [Clone and recovery](developers/database-cloning.md) |
| `deployment-notifications.md` | [Recognizing a deployment announcement](players/help-and-support.md) | [Announcements and release tags](developers/deployment-notifications.md) |
| `fluid_processing.md` | [Filling and filtering tanks](players/fluid-processing.md) | [Transfer order and persistence](developers/fluid-processing.md) |
| `light_bus.md` | [Checking a connection](players/light-bus.md) | [Light Bus protocol](developers/light-bus.md) |
| `thermal_system.md` | [Cooling](players/thermal-system.md) | [Thermal model and integration](developers/thermal-system.md) |
| `widgets.md` | [Using widgets](players/widgets.md) | [Authoring](developers/widgets.md), [API](developers/widget-api.md), [runtime](developers/widget-runtime.md) |

## System review

| Area | Authoritative pages and limits |
| --- | --- |
| Startup and HUD | [Architecture](developers/architecture.md), [dashboard](developers/dashboard.md), [controller models and power](developers/controllers-and-power.md). Check both fresh and restored sessions. Reading boot readiness and attempting a boot have different effects. |
| Identity and control | [Profiles](developers/account-and-profiles.md), [operator access](developers/access-and-follow.md), [RLV](developers/rlv-and-relay.md), [commands](developers/command-line-tooling.md) and [subsystems](developers/systems.md). Profile ownership, a trust tier, relay authorization and an active viewer restriction are separate decisions. |
| World and unit state | [Environment](developers/environment.md), [travel](developers/tesseracts.md), [damage and ACS](developers/integrity-and-acs.md). Keep the distinction between estimates, live state and saved reports. |
| External objects | [Devices and attachments](developers/devices-and-attachments.md) and [Kori](developers/kori.md). Several protocol handlers only parse requests. The presence of a class or verb alone does not establish interoperability. |
| Operating the service | [Operations](developers/operations.md) and [support](developers/help-and-support.md). The PHP release, browser release and in-world script updates are separate. Telegram registration is commented out in [AbstractKorState](../src/classes/states/AbstractKorState.php). |

## Verification

For documentation changes, follow the [guide maintenance checklist](README.md#maintaining-the-guides). If you move the database cloning guide, check the paths in the cloner's help text.

For PHP changes, run [the PHP suites](developers/architecture.md#run-local-checks) with `BASEPATH` set. The dashboard's UI tests live in `kor-ui-nextjs/tests/ui/`.

For the UI access review, all 62 dashboard tests passed. Checks covered page headers, local links and anchors, table structure and index entries. The HUD button layout comes from the touch mappings in PHP.

In the earlier review at PHP `a14423adf4b72aa1cb1455c735e20e94cbe35cb3` with NueKryL `26.12.15.1` and the same UI revision, 405 PHP unit tests, 101 integration checks, 19 end-to-end scenarios and 62 dashboard tests passed. PHPUnit reported 14 deprecations. The review also checked local links and anchors, parsed the page headers and rendered the deployment notice examples offline.

The review did not use a live Second Life viewer or accessories, execute PostgreSQL migrations or clones, publish the manual or deploy a service.
