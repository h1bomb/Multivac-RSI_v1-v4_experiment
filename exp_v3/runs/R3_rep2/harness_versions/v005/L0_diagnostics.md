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
- The transition parent c20 has a 36.1945s training penalty and 1.385m minimum stress margin. Its S_tight_B margin is 1.385m at progress 0.447, and its S_tight_C margin is 1.910m at progress 0.333. Recheck the runner's accepted-best record before experimentation. The precision-finetune governance target is at least 1.0m.
- Compare B_hairpin sectors 2 and 3 and C_scurves sectors 2 and 4 for speed, throttle, braking, lateral error, slip, and training time. Compare S_tight_B sector 3 and S_tight_C sector 2 for lateral error, slip, speed, and margin. Use training and stress comparisons to distinguish speed-planning limitations from steering instability.
- Record each experiment's baseline, changed variable, candidate diff, compilation outcome, training result, stress results, runner gate outcome, minimum stress margin and location, and recent stress-gate rejections. Record first_offtrack_prog when present.
- R15 failed to compile and produced no candidate performance result; diagnose the failure without treating it as a stress rejection or evidence of a performance regression.

## Controlled ablations
In precision_finetune, vary one relevant control or planning variable at a time against the preserved accepted parent or a clearly identified intermediate baseline. Compare training penalty and per-sector telemetry alongside all gate outcomes and stress margins. Select only a faster candidate that passes the complete gate and has at least 1.0m minimum stress margin. If none qualifies, preserve the parent and use the findings to choose the next ablation. Avoid destructive radical rewrites.

If minimum stress margin falls below 0.8m or stress-gate rejections form a loop, switch to steering_stability_ablation. Hold cornering speed and acceleration fixed, vary one steering, curvature-feedforward, or damping variable at a time, and continue until minimum stress margin reaches at least 1.0m before reassessing the phase. Preserve the best accepted parent and never accept a gate failure.