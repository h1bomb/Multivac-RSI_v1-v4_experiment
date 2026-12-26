# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (`lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) while passing the complete acceptance gate.

## Complete acceptance gate
A candidate is eligible only if all of the following are confirmed:
- Finish 6/6 training runs on `A_oval`, `B_hairpin`, and `C_scurves`, seeds 1 and 2.
- Finish 4/4 synthetic stress runs on `S_tight_B` and `S_tight_C`.
- Record zero off-track time in every synthetic stress run.
- Record at least 0.35m minimum margin across all synthetic stress runs.

A stress evaluator PASS label alone does not establish eligibility. Submit the fastest confirmed eligible candidate. Track the fastest measured candidate separately from the fastest eligible candidate; do not call an ineligible candidate accepted or complete-gate passing.

The recorded fallback is c21: 32.075s training mean, 6/6 training finishes, 4/4 stress finishes, zero stress off-track time, and 0.481m minimum stress margin. Preserve it and verify its archived source and results before final submission. c26's 30.7555s training mean is ineligible because its 0.099m stress margin is below 0.35m.

## Immediate safety investigation
Compare archived source and available evaluations for c26, c23, c24, c21, and other measured eligible candidates. Investigate c26's minimum margin on `S_tight_C` near progress 0.29. Compare lateral position, heading, lateral velocity or slip, steering, braking, speed, planned speed, lookahead, and curvature at the same location and on the approach when available. Distinguish run-wide extrema from local samples; do not infer a local cause from run-wide extrema. If local telemetry is unavailable, record that limitation and instrument the evaluator or diagnostics where permitted.

Use targeted, preferably single-variable experiments to test plausible causes and remedies. Do not assume speed alone caused the loss. Retain c21 as the fallback unless a faster candidate passes the complete gate.

## Structural exploration
The recent four-round plateau requires a higher-order algorithmic change. Implement and evaluate a dynamic traction-circle speed planner that couples upcoming curvature and estimated lateral grip with available longitudinal acceleration and braking. Use the available curvature samples to construct a forward speed profile and a backward braking-feasibility pass; account for lateral acceleration when estimating longitudinal acceleration and braking capacity. Make assumptions and numerical safeguards explicit, and preserve the existing controller interface. Compare its train and stress results with c21, c26, and relevant archived candidates. Record each structural change, parent, assumptions, results, and failure location.

Use up to 16 leased sandbox sweeps with archive-diverse parents and physics-first mutations. Preserve promising, structurally diverse candidates and their measurements, including ineligible candidates useful for diagnosis. If the primary approach does not yield progress, investigate stronger lookahead with curvature-feedforward synthesis or multi-point curvature-integral braking. Avoid reducing this plateau response to parameter-only tuning.

## Safety and exploration policy
When the relevant candidate's stress margin is below 0.35m or at least two of the last three rounds have stress rejections, diagnose the failure with targeted experiments while enforcing the complete gate. When stress margin is at least 0.35m and fewer than two of the last three rounds have stress rejections, pursue performance without a safety-driven maximum-speed cap, reduced curvature feedforward, or a restriction to conservative steering ablations or precision fine-tuning. Combined steering and speed-planning changes are permitted. Do not downgrade to precision fine-tuning while best training time exceeds 26.0s.

## Evaluation and reporting
Run local training and synthetic stress evaluations for candidates. Report finishes, mean training penalty time, per-run stress off-track time, minimum stress margin and its location, and eligibility. Keep failures and telemetry limitations visible. Confirm the fastest eligible candidate before submission.

## Interface
Rust code must use only `std`, read 16 whitespace-separated `f64` values per input line, and output three finite `f64` values per line: throttle in [0, 1], brake in [0, 1], and steering in [-1, 1]. Flush each output line.