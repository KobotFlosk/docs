---
audience: end-user
summary: Match service names in KOR notices to the readings, menus and commands you can use to check them.
---

# Find a KOR service

If KOR says it initialized **HvacService**, open **Diagnostics → Thermal** to check the cooling system. To change its setting, touch the running controller in Second Life and choose **Manage → HVAC**. An initialization notice tells you KOR started the service. Check the setting and the next reading to see whether the feature is active.

Use the **browser** column after opening the [HUD dashboard](dashboard.md). The **Second Life** column starts at the running controller’s main menu. For entries beginning with `!`, check [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) before typing in local chat.

## Power and condition

| Service or feature | Browser | Second Life |
| --- | --- | --- |
| **PowerService** tracks energy use and charge | **Dashboard → Power Core → Power draw** lists consumers. **Diagnostics → Power & boot** shows what could prevent a start. | **Devices** → your [power source](controllers-and-power.md) for model-specific controls. |
| **SystemService** controls [subsystems](systems.md) | **Dashboard → System Controls** switches whole groups while **Online**. | **Subsystem → Servos** offers Half power. **Subsystem → Unit Comm.** changes individual communication settings. |
| **HvacService** regulates [temperature](thermal-system.md) | **Diagnostics → Thermal → Cooling system** shows the fan state. | Open **Manage → HVAC** and select the HVAC button to change the controller setting. |
| **ErisService** receives [weather](environment.md) | **Diagnostics → Thermal → Ambient** shows the air temperature. | **Report** whispers the weather nearby. Compatible objects supply weather automatically. |
| **Fluids** handles [coolant and lubricant](fluid-processing.md) | **Diagnostics → Fluids** can show stored levels even with processing off. | **Manage → Fluids** shows the profile setting. Enable it to open **Components** and **Reservoirs**. |
| **HeroService** handles [damage and repair](integrity-and-acs.md) | **Diagnostics → Integrity** shows integrity and impacts. | Open **Manage → HERO** and select the HERO button to change the setting. **Stats** shares readings in local chat. |
| **AcsService** handles external signals | **ACS** or **Diagnostics → ACS monitor** shows [interference and connections](integrity-and-acs.md). | Check the sending object if a signal persists. Filtering the list only changes what you see. |
| **StatsService** tracks unit values | Check [integrity](integrity-and-acs.md) and [temperature](thermal-system.md) on their own pages. There is no general stats editor. | A compatible [overhead display](devices-and-attachments.md#customize-overhead-text) can show values such as `[stat:arousal]` to people nearby. |

## Equipment and access

| Service or feature | Where to look |
| --- | --- |
| **LightBusService** and **PluginService** | Open **Devices** in the browser to see connected equipment. For a supported accessory, choose **Device Info** and watch for an in-world reply. Check [Light Bus](light-bus.md) if it is missing. |
| **AttachmentService** | Use `!menu attach` to see which [worn accessories](devices-and-attachments.md#managed-attachments) the current profile manages. |
| **ItemService** | Use `!items` to choose a discovered [container](devices-and-attachments.md#use-a-fluid-container). |
| **KoriService** | Review the object, owner and requested permissions in the [in-world prompt](devices-and-attachments.md#review-an-object-request). Kori approvals are separate from relay permissions. |
| **RlvService** and **RlvRedirectService** | Open **Settings → RLV → Viewer RLV**. Look for **Detected** and check **Chat redirection** before using [commands](command-line-tooling.md). |
| **RlvOverlayService** | A cracked display can come from [HERO](integrity-and-acs.md). Check **Diagnostics → Integrity** for damage. |
| **RlvRelayService** | **Settings → RLV → Permissions** shows decisions about objects. Use **Active restrictions** for current effects and **History** for [recent requests](rlv-and-relay.md). For people, go to [Settings → Operators](access-and-follow.md). |
| **WidgetService** | **Controller → Storage** lists notecards. Use `!widget list` to check the [widget revisions](widgets.md) installed on the active profile. |

## Messages and activity

- **CommandLineService** receives [typed commands](command-line-tooling.md#try-a-command). Try `!menu` once chat is routed and check for the controller menu.
- **ApiService** handles requests from the browser. If the whole page stops updating, check the HUD connection and [reopen the dashboard](dashboard.md#fix-the-window-or-connection).
- **InterfaceService** supplies dashboard readings. Check **Dashboard → Last sync**, then choose **Refresh telemetry**. **Input Activity** counts incoming activity. A quiet line alone does not tell you whether a service is enabled.
- **LoggingService** records events. Open **Diagnostics → Overview** to search the event log. For graphs of earlier readings, open [Diagnostics → History](controller-history.md). The bell in the header shows recent notifications.

If a dashboard panel is missing, check [Customize](dashboard.md#make-the-readings-you-need-easier-to-see) first. If several controls are locked, check the [connection and access messages](dashboard.md#fix-the-window-or-connection) before changing service settings.

[Player handbook](README.md) · [Glossary](glossary.md) · [Help and updates](help-and-support.md)
