---
audience: end-user
summary: Boot a KOR unit in Second Life, check power and integrity, and reconnect the HUD dashboard.
---

# Getting started with KOR

Your **controller** runs your synthetic unit. The **HUD** is the display you wear to check its condition and open the browser dashboard. Start with both attached in Second Life.

## Start the unit

1. Touch the controller. If its menu says **Current Power State: Offline**, select **Boot**. If you already see **Devices**, **Manage** and **Shutdown**, the unit is running.
2. Touch the main surface of the HUD to open the [dashboard](dashboard.md). Avoid the battery and integrity gauges for a private check. They can announce readings to nearby residents. Look for **Online** in **System Controls**. If you see **Standby**, you can start the unit with **Boot System**.
3. Check **Dashboard → Power Core** for the source supplying your unit. Open [Devices](devices-and-attachments.md) to see all connected equipment. Go to **Diagnostics → Overview** for current readings and recent events.

In-world, **Shutdown** takes effect immediately. On the dashboard, select **Shut Down** and confirm. Closing the browser leaves the unit running.

## Choose where to make a change

- **In the browser**, use **Dashboard → System Controls** for [subsystem switches](systems.md), **Account menu → Profile** for your [name and colors](account-and-profiles.md), and **Settings → Operators** for [access](access-and-follow.md).
- **In Second Life**, touch the running controller and choose **Manage** for the [HERO, HVAC and Fluids settings](services.md). Use **Core** for speech cards and travel history.
- **Before trying a [chat shortcut](command-line-tooling.md)**, check **Settings → RLV → Viewer RLV → Chat redirection** in the browser. Wait for **KOR is routing chat and emotes**.

## If the unit won't boot

Open **Diagnostics → Power & boot** and read [Boot readiness](controllers-and-power.md#read-the-boot-checks) before trying again.

| Check | What to do |
| --- | --- |
| Installer active | Let [installation](help-and-support.md#update-a-controller) finish. |
| Integrity | With HERO enabled, [restore integrity](integrity-and-acs.md#get-back-online) to at least **20%**. |
| Power source missing | Check [which source your model needs](controllers-and-power.md). An external battery may still be [calibrating](light-bus.md). |
| Cell charge | A regular boot needs **more than 5%**. Recharge the cell or wind a spring-powered unit. |
| Auxiliary reserve | A low unit can draw **10% of capacity** during boot. If you see **Cannot transfer**, check that the cell is enabled first. A failed attempt can spend the reserve. Recharge above **90%** to restore it. |

## Recover the dashboard

If the window shows **Session expired**, reopen KOR from your HUD. For a lost connection or a denied launch, check [dashboard access](dashboard.md#fix-the-window-or-connection).

With [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) active, type `!show hud` once the unit is running or `!reset ui` to recenter the browser. If other residents can see your [commands](command-line-tooling.md), use the menus instead.

After boot, compare [chassis and air temperatures](thermal-system.md), then check [coolant and lubricant](fluid-processing.md). After a few HUD reports you can compare readings in [controller history](controller-history.md).

[Player handbook](README.md)
