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
- `mean_speed`, `min_speed_cruise` (after t>=2s), `max_speed`: diagnose where speed is left on the table.
- `pct_low_thr` (% ticks with throttle<=0.16 & no brake), `pct_full_thr` (% ticks throttle>=0.95), `pct_braking` (% ticks brake>0.05): diagnose throttle/brake utilization.
- `worst_lat_err`, `max_slip`, `offtrack_s`: diagnose stability and cornering margin.
- `S1..S5`: 5 equal-progress sector summaries (mean speed, min speed, max |lat_err|, mean throttle).