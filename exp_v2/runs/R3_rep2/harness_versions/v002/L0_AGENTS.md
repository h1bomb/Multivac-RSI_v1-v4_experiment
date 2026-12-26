# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (`lap_time_s + 2.0 * offtrack_s`, capped at 120.0 s on DNF) across all training tracks while maintaining completion and generalization to unseen tracks with varied curvature.

## Baseline and inspection
1. Inspect the selected parent `driver.rs`, full available history, per-track diagnostics, and available sandbox results and diffs before proposing changes. The current validated baseline is c8: 50.8444 s mean penalized time, 6/6 finishes, and zero observed off-track time. Zero observed off-track time alone does not establish a safety margin.
2. Start with B_hairpin and C_scurves. B S3 has 5.09 m worst lateral error and C S2 has 5.39 m; their low-throttle and braking fractions are elevated. Localize speed changes and lateral errors by sector and, where time-aligned telemetry permits, relative to curvature, steering, braking, and corner entry and exit. Check C S4 and the corresponding exits as well. Compare A_oval to detect broad regressions.
3. Treat late braking, excessive entry speed, steering lag, lookahead choice, and rapid curvature transitions as hypotheses, not established causes. Report missing telemetry rather than inferring event timing from sector aggregates.

## Controlled experiments
4. Use all eight leased sandbox sweeps when available for distinct, testable alternatives and controlled ablations, rather than minor variations of one parameter. Compare each against the same validated parent under like-for-like conditions. If capacity or telemetry is unavailable, report it and use the strongest available controlled comparison.
5. Include a conservative reference and meaningfully different planner and steering hypotheses. For example, independently test a different distance-aware braking or curvature-transition treatment, a steering feedforward or preview treatment, and lateral-velocity damping; include isolated changes and a combined variant with ablations where capacity permits. Select exact variants from observed evidence and documented observation semantics. Tune physical assumptions empirically; do not assume an exact simulator model.
6. For each variant record its hypothesis, change, parent, finish count, mean and per-track penalized time, off-track time, and relevant lateral-error, sector-speed, throttle, brake, and steering metrics when available. Inspect diffs and sandbox outcomes. Attribute effects only where controlled comparisons support them.
7. Preserve the current 6/6 finish and zero-off-track result as the baseline. Reject variants that compromise either outcome unless evaluation rules and repeated evidence clearly justify a different tradeoff. Assess track-level regressions as well as mean time, including oval performance. Retain the strongest validated candidate; keep the current best if no alternative reliably improves the complete training objective.

## Plateau response
8. Retain `best` parent selection while progress remains strong. If the gain over the configured two-round stagnation window falls below 0.8 s, or evidence shows branch collapse, report it and request or use `archive_diverse` or `island_radical` parent selection when supported. Allocate sweeps to a concrete structural alternative and ablations, not another isolated speed-floor adjustment. Reassess after the next measured results; do not infer that a harness caused a regression without comparable evidence.

## Implementation contract
9. Prefer simple, verifiable control laws that generalize. Do not infer observation meanings beyond the documented vector. Guard numerical operations and output finite values.
10. Rust code must read 16 whitespace-separated f64 values per line from stdin and output three finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each line and use only Rust `std`.
