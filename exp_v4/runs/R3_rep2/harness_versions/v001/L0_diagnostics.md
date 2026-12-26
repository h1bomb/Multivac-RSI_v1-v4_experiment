# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay. Input consists of 16 floats:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive points left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..16]`: signed track curvature in rad/m at 10m, 20m, ..., 100m ahead.

## Reading results
- Training score is mean `penalty_time_s`; require 6/6 finishes. The synthetic stress gate requires 4/4 finishes and exactly zero off-track time.
- Lateral margin is half track width minus worst absolute lateral error. A minimum stress margin of at least 0.35m with zero off-track time is safe; a margin below 0.8m alone does not warrant slowing down or weakening feedforward.
- Use `worst_lat_prog` and `first_offtrack_prog` to locate the corner or sector associated with a failure. Compare those locations with curvature samples, heading error, lateral velocity, speed, and steering behavior when available.
- Compare mean speed, minimum cruise speed, maximum speed, low-throttle percentage, full-throttle percentage, braking percentage, and sector summaries. Sustained low throttle near the speed floor points to speed-planner constraints; distinguish that from insufficient braking anticipation or tracking errors.
- For multi-point planners, inspect how the speed target varies with curvature and distance, whether braking begins early enough, and whether acceleration resumes after corners. Evaluate lateral grip and longitudinal acceleration/braking coupling against observed performance; treat model assumptions as hypotheses.

## Failure investigation
If stress margin falls below 0.35m or there are at least two stress-gate rejections in the last three rounds, investigate with targeted, interpretable ablations. Isolate steering or curvature-feedforward terms from speed-planning changes when that comparison can identify the cause, and examine braking anticipation, lookahead, lateral velocity, and tracking as alternative explanations. Do not assume reducing speed is the only remedy. Outside these triggers, continue substantive exploration while applying the full acceptance gates to every candidate.

## Experiment records
For each sweep record the parent, hypothesis, changes, train score and finishes, stress finishes and off-track time, minimum stress margin, relevant sector or failure location, and comparison with the parent. Retain diverse useful parents and submit the fastest fully passing candidate.
