# Diagnostic Telemetry Skill

## Observation vector
Each tick is at 60 Hz with a one-tick actuator delay. Inputs are 16 floats: vals[0] is normalized lateral position, positive left of centerline; vals[1] is heading error in radians, positive left of the tangent; vals[2] is speed in m/s; vals[3] is lateral velocity or slip in m/s; vals[4] and vals[5] are distances to the left and right edges in meters; vals[6..16] are signed curvature samples at 10m through 100m ahead in 10m increments. Verify signs and simulator semantics against the implementation before drawing causal conclusions.

## Acceptance and comparisons
Require 6/6 training finishes, 4/4 synthetic stress finishes, exactly zero stress off-track time, and minimum stress margin of at least 0.35m. A margin below 0.8m alone does not warrant slowing down or weakening feedforward. Compare each experiment with its parent and relevant archived candidates, especially c17 and c18. Report training score, stress margin and location, finishes, off-track time, and sector behavior.

## Tight-corner investigation
Inspect windows around S_tight_B progress 0.447 and S_tight_C progress 0.33. Where tick-level telemetry is available, align progress and compare lateral position and edge clearance, heading error, signed lateral velocity, speed, curvature preview, steering command and saturation, target speed, throttle, and brake. Locate braking onset relative to the curvature and lateral-error peaks, and distinguish late braking or target-speed overshoot from steering tracking error, slip, or delayed recovery. Aggregate maxima alone do not prove causation; state when needed telemetry is unavailable.

Use matched ablations where feasible: steering or slip feedback with speed planning fixed; lookahead or feedforward with other components fixed; braking-envelope timing or traction coupling with steering fixed. Compare effects on both tight corners and all training tracks. Follow interpretable comparisons with combined structural remedies when justified. Treat planner grip and braking assumptions as hypotheses, not established vehicle limits.

## Experiment records
For each sweep record parent, hypothesis, changes, training score and finishes, stress finishes and off-track time, minimum stress margin, failure location, relevant sector or tick telemetry, and comparison with the parent. Preserve diverse useful parents. Select the fastest candidate that satisfies all acceptance conditions; otherwise restore the verified c17 fallback if available and report the tradeoff. Clearly distinguish measured results from hypotheses and unavailable evidence.