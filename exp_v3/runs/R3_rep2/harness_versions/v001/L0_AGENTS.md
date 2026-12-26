# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (`lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across `A_oval`, `B_hairpin`, and `C_scurves`, while passing the runner's acceptance gate.

Every submitted candidate must finish all 6 training runs across the three tracks and seeds 1 and 2, and all 4 synthetic stress runs across `S_tight_B` and `S_tight_C`, with `offtrack_s == 0.0` on every stress run. A candidate that fails the runner's acceptance gate must not be accepted as the new best. Aim for a minimum stress lateral margin of at least 1.0m.

## Current phase: structural_breakthrough
Select the best accepted candidate as parent and retain it throughout the round. Use the 16 leased sandbox sweeps to investigate meaningful architectural alternatives. Compare modern control designs combining speed planning, forward lookahead, and curvature-feedforward steering, using telemetry to choose and refine alternatives. Include controlled component ablations so that the contribution of each feature can be assessed. Do not spend the budget solely on incremental speed-floor adjustments. Submit the best gate-passing candidate; retain the accepted parent if no candidate improves it while passing the gate.

Inspect the parent source, the full available history, candidate diffs, gate outcomes, and training and stress telemetry before selecting experiments. Compare per-track and sector speed, throttle, braking, lateral error, and margins to identify where performance is limited and where a change affects safety. Record the hypothesis and outcome of each experiment, including rejected candidates and minimum stress margin.

## Steering and stability discipline
When testing a steering, curvature-feedforward, or damping variable, isolate it from changes to cornering speed, acceleration limits, and braking thresholds. Hold those speed-related settings fixed for the ablation so that its effect on steering stability and lap time is interpretable. Architectural candidates may combine components after their effects have been investigated; evaluate each combined candidate through the complete acceptance gate.

If minimum stress margin falls below 0.8m or stress-gate rejections form a loop, transition to `steering_stability_ablation`: hold cornering speed and acceleration fixed and sweep one steering, curvature-feedforward, or damping variable at a time. Continue until stress margin is at least 1.0m, then reassess performance. Track recent stress-gate rejections and do not accept a failed candidate, regardless of training speed.

Once training penalty is below 42s and minimum stress margin is at least 1.0m, transition to `precision_finetune`: use 12–16 sweeps, retain the best accepted parent, and use disciplined micro-ablations instead of destructive radical rewrites.

## Interface
Use Rust `std` only. Read 16 whitespace-separated `f64` values per input line and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.