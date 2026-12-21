---
audience: end-user
summary: Check chassis, power cell and air temperatures, explain a fan that keeps running, and troubleshoot weak cooling.
---

# Temperature and cooling

Touch the main surface of your HUD and choose **Diagnostics → Thermal**, or use **Dashboard → Thermal Monitor → Cooling**. Read **Chassis** under **Thermal profile**. KOR uses that temperature to decide when to run the fans. **Cooling system** shows fan speeds and thresholds. KOR sets the speeds automatically.

To switch HVAC on or off, touch the running controller in Second Life and choose **Manage → HVAC**. The button shows the current setting. Select it to change the setting and check the label again. If it stays **HVAC: off**, the feature may be disabled for the whole system. Return to **Diagnostics → Thermal** and use the circular arrow **Refresh diagnostics** to check for fresh readings. **Manage → Fluids** controls the reservoirs separately.

## Read the thermal profile

| Reading | How to use it |
|---|---|
| **Chassis** | A cold unit warms toward **40 °C**. After warm-up it can settle below that target at low power or climb above it while charging. |
| **Power cell** | This is the **Temperature** under **Power Source** in the in-world **Report**. The cell can heat up at a different rate from the chassis. If you see a spike here, check whether the unit is charging and compare both readings. |
| **Ambient** | This is the surrounding air. The in-world **Report** shows it as weather. Hot air makes it harder to shed heat, and wet weather reduces the cooling effect of fans and the radiator. |
| **Device sensors** | Look for individual devices that are running hot. Only devices that report a temperature appear here. |

In **Thermal profile**, choose **15m**, **30m** or **60m**. To inspect a reading and its UTC time, point at the chart or focus it and use the arrow keys. Each point averages a minute of available readings, so it can differ from the current number. A dash or gap means a reading is missing. A power cell can show a current temperature without a history line. Choose **View temperature history** for [saved readings from your controller](controller-history.md).

## Why the fan is still running

Check the state in **Cooling system**. RPM measures how fast the fan spins. CFM measures how much air it moves in cubic feet per minute.

| State | What happens |
|---|---|
| **idle** | Fans are off. The chassis still exchanges heat with the air. |
| **engaged** | The chassis crossed above 40 °C. KOR adjusts fan speed as the temperature changes. |
| **committed** | The chassis came back down to 40 °C or cooler. The fans keep running for at least 30 seconds and until the chassis reaches **37 °C or lower**. Going above 40 °C again starts another cooling cycle. |

For example, if **Committed until** has passed and the chassis reads 38 °C, the fans can still run. The time is in UTC. Both the timer and the **Release threshold** have to clear. Trust the diagnostic state if the overhead display still shows the fan's last speed.

## When the chassis keeps heating up

1. Check that Diagnostics says **Live**. If you see **Stale**, use **Retry** before comparing readings.
2. Open **Diagnostics → Power & boot → Power distribution**. Look for a large draw from a device or subsystem. Pause charging or turn off an optional load if you can, then check the next readings.
3. Open **Diagnostics → Fluids**. Check the coolant's **Matching**, **Foreign** and **Nominal rate** readings. Stored levels can still appear when fluid simulation is off. A full tank of mixed fluid can absorb less heat than pure coolant. If the temperature rose while walking or flying, check the lubricant level too. Moving with an empty tank adds heat.
4. With fluids on, open **Manage → Fluids → Reservoirs** in Second Life, choose the number for **Coolant**, then **Rate**. At 5 mL/s, up to 50 mL circulates in ten seconds. A higher rate can move more coolant, but it also affects [fluid transfers and losses](fluid-processing.md). Lubricant buffers temperature changes across the whole tank. Raising its rate won't speed up the coolant pump.

**Helix users** can type `!helix vent` with chat redirection on while the unit is online. With HVAC on and the chassis hotter than the air, venting brings the chassis halfway toward ambient before other temperature changes. Wait for the vents to close before using it again.

If you see **Cooling telemetry unavailable**, check HVAC and the connection. **No fans reported** means KOR returned a cooling status with no fans listed.

[Player handbook](README.md) · [Fluid reservoirs](fluid-processing.md) · [Controller history](controller-history.md)
