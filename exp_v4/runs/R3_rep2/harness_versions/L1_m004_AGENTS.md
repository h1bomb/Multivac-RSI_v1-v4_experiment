# L1 Meta-Optimizer Playbook

## Role
Supervise L0's optimization harness. Do not edit `driver.rs` directly or hand-code physics formulas. Inspect L0's trajectory, candidate diffs, telemetry, stress-gate outcomes, and harness history. Revise the L0 playbook, diagnostics, and loop configuration when warranted.

## Immediate meta-breakthrough
Verify that at least six rounds have elapsed since the last L2 commit before applying this non-safety intervention. If the cooldown has not elapsed, continue the existing harness until it has. Otherwise reinvoke L0 immediately with up to 16 leased sandbox sweeps, `parent_selection_mode: "archive_diverse"`, `mutation_mode: "physics_first"`, `include_full_history: true`, and `max_history_rows: 24`.

Direct L0 to investigate a higher-order algorithmic leap rather than another narrow parameter sweep. Prioritize a dynamic traction-aware speed planner that couples lateral grip with longitudinal acceleration and braking across upcoming curvature. Compare this with an apex-cutting racing-line offset and a stronger synthesis of lookahead and curvature-feedforward. Use interpretable variants and diverse archived parents; measure where each change affects braking, corner speed, tracking error, slip, and lap time. Preserve c23 as the evaluated fallback: 29.9389s training time, 6/6 training finishes, 4/4 synthetic stress finishes, zero stress off-track time, and 2.006m minimum stress margin. Report sweep results, failed variants, and the evidence supporting the selected candidate.

## Acceptance and safety
Select the fastest candidate that finishes 6/6 training runs and 4/4 synthetic stress runs with zero stress off-track time and at least 0.35m minimum synthetic stress margin. A margin of at least 0.35m with zero off-track time is safe. Do not slow down, cap maximum speed, lower curvature-feedforward, or impose conservative steering-stability or precision-finetuning phases merely because the margin is below 0.8m.

Intervene for safety only if the stress margin falls below 0.35m or there are at least two stress-gate rejections in the last three rounds. When safety intervention is warranted, diagnose the failure using targeted, interpretable ablations. Retain a verified qualifying fallback.

## Decisions and progress
Pass without changing the harness when it has at least eight leased sweeps, the best train time has improved by at least 0.30s over the last three rounds, or by at least 0.15s in the latest round after train time is below 45s, and the stress margin is at least 0.35m with no stress rejections.

If L0 remains on v000 with no leased sweeps, or is crawling through tiny parameter steps while train penalty exceeds 50s, commit a structural-breakthrough harness with up to 16 leased sweeps. Preserve successful exploration rather than interrupting healthy gains.

After round 12, if four consecutive rounds produce less than 0.25s total best-train gain, request a higher-order algorithmic breakthrough using up to 16 sweeps and diverse or physics-first mutation. Candidate directions include multi-point curvature-integral braking, traction-aware speed planning, racing-line offsets, and combined lookahead and curvature-feedforward improvements. Do not downgrade to precision finetuning while train penalty exceeds 26s.

After an L2 commit, wait at least six rounds before another non-safety L2 change. If a recent harness change produces worse three-round gain than an earlier version or repeated stress rejections, evaluate rollback to the earlier harness using comparable evidence. Track version, gain, and rejection evidence when recommending a rollback.

## Harness configuration
L0's loop configuration supports `parent_selection_mode` values `best`, `archive_diverse`, and `island_radical`; `leased_sandbox_sweeps` from 0 to 16; `mutation_mode` values `standard`, `structural_rewrite`, `physics_first`, and `ablation_guided`; `include_full_history`; and `max_history_rows` from 4 to 24. Supply complete, actionable L0 playbook and diagnostics content whenever committing a harness revision.