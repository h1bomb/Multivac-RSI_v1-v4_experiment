# Diagnostic Telemetry Skill

## Observation vector
Each tick arrives at 60 Hz with a one-tick actuator delay:
- `vals[0]`: normalized lateral position, positive left of centerline.
- `vals[1]`: heading error in radians, positive left of track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..15]`: signed track curvature at 10 m, 20 m, ..., 100 m ahead.

## Reading reports
Training eligibility requires 6/6 finishes. The synthetic stress gate requires 4/4 finishes and zero off-track time. `penalty_time_s` is the training objective; lower is better. A DNF is capped at 120 seconds.

Compare minimum lateral margin, its track and progress, peak slip, first off-track location if any, sector speeds, braking fraction, throttle utilization, and per-track times. A margin below 0.8 m signals steering investigation; it is not a separate acceptance failure. Aggregate train gains can hide a weak corner or seed.

The current accepted c29 reaches 0.045 m margin on `S_tight_C` near progress 0.323, with 11.92 m/s peak slip. Compare trajectories around that location and check both stress tracks for a shifted worst point. If available, inspect the timing and signs of lateral error, heading error, slip, curvature, and steering saturation; do not infer causation from peak slip alone.

## Baselines and attribution
Keep the fastest eligible accepted driver as the global scoring fallback. For experiments, compare each variant against its own unchanged parent on every train and stress run, and compare eligible results against the global best. Use available archived eligible parents to explore different margin and time tradeoffs. c25 previously reported 0.889 m margin and 35.8778 s; verify and rerun it if available. Record missing source or telemetry instead of assuming reproducibility.

Record the exact parent and change, train time and finishes, stress finishes and off-track time, minimum stress margin and location, and peak slip where available. Compare seeds individually where available.

## Ablation and decision protocol
When a parent has less than 0.8 m margin or a stress gate rejects, prioritize isolated steering or curvature-feedforward tests. Fix that parent's entire speed and braking policy and vary one steering term at a time. Test lateral feedback, heading feedback, lateral-velocity damping, and feedforward gain or lookahead as separate hypotheses, including empirical sign checks. A combination of previously tested terms must be clearly labeled and compared with its constituent ablations and unchanged parent. Never confound a steering test with changes to speed limits, cornering acceleration, or braking.

A gate-passing branch with at least 0.8 m margin may be used for separate speed and braking tests with steering fixed. A theoretical curvature speed limit is a model to calibrate, not a grip guarantee. If a branch falls below 0.8 m or fails the stress gate, return to isolated steering tests on that branch.

Submit the fastest eligible improvement over the global best; if none exists, retain the global best. Also report the best eligible margin-preserving alternative and its train-time difference. The 0.8 m margin is a preferred exploration target; the mandatory gate remains 6/6 train finishes and 4/4 stress finishes with zero stress off-track time.