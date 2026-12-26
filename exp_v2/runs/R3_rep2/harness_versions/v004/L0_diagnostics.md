# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay:
- `vals[0]`: normalized lateral position, positive left of centerline.
- `vals[1]`: heading error in radians, positive when pointing left of the track tangent.
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity or slip in m/s.
- `vals[4]`, `vals[5]`: left and right edge distances in meters.
- `vals[6..15]`: signed track curvature in rad/m at 10 m intervals from 10 m through 100 m ahead.

## Reading telemetry
Penalty time is the primary score; record finishes separately and account for the 120 s DNF cap. Mean speed, minimum cruise speed after two seconds and maximum speed help localize speed changes. Low throttle counts throttle at or below 0.16 without braking; full throttle counts throttle at or above 0.95; braking counts brake above 0.05. Worst lateral error, maximum slip, edge distances when available and off-track time describe observed behavior. Zero observed off-track time does not establish a safety margin, and zero reported slip does not prove damping is unnecessary.

S1–S5 are equal-progress sector summaries of mean speed, minimum speed, maximum absolute lateral error and mean throttle. Sector aggregates do not establish excursion timing or cause. Compare C S2/S4 and B S2/S3, adjacent sectors and A_oval. With aligned data, inspect entry, apex, transition and exit for error, slip, speed, steering, throttle, braking and curvature. Without it, explicitly state the limitation and use controlled comparisons rather than causal claims.

## Controlled experiments
Treat late braking, excessive entry speed, steering lag, lookahead choice and rapid curvature transitions as competing hypotheses. Test three distinct planner or braking structures, three steering or transition structures, two coordinated alternatives, two component ablations, one leading-alternative repeat or documented robustness check, and one c17 control, subject to actual capacity and intermediate outcomes. Candidate structures include a backward-propagated preview speed envelope, a curvature-transition-aware planner, state-aware braking, adaptive steering preview, signed-transition feedforward and edge-distance-aware correction. Test physical assumptions empirically and guard numerical operations. Do not count parameter-only variants as different structures.

For each variant record its hypothesis, change, parent, diff, evaluation conditions and completion status; finishes, mean and per-track penalized time and off-track time; and available lateral error, slip, speed, steering, throttle, brake and curvature metrics. Inspect sandbox outcomes and compare like-for-like runs. Record planned and actual allocation, actual completed sweep count and reasons for any shortfall. State missing data and repeatability limitations.

## Controls and gate
Preserve c17 as best validated control: mean 43.5000 s, 6/6 finishes, zero observed mean off-track time, and A/B/C penalized times 33.017/47.433/50.050 s, each 2/2 with zero off-track time. Preserve c16 as prior control: mean 43.5167 s, 6/6 finishes, zero observed off-track time, and A/B/C times 33.017/47.450/50.083 s. Reject compromised finish or off-track outcomes unless evaluation rules and repeated evidence clearly justify the tradeoff. Evaluate all tracks and retain the strongest validated candidate under the complete objective.
