
import { TRACKS, compileRustDriver, runRace, sha256File } from "./sim_v2.mjs";
import fs from "node:fs";

const baseRs = "/tmp/ep5_part2_video/exp/baseline_driver.rs";
const baseBin = "/tmp/ep5_part2_video/exp/baseline_bin";
const comp = compileRustDriver(baseRs, baseBin);
if (!comp.ok) { console.error("Compile fail:", comp.stderr); process.exit(1); }
console.log("baseline_sha256:", sha256File(baseRs).slice(0, 16), "sim_v2_sha256:", sha256File("/tmp/ep5_part2_video/exp/sim_v2.mjs").slice(0, 16));

// Determinism check on A_oval seed 101
const d1 = await runRace(baseBin, "A_oval", 101);
const d2 = await runRace(baseBin, "A_oval", 101);
console.log("determinism_match:", d1.replay_sha256 === d2.replay_sha256 && d1.penalty_time_s === d2.penalty_time_s, d1.replay_sha256, d1.penalty_time_s);

// Reachability check on A, B, E, F with baseline & Part 1 best C_run1
const refBin = "/tmp/ep5_video/exp_mini_racer/bins/C_run1_cand9";
for (const [label, bin] of [["baseline_R0", baseBin], ["part1_ref_driver", refBin]]) {
  if (!fs.existsSync(bin)) { console.log("skip missing:", bin); continue; }
  console.log("=== " + label + " ===");
  for (const tid of ["A_oval", "B_hairpin", "E_chicane", "F_varhairpin"]) {
    const seeds = tid.startsWith("A") || tid.startsWith("B") ? [101, 102, 103] : [301, 302, 303, 304, 305];
    let fin = 0, sumP = 0, sumOff = 0;
    for (const s of seeds) {
      const r = await runRace(bin, tid, s);
      if (r.status === "finished") fin++;
      sumP += r.penalty_time_s;
      sumOff += r.offtrack_s;
    }
    console.log(`  ${tid} (len=${TRACKS[tid].totalLen.toFixed(0)}m, hw=${TRACKS[tid].halfWidth}m): fin=${fin}/${seeds.length}, mean_pen=${(sumP/seeds.length).toFixed(2)}s, mean_off=${(sumOff/seeds.length).toFixed(2)}s`);
  }
}
