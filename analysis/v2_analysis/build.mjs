import fs from "node:fs";
const st=JSON.parse(fs.readFileSync("stats.json"));
const traj={};
let cur=null;
for (const line of fs.readFileSync("traj.txt","utf8").split("\n")){
  const m=line.match(/^== (\S+)/); if(m){cur=m[1]; traj[cur]=[]; continue;}
  const c=line.match(/src\/(c\d+)\.rs \| train (\S+) (\S+).*?\| E (\S+) (\S+)(?: \[(\w+)\])? \| F (\S+) (\S+)(?: \[(\w+)\])? \| D (\S+) (\S+)(?: \[(\w+)\])?/);
  if(c&&cur) traj[cur].push({cand:c[1],train_fin:c[2],train_pen:+c[3],E_fin:c[4],E_pen:+c[5],E_status:c[6]||"finished",F_fin:c[7],F_pen:+c[8],F_status:c[9]||"finished",D_fin:c[10],D_pen:+c[11],D_status:c[12]||"finished"});
}
traj.R3_rep2.push(
 {cand:"c22",train_fin:"6/6",train_pen:42.150,E_fin:"5/5",E_pen:54.767,E_status:"finished",F_fin:"5/5",F_pen:66.633,F_status:"finished",D_fin:"5/5",D_pen:65.067,D_status:"finished"},
 {cand:"c23",train_fin:"6/6",train_pen:42.150,E_fin:"5/5",E_pen:54.767,E_status:"finished",F_fin:"5/5",F_pen:66.633,F_status:"finished",D_fin:"5/5",D_pen:65.067,D_status:"finished"},
 {cand:"c24",train_fin:"6/6",train_pen:43.514,E_fin:"0/5",E_pen:120,E_status:"dnf_offtrack",F_fin:"5/5",F_pen:70.400,F_status:"finished",D_fin:"5/5",D_pen:67.967,D_status:"finished"});
