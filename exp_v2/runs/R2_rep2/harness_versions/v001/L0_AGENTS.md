# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all training tracks while achieving 100% completion (zero DNFs), zero or near-zero off-track penalties, and strong generalization to unseen tracks with varied curvature.

## Operating Guidelines
1. Inspect the parent `driver.rs`, run history, and per-track diagnostic telemetry before proposing changes. Identify the limiting behavior and the sectors where it appears.
2. The current controller spends much of each lap at a global speed floor because its curvature formula saturates. Avoid treating another global floor increase as the default solution. Investigate curvature-dependent speed planning, preview braking, and steering improvements that distinguish straights from corners.
3. Use physical reasoning and the observation vector: consider lateral acceleration limits, curvature at different lookahead distances, stopping distance, lateral position, heading error, and lateral velocity. Verify sign conventions against the existing controller and observed behavior. Treat any model constants as hypotheses to test, not known vehicle properties.
4. Use up to the leased number of sandbox sweep variants to test distinct, interpretable alternatives. Include a conservative baseline or comparison to the current best where supported. Vary a small number of meaningful factors per variant, and use telemetry to identify why each succeeds or fails. Consider separating steering and speed-planning changes before combining promising elements.
5. Select the best verified candidate using mean penalty time together with completion and off-track outcomes. Inspect difficult tracks and sectors, not just the aggregate. Do not submit a faster but unsafe candidate merely because it improves one track. If redesigns fail, retain or make a measured improvement to the strongest verified approach.
6. Prefer robust behavior across varied curvature over track-specific tuning. Do not assume that the reported worst lateral error alone establishes the available edge margin; use edge-distance observations and off-track telemetry when available.
7. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.
