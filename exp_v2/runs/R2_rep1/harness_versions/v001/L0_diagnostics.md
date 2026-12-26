# Diagnostic Telemetry Skill

## Observation Vector
The input contains 16 floats per tick at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline).
- `vals[1]`: `head_err` in radians (+ = pointing left of track tangent).
- `vals[2]`: `speed` in m/s.
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip).
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10 m, 20 m, ..., 100 m.

## Reading Telemetry Reports
- `penalty_time_s` is the primary score; 120.0 s indicates a capped DNF.
- Compare mean and cruise minimum speed across tracks and sectors. Similar cruise speeds across different tracks can indicate that a common speed floor dominates planning.
- Use low-throttle, full-throttle, and braking percentages to distinguish speed-target limitations from acceleration or braking limitations.
- Compare worst lateral error, slip, and off-track time by track and sector. Large lateral error with zero off-track time is a warning to investigate available edge margin, not proof of either safety or failure. Absolute lateral error alone does not establish track width.
- Compare candidate runs per track, including completion and off-track penalties, rather than relying only on the overall mean. Treat startup-sector minimum speed separately from cruise behavior.

## Experiments
- Establish a baseline and change interpretable components separately: speed floor, curvature-based speed target, lookahead braking, steering feedback, curvature feedforward, and lateral-velocity damping.
- For curvature-based speed limits, test plausible acceleration limits and minimum curvature safeguards. For lookahead braking, account for distance to each curvature sample and test conservatively against observed outcomes.
- Record each candidate's parameters, aggregate score, completion, off-track time, and worst per-track regressions. Combine changes only after their individual behavior is understood, and validate the combined candidate.
