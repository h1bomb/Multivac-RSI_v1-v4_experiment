# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay. Input consists of 16 floats:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive points left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..16]`: signed track curvature in rad/m at 10m, 20m, ..., 100m ahead.

Verify these conventions against the available environment before implementing a new planner or racing line.

## Gates and baselines
Require 6/6 training finishes, 4/4 stress finishes, exactly zero stress off-track time, and minimum stress margin of at least 0.35m. Compare against verified c32 at 29.4444s and 1.159m stress margin; retain c23 at 29.9389s and 2.006m as an additional evaluated fallback. Both have all required finishes and zero stress off-track time. A margin below 0.8m alone does not warrant slowing down or weakening feedforward.

## Compare hypotheses
For traction-aware planning, inspect the target-speed profile across upcoming curvature, braking onset and duration, corner speed, and acceleration resumption. Compare modeled lateral and longitudinal demands with observed speed and slip; treat grip and acceleration assumptions as hypotheses, not measured facts.

For racing-line offsets, inspect offset direction and timing, available edge distance, tracking error, transitions between bends, and any change in braking, corner speed, slip, and lap time. For lookahead and feedforward variants, compare heading and lateral errors, steering behavior, slip, and sector times. Use matched parent comparisons and targeted ablations to identify causes.

Compare mean speed, minimum cruise speed, maximum speed, throttle and braking percentages, sector summaries, and stress margins. Use `worst_lat_prog` and `first_offtrack_prog` to locate failures and relate them to curvature, speed, heading, lateral velocity, and steering when available. c32 spends 7.1% of hairpin and 12.4% of S-curve time braking; investigate whether planner changes improve those sectors without violating the gates. Its tight-B stress run has 1.159m minimum margin near progress 0.447 and 14.04m/s maximum slip; inspect that location when comparing changes.

## Failure investigation and records
If stress margin falls below 0.35m or at least two stress-gate rejections occur in the last three rounds, investigate with targeted, interpretable ablations. Examine steering and feedforward separately from speed planning when useful, as well as braking anticipation, lookahead, slip, and tracking. Retain a verified qualifying fallback.

For every sweep record the parent, hypothesis, changes, training time and finishes, stress finishes and off-track time, minimum stress margin, relevant sector or failure location, and comparison with the parent. Report failed and non-improving variants, distinguish unavailable measurements from observed results, and explain the evidence supporting the fastest fully qualifying selection.