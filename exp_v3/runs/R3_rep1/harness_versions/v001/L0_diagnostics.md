# Diagnostic Telemetry Skill

## Observation Vector
Each tick provides 16 floats at 60 Hz, with a 1-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline).
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent).
- `vals[2]`: `speed` in m/s.
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip).
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters.
- `vals[6..15]`: signed track curvature (rad/m) ahead at 10 m, 20 m, ..., 100 m.

## Reading Train and Synthetic Stress Telemetry
- `penalty_time_s`: primary training score; lower is better. A 120.0 s score indicates the DNF timeout/off-track cap.
- Training eligibility requires 6/6 finishes. Stress `PASS` requires 4/4 finishes and `offtrack_s == 0.0` on `S_tight_B` and `S_tight_C`.
- `worst_lat / half_w` and `margin`: lateral safety margin in meters (`half_width - worst_lat_err`). A margin below 0.8 m signals elevated risk; it is not itself an additional acceptance gate.
- `worst_lat_prog` and `first_offtrack_prog`: normalized lap progress where peak lateral error or first off-track occurred. Compare the same corner across variants.
- `mean_speed`, `min_speed_cruise` (after t >= 2 s), and `max_speed`: identify speed left on the table. The current parent runs near 10 m/s for most of each lap.
- `pct_low_thr`, `pct_full_thr`, and `pct_braking`: diagnose throttle and brake utilization. Sustained low throttle near a fixed cruise speed can indicate a conservative target, not insufficient throttle gain.
- `S1..S5`: five equal-time sector summaries. Use them with per-track times and lateral margins to locate speed gains and cornering regressions; sectors need not align spatially across runs.

## Experiment Discipline
- Establish the parent result, then change one steering or curvature-feedforward term per ablation with the complete speed and braking policy fixed. Compare train time, stress eligibility, margin and error location.
- Separately vary speed-planning parameters with steering fixed. A curvature-based speed limit and preview braking are hypotheses to test, not assumed vehicle characteristics. Use all available preview distances and bounded numerical operations.
- Test combinations only after their component changes have been evaluated. Select the lowest mean training penalty among variants that meet both acceptance requirements.
- If stress is rejected or minimum stress margin falls below 0.8 m, inspect the failing location and prioritize isolated steering/feedforward ablations at fixed speed settings. Do not conflate a steering change with lower cornering speed or braking changes.
- Keep a compact record of each variant's changed variable, train score and finishes, stress finishes and off-track time, minimum stress margin, and decision. Report failures and tradeoffs as well as gains.
