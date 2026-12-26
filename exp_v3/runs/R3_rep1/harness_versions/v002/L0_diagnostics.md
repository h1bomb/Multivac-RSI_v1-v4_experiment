# Diagnostic Telemetry Skill

## Observation vector
Each tick provides 16 floats at 60 Hz with a one-tick actuator delay:
- `vals[0]`: normalized lateral position, positive left of centerline.
- `vals[1]`: heading error in radians, positive left of track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity in m/s.
- `vals[4]`, `vals[5]`: left and right distances to track edges in meters.
- `vals[6..15]`: signed curvature ahead at 10 m intervals from 10 m to 100 m.

## Reading results
- `penalty_time_s` is the training objective; lower is better. A 120 s score indicates the DNF timeout/off-track cap.
- Eligibility requires 6/6 training finishes and 4/4 stress finishes with zero stress off-track time.
- Margin is track half-width minus worst absolute lateral error. Below 0.8 m signals elevated risk but is not an extra acceptance gate. Record worst-margin progress and first off-track progress where available.
- Compare mean and minimum cruise speed, throttle, braking, peak slip, and per-track times. Five equal-time sector summaries help locate issues but need not align spatially across variants.
- In the current parent, `S_tight_B` has 0.808 m margin near progress 0.459 and 20.12 m/s peak slip; the oval is at full throttle throughout. Recheck these observations in every new parent.

## Experiment discipline
Establish the parent baseline. For each steering or curvature-feedforward ablation, change one steering term while holding the complete speed and braking policy fixed. Compare train score and finishes, stress finishes and off-track time, minimum margin and its location, and slip. Separately evaluate speed-planning changes with steering fixed. Test combinations only after evaluating their components. If stress is rejected or margin falls below 0.8 m, prioritize clean steering ablations at the failing location. Keep a compact record of all variants, including failures and tradeoffs, and select the lowest training score that meets both gates.