const report={
  title:"Multivac-RSI v2 benchmark analysis",
  generated_utc8:new Date(Date.now()+8*3600e3).toISOString().replace("T"," ").slice(0,19)+" UTC+8",
  protocol:"/tmp/ep5_part2_video/exp_v2/protocol_v2.json",
  video_files_touched:false,
  runs_status:{R1_rep1:"finished",R1_rep2:"finished",R2_rep1:"finished",R2_rep2:"finished",R3_rep1:"finished",R3_rep2:"finished 2026-12-26 15:16:55 UTC+8 (not killed/restarted)"},
  std_definition:"sample standard deviation (n-1), n=2 reps per arm",
  R0_baseline:{
    driver:"/tmp/ep5_part2_video/exp_v2/baseline_driver.rs",
    sha256:"e8d07563a35b6210a8393fe2330d7b0c19de9f848bfeeee2550d00967e4cc1d3",
    identical_to_all_runs_c0_baseline:true,
    method:"compiled and evaluated with sim_v2.mjs on the exact v2 split (train A/B/C seeds 1,2; E/F seeds 101-105; D seeds 101-105)",
    train:{finish:"6/6",mean_pen_s:101.05,per_track:{A_oval:88.192,B_hairpin:107.242,C_scurves:107.717}},
    holdout_primary_EF:{finish:"5/10",finish_rate:0.5,mean_pen_s:117.215},
    holdout_E:{finish:"5/5",mean_pen_s:114.43},
    holdout_F:{finish:"0/5",mean_pen_s:120,failure:"dnf_timeout (120s, never completes lap; stays on track, cruise ~9.9 m/s)"},
    holdout_D:{finish:"0/5",mean_pen_s:120,failure:"dnf_timeout"}
  },
  per_run:st.per,
  arm_mean_std:st.arms,
  replay_determinism:"Re-running each best binary on E/F/D reproduced the checkpoint replay_sha256 for all 6 runs (18/18 track groups)",
  drag_equilibrium_trap:{
    mechanism:"Baseline throttle when below target is clamp((target-speed)*0.25, 0.15, 1.0) and target_speed is clamped to a floor of 10.0 m/s. Minimum throttle 0.15 * maxEngineAccel 13.5 = 2.025 m/s^2; drag = 0.0028*v^2 + 0.18*v equals 2.025 at v ≈ 9.77 m/s, matching observed min_speed_cruise 9.77 on every baseline track.",
    how_broken:{
      R1_rep1:"Only raised the speed floor 10 -> 18.1 (and curv_slowdown 520 -> 450) over 24 parametric rounds; steering unchanged (-0.45 lat -1.20 head). Escapes the 9.77 trap on train but is a blunt global floor: post-hoc, F_varhairpin finished for c3..c18 then went dnf_offtrack from c19 (floor 17.0) through c24 (floor 18.1).",
      R1_rep2:"At c1-c2 replaced the floor rule with a curvature preview planner (corner speed sqrt(a_lat/curv), a_lat 6..20 by gentleness, braking-distance sqrt(v^2+2*2.5*d), cap 28, floor 12) and added curvature feedforward steering +2.5*vals[6]; finished E+F 10/10.",
      R2_rep1:"L1 v001 at R6 enabled 8 sandbox sweeps + physics_first; c7 introduced curvature planner (jump 80.3 -> 52.9s); c8 added feedforward; c12 added slip damping. Final: planner a_lat 32, brake 5.0, cap 44, steer = -1.00 lat -1.40 head + 2.0*vals[6] - 0.5*lat_vel/speed. Train 30.94s, E+F 10/10 but with brief off-track excursions (E off 1.48s, F off 1.78s cumulative, worst lat 11.2/12.1 m).",
      R2_rep2:"L1 v001 at R6 enabled 6 sweeps + physics_first; c7 planner, c8 feedforward +2.0*vals[6]. Final: a_lat 14, decel 6, cap 30, lateral-offset slowdown, steer = 2.5*vals[6] -0.85 lat -1.65 head -0.045 lat_vel. E+F 10/10, zero off-track.",
      R3_rep1:"Planner introduced at c7 (after L1 v001), but steering stayed the baseline PD law (-0.60 lat -1.45 head) for all 24 official candidates. Speed rose via planner params until unseen tighter corners ran wide.",
      R3_rep2:"Feedforward + lateral-velocity steering adopted at c8; final c22 uses curvature-preview feedforward 3.2, conservative a_lat 7.8, brake 3.8. E+F 10/10 but slower than both R2 reps."
    }
  },
  R3_rep1_root_cause:{
    symptom:"train 38.65s (6/6), D 5/5 58.78s, but E 0/5 and F 0/5, both dnf_offtrack",
    failure_mode:{
      E_chicane:"dnf_offtrack; first leaves track at t=15.25s at 24.63 m/s; ends t=47.85s; worst |lat| 11.13 m vs half-width 8.2; max slip 8.47",
      F_varhairpin:"dnf_offtrack; first leaves track at t=20.10s at 21.34 m/s; ends t=21.05s; worst |lat| 11.24 m vs half-width 7.8; max slip 8.33",
      pattern:"On both tracks the car brakes into a tight corner (down to ~13.7-13.9 m/s near centerline), then on exit/transition applies full throttle, speed climbs to 21-25 m/s while lateral error grows from ~0.5 m to >8 m within ~1.5 s; steering is reactive PD only and saturates late (-0.74..-0.84).",
      telemetry_source:"holdout eval stored no telemetry (recordTele=false); re-ran best binaries with telemetry; replay hashes match checkpoints"
    },
    code_cause:"Final driver never uses curvature feedforward or lateral velocity in steering. E and F have max |curvature| 0.163 and 0.170 rad/m vs train max 0.087 (B) / 0.113 (C), and are narrower (half-width 8.2 / 7.8 vs 8.5). Train C_scurves worst lateral error of c24 was already 7.93 m of 8.5 m half-width with zero off-track, so the train gate saw no failure.",
    trajectory_posthoc_holdout:"c7-c19 finished E and F 10/10 (c19: E 57.03, F 68.02); c20-c23 (corner_speed_sq 9 -> 10 etc.) F dnf_offtrack, E still finished; c24 (assumed decel 4.2 -> 4.8, later braking) E and F both dnf_offtrack. Train kept improving 41.33 -> 38.65, so train-best selection picked c24.",
    feedforward_attempts:"Only 5 of 190 sandbox variants in R3_rep1 tried curvature feedforward (c9_v7, c11_v8, c12_v8, c13_v8, c14_v8); each clamped it to ±0.15..0.25 and simultaneously lowered corner accel / decel, and each was slower on train than its base (e.g. c13_v8 49.817 vs c13 49.736), so none was adopted.",
    counterfactual:"Adding only '+ 2.5 * vals[6]' to R3_rep1 c24 steering: train 6/6 38.336s (slightly better than 38.653), E 5/5 50.917s, F 5/5 61.217s (E+F mean 56.067s), D 5/5 58.083s. So the missing steering feedforward is sufficient to explain the 0/10, and it was not penalized by the train objective.",
    L2_role:"L2 committed m001 (R8), m002 (R16) in R3_rep1 and m001/m002/m003 in R3_rep2. auto_revert_enabled was already false in the initial m000 config and L2 kept it false; 0 reverts occurred in any run. L2 pushed more sweeps (6->8->12), ablation_guided mode, and in R3_rep2 archive_diverse parents. L2/L1 harness text stressed train completion and off-track, but no layer had any signal about tighter-than-train curvature, and selection was purely train-best. Note auto-revert only rolls back L0 harness versions, not driver candidates, so enabling it would not by itself have undone the c24 selection.",
    verdict:"Train overfitting of speed-planner aggressiveness with an unchanged reactive steering law; the gate (train best, 100% train finish) could not see the generalization loss. Not caused by disabling auto_revert."
  },
  R3_rep2_findings:{
    result:"best c22 train 42.15s; E 5/5 54.767; F 5/5 66.633; E+F 10/10 60.70; D 5/5 65.067. Did not collapse like R3_rep1, but slower than R2_rep1 (49.26) and R2_rep2 (55.58) on E+F and slower on D (65.07 vs 46.89 / 58.42).",
    fragility:"Post-hoc: c10-c16 and c18-c19 failed E (dnf_offtrack) while finishing F; c17 and c20 failed E, F and D; c21 failed E and D. c22 = c20 with lateral_velocity_gain 0.12 -> 0.0 ('ablate_slip_damping') and improved train 43.039 -> 42.15, which happened to restore E/F/D finishing. c24 (archive_diverse from c16) failed E. The selected best finishing E+F is partly contingent.",
    plateau:"R17-R24 hovered ~43.0-43.5s; L1 made extra commits at R18 (v004) and R20 (v005) on the tightened 2-round/0.8s stagnation rule set by L2."
  },
  comparison_vs_paper:{
    paper:"/tmp/ep5_part2_video/source/paper_text.txt (arXiv:2612.39353v1). The paper has no racing benchmark; the local task is an 'inspired_local' reproduction (exp/protocol.json). Paper claims: three-layer supervision unlocks progress where a shallower run of the same model locks up (ROADEF 2026: two-layer Codex 0.843 MLU / 0 points from conservative self-locking; three-layer reached 52 qualification points); upper-layer edits can curb or worsen overfitting, so reserved test splits behind the gate are essential to audit generalization.",
    R2_beats_R1_both_reps:true,
    R2_beats_R0:true,
    detail:"E+F: R2_rep1 10/10 49.26 vs R1_rep1 5/10 94.82; R2_rep2 10/10 55.58 vs R1_rep2 10/10 70.75; R0 5/10 117.22. D: R2 46.89 / 58.42 vs R1 81.73 / 77.07 vs R0 0/5 120.",
    R3_vs_R2:"R3 does NOT beat R2. E+F mean penalized time R3 90.35 ± 41.93 vs R2 52.42 ± 4.47; finish rate 0.5 vs 1.0. R3_rep1 worse than both R1 reps; R3_rep2 (60.70) beats both R1 reps on E+F time but loses to both R2 reps. R3 also uses more tokens (230.6k vs 142.5k) and wall time (1395.5s vs 944.8s). Train: R2 35.48 vs R3 40.40.",
    paper_effect_reproduced:"Partially: two-layer decisively beats single-layer and baseline on blind holdouts in both reps (the layer benefit the paper describes for escaping conservative micro-stepping: R1_rep1 stayed in speed-floor increments). The further claim that three-layer beats two-layer is NOT reproduced in v2."
  },
  proposed_minimal_fair_fix_for_R3:{
    constraint:"Must stay blind to E/F/D; use only train tracks A/B/C and train seeds or synthetic transforms of them.",
    proposal:[
      "Add a train-derived curvature-stress diagnostic evaluated by the runner (not visible holdouts): re-run each official candidate on A/B/C with the curvature observation channels vals[6..15] scaled by k in {1.3, 1.5} is NOT physical; instead build synthetic stress tracks by increasing curvature of C_scurves/B_hairpin control polygons (e.g. tighten interior control points / shrink corner radii so max |curv| reaches ~0.16-0.17) and optionally narrow half-width to 7.8-8.2, using fixed synthetic seeds. Record finish, off-track and worst lateral margin.",
      "Change the acceptance gate for L0 submissions from 'train mean penalized time best with 6/6 train finish' to 'train best subject to passing the synthetic stress fold (finish all, no dnf_offtrack) and not worsening stress-fold margin vs incumbent'.",
      "Expose the stress-fold result (finish, off-track, margin) in L1 and L2 telemetry so upper layers can detect generalization loss; keep auto_revert as is or let L2 revert to the harness version whose incumbent passes the stress fold.",
      "Require steering ablations to be isolated (R3_rep1 feedforward sweeps were confounded with corner-accel changes)."
    ],
    note:"Proposal only; not implemented or run."
  },
  posthoc_holdout_trajectory_note:"Holdout scores of non-selected candidates were computed after all runs finished, purely for diagnosis; they were never visible to any optimizer.",
  posthoc_holdout_trajectory:traj,
  artifacts:{
    analysis_dir:"/workspace/t19_v2_analysis",
    forensic_telemetry:["/workspace/t19_v2_analysis/forensic_R0_R1_rep1_R1_rep2_R2_rep1_R2_rep2_R3_rep1.json","/workspace/t19_v2_analysis/forensic_R3_rep2.json"],
    counterfactual_driver:"/workspace/t19_v2_analysis/sv/r3rep1_c24_plusff.rs",
    harness_diffs:"/workspace/t19_v2_analysis/*.diff",
    checkpoints:"/tmp/ep5_part2_video/exp_v2/checkpoints/{R1_rep1,R1_rep2,R2_rep1,R2_rep2,R3_rep1,R3_rep2}.json"
  }
};
fs.writeFileSync("/tmp/ep5_part2_video/exp_v2/v2_analysis_summary.json", JSON.stringify(report,null,2));
console.log(Object.fromEntries(Object.entries(traj).map(([k,v])=>[k,v.length])));
