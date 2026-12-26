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
- The complete gate requires 6/6 train finishes and 4/4 synthetic-stress finishes, zero off-track time in every stress run, and a minimum stress margin of at least 0.35m across all stress runs. A PASS label alone does not establish compliance with the margin requirement.
- `margin = half_width - worst_lat_err`. `worst_lat_prog` and `first_offtrack_prog` locate peak lateral error and the first off-track event.
- Mean, minimum cruise, maximum, and sector speeds reveal speed left on the table. Throttle and braking percentages show how the speed controller uses available acceleration and deceleration.
- Lateral velocity, slip, heading error, curvature, and margins help distinguish steering, planning, and grip limitations. Compare these at the same track locations when possible.

## Immediate comparison
Compare c26, c23, and c24 source differences and available telemetry against measured safe candidates, especially c21, focusing on `S_tight_C` near progress 0.29. c26 recorded 30.7555s train time and a 0.099m minimum stress margin; c23 recorded 31.0639s and 0.126m; c24 recorded 31.1s and 0.315m. R28 reproduced c21's 32.075s train time and 0.481m stress margin. For c26, the `S_tight_C` run-wide maximum slip was 10.66m/s; it is not necessarily the slip at the minimum-margin location. Record lateral position, slip, steering, braking, planned and actual speed, lookahead, curvature, heading error, and lateral velocity at corresponding locations where available. Record unavailable data and do not infer causation from aggregate observations alone. Test plausible causes with targeted, preferably single-variable changes and evaluate candidates on both train and synthetic stress tracks. Treat c21 as the fastest confirmed safe fallback in the supplied trajectory, provided its reproduced results apply to the current evaluation setup.

## Experiment guidance
Use local train and synthetic-stress evaluations to compare diverse structural candidates. Examine whether a curvature-based target anticipates braking distance and whether the controller accelerates after corners. Test lookahead and curvature feedforward alongside the speed planner when the evidence supports combined changes.

If stress margin is below 0.35m or at least two of the last three rounds have stress rejections, use targeted, preferably single-variable experiments to identify the cause. Compare failure location, lateral error, heading, slip, speed, braking, lookahead, and curvature before changing limits. When these intervention conditions are absent, do not require isolated steering ablations or impose a conservative speed or feedforward restriction. Record each candidate's train and stress results, gate outcome, and relevant failure diagnostics.