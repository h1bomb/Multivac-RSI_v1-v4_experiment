# Diagnostic Telemetry Skill

## Observation Vector
The controller receives 16 floats per tick at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive points left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: left and right distances to track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10 m, 20 m, ..., 100 m.

## Reading Train and Synthetic Stress Telemetry
- `penalty_time_s` is the primary train score; lower is better, and 120.0 s indicates a DNF timeout or off-track cap.
- The train requirement is 6/6 finishes. The stress gate passes only with 4/4 finishes and `offtrack_s == 0.0`.
- `worst_lat / half_w` and `margin` describe lateral safety margin (`half_width - worst_lat_err`). A margin below 0.8 m indicates little room for error and calls for steering investigation.
- `worst_lat_prog` and `first_offtrack_prog` locate peak lateral error and the first off-track event.
- Compare mean speed, minimum cruise speed, maximum speed, throttle utilization, braking, and sector summaries to locate speed bottlenecks and lateral excursions.
- If cruise speed stays near a speed floor across many sectors, examine whether the curvature lookahead and slowdown formula overconstrain the target. Compare distance-aware speed-planning variants with steering held fixed, and evaluate both train time and stress margin.

## Controlled Ablations
- Compare each variant with the same parent on all train and synthetic stress runs. Record finishes, off-track time, train penalty time, and minimum stress margin.
- When changing steering or curvature feedforward, hold speed limits, cornering acceleration, and braking thresholds fixed. When changing speed planning, hold steering fixed.
- If stress margin is below 0.8 m or the stress gate rejects a candidate, prioritize single-variable steering or feedforward ablations with speed and braking settings fixed. Do not infer a steering improvement from a change that simultaneously alters speed.
- The 0.8 m margin is a safety target; the formal stress gate remains 4/4 finishes with zero off-track. Report any accepted candidate below the target explicitly.
