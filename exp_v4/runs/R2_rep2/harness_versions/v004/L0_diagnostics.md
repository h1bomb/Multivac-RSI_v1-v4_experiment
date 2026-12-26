# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a 1-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive means left of centerline.
- `vals[1]`: `head_err` in radians; positive means pointing left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to left and right track edges in meters.
- `vals[6..15]`: signed track curvature ahead at 10 m intervals from 10 m through 100 m.

## Reading reports
- Lower training `penalty_time_s` is better. Hard gates require 6/6 training finishes and 4/4 stress finishes with exactly zero stress off-track time. A 0.8 m stress margin is a preference; flag margins below the 0.35 m meta-config safety threshold without treating either threshold as a hard acceptance gate.
- Inspect per-track lateral margin, progress of worst error, off-track time, speed, throttle, braking and slip. Compare each candidate to its actual parent as well as to the global best.
- For c20, prioritize `S_tight_C` near progress 0.29, where margin is 0.238 m, and `S_tight_B` near 0.406, where margin is 0.646 m. Stress speeds are near 10 m/s and reported slip is negligible; assess tracking and feedforward without presuming the cause.
- Inspect high-speed `C_scurves` near progress 0.30, where c20 has 2.896 m minimum training margin and 7.94 m/s maximum slip. Compare `B_hairpin` and other sectors as well. The locations of maximum slip and minimum margin need not coincide. Low-speed stress results do not prove high-speed tracking safety.
- Compare c20 with safer archived parents using their actual source and results. Inspect whether the current width-dependent speed-planner branch is active using observations; do not infer causality from track names alone.

## Experiment design
- A stress rejection or margin below 0.8 m triggers priority for single-variable steering or curvature-feedforward ablations. Hold all speed-planning and longitudinal settings fixed relative to the tested parent. Vary one steering term per test, including feedback, feedforward, preview weighting or slip response; verify observation signs and delay assumptions experimentally.
- Measure component effects before testing combinations. After initial isolated tests, evaluate a structural steering alternative with longitudinal settings fixed, and separately evaluate a speed-planning alternative with steering fixed. Do not respond to narrow stress margin by blindly lowering speed or confounding longitudinal and steering changes.
- Run each variant on train and stress tracks and record failures, finishes, off-track time, margins, slip and training score. Select the fastest tested global improvement satisfying both hard gates; otherwise retain the best accepted fallback. Prefer competitive candidates with at least 0.8 m stress margin, explicitly report lower margins and their performance tradeoffs, and flag margins below 0.35 m.
