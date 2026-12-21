---
audience: developer
summary: Choose the KOR player handbook or the technical reference for developers and operators.
---

# KOR documentation

**Playing a synthetic in Second Life?** Open the [player handbook](players/README.md) to start your unit, read the HUD and troubleshoot equipment.

**Building or operating KOR?** The [developer reference](developers/README.md) explains how PHP handles in-world events and browser requests, how to write widgets and how to operate the service. See the [coverage record](DOCS_STATE.md) for the source versions and scope of this review.

## Find a control or implementation

| Topic | Player handbook | Developer reference |
| --- | --- | --- |
| HUD and browser | [Navigation and shortcuts](players/dashboard.md) | [Routes and requests](developers/dashboard.md#trace-a-control-from-the-ui) |
| Controllers | [Models and power sources](players/controllers-and-power.md#which-power-source-do-i-need) | [Model selection](developers/controllers-and-power.md#model-and-source-selection) |
| Devices | [Equipment and menus](players/devices-and-attachments.md) | [Handles and classes](developers/devices-and-attachments.md#device-factory) |
| Services | [Where to check each service](players/services.md) | [Service directory](developers/services.md) |
| Commands | [Chat commands and menu equivalents](players/command-line-tooling.md) | [Dispatch and handlers](developers/command-line-tooling.md) |

## Publishing player help

Use `docs/players/README.md` as the landing page. Include only Markdown under `docs/players/` with `audience: end-user`. Preserve relative links and section anchors. Each guide has one title and a one-sentence `summary`. Developer references, old top-level guides and `docs/archive/` stay outside the player collection.

The in-world [Wiki button](../src/classes/prefabs/dialogs/ResourceDialog.php) opens the documentation home at `https://docs.kobot.io/`. Map that home to the handbook. Preserve the existing `/development/release-notes` route used by [deployment announcements](../deploy.commence.json).

## Maintaining the guides

Start player pages with a task or decision. Use the labels a player sees and give a way to check the result. Put implementation details, API contracts, deployment notes and test coverage in `docs/developers/` with `audience: developer`. Give a detailed rule one home per audience and link to it from related topics.

Check player behavior against KOR and the corresponding HUD or browser controls. Name the starting surface, the visible labels and the result. Say when a page only displays a value and give the in-world path or command that changes it. When adding a page, link it from its collection index. Keep local links in the handbook inside the player collection so it can be published independently.

Review each changed page's audience and summary, follow its links and check section anchors after changing a heading.
