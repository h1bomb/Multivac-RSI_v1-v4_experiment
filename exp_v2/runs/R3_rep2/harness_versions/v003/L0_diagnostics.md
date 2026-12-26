# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline).
- `vals[1]`: `head_err` in radians (+ = pointing left of track tangent).
- `vals[2]`: speed in m/s.
- `vals[3]`: lateral velocity / slip in m/s.
- `vals[4]`, `vals[5]`: left and right distances to track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10 m, 20 m, ..., 100 m.

## Reading telemetry
- `penalty_time_s` is the primary score; 120.0 s is the DNF cap. Record finish counts separately.
- `mean_speed`, `min_speed_cruise` after t >= 2 s, and `max_speed` help localize speed changes.
- `pct_low_thr` counts ticks with throttle <= 0.16 and no brake; `pct_full_thr` counts throttle >= 0.95; `pct_braking` counts brake > 0.05.
- Worst lateral error, maximum slip, edge distances when available, and off-track time describe observed behavior. Zero observed off-track time does not establish a safety margin; zero reported slip does not prove damping is unnecessary.
- S1–S5 are equal-progress sector summaries of mean speed, minimum speed, maximum absolute lateral error, and mean throttle. Sector aggregates do not establish the timing or cause of an excursion.

## Localization and controlled comparison
- Begin with C_scurves S2 and S4 and B_hairpin S2 and S3; inspect adjacent sectors and exits, and check A_oval for regression. Compare available error, slip, speed, steering, throttle, braking, and curvature by sector and, with time-aligned data, by corner entry, apex, transition, and exit.
- Test late braking, excessive entry speed, steering lag, lookahead choice, and rapid curvature transitions as competing hypotheses. Without time-aligned telemetry, explicitly report the limitation and do not infer event timing or measured cause from sector aggregates.
- A planner may derive corner-speed limits from curvature samples and a tunable lateral-acceleration bound, then limit current speed using a tunable braking-distance allowance. Guard near-zero curvature and numerical operations. Such assumptions are empirical, not guarantees.
- Allocate up to 12 leases to three distinct speed-planning or braking structures, three steering/lookahead/curvature-transition structures, two coordinated alternatives, two ablations, one leading-alternative repeat or robustness check, and one incumbent or control comparison. Adjust only for actual capacity or intermediate results and document why. Avoid counting parameter-only variants as distinct structures.
- For each completed variant record hypothesis, structural change, parent, diff, conditions, finishes, mean and per-track penalized time, off-track time, and available lateral-error, slip, speed, steering, throttle, brake, and curvature metrics. Compare like-for-like runs and inspect sandbox outcomes. Record actual completed sweep count and explain any shortfall; identify missing data and repeatability limits.
- Preserve c16 as incumbent and control: 43.5167 s mean, 6/6 finishes, zero observed off-track time; A 33.017 s, B 47.45 s, C 50.083 s, each 2/2. Reject compromised finish or off-track outcomes unless evaluation rules and repeated evidence clearly justify the tradeoff. Assess all tracks and retain the strongest validated candidate under the complete objective.
