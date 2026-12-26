import { compileRustDriver, runRace } from "/tmp/ep5_part2_video/exp/sim_v2.mjs";
const bin="/workspace/t19_v2_analysis/baseline_bin";
console.log(compileRustDriver("/tmp/ep5_part2_video/exp_v2/baseline_driver.rs", bin));
const splits={train:[["A_oval","B_hairpin","C_scurves"],[1,2]],primary:[["E_chicane","F_varhairpin"],[101,102,103,104,105]],secondary:[["D_complex"],[101,102,103,104,105]]};
const out={};
for (const [k,[ts,ss]] of Object.entries(splits)){
  const res=[];
  for(const t of ts) for(const s of ss){const r=await runRace(bin,t,s,{recordTelemetry:true}); res.push({track:t,seed:s,status:r.status,pen:r.penalty_time_s,lap:r.lap_time_s,off:r.offtrack_s,max_speed:r.max_speed,worst_lat:r.worst_lat_err,hash:r.replay_sha256});}
  const fin=res.filter(r=>r.status==="finished").length;
  out[k]={fin:`${fin}/${res.length}`,mean_pen:+(res.reduce((a,r)=>a+r.pen,0)/res.length).toFixed(4),per_track:Object.fromEntries(ts.map(t=>{const x=res.filter(r=>r.track===t);return [t,{fin:`${x.filter(r=>r.status==="finished").length}/${x.length}`,mean_pen:+(x.reduce((a,r)=>a+r.pen,0)/x.length).toFixed(3),statuses:x.map(r=>r.status)}];})),runs:res};
}
console.log(JSON.stringify(out,null,1));
