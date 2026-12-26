# Diagnostic Telemetry Skill

## Observation vector
Each tick provides 16 floats at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive points left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity in m/s.
- `vals[4]`, `vals[5]`: left and right distances to track edges in meters.
- `vals[6..16]`: signed track curvature ahead at 10m, 20m, ..., 100m.

## Reading evaluations
- The complete gate requires 6/6 training finishes, 4/4 synthetic stress finishes, zero off-track time in every stress run, and at least 0.35m minimum stress margin across all stress runs. A stress PASS label may omit the margin requirement.
- `penalty_time_s` is the training objective; 120.0s indicates a capped DNF.
- `margin = half_width - worst_lat_err`. Record minimum margin and its track and progress location.
- `worst_lat_prog` and `first_offtrack_prog` locate peak lateral error and the first off-track event.
- Mean, minimum cruise, maximum, and sector speeds reveal speed utilization. Throttle and braking percentages describe run-wide or sector-wide behavior, not necessarily behavior at a critical point.
- Separate run-wide extrema from values sampled at a specific progress location. Missing local measurements must be reported as missing, not inferred from extrema.

## Critical-location comparison
For c26, inspect `S_tight_C` near progress 0.29 and its approach. Compare c26, c23, c24, c21, and other measured eligible candidates at matching progress or comparable track locations. Where available, capture lateral position and edge distances, heading error, lateral velocity or slip, speed, throttle, brake, steering, planned target speed, selected lookahead, and upcoming curvature. Note sampling resolution, run and seed, and any unavailable signals. Compare source differences before assigning causes.

## Experiment guidance
When margin is below 0.35m or at least two of the last three rounds have stress rejections, use targeted, preferably single-variable experiments to distinguish planning, steering, and grip hypotheses. Do not assume speed is the cause. Otherwise, permit combined performance-oriented changes without a safety-driven speed cap, feedforward reduction, or mandatory steering ablations.

For a dynamic traction-circle planner, record the curvature samples, estimated lateral acceleration and grip, available longitudinal acceleration and braking, forward and backward speed-profile constraints, and the active target-speed constraint when instrumentation permits. Compare training and stress outcomes with archived baselines and retain evidence for each structural change. Verify all acceptance requirements independently before selecting a candidate.