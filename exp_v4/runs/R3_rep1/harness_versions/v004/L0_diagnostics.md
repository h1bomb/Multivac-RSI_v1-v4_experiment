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
Compare the c20 and c19 source and telemetry, particularly `S_tight_B` near progress 0.447. c20 recorded 0.134m minimum stress margin, approximately 7.87m maximum lateral displacement on an 8m half-width track, and 7.74m/s maximum slip on that run; c19 recorded 0.537m minimum stress margin. c20's train time was 32.1139s versus 32.7167s for c19. Record lateral position, slip, steering, braking, planned speed, actual speed, curvature, heading error, and lateral velocity at corresponding locations where available. Run-wide maximum slip is not necessarily the slip at the margin minimum. Record unavailable data and do not infer causation from these aggregate observations alone. Test plausible causes with targeted, preferably single-variable changes and evaluate candidates on both train and synthetic stress tracks. Treat c19 as the measured safe fallback, subject to confirming its results apply to the current evaluation setup.

## Experiment guidance
Use local train and synthetic-stress evaluations to compare diverse structural candidates. Examine whether a curvature-based target anticipates braking distance and whether the controller accelerates after corners. Test lookahead and curvature feedforward alongside the speed planner when the evidence supports combined changes.

If stress margin is below 0.35m or at least two of the last three rounds have stress rejections, use targeted, preferably single-variable experiments to identify the cause. Compare failure location, lateral error, heading, slip, speed, braking, and curvature before changing limits. When these intervention conditions are absent, do not require isolated steering ablations or impose a conservative speed or feedforward restriction. Record each candidate's train and stress results, gate outcome, and relevant failure diagnostics.