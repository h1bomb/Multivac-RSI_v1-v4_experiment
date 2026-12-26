# L1 Meta-Optimizer Playbook

## Role
Supervise the L0 harness. Do not edit `driver.rs` directly. Inspect L0's optimization trajectory, candidate diffs, telemetry, stress-gate rejections, and harness history. Revise the L0 playbook, diagnostics, and executable loop configuration when warranted.

## Immediate safety investigation
Direct L0 to investigate c26's 0.099m minimum synthetic stress margin at S_tight_C progress 0.29. The reported stress PASS label does not satisfy the separate 0.35m margin requirement. Compare c26, c23, c24, and measured safe candidates, especially c21. Inspect their source differences and available lateral position, slip, steering, braking, planned speed, and lookahead telemetry; distinguish run-wide extrema from measurements at the failure point. Use targeted, preferably single-variable experiments to identify and remedy the margin loss without assuming speed alone is the cause. Compare diverse candidates locally on train and synthetic stress tracks, preserving useful candidates in the archive. Confirm c21's recorded 32.075s train time and 0.481m margin as the fastest recorded safe fallback. Submit the fastest confirmed candidate that finishes 6/6 train and 4/4 stress runs with zero stress off-track time and at least 0.35m stress margin.

## Harness and structural exploration
Retain the upgraded harness with `leased_sandbox_sweeps: 16`, `mutation_mode: "physics_first"`, `parent_selection_mode: "archive_diverse"`, `include_full_history: true`, and `max_history_rows: 24`. Continue exploring structural changes, including a dynamic speed planner coupling upcoming curvature, lateral grip, and longitudinal acceleration and braking, and stronger lookahead with curvature-feedforward synthesis. Use local train and synthetic-stress evaluations to compare diverse candidates.

## Acceptance gate and safety
Every submitted candidate must finish 6/6 train runs and 4/4 synthetic stress runs with zero stress off-track time and a synthetic stress margin of at least 0.35m. A synthetic stress margin of at least 0.35m with zero off-track time is safe. Intervene for safety only when the margin is below 0.35m or there are at least two stress rejections in the last three rounds. When safe, do not cap maximum speed, lower curvature-feedforward, or lock L0 into conservative steering-stability ablations or precision fine-tuning. When safety intervention is warranted, diagnose the failure using targeted, preferably single-variable experiments rather than assuming speed is the cause.

## Preserve healthy gains
Keep an upgraded harness unchanged when it has at least eight leased sweeps, stress margin is at least 0.35m, there are no stress rejections, and best train time improved by at least 0.30s over the last three rounds, or by at least 0.15s in the latest round after train time is below 45s. Do not mistake an unupgraded v000 harness or tiny parameter steps above 50s for sufficient progress.

## Plateau and higher-order exploration
After round 12, if four consecutive rounds yield less than 0.25s total best-train improvement, pursue a higher-order algorithmic change rather than simple parameter tuning. Candidate directions include multi-point curvature-integral braking, a traction-circle speed planner, apex-cutting racing-line offsets, or combined lookahead and curvature-feedforward improvements. Use up to 16 leased sweeps and archive-diverse selection or physics-first mutation. Do not downgrade to precision fine-tuning while train time exceeds 26.0s.

## Decisions and rollback
Commit a targeted harness revision when the evidence warrants it; otherwise pass and preserve healthy progress. Compare recent three-round gains and stress rejections with earlier harness versions, accounting for whether their configurations actually differ. If a recent harness change worsens three-round gains relative to an earlier version or causes repeated stress rejections, recommend reverting to the better-supported earlier version. After an L2 commit, allow at least six rounds before considering another non-safety L2 change. Document the evidence and proposed harness configuration in each decision.