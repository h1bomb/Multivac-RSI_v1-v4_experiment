
import fs from "fs";
import path from "path";
import { runRace, TRACKS } from "./sim_v3.mjs";
const EXP = "/tmp/ep5_part2_video/exp_v3";
const ids = ["R1_rep1","R1_rep2","R2_rep1","R2_rep2","R3_rep1","R3_rep2"];
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const sstd=a=>{ if(a.length<2) return 0; const m=mean(a); return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)); };
const r4=x=>x==null||Number.isNaN(x)?null:+(+x).toFixed(4);

const rows = {};
for (const id of ids) {
  const c = JSON.parse(fs.readFileSync(path.join(EXP,"checkpoints",id+".json"),"utf8"));
  const best = c.archive.find(a=>a.id===c.best_id);
  const stress = best.stress_eval || null;
  const train = best.train_eval;
  const rejRounds = c.round_history.filter(h=>h.stress_gate_rejected).map(h=>h.round);
  const gateFail = c.round_history.filter(h=>!h.gate_pass).map(h=>({round:h.round, compiled:h.compiled, srej:h.stress_gate_rejected, note:h.stress_failure_note, train:h.train_fin}));
  const hp = c.holdout_primary, hs = c.holdout_secondary;
  rows[id] = {
    best_id: c.best_id,
    train_fin: best.train_fin,
    train_finish_rate: train.finished/train.total,
    train_pen_s: c.best_train_pen_s,
    train_min_margin_m: train.min_margin_m,
    stress_fin: best.stress_fin,
    stress_mean_off_s: best.stress_mean_off_s,
    stress_min_margin_m: best.stress_min_margin_m,
    stress_keys: stress ? Object.keys(stress) : null,
    stress_per_track: stress ? Object.fromEntries(Object.entries(stress.per_track||{}).map(([k,v])=>[k,{fin:v.fin, mean_pen:v.mean_pen, mean_off:v.mean_off, min_margin_m:v.min_margin_m, worst_lat:v.worst_lat}])) : null,
    stress_gate_rejections: c.stress_gate_rejections,
    stress_reject_rounds: rejRounds,
    gate_fail_rounds: gateFail,
    compile_failures: c.compile_failures,
    holdout_primary_fin: hp.fin_str,
    holdout_primary_finish_rate: hp.finished/hp.total,
    holdout_primary_mean_pen_s: hp.mean_pen_s,
    holdout_primary_mean_off_s: hp.mean_off_s,
    E: {fin: hp.per_track.E_chicane.fin, mean_pen: hp.per_track.E_chicane.mean_pen, mean_off: hp.per_track.E_chicane.mean_off, min_margin_m: hp.per_track.E_chicane.min_margin_m, max_spd: hp.per_track.E_chicane.max_spd},
    F: {fin: hp.per_track.F_varhairpin.fin, mean_pen: hp.per_track.F_varhairpin.mean_pen, mean_off: hp.per_track.F_varhairpin.mean_off, min_margin_m: hp.per_track.F_varhairpin.min_margin_m, max_spd: hp.per_track.F_varhairpin.max_spd},
    D: {fin: hs.fin_str, mean_pen: hs.mean_pen_s, mean_off: hs.mean_off_s, min_margin_m: hs.min_margin_m, max_spd: hs.per_track.D_complex.max_spd},
    tokens: c.tokens,
    calls: c.calls,
    wall_s: c.wall_s,
    l1_commits: (c.l1_events||[]).filter(e=>e.action==="commit").length,
    l1_events: (c.l1_events||[]).map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale})),
    l2_commits: (c.l2_events||[]).filter(e=>e.action==="commit").length,
    l2_events: (c.l2_events||[]).map(e=>({round:e.round, action:e.action, trigger:e.trigger, rationale:e.rationale})),
    reverts: (c.revert_events||[]).length,
    revert_events: c.revert_events,
    sandbox_trials_total: c.sandbox_trials_total,
    harness_versions: (c.l0_harness_versions||[]).map(v=>({version:v.version, created_round:v.created_round, author:v.author, rationale:(v.rationale||"").slice(0,500), cfg: v.loop_config || v.l0_loop_config || null})),
    l1_meta_ver: c.l1_meta_ver,
    l1_meta_config: c.l1_meta_config,
    rounds: c.round_history.map(h=>({round:h.round, cand:h.cand_id, ver:h.l0_harness_ver, gate:h.gate_pass, srej:h.stress_gate_rejected, type:h.change_type, sw:h.sandbox_trials, chosen:h.chosen_label, train:h.train_mean_pen_s, best:h.best_so_far_s, margin:h.stress_min_margin_m, compiled:h.compiled})),
    started: c.started_utc8, finished_at: c.finished_utc8,
    archive_best_keys: Object.keys(best),
  };
}
console.log(JSON.stringify(rows, null, 1));
