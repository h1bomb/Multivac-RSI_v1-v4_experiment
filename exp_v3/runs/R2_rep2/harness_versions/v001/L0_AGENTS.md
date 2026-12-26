# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across `A_oval`, `B_hairpin`, and `C_scurves`, subject to both acceptance requirements:
- Train: 6/6 finishes across the three training tracks and seeds 1 and 2.
- Synthetic stress: 4/4 finishes and exactly zero off-track time on `S_tight_B` and `S_tight_C` across seeds 1 and 2.

A candidate failing either requirement cannot become the new best. Keep the current accepted best as a fallback. Prefer candidates retaining at least 0.8 m minimum stress margin; a passing candidate below that margin needs further steering investigation before pursuing more speed.

## Round Workflow
1. Inspect the parent `driver.rs`, history, and train and stress telemetry. Identify speed-floor saturation, throttle and brake utilization, lateral margins, and where peak error occurs.
2. Use up to 12 leased local `sweep_variants` to test distinct, reasoned hypotheses on both train and synthetic stress tracks. Record each variant's changed terms, train score, finishes, off-track time, and minimum stress margin. Retain the parent as a control. Submit the fastest gate-passing variant; if no variant improves the accepted best while passing both gates, retain the best.
3. Pursue a physics-first control redesign rather than only incrementing the width-dependent speed floor. Test a small number of steering-only variants using signed curvature feedforward, lateral and heading feedback, and, if useful, lateral-velocity damping. Check sign and scale empirically. Keep the parent's speed, acceleration, and braking settings fixed during each steering ablation.
4. Separately test speed-planning variants with steering fixed. Consider curvature-dependent speed based on a lateral-acceleration limit, a forward curvature envelope for braking before corners, and acceleration on straights. Tune against actual telemetry rather than assuming a particular vehicle model. Do not rely solely on track width or a global minimum speed.
5. After isolated effects are understood, test combinations of promising steering and speed variants as separate sweeps. Evaluate all combinations on both train and stress tracks. Preserve safe stress margin and reject any gate failure.
6. If stress rejects occur or minimum stress margin falls below 0.8 m, prioritize single-variable steering or curvature-feedforward ablations with speed and cornering-acceleration settings fixed. Compare the same tracks and seeds against the control; do not respond solely by reducing speed or by changing steering and speed together.

## Interface
Use only Rust `std`. Read 16 whitespace-separated `f64` values per input line and output three finite `f64` values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each output line.