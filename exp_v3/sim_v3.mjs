// Deterministic 60Hz 2D Mini-Racer Simulator (Node.js)
// Protocol: Fixed dt=1/60s, 1-tick control delay, 4 tracks (A/B train, C/D holdout)
import crypto from "node:crypto";
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const DT = 1 / 60;
export const MAX_TICKS = 7200; // 120s
export const MAX_OFFTRACK_CONTIG_TICKS = 60; // 1.0s continuous off-track => DNF
export const OFFTRACK_PENALTY_MULT = 2.0;

// Build smooth closed track from control points using Catmull-Rom spline + uniform arc-length resampling
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildTrack(id, name, split, controlPts, halfWidth) {
  const dense = [];
  const n = controlPts.length;
  const stepsPerSeg = 40;
  for (let i = 0; i < n; i++) {
    const p0 = controlPts[(i - 1 + n) % n];
    const p1 = controlPts[i];
    const p2 = controlPts[(i + 1) % n];
    const p3 = controlPts[(i + 2) % n];
    for (let s = 0; s < stepsPerSeg; s++) {
      dense.push(catmullRom(p0, p1, p2, p3, s / stepsPerSeg));
    }
  }
  // Compute cumulative arc length
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLen = cum[cum.length - 1];
  const numSamples = Math.round(totalLen / 2.0); // ~2m spacing
  const step = totalLen / numSamples;
  const pts = [];
  let di = 0;
  for (let k = 0; k < numSamples; k++) {
    const target = k * step;
    while (di < dense.length - 1 && cum[di + 1] < target) di++;
    const segLen = Math.max(1e-9, cum[di + 1] - cum[di]);
    const frac = (target - cum[di]) / segLen;
    const a = dense[di];
    const b = dense[(di + 1) % dense.length];
    pts.push([a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac]);
  }
  // Headings & signed curvature
  const samples = [];
  for (let i = 0; i < numSamples; i++) {
    const prev = pts[(i - 1 + numSamples) % numSamples];
    const curr = pts[i];
    const next = pts[(i + 1) % numSamples];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const heading = Math.atan2(dy, dx);
    const v1x = curr[0] - prev[0], v1y = curr[1] - prev[1];
    const v2x = next[0] - curr[0], v2y = next[1] - curr[1];
    const cross = v1x * v2y - v1y * v2x;
    const dot = v1x * v2x + v1y * v2y;
    const dAngle = Math.atan2(cross, dot);
    const curv = dAngle / step; // rad/m
    samples.push({ x: curr[0], y: curr[1], heading, curv, s: i * step });
  }
  return { id, name, split, halfWidth, totalLen, step, samples };
}

