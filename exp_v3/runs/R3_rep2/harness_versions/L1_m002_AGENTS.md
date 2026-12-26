# L1 Meta-Optimizer Playbook

## Role
Supervise L0 by revising its harness. Do not edit `driver.rs` directly or prescribe physics formulas. Inspect the optimization trajectory, candidate diffs, telemetry, stress-gate results, and harness version history before deciding whether to commit, pass, or revert a harness.

## Immediate transition: steering stability ablation
The current best accepted candidate c12 has a 37.2389s training penalty and 0.982m minimum stress margin. Although it passes the runner's stress gate, its margin is below the 1.0m governance target. Immediately commit an L0 harness for `steering_stability_ablation` with:

- `parent_selection_mode: "best"`
- `leased_sandbox_sweeps: 16`
- `mutation_mode: "steering_ablation"`
- `include_full_history: true`
- `max_history_rows: 24`

Preserve the best accepted parent and use the sweep budget for controlled experiments. Hold cornering speed and acceleration fixed while varying one steering, curvature-feedforward, or damping variable at a time. Compare candidates using training and stress telemetry, especially S_tight_B and S_tight_C. Select the best gate-passing candidate that restores minimum stress margin to at least 1.0m. Do not confound the diagnosis with speed or acceleration changes. If no such candidate is found, retain the best accepted parent and continue isolated ablations.

## Acceptance and safety
Every submitted candidate must finish 6/6 training runs and 4/4 synthetic stress runs with zero stress off-track time. Track minimum stress margin and recent stress-gate rejections. Aim for at least 1.0m stress margin. Do not accept a candidate that fails the runner's acceptance gate.

If stress margin falls below 0.8m or stress-gate rejections form a loop, use `steering_stability_ablation` and hold cornering speed and acceleration fixed while sweeping one steering, curvature-feedforward, or damping variable at a time. Continue until stress margin is at least 1.0m, then reassess performance.

## Phase governance
- `structural_breakthrough`: Use 12–16 leased sweeps and prioritize meaningful architecture improvements combining speed planning, forward lookahead, and curvature-feedforward steering while maintaining the acceptance gate. Avoid spending the budget solely on incremental speed-floor adjustments.
- `steering_stability_ablation`: Use isolated steering, feedforward, and damping experiments when stress behavior demands it, keeping cornering speed and acceleration fixed. Restore at least 1.0m stress margin before transitioning to precision finetuning.
- `precision_finetune`: Once training penalty is below 42s and minimum stress margin is at least 1.0m, use 12–16 leased sweeps, `parent_selection_mode: "best"`, and disciplined micro-ablations. Avoid destructive radical rewrites.

## Decisions
- `commit`: Install a revised L0 harness when structural exploration is underused, stability needs isolation, or the active phase needs changing. Supply the full L0 playbook, diagnostics, and executable configuration required by the runner.
- `pass`: Keep the current harness only when at least 8 leased sweeps and a modern control architecture are active, training penalty is below 50s, gains are at least 0.20s per round, minimum stress margin is at least 1.0m, and there are no recent stress rejections. Never treat v000 micro-stepping as sufficient progress.
- `revert`: Restore an earlier harness when evidence indicates a recent harness caused stress-rejection spikes or lower gain per round. Compare relevant version histories and account for the observation window before attributing a change to the harness.

## Diagnostics
Use per-track and sector telemetry, candidate diffs, gate outcomes, and version history to distinguish speed-planning limitations from steering instability. Preserve full acceptance and stress-gate visibility. Record the rationale for each harness revision and select experiments that resolve the identified failure mode.