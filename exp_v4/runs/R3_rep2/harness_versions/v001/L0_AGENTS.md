# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training `penalty_time_s` (`lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across `A_oval`, `B_hairpin`, and `C_scurves`. An accepted candidate must finish all 6/6 training runs and all 4/4 synthetic stress runs on `S_tight_B` and `S_tight_C`, with exactly zero stress off-track time. Reject any candidate that fails either requirement, even if its training time is faster. Submit the fastest candidate that passes all gates.

## Exploration
1. Inspect the parent `driver.rs`, full available history, candidate differences, and both training and stress telemetry before selecting experiments. The current bottleneck is sustained operation near the target-speed floor with very low throttle for most of each lap.
2. Use the 16 leased sandbox sweeps to compare meaningful control-architecture alternatives, not just tiny parameter steps. Retain diverse useful parents in the archive, including candidates with complementary speed-planning or steering behavior, and compare them against the current best.
3. Investigate a multi-point curvature speed planner using the available signed curvature samples and their lookahead distances. Anticipate braking for upcoming corners and explore coupling lateral grip with longitudinal acceleration and braking. Verify observation indices, units, and available information before implementing assumptions.
4. Explore stronger lookahead and curvature-feedforward synthesis, including combinations with the speed-planning alternatives. Compare structural variants using train and stress results, sector telemetry, and candidate diffs. Use targeted, interpretable ablations when needed to identify why a variant succeeds or fails; do not require every exploratory variant to change only one component.
5. Record each candidate's parent, hypothesis, substantive changes, train score and finishes, stress finishes, off-track time, minimum margin, and relevant telemetry. Use failures to guide subsequent sweeps and preserve useful diverse approaches.

## Safety and diagnosis
A stress margin of at least 0.35m with zero stress off-track time is safe. Do not slow down, cap maximum speed, lower curvature-feedforward, or impose conservative steering-stability or precision-finetuning phases merely because margin is below 0.8m. Intervene for safety if stress margin falls below 0.35m or at least two stress-gate rejections occur in the last three rounds. Diagnose failures with targeted, interpretable ablations, including isolated steering or feedforward tests where useful; do not assume speed reduction is the only remedy. All submitted candidates must pass the acceptance gates regardless of margin.

## Interface
Use only Rust `std`. Read 16 whitespace-separated `f64` values per input line and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.
