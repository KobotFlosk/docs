---
audience: end-user
summary: Read local weather, compare ambient and chassis temperatures, and find out why walking or flying uses power and lubricant.
---

# Weather and movement

Your unit can respond to weather reports from compatible objects nearby. While running, it also tracks movement. A change in location can affect cooling, lubricant and power at the same time.

## Check the air around the unit

- Touch the main surface of your HUD. In the [dashboard](dashboard.md), open **Diagnostics → Overview → Thermal profile** or **Diagnostics → Thermal**. **Ambient** is the surrounding air temperature, in °C. Look beside it for **wet** or **dry**. Compare this with **Chassis** and **Power cell**.
- On **Dashboard → Thermal Monitor**, compare the current **HVAC** and **Ambient** readings when available. To see how the air changed over time, choose **Diagnostics → Thermal → View temperature history**. The short chart in **Thermal profile** only plots chassis and cell temperatures.
- In Second Life, touch the running controller and choose **Report** for **Weather** in °C and °F. The unit whispers the report in local chat, including power and connected device information. Use the browser if you want to keep that private.

An empty condition or a reading of **dry, 0 °C** can mean KOR has no fresh weather report. It can also be a real reading. The visible sky in your viewer alone doesn't supply KOR weather. After changing regions, allow time for a fresh update.

## Check what happened on a trip

1. Open **Diagnostics → Overview → System event log**. Search for `flying` or `running` and expand a matching row to see **Recorded** in UTC. Flying, sitting and standing appear under **Transition**. Changes to always-run appear under **Movement**.
2. Go to **Diagnostics → History → Power draw** and find that time on the graph. Switch to **Reservoirs** to check lubricant and **Temperature** to compare chassis and air. The [history graphs](controller-history.md) combine several readings, so a short trip may fit in a single point.
3. For current levels, open **Diagnostics → Fluids → Lubricant**. For a list of loads drawing power now, open **Diagnostics → Power & boot → Power distribution**. Movement can change the total without appearing as its own row.

## Why the same trip feels different

| What changed | What to check |
|---|---|
| The air is hotter | Heat leaves the chassis more slowly when the air is nearly as warm as the unit. Check the air temperature before replacing coolant. |
| Conditions changed to wet | Wet air reduces the cooling effect of the fan and radiator even at the same fan speed. Check [cooling and fan status](thermal-system.md). |
| You walked or flew | Movement increases the unit's power use and can spend lubricant. Flight can cost more than walking. A spring-powered unit also unwinds faster in motion. |
| The lubricant tank ran low | With fluid simulation enabled, the part of your journey the tank couldn't cover adds heat. Check **Diagnostics → Fluids** and [refill the lubricant reservoir](fluid-processing.md#fill-a-reservoir). |
| You teleported | KOR handles jumps separately from ordinary movement. See [Tesseracts](tesseracts.md) for costs and which arrivals enter your history. |

At the usual movement rate, 100 m of reported travel needs 1 mL from the lubricant tank. If you start with 0.6 mL, it covers the first 60 m. Only the remaining 40 m add heat from the shortage. The level can also change while you stand still because the unit uses fluid for other purposes.

If movement is restricted even with power and lubricant available, check your [servo controls](systems.md) and [ACS Monitor](integrity-and-acs.md). A temporary interference signal can limit movement without emptying the tank.

[Player handbook](README.md) · [Power sources](controllers-and-power.md)
