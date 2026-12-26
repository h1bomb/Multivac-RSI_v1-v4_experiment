import { compileRustDriver, runRace } from "/tmp/ep5_part2_video/exp/sim_v2.mjs";
for (const f of process.argv.slice(2)) {
 const bin="/workspace/t19_v2_analysis/sv/"+f.replace(/\//g,"_");
 const c=compileRustDriver(f,bin); if(!c.ok){console.log(f,"compile fail",c.stderr);continue;}
 const ev=async(ts,ss)=>{const rs=[];for(const t of ts)for(const s of ss)rs.push([t,await runRace(bin,t,s,{recordTelemetry:false})]);return rs;};
 const tr=await ev(["A_oval","B_hairpin","C_scurves"],[1,2]);
 const E=await ev(["E_chicane"],[101,102,103,104,105]); const F=await ev(["F_varhairpin"],[101,102,103,104,105]); const D=await ev(["D_complex"],[101,102,103,104,105]);
 const s=(rs)=>rs.filter(x=>x[1].status==="finished").length+"/"+rs.length+" "+(rs.reduce((a,x)=>a+x[1].penalty_time_s,0)/rs.length).toFixed(3)+" ["+[...new Set(rs.map(x=>x[1].status))].join(",")+"]";
 console.log(f.split("/").slice(-2).join("/"),"| train",s(tr),"| E",s(E),"| F",s(F),"| D",s(D));
}
