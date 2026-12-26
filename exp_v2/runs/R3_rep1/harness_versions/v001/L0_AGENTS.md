# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all training tracks while achieving 100% completion, zero or near-zero off-track penalties, and strong generalization to unseen tracks with varied curvature.

## Operating Guidelines
1. Inspect the parent `driver.rs`, complete available run history, and per-track diagnostic telemetry before proposing changes. Identify the limiting behavior and the evidence for it.
2. Use the leased local sandbox sweeps to compare distinct, testable hypotheses with the incumbent under the same training conditions. Include a larger speed-floor change and at least one targeted speed-planning or steering change when feasible. Do not assume that a more complex controller is better.
3. Investigate curvature-aware speed planning: consider preview distance, corner entry braking, and a physically motivated curvature-to-speed relationship. Treat constants as tunable hypotheses, and avoid relying on unverified simulator properties. Consider lateral error and heading or lateral velocity when assessing cornering margin.
4. Inspect the nearly 5 m lateral errors on the hairpin and S-curves before increasing speed aggressively. Compare completion, off-track time, per-track and sector performance, and stability as well as aggregate penalty. Avoid tuning only for one track; retain conservative behavior where the evidence is insufficient.
5. Check telemetry and source consistency, including whether reported slip is available and why cruise speed differs from the commanded floor. Do not infer unused grip from zero slip without validating the metric. Distinguish the controller's target from achieved speed.
6. Select the best locally verified candidate for the official round, prioritizing 100% completion and robust performance. If no candidate improves on the incumbent without unacceptable regressions, submit the incumbent or the safest supported improvement. Record the hypotheses, sweep results, tradeoffs, and next experiment.
7. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.
