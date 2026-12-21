---
audience: end-user
summary: Match your controller to a power source, read boot checks, restore the auxiliary reserve or wind a Nexus key.
---

# Controllers, power and booting

Open the [dashboard](dashboard.md) from your HUD and look under **Power Core** for the source powering your unit and its remaining charge. For a quick in-world check, touch the HUD battery gauge. **Nearby residents can hear the reading.** For a private check, use **Diagnostics → Power & boot → Stored energy** in the browser.

## Which power source do I need?

Look for the **Kocore Industrial Sentient Systems** message in owner chat when the controller initializes. Match the model code and release there to the table. The browser's **Controller** page is for storage and nearby residents. Your worn controller determines the model.

| Controller and code | Power source | What to look for in Second Life |
|---|---|---|
| Echo (`echo`) | Internal plasma | The ring changes speed and glow as you move. Use **Power Core** for charge. |
| Generic (`generic`) | Internal plasma | Touch the controller for standard **Boot** or **Shutdown** controls. Startup and shutdown sounds depend on configuration. |
| Helix (`helix`) | Internal plasma | While online, use `!helix vent` with [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat). Check **Diagnostics → Thermal → Chassis** for the [cooling effect](thermal-system.md). |
| Prisma (`prisma`) | Internal plasma | The core glows more brightly at higher charge. |
| RK1 (`rk1`) | Internal plasma | The hologram indicates charge while running. Use the dashboard for a percentage. |
| WAU Flower (`wauf`) | Internal plasma | Use the standard controller menu. Look for **Plasma Power Cell** under **Power Core**. |
| KOR64 Floppy Drive (`fdm`) | Internal battery | The disk moves into place at startup. Drive sounds can continue as the unit runs. |
| KOR64 Cassette Tape (`ctm`) | Internal battery | Touch the physical buttons while running. **Stop** halts the servos, **Play** releases that halt and **Eject** shuts down. **Record**, **Rewind** and **Forward** only announce the press. |
| Trailblazer (`trailblazer`) | Internal battery on RC-2, external on earlier releases | Check the release first. For an external battery, connect it while offline and wait for [calibration](light-bus.md#check-an-external-battery). |
| Nexus (`nexus`) | Mechanical spring | Another resident can use [Turn Key](#the-nexus-key) to restore tension. |

Use an **ionization** charger for plasma and a **capacitive** charger for batteries. For an ACS charger, compare **Charger** and **Charging** under [ACS → Interface status](integrity-and-acs.md#check-a-charger-or-movement-restriction). Check for a rise in stored energy after the next update.

The **Standard Cell Battery** and **Plasma Cell** items belong to compatible equipment. Selecting one as an ordinary consumable won't recharge a unit. Check which source your controller actually reports. A device on the [Devices](devices-and-attachments.md) list may be connected while a different cell supplies the unit.

## Read the boot checks

Choose **Diagnostics → Power & boot → Boot readiness**. If you are already in **Diagnostics → Overview**, choose **Power details** on the readiness panel.

- **Ready** means the checks passed. Touch the offline controller and choose **Boot**, or choose **Dashboard → [System Controls](systems.md) → Boot System**. Look for **Online** in place of **Standby**.
- **Reserve required** means starting the unit will automatically draw from its auxiliary reserve. A normal boot needs **more than 5%** charge. At exactly 5%, the available reserve adds 10% of capacity, bringing the cell to 15%. A running unit shuts down below 5%.
- **Blocked** means at least one check failed. Let installation finish, check the power source, and restore [HERO integrity](integrity-and-acs.md) to at least 20% if enabled. For an internal cell, opening the offline menu can bring up the source. For an external cell, check the connection and calibration.
- **Cannot transfer** means the available reserve can't reach this cell. Check the source before booting. A failed transfer attempt can still spend the reserve. **Exhausted** means you need to recharge above **90%** and wait for a HUD update to restore it.

Looking at readiness leaves the reserve alone. If the browser says the HUD did not report its checks, use the controller menu and read the notice when you try to boot.

## Compare charge, capacity and draw

Select **Dashboard → Power Core → Power draw** for the largest consumers first. Choose **Power & boot diagnostics → Power distribution** to see both **Draw** and **Supply**. Some power use, such as movement, can affect the total without a separate row.

**Charge** is the energy left. **Capacity** is how much the cell can hold. **Net draw** is how quickly it is being used, in watts. A net supply adds energy. For example, 3,600 kJ remaining at a constant 500 W draw gives about two hours. Movement, connected equipment and [subsystems](systems.md) can change that estimate.

To change an internal cell's capacity, touch the running controller in Second Life and choose **Devices → Internal Power Cell → Adjust Power**. Even a **Plasma Power Cell** can appear here as **Internal Power Cell**. Choose a 1, 4 or 8 hour step and check **Capacity Time**. The adjustment uses the current draw, so wait for a steady positive draw first. Increasing capacity leaves the charge unchanged, so the percentage can drop.

On an ordinary limited plasma charge, the gain slows as the cell approaches 70%. A compatible ionization source uses a separate charging method.

## The Nexus key

A Nexus uses tension. On a running unit, touch the controller and choose **Devices → Spring Power**. Use **Remaining Time** there for a movement-based estimate. The browser estimates runtime from electrical draw. **Key Turns** can show many more turns than the number of times you need to select **Turn Key**. Sitting stretches the remaining time, while walking, running and flying shorten it. Teleporting across regions can cost another sixth of capacity.

### Wind the spring

1. With the key in place, have another resident touch the Nexus controller to open **Doll Unit**. The wearer gets the ordinary controller menu.
2. Choose **Turn Key** to add one sixth of the spring's capacity. Check the winding notice after each turn. The key can be wound while the unit is offline.
3. Stop when full. Turning a nearly full key can trigger an over-winding warning or a break that costs **two turns** of tension.

In the wearer's running controller menu, **Devices → Spring Power → Adjust Time** changes capacity in half-hour or one-hour steps. Winding adds tension to that capacity.

### Decide who holds the key

The wearer's running menu offers **Lock Key** or **Unlock Key**. Locking hides **Take Key** while the key is in place. In the visitor's **Doll Unit** menu, **Jam Key** stops movement and restricts vision and speech while the unit is running. Use **Unjam Key** there to release those effects.

Agree on control before letting another resident take the key. **Take Key** needs permission to rez the key in the region. While the key is out, the unit can be subject to teleport restrictions. Once the key attaches, the holder receives temporary access. The holder can touch the Nexus again to use the following controls. Other visitors lose the key menu during that time.

- **Access Unit** opens the unit menu. **Drag Doll** starts following the holder and halts independent movement. **Drop Doll** ends that follow.
- **RLV** opens viewer controls. See [RLV and relay](rlv-and-relay.md) and [access and follow](access-and-follow.md).
- **Insert Key** returns the key and ends temporary access. **Drop Key** places a separate key in the world for pickup. Use **Insert Key** for a direct return and check the return notice.

[Player handbook](README.md) · [Getting started](getting-started.md) · [Temperature and cooling](thermal-system.md)
