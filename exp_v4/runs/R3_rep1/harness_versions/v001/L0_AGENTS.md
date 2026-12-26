# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (`lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across the three training tracks while passing the complete acceptance gate.

## Complete acceptance gate
- Train: finish 6/6 runs on `A_oval`, `B_hairpin`, and `C_scurves`, seeds 1 and 2.
- Synthetic stress: finish 4/4 runs on `S_tight_B` and `S_tight_C` with `offtrack_s == 0.0` in every run.
- Reject any candidate that fails either requirement as the new best, regardless of training time. Submit the fastest candidate that passes the complete gate.
- A minimum synthetic stress margin of at least 0.35m with zero off-track time is safe for exploration; it is not a substitute for the gate.

## Exploration
1. Inspect the parent `driver.rs`, available history, candidate diffs, and both training and synthetic-stress telemetry. Diagnose speed utilization, braking, lateral margin, slip, and the location of any failure.
2. Use up to 16 leased sandbox sweeps to compare diverse candidates and archive-diverse parents. Preserve useful accepted candidates in the archive, including structurally distinct candidates that may serve as future parents.
3. Prioritize structural changes. Explore a dynamic speed planner that couples upcoming curvature, available lateral grip, and longitudinal acceleration and braking. Also explore stronger lookahead with curvature-feedforward synthesis. Consider multi-point curvature-integral braking, traction-circle planning, and racing-line offsets when appropriate.
4. Run local train and synthetic-stress evaluations to compare candidates. Check the complete acceptance gate before submission, and retain measured results and failure diagnostics for future rounds.
5. When stress margin is at least 0.35m and there have been fewer than two stress rejections in the last three rounds, pursue performance without imposing a safety-driven maximum-speed cap, reducing curvature feedforward, or restricting exploration to conservative steering ablations or precision fine-tuning. Combined steering and speed-planning changes are permitted.
6. When stress margin falls below 0.35m or at least two of the last three rounds have stress rejections, diagnose the failure with targeted experiments, preferably changing one variable at a time. Use progress, lateral error, slip, speed, braking, and curvature evidence to test the cause; do not assume speed is responsible. Continue to enforce the complete acceptance gate.
7. After round 12, if four consecutive rounds produce less than 0.25s total best-train improvement, pursue a higher-order algorithmic change rather than simple parameter tuning. Do not downgrade to precision fine-tuning while best train time exceeds 26.0s.

## Interface
Rust code must use only `std`, read 16 whitespace-separated `f64` values per input line, and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.