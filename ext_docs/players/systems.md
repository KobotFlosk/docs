---
audience: end-user
summary: Choose movement, vision, communication and travel settings, compare their power draw and customize unit speech.
---

# Control your subsystems

In the browser, open **Dashboard → System Controls**. Check for **Online**, then select the row for the subsystem you want to change. The switch takes effect without a save step. Wait for the watts beside it to refresh. If you see **Standby**, choose **Boot System** first. If the panel is missing, [restore it with Customize](dashboard.md#make-the-readings-you-need-easier-to-see).

In Second Life, touch the running controller and choose **Subsystem**. With [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) active, `!menu subsys` opens the same dialog. Use this menu for **Half** servo power or individual communication settings.

The switch shows your chosen setting. A temporary restriction can still affect the unit. Check **Diagnostics → Power & boot → Power distribution** for the current draw. Some effects depend on your [RLV viewer](rlv-and-relay.md).

| Control | What changes when you switch it off | Normal draw |
|---|---|---:|
| **Audio** | KOR asks the viewer to restrict outgoing local chat and IMs. | 38 W |
| **Comms** | The dashboard switches all four [communication settings](#communication-settings) together. | Up to 85 W |
| **Core** | The unit stops speaking through KOR's normal chat commands. The separate **Core** button on the main menu opens speech and travel settings. | 60 W |
| **Optics** | KOR limits vision, camera distance and name tags. | 30 W |
| **QTT** | KOR restricts teleporting by location, landmark, invitation and sit teleport. See [Tesseracts](tesseracts.md) for saved travel destinations. | 100 W |
| **Servos** | The dashboard switches between Halt and Full. Use **Subsystem → Servos** for all three levels. | 0–60 W |

## Choose a movement level

- **Full** uses 60 W before movement and allows ordinary movement.
- **Half** uses 30 W and restricts running, jumping and flying. Use this for a lower-power walking unit.
- **Halt** stops servo draw and restricts movement, distant touch, teleports and standing up. It can also restrict sitting.

For example, if you're walking on Half and want to fly again, choose **Subsystem → Servos → Full**. The browser can show the switch on for either Half or Full. If you still can't move, check [follow and operator controls](access-and-follow.md) and [ACS interference](integrity-and-acs.md).

## Communication settings

Choose **Subsystem → Unit Comm.** before changing just one function. Switching the whole **Comms** group off and back on enables all four settings.

| Button | What it controls | Draw |
|---|---|---:|
| **IMs Trns** | Sending IMs and local chat. Check Audio too if messages still won't send. | 15 W |
| **IMs Recv** | Receiver power. Switching this off does not block incoming IMs. | 10 W |
| **Radar** | Visibility of names, name tags and world hover text. | 30 W |
| **GPS** | Visibility of location, minimap and world map. | 30 W |

To keep maps and switch off names, leave **GPS** on and turn **Radar** off. This saves 30 W when all four functions were running. Check **Optics** if names remain hidden after turning Radar back on.

## Filters and personas

The main menu's **Core** opens **Mind Configuration**. Choose **Filters** to replace words in ordinary redirected speech or **Personas** to speak a saved line with a dot shortcut. See [Choose a persona or speech filter](account-and-profiles.md#choose-a-persona-or-speech-filter) for sample notecards and activation steps. A persona line skips ordinary word replacements. Both paths need a running unit and an enabled Core.

If speech stops unexpectedly, check **Core**, **Audio** and **IMs Trns** separately. Cortex interference can block unit speech, while sound interference can scramble ordinary words. To change the detachment restriction, touch the controller and choose **Manage → Bolts**. This button can be hidden when a [Master or Owner](access-and-follow.md) is assigned. Changing the Core switch leaves Bolts alone.

[Player handbook](README.md) · [Power and boot checks](controllers-and-power.md) · [Devices](devices-and-attachments.md)
