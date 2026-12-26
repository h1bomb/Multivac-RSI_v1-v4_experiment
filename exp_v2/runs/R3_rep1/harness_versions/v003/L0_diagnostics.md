# Diagnostic Telemetry Skill

## Observation vector
Each tick is described as 60 Hz with a one-tick actuator delay. Verify the actual interface and signal semantics before relying on them.

- vals[0]: lat_norm, normalized lateral position, positive left of centerline and within [-1, 1] inside the track.
- vals[1]: head_err in radians, positive when pointing left of the track tangent.
- vals[2]: speed in m/s.
- vals[3]: lat_vel in m/s, described as lateral velocity or slip; validate its meaning and availability.
- vals[4], vals[5]: left and right edge distances in meters.
- vals[6..15]: signed track curvature in rad/m at 10, 20, ..., 100 m ahead.

## Reading reports
Penalty time is the primary score; 120 seconds indicates a capped DNF timeout or off-track result. Compare completion and offtrack_s separately. Compare aggregate results with each track and equal-progress sector, including speed, minimum cruise speed after two seconds, lateral error, and throttle. Inspect braking, steering, edge distance, and target speed when available. Achieved speed and target speed are not necessarily equal.

pct_low_thr counts ticks with throttle <= 0.16 and no brake; pct_full_thr counts throttle >= 0.95; pct_braking counts brake > 0.05. Interpret them alongside speed and target rather than assuming low throttle means wasted grip. Check metric definitions, units, availability, and population. Treat missing signals as unknown. Validate zero or suspicious slip readings against the available signal and implementation; zero does not establish unlimited grip.

## Experiment interpretation
Use the same incumbent and comparable training conditions for controlled variants. Record exact changes, parent, budget, completion, aggregate and per-track penalty, off-track time, sector speed and lateral error, and available throttle, braking, target speed, edge distance, and slip. Compare corner entry, apex, exit, and recovery where instrumentation permits. Distinguish observed results from hypotheses.

Separate the curvature-to-speed limit, preview selection, assumed braking deceleration, brake gain, steering feedback, and floor or recovery behavior where feasible. For each proposed structural or physics-based alternative, specify the code area, competing hypothesis, expected diagnostic signal, and outcome that rejects it. Include an ablation that isolates its principal component. Use preview distance and speed to reason about available time and braking distance, but validate the relationship empirically; curvature alone does not establish grip or braking capacity.

Compare integrations against the incumbent and individual components. Investigate track or sector regressions hidden by aggregate gains. Reject loss of completion or unacceptable off-track behavior, and investigate boundary proximity or instability. Keep the incumbent when no candidate satisfies the official gate. Record failed and unsupported tests, including missing instrumentation or uncertain signal semantics, as evidence for the next experiment.