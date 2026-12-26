# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay:
- `vals[0]`: normalized lateral position, positive left of centerline.
- `vals[1]`: heading error in radians, positive when pointing left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: left and right edge distances in meters.
- `vals[6..15]`: signed track curvature in rad/m at 10 m intervals from 10 m through 100 m ahead.

## Read the evidence
Penalty time is lap time plus twice off-track time, with a 120 s DNF cap. Report finishes separately. Mean speed, minimum cruise speed after two seconds, maximum speed, low and full throttle, braking, worst lateral error, maximum slip and available edge distances describe observed behavior. Low throttle is throttle at or below 0.16 without braking; full throttle is at or above 0.95; braking is brake above 0.05. Zero observed off-track time does not establish a safety margin, and zero reported slip does not prove damping is unnecessary.

S1–S5 are equal-progress sector summaries of mean speed, minimum speed, maximum absolute lateral error and mean throttle. Prioritize C S2, S4 and S5, B S2–S3, adjacent sectors and A. For c20, C S2/S4/S5 errors are 6.85/3.39/12.64 m, C maximum slip is 15.99 m/s and C off-track is 0.9 s; B S2/S3 errors are 2.22/4.45 m and B maximum slip is 11.8 m/s. With aligned telemetry inspect entry, apex, transition and exit for error, slip, speed, steering, throttle, braking and curvature. Sector aggregates do not establish event timing or cause. Without aligned data, report the limitation and compare controlled alternatives without causal claims.

## Controls and experiments
Preserve c20, reported at 43.0389 s, 6/6 and 0.3 s mean off-track, and c19, reported at 43.4889 s, 6/6 and zero observed off-track. Verify their actual evaluation records. If c19 cannot be verified, identify and retain the strongest verified zero-off-track control; preserve c17 where available. Compare both c20 and the verified zero-off-track control against each contender under like-for-like conditions where possible. Do not discard controls during diverse parent selection.

Inspect actual R17–R20 diffs and sandbox outcomes before describing changes, ablations, repeated parameter sweeps or repeatability. Treat excessive entry speed, braking timing, steering response, lookahead and rapid curvature changes as competing hypotheses. Plan one control comparison covering both controls if a lease permits, one repeat, three distinct planner or braking structures, three distinct steering or transition structures, two coordinated planner-and-steering structures, and two component ablations. If controls require separate leases, reallocate one experiment and report the tradeoff. Replace mechanisms already exhausted according to actual diffs with a genuinely different structural or radical alternative. Parameter changes alone do not constitute distinct structures. Test assumptions empirically and guard numerical operations.

For every completed variant record the hypothesis, actual parent, source diff, structural change, conditions and completion status; finishes, overall and per-track penalized time and off-track time; and available sector error, slip, speed, curvature, steering, throttle and brake metrics. Record planned and actual allocation, actual capacity, confirmed completed evaluations, failed or unavailable leases and the reasons for shortfalls. Do not equate a requested or reported sweep with a confirmed completed evaluation. State missing data and repeatability limitations.

## Gate and plateau
The default selection gate is 6/6 finishes and zero observed off-track time. Any off-track tradeoff requires explicit support from evaluation rules and repeated evidence before L1 accepts it. If no alternative qualifies, retain the strongest validated qualifying control. Assess each track as well as the mean.

For each two-completed-round window calculate gain as the best validated mean immediately before the window minus the best validated mean at the end; strictly less than 0.8 s is a plateau. Report per-round gains separately. Investigate serious per-track, finish or off-track regressions regardless of the plateau rule. Require distinct structural hypotheses and controlled ablations on a plateau; do not claim a harness caused a regression without comparable evidence.