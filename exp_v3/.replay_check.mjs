
import fs from "fs";
import path from "path";
import { runRace, TRACKS, compileRustDriver, sha256File } from "./sim_v3.mjs";

const EXP = "/tmp/ep5_part2_video/exp_v3";
const ids = ["R1_rep1","R1_rep2","R2_rep1","R2_rep2","R3_rep1","R3_rep2"];
const seedsP = [101,102,103,104,105];

function mean(a){ return a.length ? a.reduce((x,y)=>x+y,0)/a.length : null; }
function sstd(a){ if(a.length<2) return 0; const m=mean(a); return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)); }
const r4 = x => x==null?null:+x.toFixed(4);

const baseBin = path.join(EXP,"baseline_bin");
async function evalSet(bin, tracks) {
  const per = {};
  let fin=0, tot=0, pens=[];
  for (const t of tracks) {
    const rows=[];
    for (const s of seedsP) {
      const r = await runRace(bin, t, s, { recordTelemetry: false });
      rows.push(r);
    }
    const f = rows.filter(r=>r.status==="finished" || r.finished===true).length;
    per[t] = { rows, fin: f, n: rows.length };
    fin += f; tot += rows.length;
  }
  return per;
}

// inspect race result keys once
const probe = await runRace(baseBin, "E_chicane", 101, { recordTelemetry: false });
console.log("RACE_KEYS", Object.keys(probe).join(","), "status", probe.status, "finished", probe.finished, "pen", probe.penalty_time_s);

const out = { runs: {} };
for (const id of ids) {
  const c = JSON.parse(fs.readFileSync(path.join(EXP,"checkpoints",id+".json"),"utf8"));
  const bin = path.join(EXP,"runs",id,"bin",c.best_id);
  const checks = [];
  for (const [grp, tracks, seeds] of [
    ["primary", ["E_chicane","F_varhairpin"], seedsP],
    ["secondary", ["D_complex"], seedsP],
  ]) {
    const src = grp==="primary" ? c.holdout_primary : c.holdout_secondary;
    for (const t of tracks) {
      const hashes = src.per_track[t].replay_hashes || [];
      for (let i=0;i<seeds.length;i++) {
        const rr = await runRace(bin, t, seeds[i], { recordTelemetry: false });
        checks.push({ track:t, seed:seeds[i], stored: hashes[i] ?? null, replay: rr.replay_sha256, match: hashes[i]===rr.replay_sha256, status: rr.status, pen: rr.penalty_time_s, off: rr.offtrack_s });
      }
    }
  }
  out.runs[id] = { best_id: c.best_id, finished: c.finished, checks, match: checks.filter(x=>x.match).length, total: checks.length };
  console.log(id, c.best_id, "hash", out.runs[id].match + "/" + out.runs[id].total, "finished", c.finished);
}
fs.writeFileSync("/tmp/ep5_part2_video/exp_v3/.replay_check.json", JSON.stringify(out,null,2));
