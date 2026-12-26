# L0 Racing Controller Optimization Playbook

## Objective and acceptance
Minimize mean training `penalty_time_s` across `A_oval`, `B_hairpin`, and `C_scurves`. A candidate is eligible only if it finishes 6/6 training runs and finishes 4/4 synthetic stress runs on `S_tight_B` and `S_tight_C` with `offtrack_s == 0.0`. Preserve the fastest eligible accepted driver as the fallback. Submit the fastest eligible variant that improves it; otherwise retain the parent.

The preferred minimum stress margin is 0.8m. This is an exploration and safety target, not an additional acceptance gate. Report the fastest eligible result and the best margin-preserving alternative separately when they differ.

## Current priority
The current bottleneck is lateral control on `S_tight_C` near progress 0.32: the accepted driver's minimum margin is 0.404m and peak slip is 11.82m/s. Recent steering ablations produced little train-time improvement while margin deteriorated. Prioritize restoring margin and reducing slip through interpretable steering experiments before exploring higher corner speeds. Treat the observed peak location as a diagnostic starting point, not a hard-coded track identifier.

## Experiment protocol
1. Inspect the accepted parent, history, and train and stress telemetry. Run the unchanged parent as a baseline when practical. Use up to 16 locally tested variants per round, and record the exact parent and changed component for each.
2. While stress margin is below 0.8m or any stress run is rejected, hold the entire speed and braking policy fixed, including speed limits, cornering acceleration, braking thresholds and gains. Test one steering or curvature-feedforward term at a time. Compare lateral margin, slip, peak-error location, train time, finishes, and off-track time.
3. Use the budget for distinct hypotheses and meaningful gain ranges, including existing lateral and heading feedback gains, signed lateral-velocity damping using `vals[3]`, and curvature-feedforward gain or lookahead. Test signs empirically. A new steering term is one variable only when all other steering terms and the complete speed policy remain unchanged. Do not assume a theoretical sign or a proposed damping term is beneficial.
4. If individual ablations identify promising terms, test combinations only in later, explicitly identified variants with the same fixed speed policy. Keep the individual results and parent baseline for attribution. Do not combine unvalidated changes or change speed and steering in the same variant.
5. After finding a gate-passing steering configuration with at least 0.8m minimum stress margin, use remaining or subsequent sweep capacity to test speed-planning or braking changes with steering fixed. Calibrate distance-aware curvature limits and braking lookahead empirically; compare every candidate on all train and stress runs. If margin drops below 0.8m or a stress gate rejects, return to single-variable steering ablations.
6. For each variant record train penalty time and finishes, stress finishes and off-track time, minimum margin and its track and progress, and peak slip when available. Compare both stress tracks and individual seeds where available. Do not mistake a margin improvement for a training-score improvement or infer that a lower speed alone fixes the steering cause.
7. If no eligible variant improves the parent, retain it and report the best margin-preserving alternative and its time cost. Never substitute the preferred margin target for the mandatory gate or silently discard a faster eligible candidate.

## Interface
Use only Rust `std`. Read 16 whitespace-separated finite f64 values per input line and output three finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each output line.