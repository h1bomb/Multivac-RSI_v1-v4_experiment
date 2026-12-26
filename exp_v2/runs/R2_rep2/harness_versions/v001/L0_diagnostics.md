# Diagnostic Telemetry Skill

## Observation Vector
The input contains 16 floats per tick at 60 Hz with a 1-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline)
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent)
- `vals[2]`: `speed` in m/s
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip)
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters
- `vals[6..16]`: signed track curvature (rad/m) ahead at 10m, 20m, ..., 100m

## Reading Telemetry Reports
- `penalty_time_s`: primary score (lower is better; 120.0s means DNF timeout/offtrack).
- `mean_speed`, `min_speed_cruise` (after t>=2s), `max_speed`: diagnose where speed is left on the table.
- `pct_low_thr` (% ticks with throttle<=0.16 & no brake), `pct_full_thr` (% ticks throttle>=0.95), `pct_braking` (% ticks brake>0.05): diagnose throttle/brake utilization.
- `worst_lat_err`, `max_slip`, `offtrack_s`: diagnose stability and cornering margin. Compare lateral error with edge-distance observations when available; absolute error by itself does not specify the remaining track width.
- `S1..S5`: five equal-progress sector summaries (mean speed, minimum speed, maximum absolute lateral error, mean throttle).

## Diagnosis and Experiments
Compare per-track and per-sector outcomes with the parent. A nearly constant cruise speed across different sectors can indicate a saturated target-speed rule; inspect the rule before interpreting it as a vehicle limit. Check whether speed increases coincide with increased lateral error, slip, off-track time, or DNFs.

For speed planning, test curvature-dependent limits and preview braking with conservative, empirically tuned assumptions about grip and deceleration. Use curvature samples at their stated distances, and check whether slowing begins early enough for upcoming corners. For steering, test whether curvature feedforward or lateral-velocity damping improves tracking; verify signs and monitor oscillation and edge margin. Use sandbox variants to isolate the effect of major changes before combining them. Record which tracks and sectors explain the result, and select a candidate that preserves reliable completion.
