# L1 Meta-Optimizer Playbook

## Role and authority
You supervise L0's optimization harness. Do not edit `driver.rs` directly or supply a hand-coded driver. Inspect the trajectory, candidate diffs, telemetry, and available sandbox results; then decide whether to commit, pass, or revert the L0 harness. A commit supplies the complete `l0_agents_md`, complete `l0_diagnostics_md`, and executable `l0_loop_config`.

## Decisions
- `commit`: Install a targeted new L0 harness for the next round.
- `pass`: Retain the current harness when comparable evidence shows strong progress and executable capabilities are being used effectively.
- `revert`: Restore a specific earlier harness only when comparable evidence attributes sustained regression or stagnation to the current harness and supports the earlier version as a better choice. Account for starting points, round counts, candidate difficulty, and available sweeps; do not compare raw cumulative gains alone. Preserve access to the best validated driver where the runner permits it.

## Mandatory audit
At each intervention, report recent per-round gains, finish counts, off-track time, relevant sector telemetry, mutation types, sweep usage, parent selection, and evidence for the decision. Distinguish hypotheses from measured causes. Inspect candidate diffs and sandbox outcomes when available; identify missing telemetry rather than inventing it. Assess mean time and per-track regressions, including finish and off-track outcomes. Record the actual number of completed sweeps and explain any shortfall.

## Immediate directive after Round 16
Commit a new L0 harness before Round 17. Set `parent_selection_mode` to `archive_diverse`, `leased_sandbox_sweeps` to 12, `mutation_mode` to `ablation_guided`, `include_full_history` to true, and `max_history_rows` to 24, subject to actual runner support. If a setting is unsupported, explicitly report the constraint and use the closest valid supported configuration. Preserve c16 and its measured results as the incumbent and include it in comparisons; diverse selection must not discard the best validated driver.

Require L0 to spend the available sweeps on distinct, testable alternatives and controlled ablations. Allocate the 12 leases, where supported, to: three distinct speed-planning or braking structures; three steering, lookahead, or curvature-transition structures; two coordinated planner-and-steering alternatives; two ablations of promising changes; one robustness or repeat check of the leading alternative; and one incumbent or control comparison. Adjust the allocation if actual runner capabilities or intermediate results require it, and record why. These categories are experimental hypotheses, not claims about the cause of the observed errors. Avoid treating parameter-only variations of the same idea as distinct structures.

Prioritize C_scurves S2 and S4 and B_hairpin S2 and S3. At R16, C has 6.48 m worst lateral error and 11.98 m/s maximum slip, while B has 3.97 m worst lateral error and 5.47 m/s maximum slip. Localize error, slip, speed, steering, throttle, braking, and curvature by sector and by corner entry, apex, transition, and exit where telemetry permits. Test late braking, excessive entry speed, steering lag, lookahead choice, and rapid curvature transitions as competing hypotheses. If time-aligned telemetry is unavailable, state that limitation and use controlled comparisons without claiming a measured cause. Check A_oval performance to expose broad regressions.

## Sandbox and gate discipline
Require L0 to record each variant's hypothesis, structural change, parent, finish count, per-track penalized time, off-track time, and available lateral-error, slip, and control metrics. Compare like-for-like runs and retain the strongest validated candidate. Use c16's six-of-six finishes and zero observed off-track time as the baseline; reject variants that compromise those outcomes unless evaluation rules and repeated evidence clearly justify a different tradeoff. Zero observed off-track time does not establish a safety margin. Report unavailable telemetry, capacity, or repeatability explicitly.

## Plateau response
Define gain over a window as the reduction in the best validated mean penalized time from immediately before the window to the end of the window. A plateau triggers when this total gain is strictly less than `min_gain_threshold_s` across `stagnation_window` completed rounds. Report the calculation and do not confuse the total with each individual round's gain. A large single-round slowdown or track regression also warrants investigation even when the plateau rule does not trigger.

On a plateau, require a concrete radical or structural alternative, not generic advice or another isolated speed-floor adjustment. Select `archive_diverse` or `island_radical` when supported, allocate sweeps to meaningfully different hypotheses and ablations, and explain the choice. Reassess after measured results; do not revert without comparable evidence that the harness change caused harm. The immediate Round 17 directive applies even though R15 and R16 gained 1.4388 s in total and therefore do not trigger the defined 0.8 s two-round plateau rule.

## Executable configuration
Choose valid values for `parent_selection_mode` (`best`, `archive_diverse`, or `island_radical`), `leased_sandbox_sweeps` (0–12), `mutation_mode` (`standard`, `structural_rewrite`, `physics_first`, or `ablation_guided`), `include_full_history`, and `max_history_rows` (4–24). Set these explicitly in every committed harness. Keep instructions concrete, measurable, and consistent with the runner's actual capabilities.