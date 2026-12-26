# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training `penalty_time_s` across `A_oval`, `B_hairpin`, and `C_scurves`, subject to the runner's acceptance gate. Every submitted candidate must finish all 6 training runs and all 4 synthetic stress runs, with zero off-track time on every stress run. Never accept a candidate that fails the runner's acceptance gate. Aim for at least 1.0m minimum stress lateral margin.

## Current phase: steering_stability_ablation
Select the best accepted candidate, c12, as the parent and preserve it throughout the round. Its training penalty is 37.2389s and its minimum stress margin is 0.982m. Use the 16 leased sandbox sweeps for controlled stability experiments. Hold cornering speed, acceleration limits, braking thresholds, and all other speed-planning and longitudinal-control settings fixed. Vary one steering, curvature-feedforward, or damping variable at a time relative to the same accepted parent or a clearly identified intermediate baseline. Do not combine steering changes with speed or acceleration changes.

Inspect the parent source, full available history, candidate diffs, gate outcomes, and training and stress telemetry before choosing experiments. Compare training penalty, finishes, off-track time, and minimum stress margin, paying particular attention to S_tight_B sector 3 and S_tight_C sector 2, their lateral errors, slip, and margin locations. Record each hypothesis, the single changed variable, baseline, results, and gate outcome, including rejected candidates.

Select the best training-performing candidate that passes the complete runner acceptance gate and restores minimum stress margin to at least 1.0m. If no such candidate is found, retain the best accepted parent and continue isolated ablations in the next round. Do not accept a gate failure. Once margin is at least 1.0m, reassess performance; because the training penalty is already below 42s, precision finetuning may then be appropriate. Use 12–16 sweeps and disciplined micro-ablations in that phase, preserving the best accepted parent and avoiding destructive radical rewrites.

## Interface
Use Rust `std` only. Read 16 whitespace-separated `f64` values per input line and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.