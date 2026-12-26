# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay:
- `vals[0]`: `lat_norm` in [-1, 1] inside track (+ = left of centerline).
- `vals[1]`: `head_err` in rad (+ = pointing left of track tangent).
- `vals[2]`: `speed` in m/s.
- `vals[3]`: `lat_vel` in m/s (lateral velocity / slip).
- `vals[4]`, `vals[5]`: `left_dist`, `right_dist` to track edges in meters.
- `vals[6..15]`: signed track curvature in rad/m ahead at 10 m, 20 m, ..., 100 m.

## Reading telemetry
- `penalty_time_s` is the primary score; 120.0 s denotes the DNF cap. Record finish counts separately.
- `mean_speed`, `min_speed_cruise` after t >= 2 s, and `max_speed` help localize speed changes.
- `pct_low_thr` is the percentage of ticks with throttle <= 0.16 and no brake; `pct_full_thr` counts throttle >= 0.95; `pct_braking` counts brake > 0.05.
- `worst_lat_err`, `max_slip`, edge distances when available, and `offtrack_s` describe observed behavior. Zero observed off-track time does not establish a safety margin; zero reported slip does not prove damping is unnecessary.
- S1–S5 are equal-progress sector summaries of mean speed, minimum speed, maximum absolute lateral error, and mean throttle. Sector aggregates do not establish the timing or cause of an excursion.

## Localization and comparison
- Begin with B_hairpin S3 and C_scurves S2, then inspect adjacent sectors and C S4. Compare sector speed, lateral error, throttle, braking, and steering across the parent and variants where available. Check A_oval for regression.
- If time-aligned telemetry exists, locate error and speed changes relative to curvature, steering, braking, and corner entry and exit. Otherwise explicitly state that timing is unavailable. Late braking, entry speed, steering lag, lookahead, and curvature transitions are testable hypotheses.
- A candidate planner may derive corner-speed limits from curvature samples and a tunable lateral-acceleration bound, and limit current speed using a tunable braking-distance allowance. Guard near-zero curvature and numerical operations. These are empirical modeling assumptions, not guarantees.
- Use the eight leased sweeps for distinct alternatives and controlled ablations. For each, record hypothesis, change, parent, finish count, mean and per-track penalized time, off-track time, and available lateral-error, sector-speed, and control metrics. Compare like-for-like runs and inspect candidate diffs and sandbox outcomes.
- Preserve the validated 6/6 finish and zero-off-track baseline unless evaluation rules and repeated evidence clearly justify another tradeoff. Assess per-track outcomes and the complete training objective, retain the strongest validated candidate, and explicitly report unavailable telemetry or sandbox capacity.
