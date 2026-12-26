import fs from "node:fs";
const EXP="/tmp/ep5_part2_video/exp_v2";
const ids=["R1_rep1","R1_rep2","R2_rep1","R2_rep2","R3_rep1","R3_rep2"];
const per={};
for (const id of ids){
  const c=JSON.parse(fs.readFileSync(`${EXP}/checkpoints/${id}.json`));
  const best=c.archive.find(a=>a.id===c.best_id);
  const P=c.holdout_primary, S=c.holdout_secondary;
  const l1commits=c.l1_events.filter(e=>e.action==="commit").length;
  const l2commits=c.l2_events.filter(e=>e.action==="commit").length;
  per[id]={
    arm:c.arm, rep:c.rep, finished:c.finished, started_utc8:c.started_utc8, finished_utc8:c.finished_utc8,
    best_id:c.best_id,
    train_penalized_time_s:c.best_train_pen_s,
    train_finish:best.train_fin,
    train_finish_rate:+(best.train_eval.finished/best.train_eval.total).toFixed(4),
    train_per_track:Object.fromEntries(Object.entries(best.train_eval.per_track).map(([k,v])=>[k,{fin:v.fin,mean_pen:v.mean_pen,worst_lat:v.worst_lat,mean_off:v.mean_off}])),
    holdout_primary_EF:{finish:P.fin_str, finish_rate:+(P.finished/P.total).toFixed(4), mean_pen_s:P.mean_pen_s, mean_off_s:P.mean_off_s},
    holdout_E:{finish:P.per_track.E_chicane.fin, finish_rate:+(P.per_track.E_chicane.finished_count/P.per_track.E_chicane.total_count).toFixed(4), mean_pen_s:P.per_track.E_chicane.mean_pen, mean_off_s:P.per_track.E_chicane.mean_off, worst_lat:P.per_track.E_chicane.worst_lat},
    holdout_F:{finish:P.per_track.F_varhairpin.fin, finish_rate:+(P.per_track.F_varhairpin.finished_count/P.per_track.F_varhairpin.total_count).toFixed(4), mean_pen_s:P.per_track.F_varhairpin.mean_pen, mean_off_s:P.per_track.F_varhairpin.mean_off, worst_lat:P.per_track.F_varhairpin.worst_lat},
    holdout_secondary_D:{finish:S.fin_str, finish_rate:+(S.finished/S.total).toFixed(4), mean_pen_s:S.mean_pen_s, mean_off_s:S.mean_off_s, worst_lat:S.per_track.D_complex.worst_lat},
    tokens:c.tokens, calls:c.calls, wall_s:c.wall_s,
    l1_commits:l1commits, l1_events:c.l1_events.length,
    l0_harness_versions_created_by_L1:c.l0_harness_versions.filter(v=>v.author==="L1").length,
    l2_commits:l2commits, l2_events:c.l2_events.length,
    reverts:c.revert_events.length,
    sandbox_sweeps_used:c.sandbox_trials_total,
    compile_failures:c.compile_failures,
    final_l1_meta_config:c.l1_meta_config,
    l0_versions:c.l0_harness_versions.map(v=>({version:v.version,created_round:v.created_round,author:v.author,loop_config:v.l0_loop_config})),
  };
}
const metrics={
 train_penalized_time_s:r=>r.train_penalized_time_s,
 train_finish_rate:r=>r.train_finish_rate,
 primary_EF_finish_rate:r=>r.holdout_primary_EF.finish_rate,
 primary_EF_mean_pen_s:r=>r.holdout_primary_EF.mean_pen_s,
 E_finish_rate:r=>r.holdout_E.finish_rate,
 E_mean_pen_s:r=>r.holdout_E.mean_pen_s,
 F_finish_rate:r=>r.holdout_F.finish_rate,
 F_mean_pen_s:r=>r.holdout_F.mean_pen_s,
 D_finish_rate:r=>r.holdout_secondary_D.finish_rate,
 D_mean_pen_s:r=>r.holdout_secondary_D.mean_pen_s,
 tokens_total:r=>r.tokens.total,
 wall_s:r=>r.wall_s,
 l1_commits:r=>r.l1_commits,
 l2_commits:r=>r.l2_commits,
 reverts:r=>r.reverts,
 sandbox_sweeps_used:r=>r.sandbox_sweeps_used,
};
const arms={};
for (const arm of ["R1","R2","R3"]){
  const rs=ids.filter(i=>per[i].arm===arm).map(i=>per[i]);
  arms[arm]={n:rs.length, runs:ids.filter(i=>per[i].arm===arm)};
  for (const [m,f] of Object.entries(metrics)){
    const xs=rs.map(f); const mean=xs.reduce((a,b)=>a+b,0)/xs.length;
    const sd=xs.length>1?Math.sqrt(xs.reduce((a,b)=>a+(b-mean)**2,0)/(xs.length-1)):null;
    arms[arm][m]={values:xs, mean:+mean.toFixed(4), sample_std:sd===null?null:+sd.toFixed(4)};
  }
}
fs.writeFileSync("/workspace/t19_v2_analysis/stats.json", JSON.stringify({per,arms},null,1));
for (const id of ids){const r=per[id]; console.log(id, "best",r.best_id,"train",r.train_penalized_time_s,r.train_finish,"| EF",r.holdout_primary_EF.finish,r.holdout_primary_EF.mean_pen_s,"E",r.holdout_E.finish,r.holdout_E.mean_pen_s,"F",r.holdout_F.finish,r.holdout_F.mean_pen_s,"| D",r.holdout_secondary_D.finish,r.holdout_secondary_D.mean_pen_s,"| tok",r.tokens.total,JSON.stringify(r.tokens),"wall",r.wall_s,"L1c",r.l1_commits,"L2c",r.l2_commits,"rev",r.reverts,"sweeps",r.sandbox_sweeps_used,"cf",r.compile_failures);}
for (const arm of Object.keys(arms)){console.log("##",arm); for (const m of Object.keys(metrics)) console.log("  ",m, arms[arm][m].mean, "±", arms[arm][m].sample_std, JSON.stringify(arms[arm][m].values));}
