---
audience: end-user
summary: Check integrity after a hit, recover from shutdown, and read ACS interference, movement and charger status.
---

# Damage, repair and ACS interference

If your unit suddenly stops moving, touch the main surface of your HUD and check two places in the [dashboard](dashboard.md). **Diagnostics → Integrity** shows whether the unit took damage. **ACS** shows short-lived interference and whether a connected charger has restricted travel. An interference signal can affect controls while your integrity stays full.

## Check a hit

1. Touch the running controller in Second Life and choose **Manage → HERO**. Read the **HERO: on** or **HERO: off** button. Press it only to change whether the unit tracks damage and accepts repairs.
2. Open **Dashboard → HERO Integrity → Impacts**. If the panel is missing, open **Diagnostics → Integrity** directly. **HERO is disabled** means tracking is off. Check your current percentage, available points and **Boot minimum**. If you see **Base points**, use the percentage to judge your condition.
3. Under **Impact history**, search for the source name, ID or region. Expand a row to see the recorded time in UTC, material, speed, force and estimated damage. Choose **Pause** to hold the list still and **Resume** to see new entries. Earlier hits can remain in [saved history](controller-history.md) after you switch HERO off.

**Estimated damage** is a starting calculation. A weak collision may do nothing, a compatible weapon may have its own damage rule, and a shield can absorb the hit. Compare your percentage before and after the impact. A shield-shaped meter shows your integrity even when you have no shield accessory.

For a private reading, use the browser. **Stats** in the in-world HERO menu and a touch on the active HUD integrity indicator announce your percentage in local chat. The unit can also issue public warnings as integrity crosses 75%, 50% or 25%. A cracked view can appear at very low integrity when viewer effects are available.

## Get back online

- At zero integrity the unit shuts down. With HERO enabled, you need **at least 20% integrity** to boot. A unit already running can stay on below 20%, so check the level before choosing to shut down.
- When a damaged unit goes offline below that minimum, give it time to repair. KOR schedules up to four checks about five seconds apart. Each check below 20% adds five percentage points. A **Repairing!** notice gives the reading just before that step.
- Starting from zero, the fourth step can bring you to 20% without another automatic boot attempt. Touch the controller and choose **Boot**, or open **Dashboard → System Controls → Boot System**. Check [Diagnostics → Power & boot](controllers-and-power.md) if you're still offline.
- To repair further, use compatible repair equipment or a [widget](widgets.md) that provides repair while running. Recheck **Integrity** after use. A charger replenishes energy separately from these repairs.

## Read the ACS Monitor

Open **ACS** in the browser navigation or choose **Diagnostics → ACS monitor**. Under **Interference**, read the intensity and remaining time for each channel. The monitor can show a signal but has no control to clear it.

| Channel | What you might notice |
|---|---|
| Motor | Limited servos can prevent running, jumping or flying. |
| Cortex | KOR may refuse to send speech through the unit. |
| Speaker | Speech passing through KOR may become garbled. |
| Sensory | A warning may call this **Input**. The unit restricts optics. |
| Memory | This signal can interrupt audio. |
| Power | Check the power reading separately. A signal alone doesn't tell you how much charge remains. |

**Clear** means the latest reading has no signal on that channel. **Expired** means the countdown ended and the unit may still need to process the change. Repeated signals can restart a countdown. **Stale** or **Unavailable** means you need a fresh reading. Select **Refresh ACS** or **Retry** before drawing conclusions.

If the signal has passed, open **ACS → Signal history**. Choose the affected channel from **All channels** and check its **Intensity** and **Expiry**. Select **All channels** again to restore the list. A single burst can appear on several rows. [Controller history](controller-history.md) explains the seven-day record and the temporary browser-tab fallback.

## Check a charger or movement restriction

Under **ACS → Interface status**, check **Charger** and **Charging** separately. A connected charger can be idle. KOR can stop a transfer if it expects to accept less than 2% of the requested amount. Check available capacity and [cell compatibility](controllers-and-power.md) before reconnecting. The **Scanner** indicator can stay disconnected even when a nearby scanner receives a reply.

**ACS travel** shows the last travel setting reported through ACS. If movement is blocked, finish charging and release the unit at the station. If the connection lingers, type `!charger release` with [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) enabled. Check the station and your [servo settings](systems.md) again. Other restrictions may still apply, and the ACS travel display can retain the previous value.

To check whether messages are arriving, type `!watch acs`, repeat the action once, then type `!unwatch acs`. Remove private details before sharing the output with a device creator.

[Player handbook](README.md) · [Connected devices](light-bus.md) · [Teleporting](tesseracts.md)
