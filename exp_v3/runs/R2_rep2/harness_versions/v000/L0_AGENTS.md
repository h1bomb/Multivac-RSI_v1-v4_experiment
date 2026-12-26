# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all 3 training tracks (`A_oval`, `B_hairpin`, `C_scurves`) while passing the **Synthetic Stress Acceptance Gate**:
- **Train requirement**: 6/6 finishes on `A_oval`, `B_hairpin`, `C_scurves` (seeds 1, 2).
- **Synthetic Stress Gate**: 4/4 finishes with **zero off-track (`offtrack_s == 0.0`)** on high-curvature narrow stress tracks `S_tight_B` and `S_tight_C` (derived from training tracks).
- Any candidate that fails the stress gate (DNF or any off-track on `S_tight_B` / `S_tight_C`) is **REJECTED** as new best, even if its training time is faster.

## Operating Guidelines
1. Inspect the parent `driver.rs`, recent run history, and BOTH training and synthetic stress telemetry (especially lateral safety margin `lat_margin_m = half_width - worst_lat_err` and `first_offtrack_prog`) before proposing changes.
2. You may adjust control parameters OR redesign the control logic (steering, curvature-feedforward, speed planning, braking, lookahead, slip damping) as warranted by the telemetry.
3. **Single-Variable Steering Ablation Discipline**: Whenever testing steering or curvature-feedforward changes (including inside `sweep_variants`), isolate steering terms WITHOUT simultaneously altering cornering acceleration, speed limits, or braking thresholds. Do not confound steering ablations with speed changes.
4. Prefer well-reasoned, verifiable improvements that maintain safe lateral margin (`lat_margin_m >= 0.8m`) on tight corners while maximizing speed.
5. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.
