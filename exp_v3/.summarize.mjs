
import fs from "fs";
import path from "path";
const EXP="/tmp/ep5_part2_video/exp_v3";
const rows=JSON.parse(fs.readFileSync(EXP+"/.extract.json","utf8"));
const r0=JSON.parse(fs.readFileSync(EXP+"/.r0.json","utf8"));
const replay=JSON.parse(fs.readFileSync(EXP+"/.replay_check.json","utf8"));
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const sstd=a=>{ if(a.length<2) return 0; const m=mean(a); return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)); };
const r4=x=>+Number(x).toFixed(4);
const ms=a=>({mean:r4(mean(a)), sample_std:r4(sstd(a)), n:a.length, values:a.map(r4)});

const per={};
for (const [id,r] of Object.entries(rows)) {
  const sb=r.stress_per_track.S_tight_B, sc=r.stress_per_track.S_tight_C;
  per[id]={
    best_id:r.best_id,
    train_pen_s:r.train_pen_s,
    train_fin:r.train_fin,
    train_finish_rate:r.train_finish_rate,
    stress_fin:r.stress_fin,
    stress_finish_rate: (()=>{const [a,b]=r.stress_fin.split("/").map(Number); return a/b;})(),
    stress_mean_off_s:r.stress_mean_off_s,
    stress_min_margin_m:r.stress_min_margin_m,
    S_tight_B:sb,
    S_tight_C:sc,
    stress_gate_rejections:r.stress_gate_rejections,
    compile_failures:r.compile_failures,
    gate_fail_rounds:r.gate_fail_rounds,
    holdout_primary_fin:r.holdout_primary_fin,
    holdout_primary_finish_rate:r.holdout_primary_finish_rate,
    holdout_primary_mean_pen_s:r.holdout_primary_mean_pen_s,
    E:r.E, F:r.F, D:r.D,
    tokens:r.tokens,
    calls:r.calls,
    wall_s:r.wall_s,
    l1_commits:r.l1_commits,
    l2_commits:r.l2_commits,
    reverts:r.reverts,
    sandbox_trials_total:r.sandbox_trials_total,
    replay_hash_match: replay.runs[id].match+"/"+replay.runs[id].total,
    started_utc8:r.started, finished_utc8:r.finished_at
  };
}
function arm(prefix){
  const ids=[prefix+"_rep1", prefix+"_rep2"];
  const rs=ids.map(i=>per[i]);
  return {
    reps: ids,
    train_pen_s: ms(rs.map(r=>r.train_pen_s)),
    train_finish_rate: ms(rs.map(r=>r.train_finish_rate)),
    stress_finish_rate: ms(rs.map(r=>r.stress_finish_rate)),
    stress_mean_off_s: ms(rs.map(r=>r.stress_mean_off_s)),
    stress_min_margin_m: ms(rs.map(r=>r.stress_min_margin_m)),
    S_tight_B_mean_pen_s: ms(rs.map(r=>r.S_tight_B.mean_pen)),
    S_tight_C_mean_pen_s: ms(rs.map(r=>r.S_tight_C.mean_pen)),
    S_tight_B_min_margin_m: ms(rs.map(r=>r.S_tight_B.min_margin_m)),
    S_tight_C_min_margin_m: ms(rs.map(r=>r.S_tight_C.min_margin_m)),
    stress_gate_rejections: ms(rs.map(r=>r.stress_gate_rejections)),
    holdout_primary_mean_pen_s: ms(rs.map(r=>r.holdout_primary_mean_pen_s)),
    holdout_primary_finish_rate: ms(rs.map(r=>r.holdout_primary_finish_rate)),
    holdout_E_mean_pen_s: ms(rs.map(r=>r.E.mean_pen)),
    holdout_F_mean_pen_s: ms(rs.map(r=>r.F.mean_pen)),
    holdout_D_mean_pen_s: ms(rs.map(r=>r.D.mean_pen)),
    tokens_total: ms(rs.map(r=>r.tokens.total)),
    wall_s: ms(rs.map(r=>r.wall_s)),
    l1_commits: ms(rs.map(r=>r.l1_commits)),
    l2_commits: ms(rs.map(r=>r.l2_commits)),
    reverts: ms(rs.map(r=>r.reverts)),
    sandbox_trials_total: ms(rs.map(r=>r.sandbox_trials_total)),
  };
}
const arms={R1:arm("R1"), R2:arm("R2"), R3:arm("R3")};

