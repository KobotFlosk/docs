---
audience: end-user
summary: Fill a reservoir, read the fluid gauges, and choose whether to keep, convert or separate a mixture.
---

# Managing coolant and lubricant

Coolant carries heat away from the chassis. Lubricant helps your unit move and slows temperature changes. Touch the main surface of your HUD and choose **Diagnostics → Fluids**. The [dashboard](dashboard.md) shortcut **Fluids → Details** opens the same read-only page when the panel is visible.

To change settings in Second Life, touch the running controller and choose **Manage → Fluids**.

If the menu says **Fluids are not enabled!**, check the browser notice. When simulation is off for your profile, select **Fluids: off** in-world to switch it on. When it's off on the server, the profile switch can't enable it. While simulation is off, the menu hides **Components**, **Reservoirs**, **Define** and **Refresh**. The browser can still show stored levels.

## Read a reservoir

The name of a reservoir tells you what belongs there. **Volume** includes everything in the tank. **Matching** is the amount of the intended fluid, and **Foreign** is the rest.

For example, a **Coolant** reservoir holding 625 mL in a 1,000 mL tank is 62.5% full. If **Foreign** reads 25 mL, you have **600 mL of coolant** and **375 mL of free space**. To identify the other 25 mL, choose **Manage → Fluids → Reservoirs** in-world, select the number for **Coolant**, then choose **Fluid(s)**. Select an entry to see its source and properties.

## Fill a reservoir

1. Under **Manage → Fluids → Components**, look for a **Retainer** with free space. Some profiles have a 10 mL retainer called **Consumer**. If you have no retainer, choose **Mount** to [add one](#add-a-component-or-change-the-rate).
2. With [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) active, type `!items` in Second Life. Choose **KOR Fluid Container → Consume** and select the retainer. Only what fits can transfer. Check the amount left in the item before using it again.
3. Choose **Refresh** in the Fluids menu to compare the retainer and reservoir levels as the unit runs. With both reservoirs installed, coolant goes to Coolant and lubricant goes to Lubricant. Organic and Unknown fluids can enter either tank.

In the browser, open **Diagnostics → Fluids → Fluid components** to check the retainer's **Volume** and **Free space**. Select the circular arrow **Refresh diagnostics** to compare with the new tank levels. **Fluid readings unavailable** means the HUD didn't supply levels. **No reservoirs found for this controller** can appear even when a retainer is listed.

If the matching reservoir is full, its fluid can stay in the retainer. **Nominal rate** is the transfer limit in milliliters per second. Actual transfers also depend on the available space, the mixture and how the reservoirs share the supply.

## Choose a filter

Use **Manage → Fluids → Reservoirs**, select the tank, then choose **Filter**. Each tank has its own setting.

| Choose | When you want to… | What to expect |
|---|---|---|
| **Ignoring** | Keep the mixture | Foreign fluid stays in the tank and takes up space. This is the default. |
| **Converts** | Keep the volume and get more of the intended fluid | Foreign fluid gradually becomes your profile's version of the intended fluid. |
| **Disposes** | Move foreign fluid out of the tank | A **Disposal** component collects it. Check that one is mounted and has free space. |

Two batches of coolant can have different colors, scents or flavors and still count as **Matching**. KOR gradually changes them to your profile's coolant under any filter. The same applies to lubricant. To customize those properties, choose **Manage → Fluids → Define**, select **Coolant** or **Lubricant**, pick a color, enter the scent and flavor, then review the details and confirm.

On the same tank menu as **Filter**, **Flush** permanently empties the whole reservoir, including matching fluid. Check the amount before confirming. If you want to keep the useful fluid, choose a filter instead.

## Add a component or change the rate

Choose **Manage → Fluids → Components → Mount**, pick **Retainer** for incoming fluid or **Disposal** for separated fluid, and enter the capacity, rate and label. Use **100 to 10,000 mL** for capacity, even if the prompt shows 10 as the lower limit. Start with a rate above 0.0001 and up to 10 mL/s. Review the details and confirm.

Under **Manage → Fluids**, open **Components** or **Reservoirs**, select the entry and choose **Rate**. Pick 1, 2, 5, 10, 15 or 20 mL/s. Check **Nominal rate** in **Diagnostics → Fluids** after the next update. For example, if a tank can send 2 mL/s and one disposal can take 1 mL/s, at most 10 mL moves in 10 seconds. With only 3 mL free in the disposal, at most 3 mL moves. **Remove** works only on an empty component.

## When levels change

Walking and flying draw from the lubricant reservoir. Running short can add heat. Both tanks also lose small amounts over time, and high arousal can increase loss from the lubricant tank. A higher reservoir rate can speed up those ongoing losses.

A full tank containing a mixture can absorb heat differently from a full tank of pure coolant. Compare **Diagnostics → History → Reservoirs** with your temperature trend, then check the current mixture under **Fluids**.

[Reading controller history](controller-history.md) · [Temperature and cooling](thermal-system.md) · [Player handbook](README.md)
