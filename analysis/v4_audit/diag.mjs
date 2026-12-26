
import { runRace } from "/tmp/ep5_part2_video/exp_v4/sim_v3.mjs";
const R = "/tmp/ep5_part2_video/exp_v4/runs";
const cases = [
  ["R2_rep2", "c7"], ["R2_rep2", "c12"], ["R2_rep2", "c18"], ["R2_rep2", "c35"],
  ["R3_rep1", "c21"], ["R3_rep1", "c26"],
];
const out = {};
for (const [run, id] of cases) {
  const bin = `${R}/${run}/bin/${id}`;
  const res = {};
  for (const t of ["E_chicane", "F_varhairpin", "D_complex"]) {
    let fin = 0, pen = 0, off = 0;
    for (const s of [101,102,103,104,105]) {
      const r = await runRace(bin, t, s, { recordTelemetry: false });
      if (r.status === "finished") fin++;
      pen += r.penalty_time_s ?? r.penalized_time_s ?? 120;
      off += r.offtrack_s ?? 0;
    }
    res[t] = { fin: fin + "/5", mean_pen: +(pen/5).toFixed(3), mean_off: +(off/5).toFixed(3) };
  }
  res.EF_mean = +(((res.E_chicane.mean_pen + res.F_varhairpin.mean_pen)/2)).toFixed(3);
  out[`${run}/${id}`] = res;
  console.log(run, id, JSON.stringify(res));
}
