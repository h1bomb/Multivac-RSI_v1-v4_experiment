# Diagnostic Telemetry Skill

## Observation Vector
Each tick is at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline)
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent)
- `vals[2]`: `speed` in m/s
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip)
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters
- `vals[6..15]`: signed track curvature (rad/m) ahead at 10 m, 20 m, ..., 100 m

## Reading Telemetry Reports
- `penalty_time_s`: primary score (lower is better; 120.0 s means DNF timeout/offtrack).
- `mean_speed`, `min_speed_cruise` (after t>=2 s), and `max_speed`: diagnose where speed is left on the table.
- `pct_low_thr` (% ticks with throttle<=0.16 and no brake), `pct_full_thr` (% ticks throttle>=0.95), and `pct_braking` (% ticks brake>0.05): diagnose throttle and brake utilization.
- `worst_lat_err`, `max_slip`, and `offtrack_s`: diagnose stability and cornering margin. Treat reported zero slip as an observation, not proof that slip damping is unnecessary.
- `S1..S5`: five equal-progress sector summaries (mean speed, minimum speed, maximum absolute lateral error, mean throttle).

## Planning and Comparison
- A target pinned near one floor across sectors can indicate an over-conservative curvature aggregation. Compare speed and lateral error by track and sector before and after a planner change.
- For each curvature sample at distance `d`, a candidate planner may estimate a corner-speed limit from a tunable lateral-acceleration bound, then limit current speed using a tunable braking-distance allowance. Combine sample limits with a global speed cap and guard near-zero curvature and all numerical operations. The assumptions are hypotheses to test in the simulator, not guarantees.
- Check whether earlier braking enables faster straights without increasing corner excursions. Compare per-track completion, penalty, off-track time, worst lateral error, and sector speed, not only aggregate speed.
- Use local sweeps to isolate planner, steering, and tuning effects. Retain the current best when candidates regress completion or do not improve the complete training objective robustly.
