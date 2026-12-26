import fs from "node:fs";
import { compileRustDriver, runRace } from "/tmp/ep5_part2_video/exp/sim_v2.mjs";
const files=process.argv.slice(2);
for (const f of files){
  const bin="/workspace/t19_v2_analysis/sv/"+f.replace(/\//g,"_");
  const c=compileRustDriver(f,bin);
  if(!c.ok){console.log(f,"COMPILE FAIL");continue;}
  const tr=[];for(const t of ["A_oval","B_hairpin","C_scurves"])for(const s of [1,2])tr.push(await runRace(bin,t,s,{recordTelemetry:false}));
  const ff=(fs.readFileSync(f,"utf8").match(/let steer[^;]*;/)||[""])[0].replace(/\s+/g," ").slice(0,150);
  console.log(f.split("/runs/")[1], "train", tr.filter(r=>r.status==="finished").length+"/6", (tr.reduce((a,r)=>a+r.penalty_time_s,0)/6).toFixed(3), "|", ff);
}
