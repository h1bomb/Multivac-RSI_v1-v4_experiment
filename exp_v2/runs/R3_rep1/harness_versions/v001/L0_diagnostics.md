# Diagnostic Telemetry Skill

## Observation Vector (16 floats per tick, 60 Hz, 1-tick actuator delay)
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline)
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent)
- `vals[2]`: `speed` in m/s
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip)
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters
- `vals[6..15]`: signed track curvature (rad/m) ahead at 10m, 20m, ..., 100m

## Reading Telemetry Reports
- `penalty_time_s`: primary score (lower is better; 120.0s means DNF timeout/offtrack).
- `mean_speed`, `min_speed_cruise` (after t>=2s), `max_speed`: diagnose where speed is left on the table. Compare achieved speed with the controller's target; they are not necessarily equal.
- `pct_low_thr` (% ticks with throttle<=0.16 & no brake), `pct_full_thr` (% ticks throttle>=0.95), `pct_braking` (% ticks brake>0.05): diagnose throttle/brake utilization.
- `worst_lat_err`, `max_slip`, `offtrack_s`: diagnose stability and cornering margin. Verify metric availability and definitions before interpreting a zero value as absence of slip.
- `S1..S5`: five equal-progress sector summaries (mean speed, min speed, max |lat_err|, mean throttle). Use sector and per-track changes to locate gains and regressions.

## Experiment Interpretation
- Compare each sweep with the same incumbent and training conditions. Record completion, aggregate penalty, each track's penalty and off-track time, and relevant sector or stability changes.
- A floor-dominated target indicates a speed-planning bottleneck, but large lateral errors can constrain safe speed. Test floor changes alongside distance-aware curvature planning and, where indicated, steering or braking changes.
- Use the preview distances and current speed to reason about time to a corner and braking needs. Validate proposed relationships empirically; observed curvature alone does not establish available tire grip or braking capability.
- Treat telemetry anomalies and small or track-specific gains cautiously. Prefer the best verified candidate that completes all runs and maintains acceptable margin across tracks.
