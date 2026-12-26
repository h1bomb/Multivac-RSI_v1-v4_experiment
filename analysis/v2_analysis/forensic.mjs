import fs from "node:fs";
import { runRace, TRACKS } from "/tmp/ep5_part2_video/exp/sim_v2.mjs";
const EXP="/tmp/ep5_part2_video/exp_v2";
const runs = process.argv.slice(2);
const out={};
// track curvature stats
const tstats={};
for (const [id,t] of Object.entries(TRACKS)) {
  const cs=t.samples.map(s=>Math.abs(s.curv)).sort((a,b)=>b-a);
  tstats[id]={len_m:+(t.totalLen).toFixed(1), halfWidth:t.halfWidth, max_abs_curv:+cs[0].toFixed(4), p95_abs_curv:+cs[Math.floor(cs.length*0.05)].toFixed(4), median_abs_curv:+cs[Math.floor(cs.length*0.5)].toFixed(4)};
}
out.tracks=tstats;
for (const id of runs) {
  const c= id==="R0" ? {} : JSON.parse(fs.readFileSync(`${EXP}/checkpoints/${id}.json`));
  const bin = id==="R0" ? "/workspace/t19_v2_analysis/baseline_bin" : `${EXP}/runs/${id}/bin/${c.best_id}`;
  out[id]={best: id==="R0"?"baseline":c.best_id, races:{}};
  const jobs=[["A_oval",1],["B_hairpin",1],["C_scurves",1]];
  for (const t of ["E_chicane","F_varhairpin","D_complex"]) for (const s of [101,102,103,104,105]) jobs.push([t,s]);
  for (const [t,s] of jobs) {
    const r=await runRace(bin,t,s,{recordTelemetry:true});
    const tele=r.telemetry||[];
    const hw=TRACKS[t].halfWidth;
    const off=tele.filter(p=>Math.abs(p.lat)>hw);
    // find first offtrack excursion and speed around it
    let firstOff=null;
    for (let i=0;i<tele.length;i++){ if(Math.abs(tele[i].lat)>hw){firstOff=i;break;} }
    const ctx = firstOff===null?null:tele.slice(Math.max(0,firstOff-90), firstOff+5).filter((_,k)=>k%15===0||true).filter((p,k)=>k%10===0).map(p=>({t:p.t,spd:p.speed,lat:p.lat,thr:p.thr,brk:p.brk,str:p.str}));
    const cruise=tele.filter(p=>p.t>=2);
    out[id].races[`${t}#${s}`]={status:r.status, pen:r.penalty_time_s, lap:r.lap_time_s, off_s:r.offtrack_s, max_speed:r.max_speed, worst_lat:r.worst_lat_err, halfWidth:hw, max_slip:r.max_slip, end_t: tele.length?tele[tele.length-1].t:null, first_off_t: firstOff===null?null:tele[firstOff].t, first_off_speed: firstOff===null?null:tele[firstOff].speed, mean_speed: cruise.length? +(cruise.reduce((a,p)=>a+p.speed,0)/cruise.length).toFixed(2):null, min_speed_after2: cruise.length?Math.min(...cruise.map(p=>p.speed)):null, pct_ticks_lat_gt_0p8hw: tele.length? +(100*tele.filter(p=>Math.abs(p.lat)>0.8*hw).length/tele.length).toFixed(1):null, hash:r.replay_sha256, pre_fail_ctx: r.status!=="finished"?ctx:undefined};
  }
}
fs.writeFileSync(`/workspace/t19_v2_analysis/forensic_${runs.join("_")}.json`, JSON.stringify(out,null,1));
console.log(JSON.stringify(tstats));
for (const id of runs){ console.log("==",id,out[id].best); for (const [k,v] of Object.entries(out[id].races)) console.log(k.padEnd(18), v.status.padEnd(13), "pen",v.pen,"off",v.off_s,"maxspd",v.max_speed,"mean",v.mean_speed,"worstlat",v.worst_lat,"/",v.halfWidth,"slip",v.max_slip,"end",v.end_t,"firstoff",v.first_off_t,"@",v.first_off_speed, "near%",v.pct_ticks_lat_gt_0p8hw);}
