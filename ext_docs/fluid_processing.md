# Fluid Processing and Relationships

This document explains how fluids move through the system, from being gathered by components to being stored in reservoirs, and how unwanted fluids are handled.

### 1. The Main Players

To understand how fluids flow, we need to know the three main parts of the system:

*   **Reservoirs (The Storage Tanks):** These are your main containers for specific fluids (like Coolant or Lubricant). Every reservoir has a "home" fluid type it is designed to hold.
*   **Retainer Components (The Collectors):** These are specialized parts that gather fluids from various sources. Think of them as "funnels" that pick up fluid and try to pour it into your reservoirs.
*   **Disposal Components (The Drains):** These are parts that can accept unwanted or "wrong" fluids. Think of them as "trash cans" or "drains" for getting rid of impurities.

---

### 2. The Fluid Life Cycle

Fluid generally follows a continuous loop:

#### Phase 1: Consumption (Tank to System)
Fluids are naturally "used up" by your system. 
*   **Coolant:** Is slowly consumed as it helps regulate your temperature.
*   **Lubricant:** Is consumed at a base rate, but this speed increases if your **Arousal** levels are high.

#### Phase 2: Cleaning House (Tank to Drain or Transformation)
If a reservoir ends up with the "wrong" fluid (impurities), it tries to fix it based on its **Filter Settings**:
*   **Converting:** The tank slowly turns the wrong fluid into the right fluid.
*   **Disposing:** The tank pumps the wrong fluid out into any available **Disposal Components** (Drains).

#### Phase 3: Gathering (Collector to Tank)
Retainer components (Collectors) gather fluids from external sources. The system then tries to move these gathered fluids into your **Reservoirs**.
*   **Constraint:** A reservoir will only accept fluid if it matches its type (e.g., a Coolant Reservoir only accepts Coolant-type fluids).
*   **Capacity:** If the reservoir is full, the fluid stays in the collector gadget until there is room.

---

### 3. Reservoir Filter Options

You can set each reservoir to handle "foreign" (unwanted) fluids differently:

| Filter Option | What it does | Best for... |
| :--- | :--- | :--- |
| **Ignoring** | Does nothing. Foreign fluids stay in the tank. | When you don't care about impurities. |
| **Converting** | Slowly turns foreign fluids into the tank's primary fluid type. | When you want to maximize your useful fluid. |
| **Disposing** | Actively pumps foreign fluids out to "Disposal" components. | When you want to keep your tanks pure and move waste elsewhere. |

---

### 4. Understanding Flow Rates (The "Speed" of Fluid)

Every reservoir and component has a **Flow Rate**. Think of this as the size of the pipe connecting them. The larger the rate, the faster fluid can move.

The amount of fluid moved depends on two things: **Rate** and **Time**.

#### Simple Calculation Example:
Imagine you have a Reservoir that wants to get rid of some waste fluid into a Disposal component.

*   **Reservoir Rate:** 1.0 units per second (How fast it can "push")
*   **Disposal Rate:** 0.5 units per second (How fast it can "pull")
*   **Time Elapsed:** 10 seconds

1.  The Reservoir *could* push **10 units** (1.0 rate × 10 seconds).
2.  The Disposal gadget *can only take* **5 units** (0.5 rate × 10 seconds).
3.  **Result:** Only **5 units** are moved, because the "pipe" in the Disposal gadget is smaller.

**The Golden Rule:** Fluid always moves at the speed of the **slowest** part in the chain.

---

### 5. Summary of Relationships

The complete journey of a fluid typically looks like this:

**Outside World** $\rightarrow$ **Retainer (Collector)** $\rightarrow$ **Reservoir (Tank)** $\rightarrow$ **Disposal (Drain)** $\rightarrow$ **Gone**

*   **System (Stats/HVAC):** Consumes fluid from Reservoirs to function (Cooling/Lubrication).
*   **Collectors (Retainers):** Fill Reservoirs with matching fluid types.
*   **Reservoirs:** Sort and store fluid; they can empty unwanted fluids into Drains.
*   **Drains (Disposals):** Accept waste fluid from Reservoirs to keep the system clean.
*   **Filters:** Determine if the Reservoir tries to clean itself (Convert) or use a Drain (Dispose).

---

### 6. Realism and Amalgams (Mixtures)

When reservoirs or components contain a mixture of different fluids (an "amalgam"), the system handles them with advanced realism:

*   **Weighted Physics (HVAC):** The cooling and lubrication effectiveness of a reservoir is based on its *weighted average* properties. If your Coolant tank is contaminated with Sludge or Lubricant, its heat capacity will change. Pure Coolant is much more effective at regulating temperature than a mixture.
*   **Efficient Sorting:** When a reservoir is set to **Disposing**, it prioritizes removing "foreign" fluids at the maximum possible flow rate. It doesn't just take a proportional slice of everything; it actively tries to purge the impurities as fast as the hardware allows.
*   **Smart Intake:** Reservoirs are smart enough to pull only the matching fluid types from a mixed collector at the full flow rate, leaving unwanted fluids behind in the collector rather than taking a proportional amount of waste.
*   **Conservation of Volume:** The system ensures that fluid cannot be "invented" or "lost" during transfers, even when dealing with extremely high flow rates or nearly empty containers.
