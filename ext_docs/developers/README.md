---
audience: developer
summary: Find KOR state transitions, integration contracts, simulation rules, widget references and operational procedures.
---

# Developer reference

Start with [Architecture](architecture.md) for request handling, state ownership and test commands. To check how a behavior is explained in-world, use the [player handbook](../players/README.md). The [coverage record](../DOCS_STATE.md) identifies the source versions and limits of the review.

## Look up a feature

| Starting point | Reference |
| --- | --- |
| Page, panel or dialog label | [UI route and request map](dashboard.md#trace-a-control-from-the-ui) and [player navigation](../players/dashboard.md) |
| Controller model or product key | [Controller classes, power sources and boot](controllers-and-power.md) |
| Device handle or accessory name | [Plugin factory, device actions and attachments](devices-and-attachments.md) |
| Service class or initialization message | [Service responsibilities, registration and restore](services.md) |
| Chat input or menu shortcut | [Command dispatch, handlers and UI equivalents](command-line-tooling.md) |

## Guides by area

| Area | References |
| --- | --- |
| Request handling and presentation | [Architecture](architecture.md), [HUD and dashboard sessions](dashboard.md), [command dispatch and notecards](command-line-tooling.md) |
| Identity and control | [Account and profiles](account-and-profiles.md), [operator access and following](access-and-follow.md), [RLV and relay](rlv-and-relay.md) |
| Hardware | [Controller models and power](controllers-and-power.md), [subsystems](systems.md), [devices and attachments](devices-and-attachments.md) |
| Simulation and travel | [Thermal regulation](thermal-system.md), [fluid storage and transfers](fluid-processing.md), [weather and movement](environment.md), [tesseracts](tesseracts.md) |
| Damage and diagnostics | [Integrity and ACS](integrity-and-acs.md), [controller history](controller-history.md) |
| In-world integration | [Light Bus protocol](light-bus.md), [Kori object interface](kori.md) |
| Notecard widgets | [Authoring](widgets.md), [hooks and functions](widget-api.md), [runtime and storage](widget-runtime.md) |
| Operations | [Runtime, sessions and monitoring](operations.md), [database cloning](database-cloning.md), [deployment notices and release tags](deployment-notifications.md), [controller updates and support](help-and-support.md) |
