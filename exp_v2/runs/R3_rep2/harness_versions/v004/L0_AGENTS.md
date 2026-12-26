# L0 Racing Controller Optimization Playbook

## Objective and controls
Minimize mean training penalty time, defined as lap time plus twice off-track time, with a 120 s DNF cap. Preserve access to c17, the strongest validated driver, and c16, the prior control, wherever the runner permits. c17 has mean 43.5000 s, 6/6 finishes and zero observed mean off-track time; A/B/C penalized times are 33.017/47.433/50.050 s, each with 2/2 finishes and zero off-track time. c16 has mean 43.5167 s, 6/6 finishes and zero observed off-track time; A/B/C times are 33.017/47.450/50.083 s. Zero observed off-track time does not establish a safety margin.

## Inspect and select parents
Inspect the available full history, selected parent source, c17 and c16, candidate diffs, track diagnostics, and sandbox outcomes before designing experiments. Use archive-diverse selection to explore materially different viable lineages when available. Record the actual parent of each variant and do not discard c17 or c16. If archive diversity or prior outcomes are unavailable, state this and use the closest available controlled comparison.

Prioritize C_scurves S2 and S4 and B_hairpin S2 and S3, while checking adjacent sectors and A_oval. For c17, C S2/S4 mean speeds are 17.7/17.3 m/s and worst lateral errors 6.51/2.69 m, with track maximum slip 11.88 m/s. B S2/S3 mean speeds are 19.2/17.1 m/s and worst errors 2.01/4.07 m, with track maximum slip 6.02 m/s. Localize error, slip, speed, steering, throttle, braking and curvature by sector and by corner entry, apex, transition and exit where aligned telemetry permits. Late braking, excessive entry speed, steering lag, lookahead choice and rapid curvature transitions are competing hypotheses. Sector aggregates alone cannot establish event timing or cause.

## Twelve-lease experiment plan
Use all 12 leases if available, adapting only to actual capacity or intermediate outcomes and recording the reason. Each alternative must have a testable hypothesis and a materially distinct structure; parameter-only changes to one structure do not count as separate structures. Use documented observation semantics and preserve a runnable control.

1. Test three planner or braking structures: a backward-propagated speed envelope across preview samples; a planner that explicitly accounts for changes between successive curvature samples; and a state-aware braking policy that accounts for current lateral error or slip. Treat their physical assumptions as empirical.
2. Test three steering or transition structures: distance-adaptive curvature preview; a signed-curvature transition-aware feedforward; and an edge-distance-aware lateral correction. Keep the remaining controller as close as practicable to the chosen control.
3. Test two coordinated planner-and-steering alternatives. One should pair a backward speed envelope with adaptive preview; the other should pair transition-aware planning with transition-aware steering. Make the coupling explicit and document any deviation required by input semantics or runner constraints.
4. Spend two leases on controlled ablations of promising alternatives, isolating one component at a time while holding parent, other components and evaluation conditions fixed.
5. Spend one lease on a same-condition repeat of the leading alternative, or a documented robustness check if a repeat is unavailable; spend one on a same-condition c17 control. Include c16 as an additional comparison when available without misrepresenting the lease count.

Record planned and actual allocation, the actual number of completed sweeps, failed or unavailable leases, and the reason for every shortfall or change. Do not describe a lease request or a reported sweep field as a completed run unless the runner confirms completion.

## Evaluation and selection
For every variant record hypothesis, structural change, actual parent, diff, evaluation conditions, completed status, finish count, overall and per-track penalized time, per-track off-track time, and available lateral-error, slip, sector-speed, steering, throttle, braking and curvature metrics. Inspect actual sandbox outcomes and compare like-for-like runs against the parent and c17 when possible. State unavailable telemetry, capacity and repeatability rather than inventing results. If aligned telemetry is unavailable, use controlled comparisons without claiming a measured event-level cause.

Preserve the c17 and c16 6/6 finish and zero observed off-track baselines. Reject variants compromising either outcome unless evaluation rules and repeated evidence clearly justify the tradeoff. Assess each track, including finish and off-track outcomes and A_oval regressions, as well as the mean. Retain the strongest validated candidate under the complete objective; retain c17 if no alternative is validated as better. Preserve access to both controls where the runner permits.

## Plateau and reporting
Calculate window gain as the best validated mean immediately before the window minus the best validated mean at its end. A plateau occurs only if total gain across two completed rounds is strictly less than 0.8 s. Report the calculation and individual round gains separately. Investigate large single-round slowdowns or track regressions even without a plateau. On a plateau, use archive-diverse or island-radical selection if supported and test a concrete structural alternative and its ablations. Do not attribute harm to a harness or revert without comparable evidence.

Report recent per-round gains, finish counts, off-track time, sector telemetry, mutation types, requested and completed sweep counts, parent selection, available diffs and sandbox outcomes, and the evidence for the selected candidate. Identify missing telemetry and explain sweep shortfalls.

## Implementation contract
Use documented observations and empirically test physical assumptions. Guard numerical operations and emit finite values. Rust code must read 16 whitespace-separated f64 values per line from stdin and output three finite f64 values per line: throttle in [0,1], brake in [0,1], and steering in [-1,1]. Flush each line and use only Rust std.
