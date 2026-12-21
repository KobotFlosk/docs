---
audience: end-user
summary: Compare controller readings over time and look up impacts, system messages and interference signals.
---

# Read your controller history

Touch the main surface of your HUD to open the [dashboard](dashboard.md). Choose **Diagnostics → History** for graphs or **Diagnostics → Overview** for messages.

Your HUD keeps reporting while the dashboard is closed. History follows the **controller** you have attached. If you switch units, the graphs and event lists change with them. Reopen the original unit to see its recent activity.

## Find the right record

| What happened? | Where to look |
| --- | --- |
| My unit ran hot or lost charge | **Diagnostics → History** shows changes over time. For current readings use **Thermal** or **Power & boot**. |
| I missed a system message | **Diagnostics → Overview → System event log** combines messages and impacts. Search by text, region or ID. |
| Something hit my unit | **Diagnostics → Integrity → Impact history** shows collisions on their own. Compare the time with your integrity graph. An impact can register without causing damage. |
| I felt interference | Open **ACS → Signal history** and filter by channel. The list records signals that reached your unit. A repeated signal can renew just one channel. |

Saved reports cover up to seven days. The lists hold up to 100 messages, 100 impacts and 60 signal events, so older entries can drop out sooner during a busy session.

## Find a message

Under **Diagnostics → Overview → System event log**, choose **Pause** to hold the list still while new events arrive. Search for a word or ID. Use **All categories** and **All severities** to narrow the results. Impact rows have the severity **Unrated**.

Expand a row to see **Recorded** in UTC and the **Event ID** for a system message or **Source ID** for an impact. If no rows match, choose **Clear filters**. Choose **Resume** to see the latest events.

## Compare two readings

Suppose you returned from a trip with less charge than expected.

1. Open **Diagnostics → History** and choose **1h** if the trip just ended. Use **6h**, **24h** or **7d** for an earlier trip.
2. Choose **Charge & integrity** from the metric buttons or the drop-down on narrow screens. Point at the graph, tap a point or focus the chart and use the arrow keys. Note the UTC time above the graph where charge began to fall. Select a trace label to hide it when lines overlap. One trace always stays visible.
3. Switch to **Power draw** for the same window. Higher wattage during that interval means your unit was using energy faster. Check [connected devices](light-bus.md) for active loads.
4. Compare **Temperature** and **Reservoirs** if your chassis also heated up. See [Cooling](thermal-system.md) and [Fluids](fluid-processing.md) for what to check next.

## What a point means

A ping is a report from your HUD. A point combines the pings in five minutes for **1h** and **6h**, ten minutes for **24h**, or an hour for **7d**. The time marks the start of that interval. The first and last points may cover only part of it.

Temperatures, power, charge, integrity and volumes are **averages**. A brief peak may disappear in a longer view. **Input activity** instead shows totals for System, LightBus, ACS and HERO. Compare intervals of the same length. For example, 60 messages over an hour and five in five minutes represent the same average pace.

## If the graph looks empty

- **No pings recorded** — Wait for the HUD to report and select the circular arrow **Refresh diagnostics**, or choose a longer window. Check which controller you are wearing.
- **No readings** for one group — A sensor may be unavailable. A gap leaves the value unknown. A displayed zero is a measured value.
- **Controller history unavailable** — Try **Retry** and check the HUD connection. If the log says **Current HUD session**, it shows only that session. ACS can fall back to changes seen in the current browser tab, which can miss short signals. **Clear tab** only clears that local list.

[Player handbook](README.md)
