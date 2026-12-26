# Diagnostic Telemetry Skill

## Observation Vector
Each tick supplies 16 floats at 60 Hz, with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1,1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive points left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10 m intervals, from 10 m through 100 m.

## Reading Reports
- `penalty_time_s` is the training objective; lower is better, and 120.0 s indicates a capped DNF penalty.
- Train acceptance requires 6/6 finishes. Stress acceptance requires 4/4 finishes and `offtrack_s == 0.0` on `S_tight_B` and `S_tight_C`.
- `worst_lat / half_w` and `margin` describe lateral safety margin. A margin below 0.8 m warns of proximity to an edge even when the formal gate passes; it is not a separate acceptance requirement.
- `worst_lat_prog` and `first_offtrack_prog` locate peak lateral error and the first off-track event. Compare these across variants and both stress tracks.
- The c18 baseline is constrained on `S_tight_C` near progress 0.327, with 0.279 m minimum margin and 7.61 m/s peak slip. Its `S_tight_B` margin is 0.881 m. Compare fixed-speed steering ablations against these values and inspect whether the limiting location or track moves.
- `mean_speed`, `min_speed_cruise` after t >= 2 s, and `max_speed` reveal potential speed headroom. Compare sectors rather than relying only on whole-lap averages.
- `pct_low_thr`, `pct_full_thr`, and `pct_braking` describe throttle and brake utilization. Interpret them alongside speed targets and sector behavior.
- `S1..S5` summarize five equal-time sectors with mean and minimum speed, maximum absolute lateral error, and mean throttle. Check slip and margin alongside speed gains.

## Experiments and Attribution
- Record the parent baseline and every local variant's exact change, train score and finish count, stress finish count and off-track time, minimum stress margin, peak-error location, and peak slip. Evaluate proposed winners on both complete track sets.
- When the accepted parent's stress margin is below 0.8 m or a candidate is stress-gate rejected, prioritize single-variable steering and feedforward ablations with the parent's speed planner and longitudinal settings fixed. Identify the baseline, test signs and scale empirically, and remember that the first curvature sample is 10 m ahead. Include lateral-velocity damping as an independently tested term.
- Compare stress margin, peak-error location, slip, and training score. Training-track margin alone does not establish stress safety. A separately evaluated steering change and speed-planning change may be combined, but the combination must be retested on both gates.
- Investigate remaining speed bottlenecks with curvature-based lateral-acceleration limits and preview-distance-aware braking. Compare sector behavior and stress margins without confounding these experiments with steering ablations.
- Select the lowest training penalty among candidates meeting both formal acceptance requirements. Report preferred-margin violations even when a candidate passes, and prioritize margin recovery in the following work.
