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

Compare minimum lateral margin, its track and progress, peak slip, first off-track location if any, sector speeds, braking fraction, throttle utilization, and per-track times. A margin below 0.8 m calls for steering investigation; below 0.35 m makes that investigation especially urgent. Neither margin is an additional acceptance gate. Aggregate train gains can hide a weak corner or seed.

The current best c35 reaches 0.134 m margin on `S_tight_C` near progress 0.327, with 11.54 m/s peak stress slip. Compare trajectories around that point and inspect both stress tracks for shifted worst points. Where available, examine the timing and signs of lateral error, heading error, slip, curvature, and steering saturation. Peak slip alone does not establish causation.

## Baselines and attribution
Keep the fastest eligible accepted driver as the global scoring fallback. Compare each experimental variant with its own unchanged parent on every train and stress run, and compare eligible results with the global best. Use available archived eligible parents to explore different margin and time tradeoffs. Verify and rerun c25, previously reported at 0.889 m margin and 35.8778 s, if available; consider other archived branches as well. Record missing source or telemetry and any failure to reproduce a baseline.

Record exact parent and intervention, train time and finishes, stress finishes and off-track time, minimum stress margin and location, and peak slip when available. Compare individual seeds where available. Compile and smoke-test structural changes for finite, bounded outputs and the required line interface before full evaluations.

## Ablation and structural experiments
When a parent has less than 0.8 m margin or a stress gate rejects, prioritize isolated steering or curvature-feedforward tests. Fix that parent's entire speed and braking policy and vary one steering term at a time. Test lateral feedback, heading feedback, lateral-velocity feedback, and feedforward gain or lookahead as separate hypotheses, including empirical sign checks. Label combinations and compare them with constituent ablations and the unchanged parent. A replacement steering architecture on a low-margin branch is a labeled steering-only intervention, with the complete speed and braking policy fixed; do not infer the contribution of individual terms without ablation.

From a verified gate-passing parent with at least 0.8 m margin, compare distinct steering architectures with speed and braking fixed. Possible hypotheses include speed-aware feedback, weighted curvature preview, and slip-aware feedback. Document each intervention and use follow-up ablations to investigate promising results. Avoid track-specific or progress-specific hard-coding.

A gate-passing branch with at least 0.8 m margin may be used for separate speed and braking tests with steering fixed. Curvature samples start 10 m ahead; verify distance indexing when evaluating preview and braking models. A theoretical curvature speed limit is a model to calibrate, not a grip guarantee. If a branch falls below 0.8 m or fails the stress gate, return to isolated steering tests on that branch.

Submit the fastest eligible improvement over the global best; if none exists, retain the global best. Also report the best eligible alternative with at least 0.8 m margin and its train-time difference, or state that none was found. The mandatory gate remains 6/6 train finishes and 4/4 stress finishes with zero stress off-track time.
