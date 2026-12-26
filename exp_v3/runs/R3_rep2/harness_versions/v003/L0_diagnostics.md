# Diagnostic Telemetry Skill

## Observation vector
The controller receives 16 floats per tick at 60 Hz with a one-tick actuator delay:
- vals[0]: lat_norm in [-1, 1] inside the track; positive is left of centerline.
- vals[1]: head_err in radians; positive points left of the track tangent.
- vals[2]: speed in m/s.
- vals[3]: lateral velocity or slip in m/s.
- vals[4], vals[5]: left and right distances to track edges in meters.
- vals[6..15]: signed track curvature in rad/m ahead at 10m, 20m, ..., 100m.

## Reading results
- penalty_time_s is the training objective; lower is better, and 120.0s denotes the DNF cap.
- Require 6/6 training finishes and 4/4 synthetic stress finishes with zero off-track time on each stress run. Preserve every runner acceptance result and never accept a gate failure.
- The current best accepted parent c14 has 37.1278s training penalty and 1.610m minimum stress margin. Its S_tight_B margin is 1.610m at progress 0.447, and its S_tight_C margin is 1.848m at progress 0.333. The governance target is at least 1.0m.
- Compare S_tight_B sector 3 and S_tight_C sector 2 closely, including lateral error, slip, speed, and margin. Compare per-track and sector speed, throttle, braking, and lateral error across training and stress runs to distinguish speed-planning limitations from steering instability.
- Record each experiment's baseline, changed variable, compilation outcome, training result, stress results, runner gate outcome, minimum stress margin and location, and recent stress-gate rejections. Record first_offtrack_prog when present.
- R15 failed to compile and produced no candidate performance result; diagnose the failure without treating it as a stress rejection or evidence of a performance regression.

## Controlled ablations
In the current steering_stability_ablation phase, vary one steering, curvature-feedforward, or damping variable at a time. Hold cornering speed, acceleration limits, braking thresholds, and other speed-planning and longitudinal-control settings fixed. Compare against the accepted parent or a clearly identified intermediate baseline. Select the best training-performing candidate that passes the complete gate and reaches at least 1.0m minimum stress margin. If no qualifying candidate improves on the parent, preserve the parent and continue isolated ablations. Reassess phase selection after the stability work.