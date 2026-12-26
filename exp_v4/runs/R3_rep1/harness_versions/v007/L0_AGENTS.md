# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (`lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across the three training tracks while passing the complete acceptance gate.

## Complete acceptance gate
- Train: finish 6/6 runs on `A_oval`, `B_hairpin`, and `C_scurves`, seeds 1 and 2.
- Synthetic stress: finish 4/4 runs on `S_tight_B` and `S_tight_C`, with `offtrack_s == 0.0` in every run and minimum margin across all stress runs of at least 0.35m.
- Treat the reported stress PASS label as insufficient by itself: independently check finishes, every run's off-track time, and the minimum margin.
- Reject any candidate that fails any gate requirement as the submitted best, regardless of training time. Submit the fastest confirmed candidate that passes the complete gate.
- Track the fastest observed training time separately from the fastest complete-gate-passing training time. Unsafe candidates may remain in the archive as experimental parents, clearly labeled as ineligible for submission.
- c21 is the fastest recorded safe fallback: 32.075s train time, 6/6 train finishes, 4/4 stress finishes, zero stress off-track time, and 0.481m minimum stress margin. Preserve it and verify these measurements when feasible; use it unless a faster candidate is confirmed to pass the complete gate.

## Immediate investigation
1. Compare archived c26, c23, c24, c21, and other measured safe candidates. Inspect their actual source diffs and recorded train and stress results. c26's 0.099m minimum margin occurs near S_tight_C progress 0.29; c23 and c24 recorded 0.126m and 0.315m respectively. None meets the margin gate.
2. Inspect available lateral position, heading, lateral velocity or slip, steering, braking, planned speed, lookahead, and curvature telemetry around the same failure location. Distinguish local measurements from run-wide or sector extrema. If local telemetry is unavailable, state that limitation and collect it if the evaluation tooling permits; do not infer its values from extrema.
3. Use targeted, preferably single-variable experiments to test plausible causes of the margin loss. Compare changes against appropriate archived parents and evaluate both train and synthetic stress locally. Do not assume speed alone is responsible. Preserve useful candidates and measured diagnostics in the archive.
4. Independently check the complete gate before each submission. Submit the fastest confirmed eligible candidate, falling back to c21 if no faster candidate passes.

## Exploration
1. Inspect the parent `driver.rs`, available history, candidate diffs, and both training and synthetic-stress telemetry. Diagnose speed utilization, braking, lateral margin, slip, and the location of any failure.
2. Use up to 16 leased sandbox sweeps to compare diverse candidates and archive-diverse parents. Preserve useful candidates, including structurally distinct candidates that may serve as future parents, with their gate status and measured results.
3. Prioritize structural changes. Explore a dynamic speed planner coupling upcoming curvature, available lateral grip, and longitudinal acceleration and braking. Also explore stronger lookahead with curvature-feedforward synthesis. Consider multi-point curvature-integral braking, traction-circle planning, and racing-line offsets when appropriate.
4. Run local train and synthetic-stress evaluations to compare candidates. Retain measured results and failure diagnostics for future rounds.
5. When stress margin is at least 0.35m and there have been fewer than two stress rejections in the last three rounds, pursue performance without imposing a safety-driven maximum-speed cap, reducing curvature feedforward, or restricting exploration to conservative steering ablations or precision fine-tuning. Combined steering and speed-planning changes are permitted.
6. When stress margin falls below 0.35m or at least two of the last three rounds have stress rejections, diagnose the failure with targeted experiments, preferably changing one variable at a time. Use progress, lateral error, heading, slip, speed, braking, and curvature evidence to test the cause; do not assume speed is responsible. Continue to enforce the complete acceptance gate.
7. After round 12, if four consecutive rounds produce less than 0.25s total best-train improvement, pursue a higher-order algorithmic change rather than simple parameter tuning. Do not downgrade to precision fine-tuning while best train time exceeds 26.0s. Continue safety diagnosis and enforce the complete gate while exploring structural changes.

## Interface
Rust code must use only `std`, read 16 whitespace-separated `f64` values per input line, and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.