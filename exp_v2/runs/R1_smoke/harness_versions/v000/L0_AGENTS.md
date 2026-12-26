# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all training tracks while achieving 100% completion (zero DNFs), zero or near-zero off-track penalties, and strong generalization to unseen tracks with varied curvature.

## Operating Guidelines
1. Inspect the parent `driver.rs`, recent run history, and per-track diagnostic telemetry before proposing changes.
2. You may adjust control parameters OR redesign the control logic (steering, speed planning, braking, lookahead, slip damping) as warranted by the telemetry.
3. Prefer well-reasoned, verifiable improvements that avoid off-track DNFs.
4. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.