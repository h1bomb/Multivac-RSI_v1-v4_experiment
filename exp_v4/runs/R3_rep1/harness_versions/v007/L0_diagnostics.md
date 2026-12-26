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
- `penalty_time_s` is the training objective; 120.0s indicates a capped DNF.
- The complete gate requires 6/6 train finishes and 4/4 synthetic-stress finishes, zero off-track time in every stress run, and a minimum stress margin of at least 0.35m across all stress runs. A reported stress PASS label alone does not establish that the margin requirement is met.
- `margin = half_width - worst_lat_err`. Check the minimum across all stress runs rather than a mean or a single track.
- `worst_lat_prog` and `first_offtrack_prog` locate peak lateral error and the first off-track event.
- Mean, minimum cruise, maximum, and sector speeds reveal speed left on the table. Throttle and braking percentages show how the speed controller uses available acceleration and deceleration.
- Lateral velocity, slip, heading error, curvature, and margins help distinguish steering, planning, and grip limitations. Compare these at the same track locations when possible. Run-wide and sector extrema do not establish values at the minimum-margin point.
- Record candidate source differences, per-run gate outcomes, minimum margin and its location, and train time. Track fastest observed and fastest complete-gate-passing candidates separately.

## Experiment guidance
Compare c26, c23, c24, c21, and other measured safe candidates at S_tight_C progress near 0.29. Inspect available local lateral position, heading, lateral velocity or slip, steering, braking, speed, planned speed, lookahead, and curvature. If local samples are unavailable, say so and collect them if supported; do not substitute run-wide extrema for point measurements.

Use targeted, preferably single-variable comparisons to test the cause of a margin loss, while preserving useful candidates and results. Evaluate candidates on both local train and synthetic-stress tracks. Examine whether a curvature-based target anticipates braking distance and whether the controller accelerates after corners. Test lookahead and curvature feedforward alongside the speed planner when the evidence supports combined changes.

If stress margin is below 0.35m or at least two of the last three rounds have stress rejections, diagnose the cause before assuming speed is responsible. When these intervention conditions are absent, do not require isolated steering ablations or impose a conservative speed or feedforward restriction. A plateau calls for higher-order structural exploration, while all submitted candidates must still pass the complete gate.