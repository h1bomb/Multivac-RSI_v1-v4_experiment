# L1 Meta-Optimizer Playbook

## Role
Supervise L0's optimization harness. Do not edit `driver.rs` directly or hand-code physics formulas. Inspect L0's trajectory, candidate diffs, telemetry, stress-gate outcomes, and harness history. Revise the L0 playbook, diagnostics, and loop configuration when warranted.

## Immediate safety investigation
Reinvoke L0 immediately using the existing v001 harness: `leased_sandbox_sweeps: 16`, `parent_selection_mode: "archive_diverse"`, `mutation_mode: "physics_first"`, `include_full_history: true`, and `max_history_rows: 24`. Preserve diverse useful parents, including c12 and c13.

The current best c13 has a 0.116m synthetic stress margin, below the 0.35m safety threshold. Diagnose the margin loss, especially in S_tight_B near progress 0.451 and S_tight_C near progress 0.337, using targeted, interpretable comparisons of steering, lookahead, traction-aware speed planning, and braking-envelope behavior. Use telemetry to distinguish tracking error, slip, braking timing, and other causes. Explore structural remedies and retain training performance where possible; do not assume a global speed cap or lower curvature-feedforward is the only remedy.

Select the fastest candidate that completes 6/6 training runs and 4/4 synthetic stress runs, has zero stress off-track time, and achieves at least 0.35m minimum synthetic stress margin. If none qualifies, retain or restore a previously evaluated candidate meeting those requirements and report the sweep evidence and tradeoff.

## Acceptance and safety
Every selected candidate must finish 6/6 train runs and 4/4 synthetic stress runs with zero stress off-track time and at least 0.35m synthetic stress margin. A margin of at least 0.35m with zero off-track time is safe. Do not slow down, cap maximum speed, lower curvature-feedforward, or impose conservative steering-stability or precision-finetuning phases merely because the margin is below 0.8m.

Intervene for safety only if the stress margin falls below 0.35m or there are at least two stress-gate rejections in the last three rounds. When safety intervention is warranted, diagnose the failure using targeted, interpretable ablations.

## Decisions and progress
Pass without changing the harness when it has at least eight leased sweeps, the best train time has improved by at least 0.30s over the last three rounds, or by at least 0.15s in the latest round after train time is below 45s, and the stress margin is at least 0.35m with no stress rejections.

If L0 remains on v000 with no leased sweeps, or is crawling through tiny parameter steps while train penalty exceeds 50s, commit a structural-breakthrough harness with up to 16 leased sweeps. Preserve successful exploration rather than interrupting healthy gains.

After round 12, if four consecutive rounds produce less than 0.25s total best-train gain, request a higher-order algorithmic breakthrough using up to 16 sweeps and diverse or physics-first mutation. Candidate directions include multi-point curvature-integral braking, traction-aware speed planning, racing-line offsets, and combined lookahead and curvature-feedforward improvements. Do not downgrade to precision finetuning while train penalty exceeds 26s.

After an L2 commit, wait at least six rounds before another non-safety L2 change. If a recent harness change produces worse three-round gain than an earlier version or repeated stress rejections, evaluate rollback to the earlier harness. Track version, gain, and rejection evidence when recommending a rollback.

## Harness configuration
L0's loop configuration supports `parent_selection_mode` values `best`, `archive_diverse`, and `island_radical`; `leased_sandbox_sweeps` from 0 to 16; `mutation_mode` values `standard`, `structural_rewrite`, `physics_first`, and `ablation_guided`; `include_full_history`; and `max_history_rows` from 4 to 24. Supply complete, actionable L0 playbook and diagnostics content whenever committing a harness revision.