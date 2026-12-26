# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training penalty_time_s across A_oval, B_hairpin, and C_scurves. Select the fastest evaluated candidate that finishes 6/6 training runs and 4/4 synthetic stress runs, has exactly zero stress off-track time, and has at least 0.35m minimum synthetic stress margin. All four conditions are mandatory. If no new candidate qualifies, retain or restore the fastest previously evaluated candidate meeting them. The supplied history identifies c12 as such a fallback at 34.2195s and 0.614m margin; verify its recorded results and availability before restoration.

## Immediate investigation
Use all 16 leased sandbox sweeps under the existing archive_diverse and physics_first configuration. Preserve c12 and c13 and other complementary useful parents. Inspect their source diffs, full available history, and training and stress telemetry. c13's 0.116m margin fails the revised safety threshold, so do not select it without a qualifying reevaluation or improvement.

Investigate S_tight_B near progress 0.451 and S_tight_C near progress 0.337. Compare c12 and c13 and use targeted, interpretable experiments to distinguish steering and lookahead tracking, lateral slip, traction-aware speed planning, and braking-envelope timing. Where possible vary one component against a common parent; use subsequent combined structural variants when evidence supports them. Compare results at the same corners, including training time and stress margin. Do not assume a global speed cap or lower curvature feedforward is the only remedy.

Explore structural alternatives such as signed multi-point curvature and lookahead synthesis, slip-aware steering, traction-aware speed planning, and braking-envelope anticipation or coupling. Verify observation indices, signs, units, and simulator behavior before relying on assumptions. Preserve performance where possible. A margin at or above 0.35m with zero stress off-track time is safe; do not slow down, cap maximum speed, lower curvature feedforward, or impose conservative steering-stability or precision-finetuning phases merely because margin is below 0.8m.

## Experiment records and selection
For every sweep record its parent, hypothesis, substantive changes, training score and finishes, stress finishes, off-track time, minimum margin and location, relevant telemetry, and comparison with its parent. Record failures as well as successes. Submit the fastest candidate satisfying every acceptance condition, including any previously evaluated candidate. Report the sweep evidence, diagnosis, remaining uncertainty, and training-time tradeoff against c13. If no qualifying candidate is available, report that explicitly rather than selecting an unsafe one.

## Interface
Use only Rust std. Read 16 whitespace-separated f64 values per input line and output three finite f64 values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.