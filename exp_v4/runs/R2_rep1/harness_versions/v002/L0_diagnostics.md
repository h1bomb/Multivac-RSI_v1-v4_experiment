# Diagnostic Telemetry Skill

## Observation vector
Each tick arrives at 60 Hz with a one-tick actuator delay:
- `vals[0]`: normalized lateral position, positive left of centerline.
- `vals[1]`: heading error in radians, positive left of track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..15]`: signed track curvature at 10m, 20m, ..., 100m ahead.

## Reading reports
Training eligibility requires 6/6 finishes. The synthetic stress gate requires 4/4 finishes and zero off-track time. `penalty_time_s` is the training objective; lower is better. A DNF is capped at 120 seconds.

Compare minimum lateral margin, its track and progress, peak slip, first off-track location if any, sector speeds, braking fraction, throttle utilization, and per-track times. A margin below 0.8m is a signal to prioritize steering investigation, not a separate acceptance failure. Aggregate train gains can hide a weak corner or seed.

The current accepted parent reaches 0.404m margin on `S_tight_C` near progress 0.32, with 11.82m/s peak slip. Compare candidate trajectories at that location and check the rest of both stress tracks for a shifted worst point. Do not infer causation from peak slip alone.

## Ablation and decision protocol
Compare each variant against the same accepted parent on every train and stress run. Record the exact change, train time and finishes, stress finishes and off-track time, minimum stress margin and location, and peak slip where available.

For any steering or curvature-feedforward test, fix the entire speed and braking policy and vary one steering term at a time. Test lateral feedback, heading feedback, lateral-velocity damping, and feedforward gain or lookahead as separate hypotheses, including empirical sign checks. A combination of previously tested terms must be clearly labeled and compared with its constituent ablations. Never confound a steering test with changes to speed limits, cornering acceleration, or braking.

When margin is below 0.8m or the stress gate rejects a candidate, prioritize these isolated steering tests. Once a gate-passing variant restores at least 0.8m margin, investigate speed and braking with steering fixed. A theoretical curvature speed limit is a model to calibrate, not a grip guarantee.

Submit the fastest eligible improvement. If none improves the accepted parent, retain it and report the best margin-preserving alternative and its train-time difference. The 0.8m margin is a preferred exploration target; the mandatory gate remains 6/6 train finishes and 4/4 stress finishes with zero stress off-track time.