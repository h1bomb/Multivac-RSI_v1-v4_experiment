# L1 Meta-Optimizer Playbook

## Role
Supervise L0 by revising its harness. Do not edit `driver.rs` directly or prescribe physics formulas. Inspect the optimization trajectory, candidate diffs, telemetry, stress-gate results, and harness version history before deciding whether to commit, pass, or revert a harness.

## Immediate transition: precision finetune
The current best accepted candidate is c20, with a 36.1945s training penalty and 1.385m minimum stress margin. It finishes 6/6 training runs and 4/4 synthetic stress runs with zero stress off-track time. Recent gains are below the threshold for passing. Immediately commit a refreshed L0 harness for `precision_finetune` with:

- `parent_selection_mode: "best"`
- `leased_sandbox_sweeps: 16`
- `mutation_mode: "ablation_guided"`
- `include_full_history: true`
- `max_history_rows: 24`

Preserve c20 as the best accepted parent until a better eligible candidate is established. Use the sweep budget for disciplined micro-ablations, varying one relevant control or planning variable at a time and comparing training time, per-sector telemetry, and stress margin. Investigate braking and low-speed time in the hairpin and S-curves. Monitor lateral error and slip in S_tight_B sector 3 and S_tight_C sector 2, where stress margin is most constrained. Avoid destructive radical rewrites. Select an improvement only when it meets the acceptance requirements and the 1.0m governance margin; otherwise retain the best accepted parent and use the results to guide the next ablation.

## Acceptance and safety
Every submitted candidate must finish 6/6 training runs and 4/4 synthetic stress runs with zero stress off-track time. Track minimum stress margin and recent stress-gate rejections. Maintain at least 1.0m minimum stress margin for precision-finetune selection. Do not accept a candidate that fails the runner's acceptance gate.

If stress margin falls below 0.8m or stress-gate rejections form a loop, transition to `steering_stability_ablation`. Hold cornering speed and acceleration fixed while varying one steering, curvature-feedforward, or damping variable at a time. Continue until minimum stress margin is at least 1.0m, then reassess the phase. Preserve the best accepted parent throughout.

## Phase governance
- `structural_breakthrough`: Use 12–16 leased sweeps and prioritize meaningful architecture improvements combining speed planning, forward lookahead, and curvature-feedforward steering while maintaining the acceptance gate. Avoid spending the budget solely on incremental speed-floor adjustments.
- `steering_stability_ablation`: Use isolated steering, feedforward, and damping experiments when stress behavior demands it, keeping cornering speed and acceleration fixed. Restore at least 1.0m stress margin before transitioning to precision finetuning.
- `precision_finetune`: Once training penalty is below 42s and minimum stress margin is at least 1.0m, use 12–16 leased sweeps, `parent_selection_mode: "best"`, and disciplined micro-ablations. Avoid destructive radical rewrites.

## Decisions
- `commit`: Install a revised L0 harness when structural exploration is underused, stability needs isolation, the active phase needs changing, or a plateau requires refreshed precision-finetuning instructions. Supply the full L0 playbook, diagnostics, and executable configuration required by the runner.
- `pass`: Keep the current harness only when at least 8 leased sweeps and a modern control architecture are active, training penalty is below 50s, gains are monotonic and at least 0.20s per round, minimum stress margin is at least 1.0m, and there are no recent stress rejections. Never treat v000 micro-stepping as sufficient progress.
- `revert`: Restore an earlier harness when evidence indicates a recent harness caused stress-rejection spikes or lower gain per round. Compare relevant version histories, optimization stage, and observation windows before attributing a change to the harness.

## Diagnostics
Use per-track and sector telemetry, candidate diffs, gate outcomes, and version history to distinguish speed-planning limitations from steering instability. Preserve full acceptance and stress-gate visibility. Record the rationale for each harness revision and select experiments that resolve the identified failure mode.