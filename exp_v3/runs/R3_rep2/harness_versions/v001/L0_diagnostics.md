# Diagnostic Telemetry Skill

## Observation vector
The controller receives 16 floats per tick at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive points left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: left and right distances to track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10m, 20m, ..., 100m.

## Reading results
- `penalty_time_s` is the training objective; lower is better, and 120.0s denotes the DNF cap.
- The training requirement is 6/6 finishes. The synthetic stress gate requires 4/4 finishes and zero off-track time on `S_tight_B` and `S_tight_C`. Preserve visibility of every runner acceptance result and do not accept a gate failure.
- `lat_margin_m` is half-width minus worst lateral error. Track the minimum stress margin and its progress location, plus `first_offtrack_prog` when present. Aim for at least 1.0m; below 0.8m triggers isolated stability diagnosis.
- Compare `mean_speed`, `min_speed_cruise`, `max_speed`, throttle and braking percentages, and S1–S5 sector summaries across tracks. Use these alongside candidate diffs to distinguish a speed-planning bottleneck from steering instability.
- Compare each experiment against the same accepted parent or a clearly identified intermediate baseline. Record the changed component, training result, gate outcome, minimum stress margin, and recent stress rejections.

## Controlled ablations
For steering, curvature-feedforward, or damping tests, change one such variable at a time while holding cornering speed, acceleration limits, and braking thresholds fixed. If margin falls below 0.8m or stress rejections form a loop, continue these isolated tests until margin reaches at least 1.0m, then reassess performance. Evaluate combined architectural changes with the complete training and synthetic stress gate before submission.