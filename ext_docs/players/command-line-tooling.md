---
audience: end-user
summary: Run KOR commands in Second Life, find the corresponding controller and dashboard controls, and check who can see the result.
---

# Chat commands

To open the main menu, **touch the controller** in Second Life. To open the browser, **touch the main surface of your HUD**. Type the shortcuts below in Second Life local chat. The [dashboard](dashboard.md) has buttons for many of the same tasks.

[Power and menus](#open-a-menu-or-change-power) · [Speech](#speak-through-the-unit) · [Settings and release](#change-settings-or-release-a-control) · [Diagnostics and HUD](#check-or-recover-a-feature) · [Widgets](#manage-widgets)

## Try a command

1. In the browser, open **Settings → RLV → Chat redirection**. Turn it on and wait for **KOR is routing chat and emotes**.
2. Type `!menu` or `|menu` in local chat. Look for **Boot** on an offline unit or **Manage** and **Shutdown** on a running one.
3. If other people can see the command, stop and check [your viewer and redirection](rlv-and-relay.md#check-the-viewer-and-chat). Keep private details out of local chat.

**Without redirection**, the wearer can try `/4288069 menu` on KOR's default command channel. Replace `menu` with the command, leaving off the `!`, for example `/4288069 menu profiles`. The channel can vary by installation. Persona lines such as `.ready` need redirection.

Use one space between words. Replace `<id>` with the actual identifier and leave off the brackets. For example, to load the notecard `widget.Weather Monitor`, type `!widget load Weather Monitor` without quotation marks.

## Open a menu or change power

Start the unit before trying the individual `!menu …` shortcuts. If you only see **Boot**, or a shortcut returns you to the main menu, check the power state and spelling.

| Command | Controller menu or in-world result | Browser control or check |
| --- | --- | --- |
| `!boot` | Choose **Boot** while offline. | **Dashboard → System Controls → Boot System**. Check for **Online** or see [boot readiness](controllers-and-power.md#read-the-boot-checks). |
| `!boot quiet`, `!boot silent`, `!boot verbose` | Use Quiet or Silent for fewer notices during state changes, Verbose for more. A successful boot saves the preference. | The button uses the existing preference. |
| `!shutdown` | **Shutdown** takes effect immediately, as does the command. | **Dashboard → System Controls → Shut Down** asks for confirmation. Look for **Standby**. |
| `!menu profile` | **Manage** opens the current profile's settings. | **Account menu → Profile** changes identity and colors. |
| `!menu profiles` | Choose **Create** or a profile number → **Activate**. Look for **(Active)**. | [Switch profiles](account-and-profiles.md#create-or-switch-profiles) in-world, then reopen **Profile** to verify. |
| `!menu users` | **Manage → Users** | **Settings → Operators** lists [access grants](access-and-follow.md). |
| `!menu mind` | **Core → Personas** or **Filters** | **Settings → Personas** loads a speech card. Choose filters in-world. |
| `!menu subsys` | **Subsystem** includes [servo levels and individual communications](systems.md). | **Dashboard → System Controls** has one switch per subsystem. |
| `!menu devices` | **Devices** lists connected hardware. | **Devices → Refresh** reloads the list. |
| `!menu attach` | Choose **Attach** to add a [managed attachment](devices-and-attachments.md) or select a listed one to manage it. | Use the in-world dialog to change this list. |
| `!items` | Opens the item dialog. Choose a discovered item to see its actions. | Use the in-world dialog for items such as [fluid containers](fluid-processing.md#fill-a-reservoir). |
| `!warp` | **Core → QT History** opens a destination list. | **Tesseracts** lets you [review a visit and travel](tesseracts.md). |

## Speak through the unit

| Try | What nearby residents hear |
| --- | --- |
| `!say Ready for departure.` | The unit speaks at normal range. |
| `!w All clear.` or `!whisp All clear.` | The unit whispers. People close to you can still hear it. |
| `!s Stand clear!` or `!shout Stand clear!` | The unit shouts over a wider area. |
| `.ready` | The line assigned to `.ready` in the current [persona](account-and-profiles.md#choose-a-persona-or-speech-filter), if defined. |

If KOR won't speak, check **Dashboard → System Controls → Core** while online and look for [cortex interference](integrity-and-acs.md) under **ACS**. Use `!mute passive` or `!unmute passive` for the profile's passive sounds. **Account menu → Sound on** or **Sound off** toggles browser sounds separately.

**Hive is a broadcast.** On a running unit with Hive enabled, `!hive <message>` can reach people beyond nearby chat. Only the first 300 bytes of your message are sent. Keep it short and leave out private information.

## Change settings or release a control

| Command | What to expect |
| --- | --- |
| `!color secondary blue` | Change a slot immediately. Use `primary`, `secondary`, `tertiary` or `quaternary`. Double-check the slot name because an unrecognized one changes the primary color. `all` replaces all four. Check **Manage → Color** or **Account menu → Profile → Unit colors**. |
| `!mood Ready to explore` | Sets the controller's mood text. Keep it short. KOR stores the first 40 bytes. A running [overhead display](devices-and-attachments.md#customize-overhead-text) with `[mood]` shows it to people nearby. |
| `!freechat` or `!releasechat` | Stops redirecting local chat. Use **Settings → RLV → Chat redirection** to restore it, or try `/4288069 grabchat` on the default channel. |
| `!relay <safeword>` | Use the exact capitalization to [release relay restrictions](rlv-and-relay.md#release-relay-restrictions). In **Settings → RLV**, choose **Refresh** and check **Active restrictions**. |
| `!unfollow` | Sends a stop request. If a target is still listed, use **Follow → Unfollow** or **Controller → Sensory → Stop following**. |
| `!go-rogue` | The wearer can [end a Master assignment](access-and-follow.md#assign-or-leave-a-master) after confirmation. The former Master receives a message. Review **Settings → Operators** separately. |
| `!charger release` or `!charge release` | Ends the unit's ACS charger connection. Check the charger itself afterward. |

## Check or recover a feature

| Command | What to expect |
| --- | --- |
| `!id` | Shows the controller ID in owner chat. **Profile** shows your account serial separately. |
| `!status` | Like **Report** on the main menu, whispers weather, available power information and device names **nearby**. To check quietly, use **Diagnostics → Overview** and **Devices**. |
| `!show hud`, `!hide hud` | Show the HUD while running or hide it. `!hud show` and `!hud hide` also work. |
| `!reset ui`, `!hud menu` | Recenter the browser or open its media controls while it is showing. See [window and connection help](dashboard.md#fix-the-window-or-connection). |
| `!probe` | Ask [Light Bus devices](light-bus.md) to respond, then check **Devices → Refresh**. |
| `!device <command>` | Use the exact command name supplied by a connected accessory, followed by any arguments it requires. For built-in actions, open **Devices** and select the device's controls. |
| `!watch lightbus`, `!unwatch lightbus` | Start or stop live device messages in owner chat. You can shorten `lightbus` to `bus` or `light`. `!lightbus stats` announces the message count **in nearby chat**. |
| `!watch acs`, `!unwatch acs` | Start or stop ACS messages in owner chat. Open **ACS** to inspect signals without the chat traffic. |
| `!reservoir list`, `!component list`, `!component fluids` | List tanks, profile components or their contents in owner chat. Use **Manage → Fluids** for changes or **Diagnostics → Fluids** for readings. Adding `--output local` to either **list** command shares the report nearby. |
| `!helix vent` | On a running Helix, start an exhaust cycle. Wait for it to close before repeating. Check **Diagnostics → Thermal**. |
| `!update` | Search for an update satellite. Use `!update force` only to repeat an [update](help-and-support.md#update-a-controller) on a current unit. Wait for the script list. |

## Manage widgets

Use **Controller → Storage** to check the notecard name. Manage [widgets](widgets.md) through chat. Confirm the active profile before making changes.

| Command | Scope |
| --- | --- |
| `!widget list`, `!widget mine` | Installs on this profile, or your uploads across profiles. |
| `!widget install <id>`, `!widget uninstall <id>` | Start or stop using one revision on this profile. Verify with `!widget list`. |
| `!widget load <name>` | Load and install your draft. Before reloading, [check who uses the revision](widgets.md#share-or-pause-a-revision). |
| `!widget users <id>`, `!widget status <id> <status>` | Check installations, then choose `draft`, `review`, `publish` or `disable` for your revision. |
| `!widget remove <id>` | Deletes your revision **for everyone**, including all its installs. |

[Player handbook](README.md) · [Help and updates](help-and-support.md)
