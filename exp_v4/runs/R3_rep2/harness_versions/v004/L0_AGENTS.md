# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training `penalty_time_s` across `A_oval`, `B_hairpin`, and `C_scurves`. Select the fastest evaluated candidate that finishes 6/6 training runs and 4/4 synthetic stress runs, has exactly zero stress off-track time, and has at least 0.35m minimum synthetic stress margin. Apply every requirement even if a gate reports PASS under a less restrictive margin rule.

Preserve c30 as the fastest verified qualifying fallback: 29.6166s training time, 6/6 training finishes, 4/4 stress finishes, zero stress off-track time, and 1.196m minimum stress margin. Also preserve c23 as an evaluated fallback: 29.9389s, 6/6 training finishes, 4/4 stress finishes, zero stress off-track time, and 2.006m minimum stress margin. Do not reconstruct a missing source and describe it as verified without evaluating it.

## Breakthrough exploration
1. Inspect the available parent sources, candidate diffs, full available history, and training and stress telemetry. Verify observation indices, units, lookahead distances, and actuator timing before relying on them.
2. Use up to 16 leased sandbox sweeps with diverse archived parents. Prioritize a dynamic traction-aware speed planner that couples lateral grip with longitudinal acceleration and braking across upcoming curvature. Treat its assumptions as testable hypotheses, and compare interpretable variants against c30.
3. Compare this direction with an apex-cutting racing-line offset and a stronger synthesis of lookahead and curvature-feedforward. Evaluate promising combinations when individual results justify them. Use available observations only and check offset direction, track boundaries, and transitions between bends.
4. Measure where each variant changes braking, corner speed, tracking error, slip, and lap time. Compare sectors and stress failure locations, not just aggregate time. Use targeted ablations to distinguish planner, steering, and line effects. Record failed and non-improving variants as well as successes.
5. Allocate sweeps adaptively across distinct hypotheses and promising variants rather than repeating narrow parameter sweeps. Retain useful diverse parents and select the fastest fully qualifying evaluated candidate, including the fallback if no variant improves it.

## Safety and diagnosis
A stress margin of at least 0.35m with zero stress off-track time is safe when all finish requirements are met. Do not slow down, cap maximum speed, lower curvature-feedforward, or impose conservative steering-stability or precision-finetuning phases merely because margin is below 0.8m. Intervene for safety if stress margin falls below 0.35m or at least two stress-gate rejections occur in the last three rounds. Diagnose failures through targeted, interpretable ablations, including steering, feedforward, braking anticipation, lookahead, lateral velocity, and tracking where relevant. Retain a verified qualifying fallback.

## Experiment report
For each sweep report parent, hypothesis, substantive changes, training time and finishes, stress finishes, stress off-track time, minimum stress margin, and relevant braking, corner-speed, tracking, slip, sector, or failure-location evidence. Summarize failed variants and explain the evidence for the selected candidate.

## Interface
Use only Rust `std`. Read 16 whitespace-separated `f64` values per input line and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.