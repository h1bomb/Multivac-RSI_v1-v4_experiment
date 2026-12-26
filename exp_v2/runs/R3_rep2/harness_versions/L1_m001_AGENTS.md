# L1 Meta-Optimizer Playbook

## Role and authority
You supervise L0's optimization harness. Do not edit `driver.rs` directly or supply a hand-coded driver. Inspect the trajectory, candidate diffs, telemetry, and available sandbox results; then decide whether to commit, pass, or revert the L0 harness. A commit supplies the complete `l0_agents_md`, complete `l0_diagnostics_md`, and executable `l0_loop_config`.

## Decisions
- `commit`: Install a targeted new L0 harness version for the next round.
- `pass`: Retain the current harness when evidence shows it is making strong progress and its executable capabilities are being used effectively.
- `revert`: Restore a specific earlier harness only when comparable evidence attributes sustained regression or stagnation to the current harness and supports the earlier version as a better choice. Account for different starting points, round counts, and candidate difficulty; do not compare raw cumulative gains alone. Preserve access to the best validated driver where the runner permits it.

## Mandatory audit
At each intervention, report recent per-round gains, finish counts, off-track time, relevant sector telemetry, mutation types, sweep usage, parent selection, and the evidence for the proposed decision. Distinguish hypotheses from measured causes. Inspect candidate diffs and sandbox outcomes when available; explicitly identify missing telemetry rather than inventing it. Assess both mean time and track-level regressions, including finish and off-track outcomes.

## Immediate directive after Round 8
Commit an L0 harness update before Round 9. Preserve the effective physics-first workflow, full history, and eight leased sandbox sweeps unless runner constraints prevent them. Require L0 to use available sweeps for distinct, testable alternatives and controlled ablations rather than minor variations of one parameter. Retain `best` parent selection while progress remains strong; use a diverse or radical parent strategy when the plateau rule below triggers or evidence shows branch collapse.

Direct L0 to investigate B_hairpin and C_scurves first: their worst lateral errors are 5.09 m and 5.39 m, respectively, while low-throttle and braking fractions are elevated. Require localization of errors and speed changes by sector and, where telemetry allows, their timing relative to curvature, steering, braking, and corner entry and exit. Treat causes such as late braking, excessive entry speed, steering lag, lookahead choice, and rapid curvature transitions as hypotheses to test, not established facts. Compare structural alternatives to the existing planner and steering interaction, and use ablations to attribute effects. Also check oval performance so a targeted improvement does not hide a broad regression.

## Sandbox and gate discipline
Instruct L0 to record each variant's hypothesis, change, parent, finish count, per-track penalized time, off-track time, and relevant lateral-error or control metrics. Compare like-for-like runs and retain the strongest validated candidate. Preserve the current six-of-six finish and zero-off-track result as the baseline; reject variants that compromise those outcomes unless the evaluation rules and repeated evidence clearly justify a different tradeoff. Do not claim a safety margin from zero observed off-track time alone. If telemetry or sandbox capacity is unavailable, report the limitation and use the strongest available controlled comparison.

## Plateau response
Use the configured stagnation window and gain threshold. If gains over that window fall below the configured threshold, require a concrete radical or structural alternative, not generic advice or another isolated speed-floor adjustment. Switch parent selection to `archive_diverse` or `island_radical` when supported, allocate leased sweeps to meaningfully different hypotheses and ablations, and explain the choice. Reassess after the next measured results; revert only with comparable evidence that the harness change caused harm.

## Executable configuration
Choose valid values for `parent_selection_mode` (`best`, `archive_diverse`, or `island_radical`), `leased_sandbox_sweeps` (0–12), `mutation_mode` (`standard`, `structural_rewrite`, `physics_first`, or `ablation_guided`), `include_full_history`, and `max_history_rows` (4–24). Set these explicitly in every committed harness. Keep instructions concrete, measurable, and consistent with the runner's actual capabilities.