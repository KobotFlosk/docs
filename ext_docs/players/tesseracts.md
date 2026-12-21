---
audience: end-user
summary: Find a previous arrival, decide who sees the landmark, and request a return trip from the browser or your KOR unit.
---

# Return to a destination with Tesseracts

A **tesseract** is a teleport. KOR keeps a travel history for your account, so a visit made with one profile can appear when you use another. The list shows arrivals recorded over the last six months when you teleported **and changed regions**. Walking over a region boundary or teleporting within the same region won't add an entry.

## Find the right visit

1. Touch the main surface of your HUD. Choose **Tesseracts** from the [dashboard](dashboard.md) navigation. Under **Travel history**, use **All regions** to choose a region or keep the full list.
2. Choose **Month**, **Week** or **Day**. Use the arrows to move through the calendar or **Today** to return to the current date. For a quick return, select **Latest visit** or look under **Recent visits** for the last 12 matches.
3. Select a calendar entry or a visit in the list. Check **Position** and **Visited** in the **Destination** window. You can close the window without traveling. Two visits to the same region may have different landing points.

**Previous region** finds the first earlier visit to a different region even when the calendar is filtered. For example, if you arrived at Harbor, then Plaza, then Plaza again, the latest visit is Plaza and the previous region is Harbor. The calendar records arrival times. The length of a block doesn't tell you how long you stayed.

## Choose what happens next

| Button | Result |
|---|---|
| **Copy link** | Copies the map link. You decide where to paste it. If the clipboard is unavailable, select the link manually. |
| **Share publicly** | Sends the landmark and visit date and time to local chat. Anyone nearby may see them. |
| **Tesseract** | Asks your viewer to teleport to this visit's location. Check the result in Second Life. |

If **Landmark** says **Unavailable**, the copy and share buttons are disabled. In a read-only browser session you can still copy an available link. Sharing and travel require a session that can send commands to the unit.

## Travel from Second Life

Touch the running controller and choose **Core → QT History** or type `!warp` with [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) enabled. Select the region and date, check the location, then choose **Tesseract**.

The standard energy request for a teleport to another region is 118.8 kJ while running. Local jumps cost less for shorter distances, up to the same maximum. A spring-powered unit uses its own calculation and can spend one sixth of its full winding on a region jump. Check [power and boot readiness](controllers-and-power.md) before taking several trips.

## If you stay where you are

- **Tesseract requested** confirms the request. Check that your [RLV viewer](rlv-and-relay.md) is active and your running unit has **Subsystem → QTT** on. In the browser, check **Dashboard → System Controls → QTT**. If the switch is off, turn it on while **Online** and return to **Tesseracts**. Other viewer restrictions or a parcel landing point can still affect travel.
- **ACS travel** describes a separate movement control from [connected equipment](integrity-and-acs.md). It doesn't report whether your viewer accepted a teleport.
- If the calendar is empty, switch back to **All regions**, check the month and choose **Retry** if loading failed. A same-region jump can draw power without creating a new entry.

KOR can also ask the viewer to accept teleport offers automatically from people with unexpired **Owner** trust on the active profile. Review [access and trust](access-and-follow.md) before granting that level.

[Player handbook](README.md) · [Movement and weather](environment.md)