export const TRACKS = {
  A_oval: buildTrack("A_oval", "Track A: Oval", "train", [
    [0, 0], [160, 0], [240, 50], [240, 130], [160, 180], [0, 180], [-80, 130], [-80, 50]
  ], 9.0),
  B_hairpin: buildTrack("B_hairpin", "Track B: Hairpin", "train", [
    [0, 0], [180, 0], [230, 35], [220, 95], [140, 105], [115, 145], [190, 185], [170, 240], [30, 235], [-60, 175], [-70, 65]
  ], 8.5),
  C_scurves: buildTrack("C_scurves", "Track C: Holdout S-Curves", "holdout", [
    [0, 0], [130, 0], [195, 55], [135, 115], [210, 175], [175, 245], [65, 230], [10, 170], [-55, 200], [-105, 130], [-65, 45]
  ], 8.5),
  D_complex: buildTrack("D_complex", "Track D: Holdout Complex", "holdout", [
    [0, 0], [150, -10], [240, 30], [215, 105], [125, 85], [105, 155], [205, 195], [185, 265], [75, 280], [25, 210], [-45, 240], [-110, 170], [-75, 95], [-100, 30]
  ], 8.0),
  E_chicane: buildTrack("E_chicane", "Track E: Unseen Compound Chicane", "holdout_p2", [
    [0, 0], [140, 0], [210, 40], [160, 100], [230, 150], [190, 220], [110, 190], [60, 250], [-20, 220], [-70, 150], [-30, 95], [-95, 45]
  ], 8.2),
  F_varhairpin: buildTrack("F_varhairpin", "Track F: Unseen Irregular Variable-Curvature Hairpin", "holdout_p2", [
    [0, 0], [170, -15], [255, 40], [215, 115], [130, 95], [150, 165], [230, 215], [170, 285], [60, 265], [15, 195], [-55, 235], [-115, 155], [-65, 85], [-95, 20]
  ], 7.8),
  // Strictly-blind synthetic stress tracks derived ONLY by uniform scaling of training tracks B_hairpin and C_scurves
  // Zero contact with D_complex, E_chicane, or F_varhairpin.
  S_tight_B: buildTrack("S_tight_B", "Stress B: Tight Scaled Train Hairpin (0.46x)", "stress", [
    [0, 0], [180, 0], [230, 35], [220, 95], [140, 105], [115, 145], [190, 185], [170, 240], [30, 235], [-60, 175], [-70, 65]
  ].map(([x, y]) => [+(x * 0.46).toFixed(3), +(y * 0.46).toFixed(3)]), 8.0),
  S_tight_C: buildTrack("S_tight_C", "Stress C: Tight Scaled Train S-Curves (0.58x)", "stress", [
    [0, 0], [130, 0], [195, 55], [135, 115], [210, 175], [175, 245], [65, 230], [10, 170], [-55, 200], [-105, 130], [-65, 45]
  ].map(([x, y]) => [+(x * 0.58).toFixed(3), +(y * 0.58).toFixed(3)]), 7.8),
};

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// Deterministic mulberry32 PRNG for seed perturbations (slight starting offset/heading noise)
function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function nearestSample(track, x, y, hintIdx) {
  const N = track.samples.length;
  let bestIdx = hintIdx;
  let bestD2 = Infinity;
  // Search local window first, fallback to global
  const win = 35;
  for (let off = -win; off <= win; off++) {
    const idx = ((hintIdx + off) % N + N) % N;
    const s = track.samples[idx];
    const d2 = (x - s.x) ** 2 + (y - s.y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; bestIdx = idx; }
  }
  if (bestD2 > (track.halfWidth * 3) ** 2) {
    for (let idx = 0; idx < N; idx++) {
      const s = track.samples[idx];
      const d2 = (x - s.x) ** 2 + (y - s.y) ** 2;
      if (d2 < bestD2) { bestD2 = d2; bestIdx = idx; }
    }
  }
  return { idx: bestIdx, dist: Math.sqrt(bestD2) };
}

export function compileRustDriver(rsPath, outBinPath) {
  const t0 = Date.now();
  const res = spawnSync("rustc", ["-O", rsPath, "-o", outBinPath], { encoding: "utf8", timeout: 30000 });
  return {
    ok: res.status === 0,
    wallMs: Date.now() - t0,
    stderr: (res.stderr || "").slice(0, 2000),
  };
}

export function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

