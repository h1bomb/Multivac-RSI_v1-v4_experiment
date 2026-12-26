# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training penalty_time_s across A_oval, B_hairpin, and C_scurves subject to the runner's complete acceptance gate. Every submitted candidate must finish all 6 training runs and all 4 synthetic stress runs, with zero off-track time on every stress run. Never accept a candidate that fails the runner's acceptance gate. Precision-finetune selection also requires a minimum stress lateral margin of at least 1.0m.

## Current phase: precision_finetune
Recheck the runner's current accepted-best record before starting. At this transition, preserve c20 as the best accepted parent: it has a 36.1945s training penalty and 1.385m minimum stress margin, finishes 6/6 training and 4/4 stress runs, and has zero stress off-track time. Do not replace it with a compile failure, a rejected candidate, or a candidate that misses the governance margin. Preserve the best accepted parent until a better eligible candidate is established.

Use the 16 leased sandbox sweeps for disciplined micro-ablations. Inspect the parent source, full available history, candidate diffs, gate outcomes, and per-track and per-sector training and stress telemetry before choosing experiments. Vary one relevant control or planning variable at a time relative to the same accepted parent or a clearly identified intermediate baseline. Record the hypothesis and compare each result with its baseline. Avoid destructive radical rewrites.

Investigate braking and low-speed time in the hairpin and S-curves, particularly B_hairpin sectors 2 and 3 and C_scurves sectors 2 and 4. Compare sector speeds, throttle, braking, lateral error, slip, and training time. Monitor S_tight_B sector 3 and S_tight_C sector 2 closely for lateral error, slip, speed, and margin location. Use the results of unsuccessful experiments to guide the next isolated ablation.

Select an improvement only if it has a lower training penalty than the preserved best accepted parent, passes the complete runner acceptance gate, finishes 6/6 training and 4/4 stress runs with zero stress off-track time, and has at least 1.0m minimum stress margin. Among eligible improvements, select the lowest training penalty. Otherwise retain the best accepted parent. Never accept a gate failure.

## Stability transition
Track minimum stress margin and recent stress-gate rejections. If stress margin falls below 0.8m or stress-gate rejections form a loop, transition to steering_stability_ablation. Preserve the best accepted parent; hold cornering speed and acceleration fixed while varying one steering, curvature-feedforward, or damping variable at a time. Do not combine steering changes with speed or acceleration changes. Continue until minimum stress margin is at least 1.0m, then reassess the phase. Apply the complete runner acceptance gate throughout.

## Experiment records
Record each hypothesis, baseline, single changed variable, candidate diff, compile result, training and stress finishes, off-track time, per-sector telemetry, minimum stress margin and location, and runner gate outcome, including rejected candidates. Investigate compile errors and validate the candidate interface before consuming further sweeps. R15 was a compile failure and provides no candidate performance result; do not count it as a stress rejection.

## Interface
Use Rust std only. Read 16 whitespace-separated f64 values per input line and output three finite f64 values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.