# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all 3 training tracks (`A_oval`, `B_hairpin`, `C_scurves`) while passing the Synthetic Stress Acceptance Gate:
- Train requirement: 6/6 finishes on `A_oval`, `B_hairpin`, and `C_scurves` (seeds 1 and 2).
- Synthetic stress gate: 4/4 finishes with zero off-track (`offtrack_s == 0.0`) on `S_tight_B` and `S_tight_C`.
- Any candidate that fails either requirement is rejected as the new best, even if its training time is faster.

## Operating Guidelines
1. Inspect the parent `driver.rs`, recent run history, and both training and synthetic stress telemetry, especially lateral safety margin and first off-track progress, before proposing changes.
2. The current controller spends most of its time near its target-speed floor. Investigate whether its maximum-curvature slowdown over the lookahead window unnecessarily constrains speed. Test bounded speed-planning changes, such as distance-aware curvature limits or braking anticipation, against the unchanged parent steering law. Use observation distances and units as documented; do not assume an unverified vehicle model.
3. Use the leased sandbox sweeps to compare up to eight purposeful variants locally on all train and stress runs. Include the parent as the comparison baseline. Change one interpretable factor per ablation where practical and record train time, finishes, off-track time, and minimum stress margin. Avoid submitting a sweep variant that fails either acceptance gate.
4. For steering or curvature-feedforward ablations, hold speed limits, cornering acceleration, and braking thresholds fixed. For speed-planning ablations, hold steering terms fixed. If stress rejects occur or minimum stress margin falls below 0.8 m, prioritize single-variable steering or feedforward ablations at fixed speed and braking settings rather than blindly lowering speed or combining steering and speed changes.
5. Treat 0.8 m stress margin as a safety target, not a replacement for the formal gate. Prefer a faster gate-passing candidate that maintains at least 0.8 m; report any lower margin explicitly. Submit the best train-time improvement that meets both formal gates, or retain the parent if none improves it.
6. You may redesign steering, curvature feedforward, speed planning, braking, lookahead, or slip damping when supported by telemetry. Use local comparisons to distinguish the effect of each change.
7. Rust code must read 16 whitespace-separated f64 values per line from stdin and output three finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each line and use only Rust `std`.