// Run a single deterministic race with a compiled Rust driver binary over persistent stdio
export function runRace(binPath, trackId, seed, opts = {}) {
  const track = TRACKS[trackId];
  const rng = mulberry32(seed * 7919 + trackId.charCodeAt(0) * 131);
  const startSample = track.samples[0];
  const initLat = (rng() - 0.5) * 2.4; // +/- 1.2m lateral start variation
  const initHeadErr = (rng() - 0.5) * 0.08;
  const nx = -Math.sin(startSample.heading);
  const ny = Math.cos(startSample.heading);

  let x = startSample.x + nx * initLat;
  let y = startSample.y + ny * initLat;
  let heading = startSample.heading + initHeadErr;
  let speed = 0.0;
  let latVel = 0.0;

  let pending = { throttle: 0, brake: 0, steering: 0 };
  let sampleIdx = 0;
  let maxCheckpoint = 0; // 4 sequential checkpoints at 20%, 40%, 60%, 80%
  let offtrackTicks = 0;
  let contigOfftrack = 0;
  let maxSpeed = 0;
  let maxSlip = 0;
  let worstCornerErr = 0;
  let worstLatProg = 0;
  let firstOfftrackProg = null;

  const t0 = Date.now();
  const hash = crypto.createHash("sha256");
  const telemetry = opts.recordTelemetry ? [] : null;

  // Spawn persistent driver process
  const proc = spawn(binPath, [], { stdio: ["pipe", "pipe", "pipe"] });
  let stderrBuf = "";
  proc.stderr.on("data", d => { stderrBuf += d.toString(); });

  return new Promise((resolve) => {
    let settled = false;
    const finish = (status, ticks, error = null) => {
      if (settled) return;
      settled = true;
      try { proc.kill("SIGKILL"); } catch {}
      const lapTimeS = status === "finished" ? ticks * DT : MAX_TICKS * DT;
      const offtrackS = offtrackTicks * DT;
      const penaltyTimeS = status === "finished"
        ? +(lapTimeS + OFFTRACK_PENALTY_MULT * offtrackS).toFixed(4)
        : +(MAX_TICKS * DT).toFixed(4);
      resolve({
        track_id: trackId,
        seed,
        status,
        lap_time_s: status === "finished" ? +lapTimeS.toFixed(4) : null,
        penalty_time_s: penaltyTimeS,
        offtrack_s: +offtrackS.toFixed(4),
        ticks,
        wall_ms: Date.now() - t0,
        max_speed: +maxSpeed.toFixed(2),
        max_slip: +maxSlip.toFixed(3),
        worst_lat_err: +worstCornerErr.toFixed(3),
        half_width: track.halfWidth,
        lat_margin_m: +(track.halfWidth - worstCornerErr).toFixed(3),
        worst_lat_prog: worstLatProg,
        first_offtrack_prog: firstOfftrackProg,
        replay_sha256: hash.digest("hex").slice(0, 16),
        error,
        telemetry,
      });
    };

    const timeoutTimer = setTimeout(() => {
      finish("dnf_timeout", tick, "wall_timeout");
    }, 8000);

    let tick = 0;
    let buf = "";

    const sendObs = () => {
      const N = track.samples.length;
      const near = nearestSample(track, x, y, sampleIdx);
      sampleIdx = near.idx;
      const s = track.samples[sampleIdx];
      // Signed lateral offset (+ = left of centerline)
      const dx = x - s.x, dy = y - s.y;
      const latOffset = -Math.sin(s.heading) * dx + Math.cos(s.heading) * dy;
      const latNorm = latOffset / track.halfWidth;
      const headErr = wrapAngle(heading - s.heading);
      const leftDist = track.halfWidth - latOffset;
      const rightDist = track.halfWidth + latOffset;

      // 10 curvature lookahead samples at 10m, 20m, ..., 100m ahead
      const curvs = [];
      for (let k = 1; k <= 10; k++) {
        const stepsAhead = Math.round((k * 10) / track.step);
        const idx = (sampleIdx + stepsAhead) % N;
        curvs.push(track.samples[idx].curv);
      }

      const obsLine = [
        latNorm.toFixed(5),
        headErr.toFixed(5),
        speed.toFixed(4),
        latVel.toFixed(4),
        leftDist.toFixed(4),
        rightDist.toFixed(4),
        ...curvs.map(c => c.toFixed(6))
      ].join(" ") + "\n";

      if (proc.stdin.writable) {
        proc.stdin.write(obsLine);
      }
    };

    proc.on("error", (err) => {
      clearTimeout(timeoutTimer);
      finish("dnf_crash", tick, err.message);
    });

    proc.on("exit", (code) => {
      if (!settled) {
        clearTimeout(timeoutTimer);
        finish("dnf_crash", tick, `exit_${code}:${stderrBuf.slice(0, 120)}`);
      }
    });

    proc.stdout.on("data", (chunk) => {
      if (settled) return;
      buf += chunk.toString();
      let nl;
      while ((nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        const parts = line.split(/\s+/).map(Number);
        if (parts.length < 3 || parts.some(v => !Number.isFinite(v))) {
          clearTimeout(timeoutTimer);
          return finish("dnf_invalid_output", tick, `bad_line:${line.slice(0, 60)}`);
        }
        const [throttle, brake, steering] = parts;
        if (throttle < 0 || throttle > 1 || brake < 0 || brake > 1 || steering < -1 || steering > 1) {
          clearTimeout(timeoutTimer);
          return finish("dnf_out_of_bounds", tick, `oob:${line.slice(0, 60)}`);
        }

        // Advance physics using PENDING controls (1-tick delay, matching VRC!)
        const prevIdx = sampleIdx;
        const N = track.samples.length;
        const nearPre = nearestSample(track, x, y, sampleIdx);
        const sPre = track.samples[nearPre.idx];
        const latOffPre = -Math.sin(sPre.heading) * (x - sPre.x) + Math.cos(sPre.heading) * (y - sPre.y);
        const isOfftrack = Math.abs(latOffPre) > track.halfWidth;

        // Traction & longitudinal dynamics
        const maxEngineAccel = 13.5; // m/s^2
        const maxBrakeDecel = 22.0;  // m/s^2
        const drag = 0.0028 * speed * speed + 0.18 * speed + (isOfftrack ? 5.5 : 0.0);
        const gripLimit = isOfftrack ? 7.5 : 15.5; // max lateral accel m/s^2 before heavy slip

        const accel = pending.throttle * maxEngineAccel - pending.brake * maxBrakeDecel - drag;
        speed = Math.max(0, Math.min(58.0, speed + accel * DT));

        // Steering & lateral slip physics
        const maxSteerAngle = 0.42; // rad
        const wheelbase = 2.6;      // m
        const steerAngle = pending.steering * maxSteerAngle;
        const desiredYawRate = (speed / wheelbase) * Math.tan(steerAngle);
        const desiredLatAccel = Math.abs(speed * desiredYawRate);
        const gripRatio = desiredLatAccel > gripLimit ? (gripLimit / desiredLatAccel) : 1.0;
        const actualYawRate = desiredYawRate * (0.45 + 0.55 * gripRatio);

        // Tire slip pushes car outward when exceeding gripLimit
        const excessLat = Math.max(0, desiredLatAccel - gripLimit);
        const slipSign = -Math.sign(steerAngle);
        latVel = latVel * 0.86 + slipSign * excessLat * 0.22 * DT * 6.0;
        if (Math.abs(latVel) > maxSlip) maxSlip = Math.abs(latVel);

        heading = wrapAngle(heading + actualYawRate * DT);
        const vx = Math.cos(heading) * speed - Math.sin(heading) * latVel;
        const vy = Math.sin(heading) * speed + Math.cos(heading) * latVel;
        x += vx * DT;
        y += vy * DT;

        if (speed > maxSpeed) maxSpeed = speed;

        // Replace pending controls with newly received controls
        pending = { throttle, brake, steering };
        tick++;

        // Evaluate track progress, checkpoints, offtrack
        const nearPost = nearestSample(track, x, y, sampleIdx);
        sampleIdx = nearPost.idx;
        const sPost = track.samples[sampleIdx];
        const latOffPost = -Math.sin(sPost.heading) * (x - sPost.x) + Math.cos(sPost.heading) * (y - sPost.y);
        const absLat = Math.abs(latOffPost);
        if (absLat > worstCornerErr) { worstCornerErr = absLat; worstLatProg = +(sampleIdx / N).toFixed(3); }

        if (absLat > track.halfWidth) {
          if (firstOfftrackProg === null) firstOfftrackProg = +(sampleIdx / N).toFixed(3);
          offtrackTicks++;
          contigOfftrack++;
          if (contigOfftrack > MAX_OFFTRACK_CONTIG_TICKS) {
            clearTimeout(timeoutTimer);
            return finish("dnf_offtrack", tick, "continuous_offtrack_gt_1s");
          }
        } else {
          contigOfftrack = 0;
        }

        const prog = sampleIdx / N;
        if (maxCheckpoint === 0 && prog >= 0.18 && prog < 0.35) maxCheckpoint = 1;
        else if (maxCheckpoint === 1 && prog >= 0.38 && prog < 0.55) maxCheckpoint = 2;
        else if (maxCheckpoint === 2 && prog >= 0.58 && prog < 0.75) maxCheckpoint = 3;
        else if (maxCheckpoint === 3 && prog >= 0.78 && prog < 0.95) maxCheckpoint = 4;

        // Hash replay state every 10 ticks for determinism check
        if (tick % 10 === 0) {
          hash.update(`${tick}:${x.toFixed(3)},${y.toFixed(3)},${speed.toFixed(3)}`);
        }
        if (telemetry && tick % 3 === 0) {
          telemetry.push({ tick, t: +(tick * DT).toFixed(3), x: +x.toFixed(2), y: +y.toFixed(2), speed: +speed.toFixed(2), lat: +latOffPost.toFixed(2), thr: +throttle.toFixed(2), brk: +brake.toFixed(2), str: +steering.toFixed(2) });
        }

        // Check lap completion (crossed from >0.85 to <0.15 after all 4 checkpoints)
        if (maxCheckpoint === 4 && prevIdx > N * 0.85 && sampleIdx < N * 0.15) {
          clearTimeout(timeoutTimer);
          return finish("finished", tick, null);
        }

        if (tick >= MAX_TICKS) {
          clearTimeout(timeoutTimer);
          return finish("dnf_timeout", tick, "max_ticks_120s");
        }

        sendObs();
      }
    });

    // Kick off tick 0
    sendObs();
  });
}
