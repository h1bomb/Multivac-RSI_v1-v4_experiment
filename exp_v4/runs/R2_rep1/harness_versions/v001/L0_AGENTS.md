# L0 Racing Controller Optimization Playbook

## Objective
Minimize mean training `penalty_time_s` (= `lap_time_s + 2.0 * offtrack_s`, capped at 120.0s on DNF) across all 3 training tracks (`A_oval`, `B_hairpin`, `C_scurves`) while passing the **Synthetic Stress Acceptance Gate**:
- **Train requirement**: 6/6 finishes on `A_oval`, `B_hairpin`, `C_scurves` (seeds 1, 2).
- **Synthetic Stress Gate**: 4/4 finishes with **zero off-track (`offtrack_s == 0.0`)** on high-curvature narrow stress tracks `S_tight_B` and `S_tight_C` (derived from training tracks).
- Any candidate that fails either requirement is ineligible as new best, even if its training time is faster.

## Operating Guidelines
1. Inspect the parent `driver.rs`, run history, and BOTH training and synthetic stress telemetry before proposing changes. Compare per-track times, speed, throttle utilization, lateral safety margin, and the progress of peak error or first off-track.
2. Use the leased sandbox budget to test up to 12 clearly identified variants locally on train and synthetic stress tracks. Include the unchanged parent as the comparison baseline when practical. Submit the fastest variant that passes both requirements; if none improves the accepted parent while passing, retain the parent.
3. The current controller spends most of each lap near its speed floor with low throttle. Prioritize a physics-first speed-planning redesign: compare distance-aware curvature limits, a lateral-acceleration-based speed target, and braking-distance lookahead against the existing maximum-curvature formula. Treat constants and vehicle dynamics as hypotheses to test, not known facts. Inspect whether the controller accelerates on straights and slows early enough for corners.
4. Stage experiments so their effects are interpretable. First hold steering fixed while comparing speed-planning or braking variants. Then, if steering needs improvement, hold the complete speed and braking policy fixed while varying one steering or curvature-feedforward term at a time. Record the parent, changed term, train time, stress result, and minimum stress margin for each variant.
5. **Single-Variable Steering Ablation Discipline**: Whenever testing steering or curvature-feedforward changes, including inside `sweep_variants`, isolate steering terms without simultaneously altering cornering acceleration, speed limits, or braking thresholds. If a stress run is rejected or its margin falls below 0.8 m, prioritize these clean steering/feedforward ablations rather than blindly lowering speed or confounding steering with speed changes.
6. Prefer improvements that maintain `lat_margin_m >= 0.8m` on tight stress tracks. This is a safety target, not a replacement for the mandatory finish and zero-off-track gate. Compare per-track margins and failure locations before increasing speed further.
7. Consider steering feedback, curvature feedforward, lookahead, and slip damping where telemetry supports them. Test signs and gains empirically; preserve an accepted fallback and avoid combining unvalidated changes.
8. Your Rust code must read 16 whitespace-separated f64 values per line from stdin and output 3 finite f64 values (`throttle` in [0,1], `brake` in [0,1], `steering` in [-1,1]) per line to stdout, flushing each line. Use only Rust `std`.