const drivers={};
for (const id of Object.keys(per)) {
  const c=JSON.parse(fs.readFileSync(path.join(EXP,"checkpoints",id+".json"),"utf8"));
  drivers[id]=fs.readFileSync(path.join(EXP,"runs",id,"src",c.best_id+".rs"),"utf8");
}

const summary={
  version:"v3",
  generated_utc8: new Date(Date.now()+8*3600*1000).toISOString().replace("T"," ").slice(0,19)+" UTC+8",
  protocol: JSON.parse(fs.readFileSync(EXP+"/protocol_v3.json","utf8")),
  std_definition: "sample standard deviation across reps, divisor n-1, n=2",
  replay_determinism: {
    scope: "all 6 best drivers x (E_chicane, F_varhairpin, D_complex) x seeds 101-105 = 15 hashes per driver, 90 total",
    matched: Object.values(replay.runs).reduce((a,r)=>a+r.match,0),
    total: Object.values(replay.runs).reduce((a,r)=>a+r.total,0),
    per_run: Object.fromEntries(Object.entries(replay.runs).map(([k,v])=>[k, v.match+"/"+v.total]))
  },
  R0_baseline: {
    train_fin: r0.train.fin, train_mean_pen_s: r0.train.mean_pen, train_per_track: r0.train.per,
    stress_fin: r0.stress.fin, stress_mean_pen_s: r0.stress.mean_pen, stress_mean_off_s: r0.stress.mean_off, stress_per_track: r0.stress.per,
    holdout_primary_fin: r0.primary.fin, holdout_primary_mean_pen_s: r0.primary.mean_pen,
    E: r0.primary.per.E_chicane, F: r0.primary.per.F_varhairpin,
    holdout_secondary_D_fin: r0.secondary.fin, D: r0.secondary.per.D_complex
  },
  per_run: per,
  arm_means_sample_std: arms,
  ordering_check: {
    question: "Did R3 > R2 > R1 > R0 hold across BOTH reps on blind holdouts?",
    primary_EF_lower_is_better: {
      rep1: {R0:r0.primary.mean_pen, R1:per.R1_rep1.holdout_primary_mean_pen_s, R2:per.R2_rep1.holdout_primary_mean_pen_s, R3:per.R3_rep1.holdout_primary_mean_pen_s, order:"R3 < R2 < R0 < R1 (R1_rep1 0/10)"},
      rep2: {R0:r0.primary.mean_pen, R1:per.R1_rep2.holdout_primary_mean_pen_s, R2:per.R2_rep2.holdout_primary_mean_pen_s, R3:per.R3_rep2.holdout_primary_mean_pen_s, order:"R2 < R3 < R1 < R0"},
      mean: {R1:arms.R1.holdout_primary_mean_pen_s.mean, R2:arms.R2.holdout_primary_mean_pen_s.mean, R3:arms.R3.holdout_primary_mean_pen_s.mean}
    },
    verdict: "NO. R3 beat R2 on rep1 primary (35.35s vs 43.31s, both 10/10) but lost on rep2 (50.80s vs 43.94s, both 10/10). Two-rep means are nearly tied: R3 43.07s vs R2 43.63s. R2 beat R1 on both reps. R1 beat R0 only on rep2; R1_rep1 finished 0/10 on E+F at 120s, worse than R0 117.22s (5/10)."
  },
  leakage_audit: {
    stress_source_literals: "S_tight_B literal control points are identical to B_hairpin and scaled by 0.46 at runtime; S_tight_C literal control points are identical to C_scurves and scaled by 0.58 at runtime.",
    runtime_length_ratios: {S_tight_B_over_B_hairpin:0.46, S_tight_C_over_C_scurves:0.58, S_tight_B_over_E:0.4502, S_tight_B_over_F:0.3558, S_tight_B_over_D:0.3644, S_tight_C_over_E:0.5483, S_tight_C_over_F:0.4333, S_tight_C_over_D:0.4438},
    curvature_profile_correlation: {
      S_tight_B: {B_hairpin:0.9861, C_scurves:-0.1667, D_complex:0.2362, E_chicane:-0.2396, F_varhairpin:0.2075},
      S_tight_C: {C_scurves:0.9817, B_hairpin:-0.1938, D_complex:0.3592, E_chicane:0.1996, F_varhairpin:0.3259}
    },
    harness_and_optimization_history_holdout_name_hits: 0,
    holdout_names_in_checkpoints: "only as keys of the post-optimization holdout_primary/holdout_secondary result objects",
    holdout_evaluation_site: "run_v3.mjs evaluates E/F/D only after the 24-round loop, on the single best accepted candidate",
    conclusion: "No evidence that S_tight_B/S_tight_C or the optimization loop used E/F/D geometry or scores. Stress tracks match scaled B/C, and holdout names are absent from harnesses and round history."
  },
  forensic: {
    layer_commits: {
      R2_rep1: rows.R2_rep1.l1_events.map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale})),
      R2_rep2: rows.R2_rep2.l1_events.map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale})),
      R3_rep1: {l1: rows.R3_rep1.l1_events.map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale})), l2: rows.R3_rep1.l2_events.map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale}))},
      R3_rep2: {l1: rows.R3_rep2.l1_events.map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale})), l2: rows.R3_rep2.l2_events.map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale}))}
    },
    best_driver_mechanisms: {
      R1_rep1: "Parameter-only baseline family. curv_slowdown cut from 520 to 19.9, speed floor 10, no curvature feedforward. Train 46.49s and stress 4/4 with margin 0.991m, but blind E+F 0/10 (off-track).",
      R1_rep2: "Same baseline family, conservative. curv_slowdown 490, speed floor raised only to 14.5, no feedforward. Train 74.15s, E+F 10/10 at 92.90s.",
      R2_rep1: "Physics speed planner: for lookahead 10-100m, corner_speed^2 = 46/|curv| (a_lat limit 46), reachable = sqrt(v_corner^2 + 2*2.0*distance) so assumed braking decel 2.0; floor 8; max_speed 46. Steering adds curvature feedforward +15*vals[6], kp_lat 0.80. No slip/lat_vel term.",
      R2_rep2: "Same architecture family, more conservative cornering: corner_speed^2 = 13/|curv|, assumed braking decel 10.0, distance measured as (i-5)*10, max_speed 39, feedforward +13*vals[6], kp_lat 0.45, width-dependent floor 10.3+3.9*clamp(half_width-8,0,1). No slip term.",
      R3_rep1: "More aggressive physics planner: corner_speed = sqrt(65/|curv|) (a_lat 65), assumed braking decel 6.0, max_speed 52, feedforward +25*vals[6] with curvature clamped, kp_lat 0.25, observation clamps. No slip term. Fastest blind result, but stress margin only 0.442m.",
      R3_rep2: "Conservative planner: bend_speed = sqrt(13.5/|curv|) clamped to [10.5, 39], assumed braking decel 4.60, max_speed 39, weak feedforward +7.5*vals[6], kp_lat 0.45, throttle gain 0.35. No slip term. Train 35.00s but blind E+F 50.80s, slower than both R2 reps."
    },
    why_rep2_reversed: "R3_rep2 L2 committed four times (R6 structural_breakthrough, R12 steering_stability_ablation because stress margin 0.982m < 1.0m governance target, R16 and R20 precision_finetune) and reinvoked L1, producing 5 L1 commits and harnesses v001-v005. After R12 the search stayed in steering-stability / precision-finetune and ended with a low lateral-acceleration limit (~13.5), weak curvature feedforward (7.5), and max speed 39. R2_rep2 made only one L1 commit (R6, physics_first, 12 sweeps) and kept refining through R24, ending at train 32.48s with feedforward 13 and a later braking envelope (decel 10). R3_rep1 succeeded because L2 passed at R6/R12/R18 and left the physics-first harness alone until L1 itself switched to ablation_guided at R21, allowing the aggressive a_lat=65 / ff=25 / max_speed=52 controller. So the third layer helped when it did not interrupt a productive redesign, and hurt in rep2 when repeated phase changes locked the search into conservative steering-stability tuning. Zero reverts in every run; auto_revert never fired. Stress-gate rejections were 0 in every run, so the synthetic gate did not reject the R1_rep1 driver that later failed E+F.",
    best_sources: drivers
  }
};
fs.writeFileSync(EXP+"/v3_analysis_summary.json", JSON.stringify(summary,null,2));
console.log(JSON.stringify({replay:summary.replay_determinism, arms, ordering:summary.ordering_check}, null, 2));
