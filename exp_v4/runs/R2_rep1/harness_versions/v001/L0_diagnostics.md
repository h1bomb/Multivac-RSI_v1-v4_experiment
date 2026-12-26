# Diagnostic Telemetry Skill

## Observation Vector
Each tick arrives at 60 Hz with a 1-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline).
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent).
- `vals[2]`: `speed` in m/s.
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip).
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters.
- `vals[6..15]`: signed track curvature (rad/m) ahead at 10m, 20m, ..., 100m.

## Reading Train & Synthetic Stress Telemetry Reports
- `penalty_time_s`: primary score on train tracks; lower is better, and 120.0s indicates the DNF timeout/offtrack cap.
- Train eligibility requires 6/6 finishes. `stress_gate` PASS requires 4/4 finishes AND `offtrack_s == 0.0` on `S_tight_B` and `S_tight_C`.
- `worst_lat / half_w` and `margin`: lateral safety margin (`half_width - worst_lat_err`, in meters). A margin below 0.8m means the controller is hugging the wall and will likely fail tight corners.
- `worst_lat_prog` and `first_offtrack_prog`: normalized lap progress where peak lateral error or first off-track occurred. Use these to locate the failure and compare variants.
- `mean_speed`, `min_speed_cruise` (after t>=2s), and `max_speed`: identify where speed is left on the table.
- `pct_low_thr` (% ticks with throttle<=0.16 & no brake), `pct_full_thr` (% ticks throttle>=0.95), and `pct_braking` (% ticks brake>0.05): diagnose throttle and brake utilization. High low-throttle time alongside a near-floor cruise speed suggests the target-speed policy may be limiting acceleration; verify against sector and curvature data.
- `S1..S5`: five equal-time sector summaries (mean speed, min speed, max |lat_err|, mean throttle). Compare each track and seed where available; an aggregate improvement can hide a weak corner.

## Experiment Protocol
Compare variants to the same accepted parent on all train and stress runs. For each, record the changed component, train penalty time and finishes, stress finishes and off-track time, minimum stress margin, and failure or peak-error location. Use the sandbox budget to test distinct hypotheses rather than only small changes to the speed floor. A candidate must pass both acceptance requirements before it can become the new best.

For speed-planning experiments, keep steering fixed and inspect whether distance-aware curvature and braking limits improve straight-line acceleration without producing late braking or degraded corner margins. Interpret a theoretical lateral-acceleration speed limit as a model to calibrate, not as a guarantee of grip or safety.

## Single-Variable Steering Ablation Rule
Whenever testing steering or curvature-feedforward changes, hold the speed and braking policy fixed and change one steering term at a time. When `margin < 0.8m` or `stress_gate = REJECT` on either synthetic track, prioritize these clean ablations and compare lateral margin, failure location, and lap time. Do not simultaneously change cornering speed or acceleration limits, and do not infer that lowering speed alone fixes the steering cause.
