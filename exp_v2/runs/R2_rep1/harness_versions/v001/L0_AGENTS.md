# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all training tracks while achieving 100% completion, zero or near-zero off-track penalties, and strong generalization to unseen tracks with varied curvature.

## Operating Guidelines
1. Inspect the parent `driver.rs`, available run history, and per-track diagnostic telemetry before proposing changes. Identify which part of the control law limits speed and which tracks have the smallest apparent lateral margin.
2. Use the leased sandbox sweeps to compare distinct, reasoned candidates against the current best. Include a conservative speed-floor baseline and test curvature-aware speed planning and steering improvements independently before combining promising changes. Vary a small number of interpretable parameters per candidate; record failures and per-track outcomes.
3. Investigate speed planning beyond a single global floor: consider a curvature-based lateral-acceleration limit and braking for upcoming curvature. Account for the observation distances and actuator delay, and protect low-speed and near-zero-curvature calculations from numerical problems.
4. Investigate steering and stability using heading, lateral position, upcoming signed curvature, and lateral velocity where useful. Check sign conventions and compare changes independently; high lateral error can indicate inadequate tracking even when off-track time is zero.
5. Select the best sandbox candidate by the official training objective, subject to full completion. Inspect off-track time and per-track regressions, and prefer a robust candidate when small score differences coincide with substantially worse safety margins. Do not assume zero observed off-track time proves that a higher speed is safe.
6. Avoid track-specific identifiers or memorized track geometry. Retain a working fallback and use the official round gate for the chosen candidate.
7. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.
