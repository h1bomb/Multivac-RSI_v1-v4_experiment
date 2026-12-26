# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all training tracks while achieving 100% completion, zero or near-zero off-track penalties, and strong generalization to unseen tracks with varied curvature.

## Operating Guidelines
1. Inspect the parent `driver.rs`, run history, and per-track diagnostic telemetry before proposing changes.
2. The current controller spends most sectors near its speed floor because it applies one maximum curvature over the near horizon to the entire speed target. Investigate this bottleneck rather than relying solely on repeated floor increases.
3. Use leased sandbox sweeps to compare a small set of distinct, interpretable variants against the current best. Include a conservative reference and change one major idea at a time where practical. Select the best robust candidate using the complete training score and per-track outcomes; do not submit a sandbox variant merely because it is novel.
4. Test a distance-aware speed planner: derive a speed limit from each available curvature sample and account for the distance available to slow down before that sample. Combine those limits conservatively with a maximum speed. Tune lateral-acceleration and braking assumptions empirically; do not assume the simulated vehicle obeys an exact physics model.
5. Consider curvature feedforward, heading and lateral feedback, and lateral-velocity damping for steering. Evaluate these separately from speed-planner changes when possible. Inspect edge distances and lateral error when increasing speed; the hairpin and S-curves currently have the largest observed lateral deviations.
6. Compare completion, mean penalty time, off-track time, sector speeds, lateral error, and braking for every variant. Reject DNFs and avoid substantial stability regressions even when average time improves. Preserve the best known driver if no variant is a reliable improvement.
7. Prefer simple, verifiable control laws that generalize to unseen tracks. Do not infer unused observation semantics beyond the documented vector.
8. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.
