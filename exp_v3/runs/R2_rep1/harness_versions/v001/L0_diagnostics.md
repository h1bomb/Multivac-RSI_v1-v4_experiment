# Diagnostic Telemetry Skill

## Observation Vector
Each tick supplies 16 floats at 60 Hz, with a 1-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline).
- `vals[1]`: `head_err` in radians (+ = pointing left of track tangent).
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10 m intervals from 10 m through 100 m.

## Reading Training and Synthetic Stress Reports
- `penalty_time_s` is the primary training score; lower is better, and 120.0 s indicates a capped DNF penalty.
- Training acceptance requires 6/6 finishes. Stress acceptance requires 4/4 finishes and `offtrack_s == 0.0` on `S_tight_B` and `S_tight_C`.
- `worst_lat / half_w` and `margin` describe lateral safety margin (`half_width - worst_lat_err`, in meters). A margin below 0.8 m is a warning that the controller is close to the track edge, even if the formal gate passes.
- `worst_lat_prog` and `first_offtrack_prog` locate the peak lateral error and first off-track event by normalized progress. Compare these locations across variants to identify the affected corner.
- `mean_speed`, `min_speed_cruise` after t >= 2 s, and `max_speed` reveal speed left on the table. Compare sector summaries rather than relying only on whole-lap averages.
- `pct_low_thr` (% ticks with throttle <= 0.16 and no brake), `pct_full_thr` (% ticks with throttle >= 0.95), and `pct_braking` (% ticks with brake > 0.05) describe throttle and brake utilization. Interpret them alongside speed targets and sector behavior.
- `S1..S5` summarize five equal-time sectors with mean speed, minimum speed, maximum absolute lateral error, and mean throttle. Check slip and margin alongside speed gains.

## Experiments and Attribution
- Record the parent baseline and each local variant's exact change, train score and finish count, stress finish count and off-track time, and minimum stress margin. Evaluate all proposed winners on both track sets.
- Investigate the present speed-floor bottleneck with curvature-based lateral-acceleration limits and preview-distance-aware braking. Test plausible assumptions empirically and compare sector times and stress margins.
- For steering or curvature-feedforward experiments, change one steering term or parameter at a time while holding speed limits, cornering acceleration, and braking thresholds fixed. This applies to every local sweep variant. Check signs and scale against observations.
- If stress margin drops below 0.8 m or the stress gate rejects a candidate, prioritize clean steering and feedforward ablations at fixed speed settings; do not confound them with speed changes. A separately validated steering change and speed-planning change may then be combined and must be retested on both gates.
- Select the lowest training penalty only among candidates meeting both formal acceptance requirements. Report preferred-margin violations even when a candidate passes the formal gate.
