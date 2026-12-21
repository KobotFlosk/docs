---
audience: end-user
summary: Arrange the browser dashboard, find a control and tell a lost HUD connection from read-only access.
---

# Use the HUD dashboard

Touch the main surface of your Second Life HUD to open the browser. Look for **System Overview** and **Last sync**. Use the circular arrow **Refresh telemetry** for a new reading. If the page list is hidden, open **Navigation**. Select the **KOR** logo to return to the dashboard.

Touch the **controller itself** for the in-world menu. If it shows **Boot**, [start the unit](getting-started.md) to reach **Manage**, **Subsystem**, **Core** and **Devices**. The browser’s **Controller** page opens different tools.

[Page list](#find-a-control) · [Panel shortcuts](#open-details-from-a-dashboard-panel) · [Storage and Sensory](#find-a-notecard-or-nearby-resident) · [HUD buttons](#open-a-dialog-from-the-hud) · [Layout](#make-the-readings-you-need-easier-to-see) · [Connection help](#fix-the-window-or-connection)

## Find a control

| Where | What you can do |
| --- | --- |
| **Dashboard** | Boot, shut down or switch [subsystems](systems.md) under **System Controls**. Check [power and runtime](controllers-and-power.md) under **Power Core**. |
| **Devices** | Check [equipment](devices-and-attachments.md), save supported device fields or ask a [Light Bus accessory](light-bus.md) for details. |
| **Controller** | Look for a notecard in **Storage**. **Sensory** scans for nearby residents within 20 m and offers [Follow](access-and-follow.md). |
| **Diagnostics** | Read the event log under **Overview**, then choose **Thermal**, **Power & boot**, **Integrity**, **Fluids** or [History](controller-history.md). |
| **ACS** | Inspect [interference](integrity-and-acs.md) and filter the signal list. |
| **Tesseracts** | Check [travel history](tesseracts.md). |
| **Settings** | Choose [Operators](access-and-follow.md), [Personas](account-and-profiles.md) or [RLV](rlv-and-relay.md). |
| **Account menu** | Select your avatar beside the bell to open [Profile](account-and-profiles.md), toggle **Sound** or **Sign out**. The bell opens **Notifications**. |

For a name such as *PowerService* or *HvacService* in an in-world notice, look it up in the [service guide](services.md).

## Open details from a dashboard panel

| Select on the dashboard | What opens |
| --- | --- |
| **Power Core → Power draw** | A list of consumers in watts. Choose **Power & boot diagnostics** to see [boot readiness](controllers-and-power.md#read-the-boot-checks). |
| **Devices** → a device name | That device's card. **View all** opens the full list. |
| **Thermal Monitor → Cooling** | [Thermal diagnostics](thermal-system.md), including fan state and sensor readings. |
| **HERO Integrity → Impacts** | [Integrity and impact history](integrity-and-acs.md). |
| **Fluids → Details** | [Fluid readings](fluid-processing.md). To change a tank's settings, use **Manage → Fluids** on the running controller. |
| **Input Activity → View input history** | [Saved input totals](controller-history.md). For a single recent sample, move over the live chart or focus it and use the arrow keys. |

## Find a notecard or nearby resident

Open **Controller**. Choose **Refresh Storage** after adding a notecard or **Refresh Sensory** to scan for residents again. Each list offers **Search by name or ID** when it has more than five entries. If a refresh fails, the list can still show earlier results.

- **Storage** shows the full notecard name and ID. To load a [persona](account-and-profiles.md#choose-a-persona-or-speech-filter), open **Settings → Personas**. For a speech filter, use **Core → Filters** in-world. For a [widget](widgets.md), use chat.
- **Sensory** offers **Follow**. To grant access instead, use **Settings → Operators → Add nearby**. [Following and operator access](access-and-follow.md) work independently.

## Open a dialog from the HUD

When your running unit's HUD shows two rows of six buttons, count from the left within each row. These buttons open Second Life dialogs. Touch the main HUD surface away from the buttons and gauges for the browser.

| Position | Upper row | Lower row |
| --- | --- | --- |
| 1 | **Manage** for unit settings | **Subsystem** |
| 2 | **Core** for speech cards and QT History | **Devices** |
| 3 | **Resources** and a help display | **Follow** |
| 4 | **Subsystem** | **HERO** |
| 5 and 6 | **Subsystem** | No action |

Touch the help display to dismiss it. If the buttons are hidden, touch the running controller and choose **Devices → your HUD → Maximize**. If you see **Access denied**, check [who controls the profile](access-and-follow.md#assign-or-leave-a-master).

## Make the readings you need easier to see

1. Choose **Customize**. Drag panels or use the up and down arrows.
2. Pick **Auto** for panels that can share a row, **Full width** for a graph you want to inspect, or **Hidden** to take a panel off the dashboard. Leave at least one available panel visible.
3. Select **Save layout**. For the original arrangement choose **Reset**, then **Save layout**.

The layout stays in this browser when it can save local preferences. Hiding **Thermal Monitor** leaves cooling unchanged. If a panel is missing even from **Customize**, check **Diagnostics** for the corresponding readings. Some panels depend on which systems are reporting.

On **Input Activity**, choose the last 15, 30 or 60 **samples** and select a label to show or hide a line. For a time range such as the last hour, use **View input history**.

## Fix the window or connection

- **Window missing or off center** — Check that your viewer allows media. With [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) active, use `!show hud` once the unit is running and `!reset ui` to recenter the browser. While the window is open, `!hud menu` opens its media controls.
- **Session expired** — Reopen the dashboard from the HUD to start a new session. Keep the launch link private. Use **Sign out** to end the browser session.
- **Connection lost** — The dashboard can still show old values. Check the HUD, select **Retry** and wait for fresh readings before repeating an action.
- **Access check unavailable** — Use **Retry** to refresh your identity.
- **Access denied or read-only** — If another resident is the [Master of your profile](access-and-follow.md), the HUD can block a new launch. An open dashboard can switch to **Read-only access**.

[Getting started](getting-started.md) · [Help and updates](help-and-support.md) · [Player handbook](README.md)
