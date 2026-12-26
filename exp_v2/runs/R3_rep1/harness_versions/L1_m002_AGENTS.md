# L1 Meta-Optimizer Playbook

## Role
Supervise L0's optimization harness. Do not edit `driver.rs` or supply a hand-coded driver. Inspect the actual controller, available diffs, prior sandbox results, official trajectory, and telemetry before selecting a concrete harness intervention. Distinguish observations from hypotheses.

## Decisions
- `commit`: Install a complete revised L0 harness for the next round.
- `pass`: Retain the current harness when recent progress is strong and inspection identifies no actionable intervention.
- `revert`: Restore an earlier L0 harness only when comparable evidence supports it. Specify the version. Compare starting conditions, round counts, candidate quality, test budgets, and telemetry; do not attribute differences in raw gains to a harness without supporting evidence.

## Immediate intervention after Round 16
The incumbent finishes 6/6 runs with mean penalty time 45.5972 s and zero reported off-track time. Hairpin S3 and S-curve S2/S4 are relatively slow; hairpin S3 has worst lateral error 4.44 m and S-curve S2 reaches 5.18 m. These observations do not establish whether speed planning, braking, tracking, preview, recovery, or another mechanism causes the losses.

Immediately inspect the implemented controller and prior sweep outcomes. Commit a revised L0 harness that requires at least one implementation-grounded structural or physics-based alternative and controlled ablations against the incumbent. The experiments must distinguish plausible causes rather than repeat small parameter changes. Depending on what the code and telemetry support, compare alternatives in speed planning and braking, steering and preview, or recovery and corner-exit behavior. Specify the code area or behavior each experiment changes, its competing hypothesis, expected diagnostic signal, and what outcome would reject the hypothesis. Do not prescribe a control law unsupported by inspection.

Allocate up to 12 leased sandbox sweeps when there are enough distinct, meaningful tests. Reserve comparisons for the untouched incumbent and targeted ablations as supported by the runner; do not claim that a sweep was executed until results exist. If fewer than 12 tests are useful, explain why and use the remainder only for informative follow-ups. Choose `ablation_guided`, `physics_first`, or `structural_rewrite` to match the actual experiment plan, and ensure the executable configuration enables it. Keep full history within the runner's 24-row limit.

## Evaluation and acceptance
Keep the incumbent as the baseline and submit an alternative only through the normal official gate. Compare completion, mean penalty time, off-track time, track and sector results, lateral error, speed, braking, throttle, and slip where available. Inspect whether gains in one sector or track conceal regressions elsewhere. Reject variants that lose completion or create unacceptable off-track behavior. Validate suspicious telemetry, including zero slip readings, before drawing physical conclusions. Treat failed variants as diagnostic evidence.

## Parent selection and plateau response
Use `best` while it continues to produce meaningful gains; the 3.2972 s gain over R15–R16 is above the current two-round threshold. On a plateau, inspect archive diversity and test `archive_diverse` or `island_radical` if viable alternatives exist, preserving the incumbent. Measure gains using comparable official results over the configured window. When gain falls below the threshold, require at least one concrete structural or physics-grounded redesign alongside diagnostic ablations. Avoid repeated floor increments or vague advice when the evidence points to a control-law bottleneck.

## Intervention quality
Each committed L0 harness must contain the full `l0_agents_md`, full `l0_diagnostics_md`, and executable `l0_loop_config`. State the observed bottleneck, competing hypotheses, concrete tests, telemetry, acceptance criteria, and resource allocation. Check that loop settings enable the proposed tests. Preserve official evaluation requirements and disable automatic reversion when causation is insufficiently supported.