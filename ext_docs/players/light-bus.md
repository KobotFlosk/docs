---
audience: end-user
summary: Find connected devices, check a battery connection and watch the messages a peripheral sends to your unit.
---

# Connect and check devices

Light Bus is how your KOR unit talks to compatible equipment in Second Life. A battery can report its charge, a shield can report its state, and a device can ask for your profile colors. Each accessory decides which features it supports.

## Find a device

1. Wear or connect the accessory according to its instructions. Keep it near your unit. Watch for **connected device** followed by its name.
2. Touch the running controller and choose **Devices** or type `!menu devices`. Pick the device by its short name. On compatible Nanite devices, **Info** asks the accessory for details and **Access** requests its controls.
3. In the browser, select **Devices → Refresh**. Look for the name and [device readings](devices-and-attachments.md#open-a-device). On cards with **Device Info** and **Access Device**, try one of those actions and check Second Life for the response.

If the device is missing, type `!probe` in Second Life. Look for **Probing for devices...**, wait for a connection notice, then refresh the list. **Refresh** alone just reloads the readings. These commands use [KOR chat redirection](rlv-and-relay.md#check-the-viewer-and-chat).

If the accessory creator supplies an extra command, type `!device <command>` with the exact command name and any required arguments. The accessory must register the command after connecting. The browser card may only offer the common actions.

## Check an external battery

1. Check [which source your controller uses](controllers-and-power.md#which-power-source-do-i-need). If it needs an external battery, connect it with the unit offline.
2. **Waiting for battery calibration** means KOR has accepted the connection and still needs the battery's charge and capacity. Wait for the charge report.
3. In **Diagnostics → Power & boot**, compare **Stored energy** with **Boot readiness → Power source** and **Cell charge**. Check that you see the intended battery, a capacity and a charge reading before trying to boot. If the battery only appears in **Devices**, check for a different source under **Dashboard → Power Core**.
4. To disconnect, select **Shutdown** on the running controller. If using the browser, choose **Dashboard → System Controls → Shut Down** and confirm. Once offline, follow the accessory's disconnect instructions. KOR can refuse a battery removal request while the unit is running.

## Check whether messages are getting through

To check for incoming traffic, open **Dashboard → Input Activity**. Leave **LightBus** visible, choose **Last 15 samples** and point at the graph. Choose **View input history** for [Diagnostics → History → Input activity](controller-history.md). Both charts count received messages from all accessories. They leave out the conversation and the individual device names.

To check a specific accessory, try one action in Second Life while watching the conversation.

| Command | Use |
| --- | --- |
| `!watch lightbus` | Start showing received (**RX**) and sent (**TX**) messages in owner chat. |
| `!unwatch lightbus` | Stop the live messages as soon as you've repeated the action. |
| `!lightbus stats` | Announce the main listeners' message count in **nearby chat**. The charts count a different set of messages. |

For example, choose **Info** on a compatible device. A **TX** line containing `peek` means KOR sent the request. Look for the accessory's response in-world. An outgoing request alone can't tell you whether the accessory acted on it.

If KOR warns that an object was ignored for excessive requests, pause repeated actions and check which device was sending them. For help from a creator, give them the device name, time and action you tried. Remove private identifiers from any chat excerpt you share.

[Player handbook](README.md) · [Notecard widgets](widgets.md)
