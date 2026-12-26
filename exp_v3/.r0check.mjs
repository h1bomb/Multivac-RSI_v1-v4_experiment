
import { TRACKS, runRace } from "./sim_v3.mjs";
import fs from "fs";
const B = [[0, 0], [180, 0], [230, 35], [220, 95], [140, 105], [115, 145], [190, 185], [170, 240], [30, 235], [-60, 175], [-70, 65]];
const C = [[0, 0], [130, 0], [195, 55], [135, 115], [210, 175], [175, 245], [65, 230], [10, 170], [-55, 200], [-105, 130], [-65, 45]];
function stats(id){ const t=TRACKS[id]; return {half:t.halfWidth, len:+t.totalLen.toFixed(2), maxc:+Math.max(...t.samples.map(s=>Math.abs(s.curv))).toFixed(4)}; }
for (const id of Object.keys(TRACKS)) console.log(id, JSON.stringify(stats(id)));
// shape similarity: normalize samples by length scale? Compare curvature profile correlation after resampling by progress.
function prof(id, n=200){ const t=TRACKS[id]; const out=[]; for(let i=0;i<n;i++){ const idx=Math.floor(i/n*t.samples.length); out.push(t.samples[idx].curv * t.totalLen); } return out; }
function corr(a,b){ const ma=a.reduce((x,y)=>x+y)/a.length, mb=b.reduce((x,y)=>x+y)/b.length; let n=0,da=0,db=0; for(let i=0;i<a.length;i++){n+=(a[i]-ma)*(b[i]-mb); da+=(a[i]-ma)**2; db+=(b[i]-mb)**2;} return +(n/Math.sqrt(da*db)).toFixed(4); }
const ids=Object.keys(TRACKS);
for (const s of ["S_tight_B","S_tight_C"]) for (const o of ids) if (o!==s) console.log("corr", s, o, corr(prof(s), prof(o)));

const base = "/tmp/ep5_part2_video/exp_v3/baseline_bin";
async function agg(bin, tracks, seeds){
  let fin=0, tot=0, pens=[], offs=[], margins=[];
  const per={};
  for (const t of tracks){ let f=0, p=[], off=[], m=[]; for (const sd of seeds){ const r=await runRace(bin,t,sd,{recordTelemetry:false}); tot++; if(r.status==="finished"){fin++; f++;} p.push(r.penalty_time_s); off.push(r.offtrack_s); m.push(r.lat_margin_m);} per[t]={fin:f+"/"+seeds.length, mean_pen:+(p.reduce((a,b)=>a+b)/p.length).toFixed(4), mean_off:+(off.reduce((a,b)=>a+b)/off.length).toFixed(4), min_margin:+Math.min(...m).toFixed(3)}; pens.push(...p); offs.push(...off);}
  return {fin: fin+"/"+tot, rate: fin/tot, mean_pen:+(pens.reduce((a,b)=>a+b)/pens.length).toFixed(4), mean_off:+(offs.reduce((a,b)=>a+b)/offs.length).toFixed(4), per};
}
const r0 = {
  train: await agg(base, ["A_oval","B_hairpin","C_scurves"], [1,2]),
  stress: await agg(base, ["S_tight_B","S_tight_C"], [1,2]),
  primary: await agg(base, ["E_chicane","F_varhairpin"], [101,102,103,104,105]),
  secondary: await agg(base, ["D_complex"], [101,102,103,104,105]),
};
console.log("R0", JSON.stringify(r0,null,1));
fs.writeFileSync("/tmp/ep5_part2_video/exp_v3/.r0.json", JSON.stringify(r0,null,2));
