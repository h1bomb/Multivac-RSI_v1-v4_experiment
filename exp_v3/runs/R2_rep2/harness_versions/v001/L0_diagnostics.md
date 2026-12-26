# Diagnostic Telemetry Skill

## Observation Vector
The controller receives 16 floats per tick at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside the track; positive is left of centerline.
- `vals[1]`: `head_err` in radians; positive is left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity in m/s.
- `vals[4]`, `vals[5]`: distances to the left and right track edges in meters.
- `vals[6..16]`: signed curvature ahead at 10 m intervals, from 10 m through 100 m.

## Read Both Train and Stress Reports
- Compare `penalty_time_s`, finishes, off-track time, and sector speeds against the parent. A score improvement is eligible only when both acceptance gates pass.
- Stress PASS means 4/4 finishes with exactly zero off-track time. Train requires 6/6 finishes.
- `lat_margin_m = half_width - worst_lat_err`; inspect minimum margin and the progress of the worst lateral error or first off-track. A stress margin below 0.8 m warrants steering investigation even if the gate passes.
- Compare mean speed, minimum cruise speed, maximum speed, and sector summaries. A nearly constant cruise speed near a floor suggests the speed policy is limiting progress.
- Compare low-throttle, full-throttle, and braking fractions alongside speed and lateral error. Low throttle alone does not establish the cause of a limit.
- Inspect curvature sign, lateral and heading errors, and lateral velocity when evaluating feedforward or damping. Use track and sector outcomes to check whether a change improves tracking consistently.

## Ablation and Sweep Discipline
Use the accepted parent as a control and record the changed terms and outcomes for each local variant. During steering or curvature-feedforward ablations, keep speed limits, cornering-acceleration settings, and braking thresholds fixed. During speed-planning ablations, keep steering fixed. Test promising combinations only after their isolated effects are understood. Run each variant on train and synthetic stress tracks, and compare the same seeds.

Whenever stress is rejected or minimum stress margin is below 0.8 m, prioritize single-variable steering/feedforward ablations at fixed speed and cornering-acceleration settings. Do not infer a steering improvement from a simultaneous speed reduction. Submit only a variant satisfying both gates, and retain the accepted best if none improves it.