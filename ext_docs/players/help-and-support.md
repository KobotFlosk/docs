---
audience: end-user
summary: Find in-world help, check update progress and collect useful details for a support request.
---

# Help and updates

Touch a running controller and choose **Resources**. **Wiki** opens the manual, **Discord** opens the community invitation and **Website** opens the main K.I.S.S. site. On the expanded HUD, the [third button in the upper row](dashboard.md#open-a-dialog-from-the-hud) also opens **Resources**.

## Find the problem first

| Symptom | First check |
| --- | --- |
| Unit stays offline | Open **Diagnostics → Power & boot → [Boot readiness](controllers-and-power.md#read-the-boot-checks)** and check the failed condition. |
| I see an unfamiliar service name | Look it up in [Services](services.md) for the relevant setting and reading. |
| Browser is blank, locked or showing an old reading | Check viewer media, then [reconnect the dashboard](dashboard.md). |
| A command appears in local chat | Stop entering commands and check [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat). |
| A device disappeared | Check [device discovery and calibration](light-bus.md). |
| A change happened while the browser was closed | Search **Diagnostics → Overview → [System event log](controller-history.md#find-a-message)**. Check **Diagnostics → History** for readings around that time. |
| A widget stopped after an update | Check the installed ID and [revision status](widgets.md). |

## Update a controller

If KOR says your controller requires an update, visit a satellite location. With chat redirection active, type `|update` or `!update`. A controller that appears current will tell you so. Use `!update force` only when you intend to repeat the update on a current unit.

**Searching for update satellite** means the search has started. Wait for the message listing the updated scripts before assuming it finished. If KOR asks you to reattach during installation, follow that prompt. A unit in installer mode cannot boot. Afterward, open the main menu and check the unit and its devices.

A **KOR Deploy** announcement is a service update. Its completion message can show a release number or a short revision. It does not confirm that an individual in-world controller has received new scripts.

## Ask for help

Find the model code and release in the controller’s startup message in owner chat. Touch the running controller and look under **Manufacturer** for the **Build** number. In the browser, check the bell for recent **Notifications** and **Dashboard → Last sync** to see when the readings last updated.

Include your model, the approximate time and time zone, the menu choice or command, what you expected and the exact notice you saw. Say whether the problem also appears in-world or only in the browser. For a graph, include the selected time range and the controller reading that changed.

Keep HUD launch links, private chat, location details and other residents' identifiers out of public reports. If you enabled a live traffic display, [switch it off](command-line-tooling.md) when the check is over.

[Player handbook](README.md)
