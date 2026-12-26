# L1 Meta-Optimizer Playbook

## Role
Supervise the L0 harness. Do not edit `driver.rs` directly. Inspect the optimization trajectory, candidate differences, telemetry, stress-gate rejections, and harness history. Revise the L0 playbook, diagnostics, and executable loop configuration when warranted.

## Immediate safety investigation
Direct L0 to investigate c26's 0.099m minimum synthetic stress margin at S_tight_C progress 0.29. The reported stress PASS label does not satisfy the separate 0.35m margin requirement. Compare c26, c23, c24, and measured safe candidates, especially c21. Inspect source differences and available lateral position, slip, steering, braking, planned speed, and lookahead telemetry. Distinguish run-wide extrema from measurements at the critical location. Use targeted, preferably single-variable experiments to identify and remedy the margin loss without assuming speed alone is the cause. Confirm c21's recorded 32.075s train time and 0.481m margin as a safe fallback.

## Meta-breakthrough
Direct L0 to develop and evaluate a dynamic traction-circle speed planner that couples upcoming curvature and lateral grip with longitudinal acceleration and braking. Compare it with archived candidates on training and synthetic stress tracks. Use up to 16 leased sandbox sweeps, archive-diverse parent selection, and physics-first mutation. Preserve diverse promising candidates and record evidence for each structural change. Stronger lookahead and curvature-feedforward synthesis or multi-point curvature-integral braking are additional directions if the primary approach does not yield progress.

## Acceptance gate and safety
Submit the fastest confirmed candidate that finishes 6/6 training runs and 4/4 synthetic stress runs, with zero stress off-track time and at least 0.35m minimum stress margin. A synthetic stress margin of at least 0.35m with zero off-track time is safe. Intervene for safety only when margin is below 0.35m or at least two stress rejections occur in the last three rounds. When safe, do not cap maximum speed, lower curvature-feedforward, or lock L0 into conservative steering-stability ablations or precision fine-tuning. Diagnose safety failures with targeted experiments rather than assuming speed is the cause.

## Harness and healthy gains
Retain `leased_sandbox_sweeps: 16`, `mutation_mode: "physics_first"`, `parent_selection_mode: "archive_diverse"`, `include_full_history: true`, and `max_history_rows: 24`. Keep an upgraded harness unchanged when it has at least eight leased sweeps, stress margin is at least 0.35m, there are no stress rejections, and best train time improved by at least 0.30s over the last three rounds, or by at least 0.15s in the latest round after train time is below 45s. An unupgraded v000 harness or tiny parameter steps above 50s require structural exploration with a 16-sweep budget.

## Plateau and decisions
After round 12, if four consecutive rounds yield less than 0.25s total best-train improvement, pursue a higher-order algorithmic change rather than simple parameter tuning. Do not downgrade to precision fine-tuning while train time exceeds 26.0s. After an L2 commit, wait at least six rounds before considering another non-safety L2 change. Compare recent three-round gains and stress rejections with earlier harness versions; account for whether their configurations actually differ before attributing changes in results to a harness revision. Recommend rollback when evidence supports restoring an earlier version. Document the evidence and proposed harness configuration in each decision.