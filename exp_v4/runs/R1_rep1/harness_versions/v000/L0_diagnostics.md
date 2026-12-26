# Diagnostic Telemetry Skill

## Observation Vector (16 floats per tick, 60 Hz, 1-tick actuator delay)
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline)
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent)
- `vals[2]`: `speed` in m/s
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip)
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters
- `vals[6..15]`: signed track curvature (rad/m) ahead at 10m, 20m, ..., 100m

## Reading Train & Synthetic Stress Telemetry Reports
- `penalty_time_s`: primary score on train tracks (lower is better; 120.0s means DNF timeout/offtrack).
- `stress_gate`: `PASS` requires 4/4 finishes AND `offtrack_s == 0.0` on `S_tight_B` & `S_tight_C`.
- `worst_lat / half_w` and `margin`: lateral safety margin (`half_width - worst_lat_err`, in meters). A margin below `0.8m` means the controller is hugging the wall and will likely fail tight corners!
- `worst_lat_prog` & `first_offtrack_prog`: normalized lap progress (0.00..1.00) where peak lateral error or first off-track occurred.
- `mean_speed`, `min_speed_cruise` (after t>=2s), `max_speed`: diagnose where speed is left on the table.
- `pct_low_thr` (% ticks with throttle<=0.16 & no brake), `pct_full_thr` (% ticks throttle>=0.95), `pct_braking` (% ticks brake>0.05): diagnose throttle/brake utilization.
- `S1..S5`: 5 equal-time sector summaries (mean speed, min speed, max |lat_err|, mean throttle).

## Single-Variable Steering Ablation Rule
When `margin < 0.8m` or `stress_gate = REJECT` on `S_tight_B` / `S_tight_C`, run a clean steering/feedforward ablation WITHOUT simultaneously changing cornering speed/acceleration limits, so you can observe the true effect of steering terms on both lateral margin and lap time.
