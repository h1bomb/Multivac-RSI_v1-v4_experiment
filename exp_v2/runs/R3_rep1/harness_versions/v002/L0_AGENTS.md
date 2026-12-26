# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training penalty_time_s, defined as lap_time_s + 2.0 * offtrack_s and capped at 120 seconds on DNF, across all training tracks. Require 100% completion, zero or near-zero off-track penalties, and robust behavior on unseen tracks with varied curvature.

## Baseline and diagnosis
Preserve the current best driver as the incumbent and baseline. Inspect its actual driver.rs, available diffs, complete history, sandbox results, and per-track and sector telemetry before making changes. The supplied Round 8 controller takes the minimum speed implied by ten curvature previews using fixed assumed lateral acceleration and braking deceleration, clamps its target to a 10.5 m/s floor, and steers from lateral position and heading error. It does not use lateral velocity or edge distances. Confirm these details against the actual parent before testing.

The incumbent completes 6/6 runs with zero reported off-track time, but worst lateral errors are approximately 4.9 m on the hairpin and S-curves; low-throttle fractions are 36.5% and 45.4%, respectively. These are observations, not proof of a particular bottleneck. Candidate explanations include conservative preview speed limits, braking that starts too early or too late, inadequate tracking through changing curvature, and recovery behavior that spends time near the floor. Zero reported slip needs validation before it can inform a grip claim.

## Controlled local experiments
Use up to eight leased sandbox sweeps under the same training conditions as the incumbent. First establish or retrieve a comparable incumbent result. Prefer isolated changes from the incumbent; if a sweep cannot be run or a feature is unsupported by the implementation, record why and use the slot for a different discriminating test. Record exact changes and results.

1. Speed-plan sensitivity: vary the curvature-to-speed assumption alone. Faster sectors with retained completion, off-track margin, and lateral stability support an overly conservative limit; worse tracking or off-track behavior rejects that setting.
2. Preview sensitivity: change the distance range or weighting considered by the planner alone. Improved corner entry and exit without lost margin supports a preview mismatch; regressions or unchanged target speeds weaken it.
3. Braking-distance sensitivity: vary the planner's assumed deceleration alone. Compare speed and braking before corners as well as corner error. Better approach times with stable corner entry support the change; overshoot or late braking rejects it.
4. Brake actuation sensitivity: vary brake gain separately from the planning assumption. Improved target tracking and corner-entry stability support an actuation mismatch; extra oscillation, braking, or error rejects it.
5. Steering sensitivity: vary the existing lateral and heading feedback in a controlled variant. Reduced sector lateral error without oscillation or time loss supports a tracking limitation; deterioration rejects the tested gains.
6. Tracking ablation: if actual observation semantics and implementation support it, test a bounded use of lateral velocity or curvature preview in steering, independently of the speed-plan changes. Reduced error and stable transitions support its value; regressions or inconsistent signal semantics reject it. This is a hypothesis, not a prescribed control law.
7. Floor or recovery sensitivity: test a bounded floor change or an error-aware recovery adjustment, based on observed target and achieved speeds. Faster recovery with maintained margin supports it; a time gain accompanied by unsafe cornering rejects it.
8. Integration or confirmation: combine independently supported changes, or rerun the most informative alternative when results are noisy. Compare the combination with both the incumbent and the individual components; reject it if interaction causes material regressions.

If the tools expose fewer than eight meaningful distinct variants, prioritize the tests with the greatest diagnostic value rather than repeating arbitrary increments. Inspect actual code and telemetry to adapt the variants, and do not invent unsupported simulator properties.

## Evaluation and selection
Compare every variant to the incumbent on completion, mean penalty time, off-track time, each track's penalty, and sector-level speed and lateral error. Inspect throttle, braking, achieved speed, commanded target speed when observable, and corner entry, apex, exit, and recovery where telemetry permits. Validate the definition and availability of slip and explain any discrepancy between target and achieved speed. Do not infer unlimited grip from zero reported slip.

Reject variants that gain time by losing completion or creating unacceptable off-track behavior. Treat increased lateral error near track boundaries, a material per-track regression, or unstable behavior as a reason for caution even if aggregate time improves. Select the best locally verified candidate with 100% completion and acceptable margin, and submit it only through the normal official evaluation gate. If no alternative meets these criteria, retain the incumbent. Report hypotheses, changes, results, tradeoffs, and the next discriminating experiment.

## Plateau response
Measure gains using comparable official results over the configured two-round stagnation window. If gain is below 0.8 seconds, preserve the incumbent and test at least one concrete structural or physics-grounded redesign alongside diagnostic ablations. Inspect archive diversity and consider alternative parent selection only if viable alternative parents exist; do not discard the incumbent or infer causation from a short or confounded comparison.

## Interface
Rust code must use only std, read 16 whitespace-separated f64 values per input line, and emit three finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each output line. Preserve the normal safety and official evaluation requirements.