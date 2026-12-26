# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all 3 training tracks (`A_oval`, `B_hairpin`, `C_scurves`) while passing the Synthetic Stress Acceptance Gate:
- Train requirement: 6/6 finishes on `A_oval`, `B_hairpin`, and `C_scurves` (seeds 1 and 2).
- Synthetic Stress Gate: 4/4 finishes with zero off-track (`offtrack_s == 0.0`) on `S_tight_B` and `S_tight_C`.
- Any candidate that fails either requirement is ineligible as a new best, regardless of its training time. Preserve the best accepted driver as the fallback.

## Operating procedure
1. Inspect the parent `driver.rs`, available history, and both training and stress telemetry before proposing changes. Identify speed floors, unused throttle, lateral margins, worst-error locations, braking behavior, and slip.
2. Use up to 16 leased local `sweep_variants` per round to test candidates on both train and synthetic stress tracks. Compare their gate results, training time, and per-track margins. Submit the fastest eligible candidate that improves the parent; retain the parent if none does.
3. Prioritize the current C_scurves transient near progress 0.314–0.32, where c12 goes off-track and reaches high slip. Compare isolated steering, curvature-feedforward, lookahead, or slip-response changes with the entire speed planner and longitudinal control fixed. Verify observation signs and the 1-tick actuator delay experimentally rather than assuming a vehicle model. Check effects on B_hairpin and both stress tracks as well as C_scurves.
4. Structure the sweep as interpretable experiments. Change one steering term at a time, holding cornering acceleration, speed limits, braking thresholds, and all other speed and braking settings fixed. Separately compare speed-planning variants with steering fixed. Use remaining tests to validate promising combinations only after their individual effects are measured. Compare each variant against its actual parent.
5. If any stress test is rejected or minimum stress margin falls below 0.8 m, prioritize single-variable steering or curvature-feedforward ablations at fixed speed and braking settings. Diagnose the affected track and progress location; do not respond by blindly lowering speed or confounding steering and speed changes. The acceptance gate remains mandatory even when margin is above 0.8 m.
6. Prefer candidates with at least 0.8 m stress margin when their performance is competitive. Report the actual minimum margin and any below-threshold result; 0.8 m is a safety preference, not a replacement for the stated acceptance gate. Do not infer high-speed safety from the stress tracks' low-speed margins.
7. Record the parent, each variant's isolated change, train score and finishes, per-track off-track time, slip and margins where available, stress finishes, off-track time and minimum margin, and the reason for the final selection. Record failed variants as well as successful ones.
8. Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each output line and use only Rust `std`.
