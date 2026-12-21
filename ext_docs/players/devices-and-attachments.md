---
audience: end-user
summary: Adjust your HUD and overhead, use third-party devices and fluid containers, and choose which worn attachments your profile manages.
---

# Devices, items and attachments

Use **Devices** for connected equipment. For a [fluid container](#use-a-fluid-container), type `!items` in Second Life. To choose which [worn accessories](#managed-attachments) your profile manages, type `!menu attach`. Both commands open in-world dialogs and need [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat).

## Open a device

| Where you are | How to get there | What you can do |
|---|---|---|
| Second Life | Touch the running controller → **Devices** → the connected name. The shortcut is `!menu devices`. | Use the equipment's own settings, including the [accessory controls below](#other-equipment). |
| Browser dashboard | Under **Devices**, select a device name to jump to its card, or choose **View all**. | Compare charge or power draw at a glance. |
| Browser navigation | Open **Devices** directly. Choose **Refresh** or wait about 20 seconds for the next check. | Check power draw, temperature and charge where reported. Use the fields and buttons on each card. |

On supported [Light Bus](light-bus.md) devices, **Access Device** requests the accessory's controls and **Device Info** asks it for details. These appear as **Access** and **Info** in Second Life. After **Device command sent**, check for a response in-world.

If a card has readings only, check the in-world device menu. If every button is disabled, wait for any pending command and check for [read-only access](dashboard.md#fix-the-window-or-connection). If you see **Showing the last available readings**, refresh before trusting the values.

To disconnect an accessory, use **Remove** in-world or **Remove Device → Remove** on its browser card when available. Check its name first and refresh the list afterward. Shut down before disconnecting an [external battery](light-bus.md#check-an-external-battery).

## Review an object request

An object using Kori can ask for permission to interact with your unit. A request for **access to API** appears as a Second Life dialog. Check the object, its owner and the permissions it wants. Choose **Approve** or **Decline** within ten seconds. If you don't recognize the object, decline. Requests to restrict your viewer use the separate [RLV relay](rlv-and-relay.md).

## Adjust the HUD

While running, choose **Devices → your HUD → Minimize** or **Maximize** on the controller. In the browser, open **Devices**, find the **Heads-up display** card and select **Hide HUD** or **Show HUD**. If the HUD stays hidden, check that **Dashboard → System Controls** says **Online**.

Touch the main HUD surface to open the [dashboard](dashboard.md). The battery and integrity gauges announce charge and [HERO readings](integrity-and-acs.md) in local chat when available.

## Customize overhead text

Choose **Devices → your overhead → Title** in-world. In the browser, open **Devices**, edit the **title** field on the overhead card and choose **Save changes**. Look for **Changes saved**, then check the text above your unit. **Reset** discards unsaved edits. Both menus edit the title shown while running. The offline display has a separate title.

For example, try this three-line display.

```text
[designation] [label]
[power:level] [power:rate]
[temperature] [fluid:coolant]
```

| Show | Tags |
|---|---|
| Unit and profile | `[designation]`, `[serial]`, `[label]`, `[gender]`, `[mood]` |
| Follow target | `[following]` |
| Charge and draw | `[power:level]`, `[power:rate]` |
| Condition | `[stat:integrity]`, `[stat:arousal]`, `[shield]` |
| Cooling and reservoirs | `[temperature]`, `[hvac:fans]`, `[fluid:coolant]`, `[fluid:lubricant]` |

Choose **Devices → your overhead → Colors → ADD** in-world to add a color. Select an existing color to remove it. Keep the result within ten lines, including any manufacturer line. Nearby residents can read the display, so include only details you want to share.

The shield tag shows `None` without a device and `n/a` with one. Check [integrity and ACS](integrity-and-acs.md) for protection status. For a fan that appears to keep spinning, check [cooling diagnostics](thermal-system.md).

## Other equipment

Touch the running controller and open **Devices**. Select the accessory by its connected name. The options below depend on what you have attached.

| Device | What to try |
|---|---|
| Internal battery or plasma cell | Open **Internal Power Cell → Adjust Power** to [change capacity](controllers-and-power.md#compare-charge-capacity-and-draw). Plasma appears as **Plasma Power Cell** on the dashboard. |
| External or linked battery | Check its charge against **Dashboard → Power Core**. An earlier Trailblazer uses the linked battery first when both are present. See [battery calibration](light-bus.md#check-an-external-battery). |
| Spring Power | Choose **Adjust Time** to change capacity. To add tension, use the [Nexus key](controllers-and-power.md#the-nexus-key). |
| Kobot horns | **Connect** reveals **Solid**, **Coils** and **Wired**. **Charge** cycles through Rx, Tx and blank. Rx can keep adding charge after **Disconnect**. Cycle to blank before disconnecting to stop receiving. Tx currently sends no power. |
| Project Arousal 1/2 | Choose **Direction**. `KOR <= PA` requests reception, `KOR => PA` transmission and `KOR <=> PA` both. Check **Receive** and **Transmit** counts and the reading at each end. Going offline disconnects this device. |
| Synth Womb | **Show Eggs** and **Hide Eggs** change the display. **Lay Egg** attempts to rez a temporary object. Check local rez permissions. Read the separate Uterus retainer under [fluid processing](fluid-processing.md). |
| Shield | Use **Info** if offered. The shield accessory reports its own state. Check [Diagnostics → Integrity → Impact history](integrity-and-acs.md#check-a-hit) for damage. |
| Handle | Check that the handle appears here if sitting changes while [servos](systems.md) are halted. |
| Power switch | Check the connection here. To switch the unit on or off yourself, use **Dashboard → System Controls**. |
| Dock | Check the dock's **Power draw** on its browser card. Check **Stored energy** under **Diagnostics → Power & boot** to see whether charge is rising. |
| Other Light Bus accessories | Try **Info** or **Access** if offered. For extra commands, follow the accessory creator's instructions. |

## Use a fluid container

Type `!items` and choose **KOR Fluid Container**. Select **Consume**, then choose the receiving retainer from the numbered list. Check the transfer notice and the destination's [fluid readings](fluid-processing.md). If **Consume** is missing, check that the container is reachable and has fluid left. **Release** currently has no transfer action.

## Managed attachments

A [profile](account-and-profiles.md) can manage up to five attachments by default. Management only affects an accessory while you wear it.

1. With the unit running, type `!menu attach`. Choose **Attach** to browse the available catalog.
2. Pick a supported accessory and choose **Attach** again. If the second button is missing, check whether the profile already manages it or has reached its limit.
3. Wear the matching accessory. Reopen the menu and select its name. Choose **Test** to open its test dialog when loaded.
4. Choose **Detach** there to stop managing that accessory on this profile. Use your viewer to take it off.

If the catalog is empty, check which accessories your installation supports. Use the menu for this task. A bare `!detach` while offline can remove the controller itself.

[Player handbook](README.md) · [Chat commands](command-line-tooling.md) · [Help and support](help-and-support.md)
