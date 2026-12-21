---
audience: developer
summary: Distinguish controller eligibility, in-world script updates, vendor delivery and server releases.
---

# Controller updates and support

Start a support investigation with the controller model, release, script version, approximate UTC time and whether the symptom appears in Second Life, the browser or both. Use [the player checklist](../players/help-and-support.md) for a report that omits private data.

## Identify the delivery path

Compare **Dashboard → Last sync** with **Diagnostics → Overview → System event log**. Check whether the log is using [stored events or the current HUD session](controller-history.md). For an installer issue, read **Diagnostics → Power & boot → Boot readiness** before attempting a boot. For a missing documentation link, touch the running controller and choose **Resources → Wiki**. The updater runs in Second Life via `!update`.

| Symptom | Where to look |
| --- | --- |
| Controller rejected before startup | [Application::doInitialize()](../../src/Application.php) registers the version and vending callbacks. Check the object metadata and [controller catalog](../../src/classes/helpers/ControllerHelper.php). |
| Searching for an update satellite | [AbstractKorState](../../src/classes/states/AbstractKorState.php) handles `update` and `listen_discover_updater()`. Check whether discovery, transfer or completion was last observed. |
| Installer active during boot | [InstallerModule](../../src/classes/modules/InstallerModule.php) has a separate prepare, collect, install and finalize sequence. [OfflineState](../../src/classes/states/OfflineState.php) blocks normal boot while installation is active. |
| KOR Deploy message | Check the [server release pipeline](deployment-notifications.md) and [service health](operations.md). This message carries the PHP build's revision. |
| Missing manual or community link | [ResourceDialog](../../src/classes/prefabs/dialogs/ResourceDialog.php) presents Website, Discord and Wiki using the destinations in [Constants](../../src/interfaces/Constants.php). |

## Check controller eligibility

The version callback checks a valid controller UUID, release `BETA`, `RC-1` or `RC-2`, and a catalog name. It also checks the owner binding stored with the object. A missing or invalid controller ID invokes the latest-product vending path. The expired-version callback directs the wearer to a satellite and `|update`.

The vending callback selects a product name separately from class dispatch, with a staging suffix in test environments. The `generic` selection targets the BYOC unpacker and `nexus` targets the Nexus Key. Verify the [catalog test](../../tests/integration/controllers/ControllerCatalogTest.php) and the vending mapping for a new controller. For example, the catalog includes `wauf` while the vending match has no explicit branch for it.

## Follow the in-world updater

1. `update` checks the object's version against the latest version. `force` skips that comparison. Discovery starts a listener and requests a nearby satellite.
2. On the satellite reply, the state locates the model's storage prim, requests the updater object and starts it. The preparation message supplies the root script list. Compare this list with the action mappings if a newer peripheral stops responding. The list still includes `KOR.comms` while newer clients have separate input and output destinations.
3. On `done` the state releases the listener, records the generated date version and lists updated scripts to the owner. An initial discovery message alone does not establish completion.

The separate installer module prepares `KOR.comms` and `KOR.params`, can request reattachment and move the unit offline, then collects the selected scripts and finalizes the version. Its discovery call in the running-state command handler is commented out. Trace the path actually used by the affected product.

## Vendor records and support tools

[public/sl.updater.php](../../public/sl.updater.php) updates a vendor registration by key, URL and region inside a Doctrine transaction. It returns the key on success and HTTP 500 on exception. It does not perform a controller script update. The admin-only product command delegates delivery to the framework's vendor helper.

The [admin dialog](../../src/classes/prefabs/dialogs/AdminDialog.php) displays account and last reported controller information, including location. Its active control is **Refresh**. Keep these details within the support case. Confirm receipt in-world separately from a server-side delivery request.

[Developer reference](README.md)
