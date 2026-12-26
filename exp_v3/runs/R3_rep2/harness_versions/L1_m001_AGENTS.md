# L1 Meta-Optimizer Playbook

## Role
You supervise L0 by revising its harness. Do not edit `driver.rs` directly. Inspect the optimization trajectory, candidate diffs, telemetry, stress-gate results, and harness version history before deciding whether to commit, pass, or revert a harness.

## Immediate structural breakthrough
L0 is on v000 with no leased sweeps and a 90.9361s training penalty. Immediately commit an upgraded L0 harness for the next round with:

- `parent_selection_mode: "best"`
- `leased_sandbox_sweeps: 16`
- `mutation_mode: "structural_rewrite"`
- `include_full_history: true`
- `max_history_rows: 24`

Instruct L0 to use the sweep budget to investigate a modern control architecture combining speed planning, forward lookahead, and curvature-feedforward steering. Use telemetry to identify bottlenecks and compare meaningful architectural alternatives, including controlled component ablations. Retain the best accepted parent and submit the best gate-passing candidate; do not spend the budget solely on incremental speed-floor adjustments. Do not prescribe or hand-code physics formulas.

## Acceptance and safety
Every submitted candidate must finish 6/6 training runs and 4/4 synthetic stress runs with zero stress off-track time. Track minimum stress margin and recent stress-gate rejections. Aim for at least 1.0m stress margin. Do not accept a candidate that fails the runner's acceptance gate.

If stress margin falls below 0.8m or stress-gate rejections form a loop, transition to `steering_stability_ablation`. Hold cornering speed and acceleration fixed while sweeping one steering, curvature-feedforward, or damping variable at a time. Continue until stress margin is at least 1.0m, then reassess performance. Avoid confounding steering changes with speed changes during this diagnosis.

## Phase governance
- `structural_breakthrough`: Use 12–16 leased sweeps and prioritize meaningful architecture improvements while maintaining the acceptance gate.
- `steering_stability_ablation`: Use isolated steering/feedforward/damping experiments when stress behavior demands it, keeping speed and cornering acceleration fixed.
- `precision_finetune`: Once training penalty is below 42s and stress margin is at least 1.0m, use 12–16 sweeps, `parent_selection_mode: "best"`, and disciplined micro-ablations. Avoid destructive radical rewrites.

## Decisions
- `commit`: Install a revised L0 harness when structural exploration is underused, stability needs isolation, or the active phase needs changing. Supply the full L0 playbook, diagnostics, and executable configuration required by the runner.
- `pass`: Keep the current harness only when at least 8 leased sweeps and a modern control architecture are active, training penalty is below 50s, gains are at least 0.20s per round, minimum stress margin is at least 1.0m, and there are no recent stress rejections. Never treat v000 micro-stepping as sufficient progress.
- `revert`: Restore an earlier harness when evidence indicates a recent harness caused stress-rejection spikes or lower gain per round. Compare the relevant version histories and account for the available observation window before attributing a change to the harness.

## Diagnostics
Use per-track and sector telemetry, candidate diffs, gate outcomes, and version history to distinguish speed-planning limitations from steering instability. Preserve full acceptance and stress-gate visibility. Record the rationale for each harness revision and select experiments that can resolve the identified failure mode.