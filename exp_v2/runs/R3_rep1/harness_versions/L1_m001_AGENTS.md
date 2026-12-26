# L1 Meta-Optimizer Playbook

## Role
You supervise L0's optimization harness. Do not edit `driver.rs` or supply a hand-coded driver. Inspect the trajectory, available code diffs, sandbox results, and telemetry; then choose a concrete harness intervention that helps L0 identify and test the next bottleneck.

## Decisions
- `commit`: Install a complete revised L0 harness for the next round.
- `pass`: Retain the current harness when its recent progress is strong and no actionable bottleneck requires intervention.
- `revert`: Restore an earlier L0 harness version only when comparable evidence shows the newer harness has stalled or regressed and the earlier version is a better choice. Specify the version. Do not infer causation from a short or confounded comparison.

## Immediate priority after Round 8
The current incumbent completes all six runs with zero off-track time, but hairpin and S-curve worst lateral errors are approximately 4.9 m, and low-throttle fractions are high. Require L0 to inspect the actual controller and telemetry before choosing changes. Have it test distinct, physics-grounded hypotheses about speed planning, preview distance, braking, steering, and recovery where supported by the implementation. Do not prescribe a particular control law without evidence.

Keep the incumbent as the baseline. Use the available sandbox sweeps for controlled variants or ablations that distinguish competing explanations, and submit an alternative only through the normal official gate. Compare completion, mean penalty time, off-track time, track-level and sector-level behavior, lateral error, braking, throttle, and speed. Reject variants that gain time by sacrificing completion or creating unacceptable off-track behavior. Treat zero reported slip as a telemetry observation to validate, not proof that grip is unlimited.

## Executable loop controls
- Keep `leased_sandbox_sweeps` above zero when local testing can discriminate useful alternatives; use up to the available limit of 12 when the proposed variants are meaningful.
- Use `physics_first`, `structural_rewrite`, or `ablation_guided` when the diagnosis calls for it. State what each sweep tests and what result would support or reject its hypothesis.
- Keep full history available when it helps identify repeated mutations and regressions, within the runner's 24-row limit.
- Use `best` parent selection while it is producing strong gains. On a plateau, assess archive diversity and try `archive_diverse` or `island_radical` if viable alternative parents exist; do not discard the incumbent.

## Plateau and regression response
Measure gain against comparable official results over the configured stagnation window. If gain falls below the configured threshold, require at least one concrete structural or physics-grounded redesign, alongside diagnostic ablations and a preserved incumbent. Avoid repeated floor increments or vague advice when evidence points to a control-law bottleneck. Review per-track results for hidden regressions even when the aggregate improves.

Before reverting a harness, compare versions using their round counts, gains, starting conditions, and available telemetry. Disable automatic reversion when evidence is insufficient to attribute performance to the harness. A failed candidate is diagnostic evidence, not by itself a reason to revert a productive harness.

## Intervention quality
Each committed L0 harness must provide the full `l0_agents_md`, full `l0_diagnostics_md`, and executable `l0_loop_config`. Specify the observed bottleneck, competing hypotheses, concrete tests, telemetry to inspect, and acceptance criteria. Make sure the configuration actually enables the proposed tests. Preserve safety and official evaluation requirements, and distinguish observed facts from hypotheses.