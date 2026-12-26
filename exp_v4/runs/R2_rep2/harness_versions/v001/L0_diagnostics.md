# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a 1-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive means left of centerline.
- `vals[1]`: `head_err` in radians; positive means pointing left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: distances to left and right track edges in meters.
- `vals[6..15]`: signed track curvature ahead at 10 m intervals from 10 m through 100 m.

## Reading train and stress reports
- `penalty_time_s` is the training objective; lower is better, and 120.0 s denotes a DNF timeout/off-track cap.
- Train eligibility requires 6/6 finishes. The stress gate requires 4/4 finishes and exactly zero off-track time across `S_tight_B` and `S_tight_C`.
- `worst_lat / half_w` and `margin` describe lateral safety margin in meters. Inspect each track and the progress location of worst error; training margin does not establish stress safety.
- Stress margin below 0.8 m signals wall-hugging risk. A gate rejection or margin below 0.8 m triggers fixed-speed, single-variable steering/feedforward ablations.
- `mean_speed`, `min_speed_cruise`, `max_speed`, throttle percentages and braking percentage reveal speed-floor saturation, unused acceleration and braking behavior. `max_slip` and sector summaries help locate dynamic limits.
- Compare each variant with its actual parent and inspect per-track results, not just averages. Record failed variants as well as successful ones.

## Experiment design
- For speed-planning tests, hold steering fixed and compare physically motivated curvature and lookahead or braking choices. Check whether the speed floor dominates the resulting target and whether each stress run remains eligible.
- For steering or curvature-feedforward tests, hold cornering acceleration, speed limits, braking thresholds, and all other speed-planning settings fixed. Change one steering term at a time and compare lateral margin and lap time on both train and stress tracks.
- Test a combination only after its component effects have been measured. Do not attribute a combined result to one component.
- When a stress run is rejected or margin is below 0.8 m, inspect the affected track and progress location and prioritize isolated steering/feedforward ablations over blind speed reductions. Preserve the last accepted driver as fallback.
- Select the fastest tested candidate that meets both hard gates; treat 0.8 m margin as a safety preference when performance is competitive, and explicitly report lower margins.
