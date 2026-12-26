# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay. Verify the actual interface and signal semantics before relying on them.

- vals[0]: lat_norm, normalized lateral position, with positive values left of centerline and values in [-1, 1] inside the track.
- vals[1]: head_err in radians, positive when pointing left of the track tangent.
- vals[2]: speed in m/s.
- vals[3]: lat_vel in m/s, described as lateral velocity or slip; validate its actual meaning and availability.
- vals[4], vals[5]: left_dist and right_dist to track edges in meters.
- vals[6..15]: signed track curvature in rad/m at 10, 20, ..., 100 m ahead.

## Reading reports
- penalty_time_s is the primary score; 120 seconds indicates a capped DNF timeout or off-track result. Compare completion and offtrack_s separately.
- Mean speed, minimum cruise speed after t >= 2 seconds, and maximum speed help identify where time is spent. Compare achieved speed with commanded target speed when available; they are not necessarily equal.
- pct_low_thr counts ticks with throttle <= 0.16 and no brake; pct_full_thr counts throttle >= 0.95; pct_braking counts brake > 0.05. Interpret these alongside speed and target rather than assuming low throttle means wasted grip.
- worst_lat_err, edge distances, max_slip, and offtrack_s inform stability and margin. Check definitions, units, availability, and whether values are populated before drawing conclusions. Zero reported slip is an observation, not evidence of unlimited grip.
- S1 through S5 summarize equal-progress sectors using mean and minimum speed, maximum absolute lateral error, and mean throttle. Locate gains and hidden regressions by track and sector.

## Experiment interpretation
Compare variants with the same incumbent and training conditions. Record the precise change, completion, aggregate and per-track penalty, off-track time, and relevant sector speed, lateral error, throttle, and braking. Where the instrumentation permits, examine target versus achieved speed and the timing of braking and steering around corner entry, apex, exit, and recovery.

Separate the assumed curvature-to-speed limit, preview selection, assumed braking deceleration, brake gain, steering feedback, and floor or recovery behavior in individual tests where feasible. For each hypothesis, state the result that would support it and the result that would reject it. Use preview distance and current speed to reason about available time and braking distance, but validate relationships empirically; curvature alone does not establish grip or braking capacity.

Check source and telemetry consistency, including the meaning of lateral velocity, the reported slip metric, the floor, and cruise speed. Treat missing signals as unknown rather than zero. Combine changes only after interpreting isolated results, and compare the combination against its components. Prefer a verified candidate that completes every run and retains acceptable margin across tracks; investigate per-track regressions even when mean penalty improves.