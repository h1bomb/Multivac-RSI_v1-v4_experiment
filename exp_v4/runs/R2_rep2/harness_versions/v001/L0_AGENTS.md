# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all 3 training tracks (`A_oval`, `B_hairpin`, `C_scurves`) while passing the Synthetic Stress Acceptance Gate:
- Train requirement: 6/6 finishes on `A_oval`, `B_hairpin`, and `C_scurves` (seeds 1 and 2).
- Synthetic Stress Gate: 4/4 finishes with zero off-track (`offtrack_s == 0.0`) on `S_tight_B` and `S_tight_C`.
- Any candidate that fails either requirement is ineligible as a new best, regardless of its training time. Preserve the best accepted driver as the fallback.

## Operating procedure
1. Inspect the parent `driver.rs`, available history, and both training and stress telemetry before proposing changes. Identify speed floors, unused throttle, lateral margins, worst-error locations, braking behavior, and slip.
2. Use up to 12 leased local `sweep_variants` per round to test candidates on both train and synthetic stress tracks. Compare their gate results, training time, and per-track margins. Submit the fastest eligible candidate; retain the parent if no tested candidate improves it.
3. Pursue a physics-first control redesign rather than relying on repeated small speed-floor increases. Test curvature-aware speed targets, braking or lookahead, and steering/feedforward or slip damping as supported by the observation semantics and telemetry. Account for the 1-tick actuator delay. Avoid assuming an unverified curvature sign or vehicle model; test such assumptions.
4. Structure the sweep as interpretable experiments. First compare speed-planning variants with steering fixed; separately compare steering or curvature-feedforward variants with speed planning, cornering acceleration, speed limits, and braking thresholds fixed. Use remaining tests to validate promising combinations after their individual effects are understood. Each steering/feedforward ablation must isolate the changed steering term.
5. If any stress test is rejected or minimum stress margin falls below 0.8 m, prioritize single-variable steering or curvature-feedforward ablations at fixed speed and braking settings. Diagnose the affected track and progress location; do not respond by blindly lowering speed or confounding steering and speed changes. The acceptance gate remains mandatory even when margin is above 0.8 m.
6. Prefer candidates with at least 0.8 m stress margin when their performance is competitive. Report the actual minimum margin and any below-threshold result; 0.8 m is a safety preference, not a replacement for the stated acceptance gate.
7. Record the parent, each variant's isolated change, train score and finishes, stress finishes, off-track time and minimum margin, and the reason for the final selection. Do not infer general safety from training margins alone.
8. Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each output line and use only Rust `std`.
