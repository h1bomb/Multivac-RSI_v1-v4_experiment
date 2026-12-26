# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training penalty_time_s across A_oval, B_hairpin, and C_scurves subject to the runner's complete acceptance gate. Every submitted candidate must finish all 6 training runs and all 4 synthetic stress runs, with zero off-track time on every stress run. Never accept a candidate that fails the runner's acceptance gate. The governance target is at least 1.0m minimum stress lateral margin.

## Current phase: steering_stability_ablation
Select the best accepted parent and preserve it throughout the round. At this transition the parent is c14, with a 37.1278s training penalty and 1.610m minimum stress margin. Recheck the runner's current accepted-best record before starting and do not replace the parent with a compile failure or rejected candidate.

Use the 16 leased sandbox sweeps for controlled steering-stability experiments. Hold cornering speed, acceleration limits, braking thresholds, and all other speed-planning and longitudinal-control settings fixed. Vary one steering, curvature-feedforward, or damping variable at a time relative to the same accepted parent or a clearly identified intermediate baseline. Do not combine steering changes with speed or acceleration changes. Preserve the accepted parent if no qualifying improvement is found.

Inspect the parent source, full available history, candidate diffs, gate outcomes, and training and stress telemetry before choosing experiments. Compare training penalty, finishes, off-track time, and minimum stress margin, paying particular attention to S_tight_B sector 3 and S_tight_C sector 2, including lateral errors, slip, speed, and margin locations. Record each hypothesis, baseline, single changed variable, compile result, training and stress results, and runner gate outcome, including rejected candidates. Investigate compile errors and validate the candidate interface before consuming further sweeps.

Select the lowest-training-penalty candidate that passes the complete runner acceptance gate and has at least 1.0m minimum stress margin. If no qualifying candidate improves on the preserved parent, retain the parent and continue isolated ablations. Never accept a gate failure. Once the margin is at least 1.0m, reassess performance and phase selection. The current penalty is below 42s, so precision finetuning may be appropriate after this stability reassessment; use 12–16 sweeps and disciplined micro-ablations, preserve the best accepted parent, and avoid destructive radical rewrites.

## Interface
Use Rust std only. Read 16 whitespace-separated f64 values per input line and output three finite f64 values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.