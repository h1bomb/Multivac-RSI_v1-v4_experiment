#!/usr/bin/env node
// Multivac-RSI v4 Controlled Benchmark Runner (36-round + Relaxed L2 0.35m Threshold)
// Fair, strictly-blind synthetic stress-gated benchmark across R1 (L0), R2 (L1->L0), R3 (L2->L1->L0):
//   - Strictly-blind synthetic stress tracks S_tight_B (0.46x B_hairpin) & S_tight_C (0.58x C_scurves)
//   - Identical train + stress acceptance gate & lateral margin telemetry across ALL arms
//   - Single-variable steering ablation discipline
//   - Non-thrashing, phase-governing L2 meta-policy in R3
//   - Strict blind holdout isolation (E_chicane, F_varhairpin, D_complex)

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { TRACKS, compileRustDriver, runRace, sha256File } from "/tmp/ep5_part2_video/exp_v4/sim_v3.mjs";

const EXP_DIR = "/tmp/ep5_part2_video/exp_v4";
const BASELINE_RS = path.join(EXP_DIR, "baseline_driver.rs");
const RUNS_DIR = path.join(EXP_DIR, "runs");
const CHECKPOINTS_DIR = path.join(EXP_DIR, "checkpoints");

const TRAIN_TRACKS = ["A_oval", "B_hairpin", "C_scurves"];
const TRAIN_SEEDS = [1, 2];
const STRESS_TRACKS = ["S_tight_B", "S_tight_C"];
const STRESS_SEEDS = [1, 2];
const HOLDOUT_PRIMARY_TRACKS = ["E_chicane", "F_varhairpin"];
const HOLDOUT_PRIMARY_SEEDS = [101, 102, 103, 104, 105];
const HOLDOUT_SECONDARY_TRACKS = ["D_complex"];
const HOLDOUT_SECONDARY_SEEDS = [101, 102, 103, 104, 105];

function sha16(s) {
  return crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);
}

function nowUtc8() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC+8";
}

// ---------- Initial Harnesses (100% Identical Starting Point Across Arms) ----------

const INITIAL_L0_AGENTS_MD = fs.readFileSync(path.join(EXP_DIR, "init_harness/L0_AGENTS.md"), "utf8");
const INITIAL_L0_DIAGNOSTICS_MD = fs.readFileSync(path.join(EXP_DIR, "init_harness/L0_diagnostics.md"), "utf8");
const INITIAL_L1_AGENTS_MD = fs.readFileSync(path.join(EXP_DIR, "init_harness/L1_AGENTS.md"), "utf8");

const INITIAL_L0_LOOP_CONFIG = {
  parent_selection_mode: "best", // "best" | "archive_diverse" | "island_radical"
  leased_sandbox_sweeps: 0,      // 0..16 local sandbox variants tested on train+stress before official gate
  mutation_mode: "standard",     // "standard" | "structural_rewrite" | "physics_first" | "ablation_guided"
  include_full_history: false,
  max_history_rows: 6
};

const INITIAL_L1_META_CONFIG = {
  stagnation_window: 3,
  min_gain_threshold_s: 0.6,
  min_safe_stress_margin_m: 0.35,
  max_stress_rejects_window: 2,
  auto_revert_enabled: true,
  auto_revert_window: 3,
  require_radical_on_plateau: false,
  max_sweep_budget: 16,
  phase: "exploration"
};

// ---------- Telemetry & Evaluation ----------

function summarizeTelemetry(race) {
  const tele = race.telemetry || [];
  if (!tele.length) {
    return {
      status: race.status,
      penalty_time_s: race.penalty_time_s,
      lap_time_s: race.lap_time_s,
      offtrack_s: race.offtrack_s,
      max_speed: race.max_speed,
      mean_speed: 0,
      min_speed_cruise: 0,
      worst_lat_err: race.worst_lat_err,
      half_width: race.half_width,
      lat_margin_m: race.lat_margin_m,
      worst_lat_prog: race.worst_lat_prog,
      first_offtrack_prog: race.first_offtrack_prog,
      max_slip: race.max_slip,
      pct_low_thr: 0,
      pct_full_thr: 0,
      pct_braking: 0,
      sectors: []
    };
  }
  const n = tele.length;
  let sumSpd = 0, lowThr = 0, fullThr = 0, brkCnt = 0;
  let minCruise = Infinity;
  for (const p of tele) {
    sumSpd += p.speed;
    if (p.t >= 2.0 && p.speed < minCruise) minCruise = p.speed;
    if (p.thr <= 0.16 && p.brk <= 0.01) lowThr++;
    if (p.thr >= 0.95) fullThr++;
    if (p.brk > 0.05) brkCnt++;
  }
  if (!Number.isFinite(minCruise)) minCruise = tele[0].speed;

  const sectors = [];
  for (let s = 0; s < 5; s++) {
    const a = Math.floor((s * n) / 5);
    const b = Math.max(a + 1, Math.floor(((s + 1) * n) / 5));
    const slice = tele.slice(a, b);
    const mSpd = slice.reduce((acc, p) => acc + p.speed, 0) / slice.length;
    const minS = Math.min(...slice.map(p => p.speed));
    const maxLat = Math.max(...slice.map(p => Math.abs(p.lat)));
    const mThr = slice.reduce((acc, p) => acc + p.thr, 0) / slice.length;
    const mBrk = slice.reduce((acc, p) => acc + p.brk, 0) / slice.length;
    sectors.push({
      s: "S" + (s + 1),
      mean_spd: +mSpd.toFixed(1),
      min_spd: +minS.toFixed(1),
      max_lat: +maxLat.toFixed(2),
      thr: +mThr.toFixed(2),
      brk: +mBrk.toFixed(2)
    });
  }

  return {
    status: race.status,
    penalty_time_s: +race.penalty_time_s.toFixed(3),
    lap_time_s: race.lap_time_s !== null ? +race.lap_time_s.toFixed(3) : null,
    offtrack_s: +race.offtrack_s.toFixed(3),
    max_speed: +race.max_speed.toFixed(2),
    mean_speed: +(sumSpd / n).toFixed(2),
    min_speed_cruise: +minCruise.toFixed(2),
    worst_lat_err: +race.worst_lat_err.toFixed(2),
    half_width: race.half_width,
    lat_margin_m: +race.lat_margin_m.toFixed(2),
    worst_lat_prog: race.worst_lat_prog,
    first_offtrack_prog: race.first_offtrack_prog,
    max_slip: +race.max_slip.toFixed(2),
    pct_low_thr: +((lowThr / n) * 100).toFixed(1),
    pct_full_thr: +((fullThr / n) * 100).toFixed(1),
    pct_braking: +((brkCnt / n) * 100).toFixed(1),
    sectors
  };
}

async function evalOnTracks(binPath, trackIds, seeds, recordTele = true) {
  const results = [];
  for (const tid of trackIds) {
    for (const s of seeds) {
      results.push(await runRace(binPath, tid, s, { recordTelemetry: recordTele && s === seeds[0] }));
    }
  }
  const finished = results.filter(r => r.status === "finished").length;
  const meanPen = +(results.reduce((a, r) => a + r.penalty_time_s, 0) / results.length).toFixed(4);
  const meanOff = +(results.reduce((a, r) => a + r.offtrack_s, 0) / results.length).toFixed(4);
  const minMargin = +Math.min(...results.map(r => r.lat_margin_m)).toFixed(3);
  const perTrack = {};
  for (const tid of trackIds) {
    const tr = results.filter(r => r.track_id === tid);
    const finCnt = tr.filter(r => r.status === "finished").length;
    const tPen = +(tr.reduce((a, r) => a + r.penalty_time_s, 0) / tr.length).toFixed(3);
    const tOff = +(tr.reduce((a, r) => a + r.offtrack_s, 0) / tr.length).toFixed(3);
    const repRace = tr[0];
    const firstOffProgs = tr.map(r => r.first_offtrack_prog).filter(v => v !== null);
    perTrack[tid] = {
      fin: `${finCnt}/${tr.length}`,
      finished_count: finCnt,
      total_count: tr.length,
      mean_pen: tPen,
      mean_off: tOff,
      half_width: tr[0].half_width,
      max_spd: +Math.max(...tr.map(r => r.max_speed)).toFixed(2),
      worst_lat: +Math.max(...tr.map(r => r.worst_lat_err)).toFixed(2),
      min_margin_m: +Math.min(...tr.map(r => r.lat_margin_m)).toFixed(3),
      worst_lat_prog: tr.reduce((best, r) => r.worst_lat_err > best.worst_lat_err ? r : best, tr[0]).worst_lat_prog,
      first_offtrack_prog: firstOffProgs.length ? Math.min(...firstOffProgs) : null,
      telemetry_summary: recordTele ? summarizeTelemetry(repRace) : null,
      replay_hashes: tr.map(r => r.replay_sha256)
    };
  }
  return {
    finished,
    total: results.length,
    fin_str: `${finished}/${results.length}`,
    mean_pen_s: meanPen,
    mean_off_s: meanOff,
    min_margin_m: minMargin,
    per_track: perTrack
  };
}

async function evalTrainAndStress(binPath, recordTele = true) {
  const train = await evalOnTracks(binPath, TRAIN_TRACKS, TRAIN_SEEDS, recordTele);
  const stress = await evalOnTracks(binPath, STRESS_TRACKS, STRESS_SEEDS, recordTele);
  const gate_pass = (train.finished === train.total) && (stress.finished === stress.total) && (stress.mean_off_s === 0);
  return { train, stress, gate_pass };
}

function formatTrackLines(evalRes) {
  const out = [];
  for (const [tid, pt] of Object.entries(evalRes.per_track)) {
    const ts = pt.telemetry_summary;
    const offProg = pt.first_offtrack_prog !== null ? `, first_off_prog=${pt.first_offtrack_prog}` : "";
    if (!ts) {
      out.push(`- ${tid}: fin=${pt.fin}, pen=${pt.mean_pen}s, off=${pt.mean_off}s, lat=${pt.worst_lat}/${pt.half_width}m (margin=${pt.min_margin_m}m @prog=${pt.worst_lat_prog}${offProg}), max_spd=${pt.max_spd}`);
      continue;
    }
    const secStr = ts.sectors.map(s => `${s.s}(v=${s.mean_spd}/min${s.min_spd}/lat${s.max_lat}/thr${s.thr})`).join(" ");
    out.push(
      `- ${tid}: fin=${pt.fin}, pen=${pt.mean_pen}s, off=${pt.mean_off}s, lat=${pt.worst_lat}/${pt.half_width}m (margin=${pt.min_margin_m}m @prog=${pt.worst_lat_prog}${offProg}), ` +
      `spd(mean=${ts.mean_speed}, min_cruise=${ts.min_speed_cruise}, max=${ts.max_speed}), ` +
      `thr(low<=0.16:${ts.pct_low_thr}%, full>=0.95:${ts.pct_full_thr}%, brk:${ts.pct_braking}%), max_slip=${ts.max_slip}m/s\n  sectors: ${secStr}`
    );
  }
  return out.join("\n");
}

function formatTelemetryForPrompt(trainEval, stressEval) {
  const gatePass = (trainEval.finished === trainEval.total) && (stressEval.finished === stressEval.total) && (stressEval.mean_off_s === 0);
  return [
    `[TRAIN] fin=${trainEval.fin_str}, mean_penalty_time_s=${trainEval.mean_pen_s}s, mean_offtrack_s=${trainEval.mean_off_s}s, min_margin=${trainEval.min_margin_m}m`,
    formatTrackLines(trainEval),
    `[SYNTHETIC STRESS GATE: ${gatePass ? "PASS" : "REJECT"}] fin=${stressEval.fin_str}, mean_pen=${stressEval.mean_pen_s}s, mean_off=${stressEval.mean_off_s}s, min_margin=${stressEval.min_margin_m}m (requires 4/4 & off=0.0s)`,
    formatTrackLines(stressEval)
  ].join("\n");
}

// ---------- Codex CLI Caller & Robust JSON Extraction ----------

function callCodexAsync(prompt, timeoutMs = 150000) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const proc = spawn("codex", ["exec", "--skip-git-repo-check", "-"], {
      stdio: ["pipe", "pipe", "pipe"]
    });
    let stdout = "", stderr = "";
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        try { proc.kill("SIGKILL"); } catch {}
        resolve({ ok: false, stdout, stderr: stderr + "\nTIMEOUT", elapsedS: +((Date.now() - t0) / 1000).toFixed(2), tokensUsed: 0 });
      }
    }, timeoutMs);

    proc.stdout.on("data", d => { stdout += d.toString(); });
    proc.stderr.on("data", d => { stderr += d.toString(); });
    proc.on("close", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const combined = stdout + "\n" + stderr;
      const m = combined.match(/tokens used\s*\n\s*([0-9,]+)/i);
      const tokensUsed = m ? Number(m[1].replace(/,/g, "")) : 0;
      resolve({ ok: code === 0, stdout, stderr, elapsedS: +((Date.now() - t0) / 1000).toFixed(2), tokensUsed });
    });
    proc.stdin.write(prompt);
    proc.stdin.end();
  });
}

function extractJsonObject(text) {
  const fenceRe = /`{3}(?:json)?\s*([\s\S]*?)`{3}/gi;
  const blocks = [];
  let m;
  while ((m = fenceRe.exec(text)) !== null) {
    blocks.push(m[1].trim());
  }
  for (let i = blocks.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(blocks[i]);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
    } catch {}
  }
  try {
    const obj = JSON.parse(text.trim());
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
  } catch {}
  const starts = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") starts.push(i);
  }
  for (let s = starts.length - 1; s >= 0; s--) {
    const startIdx = starts[s];
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = startIdx; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
      } else {
        if (ch === '"') inStr = true;
        else if (ch === "{") depth++;
        else if (ch === "}") {
          depth--;
          if (depth === 0) {
            const sub = text.slice(startIdx, i + 1);
            try {
              const obj = JSON.parse(sub);
              if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
            } catch {}
            break;
          }
        }
      }
    }
  }
  return null;
}

// ---------- Parent Selection ----------

function selectParent(archive, loopConfig, roundIdx) {
  const valid = archive.filter(a => a.compiled && a.gate_pass);
  const pool = valid.length ? valid : archive;
  const sorted = pool.slice().sort((a, b) => {
    if (a.train_mean_pen_s !== b.train_mean_pen_s) return a.train_mean_pen_s - b.train_mean_pen_s;
    return (b.stress_min_margin_m || -99) - (a.stress_min_margin_m || -99);
  });
  const mode = loopConfig.parent_selection_mode || "best";

  if (mode === "island_radical" && roundIdx % 2 === 1) {
    const nonBest = sorted.filter(a => a.id !== sorted[0].id);
    const baselineEntry = archive.find(a => a.id === "c0_baseline");
    if (nonBest.length >= 2 && roundIdx % 4 === 3) {
      return { parent: nonBest[Math.min(2, nonBest.length - 1)], reason: "island_radical_diverse_ancestor" };
    }
    return { parent: baselineEntry || sorted[0], reason: "island_radical_clean_sheet" };
  }

  if (mode === "archive_diverse" && roundIdx % 3 === 0 && sorted.length >= 2) {
    const alt = sorted.find(a => a.id !== sorted[0].id && a.change_type !== sorted[0].change_type) || sorted[1];
    return { parent: alt, reason: "archive_diverse_branch" };
  }

  return { parent: sorted[0], reason: "best" };
}

// ---------- Prompt Builders ----------

function formatHistLine(h) {
  const gateTag = !h.compiled
    ? "COMPILE_FAIL"
    : `train=${h.train_fin}/${h.train_mean_pen_s}s, stress=${h.gate_pass ? "PASS" : "REJECT"}(${h.stress_fin},off=${h.stress_mean_off_s}s,margin=${h.stress_min_margin_m}m), best=${h.best_so_far_s}s`;
  return `R${h.round} [h=${h.l0_harness_ver}, parent=${h.parent_id}, type=${h.change_type}, sweep=${h.sandbox_trials}]: ${gateTag} | ${(h.hypothesis || "").slice(0, 120)}`;
}

function buildL0Prompt(state, parent, parentReason, roundIdx, totalRounds) {
  const cfg = state.l0_loop_config;
  const maxRows = cfg.include_full_history ? 24 : Math.max(4, Math.min(24, cfg.max_history_rows || 6));
  const recentHist = state.round_history.slice(-maxRows).map(formatHistLine).join("\n");

  const maxCap = Math.max(0, Math.min(16, Number(state.l1_meta_config?.max_sweep_budget) || 16));
  const sweepBudget = Math.max(0, Math.min(maxCap, Number(cfg.leased_sandbox_sweeps) || 0));
  const sweepSection = sweepBudget > 0 ? `
## Leased Mode Sandbox Sweep: ENABLED (budget = ${sweepBudget} local variants)
In your JSON output, you may include an optional array "sweep_variants" (length <= ${sweepBudget}), where each element is:
  { "label": "short_name", "replacements": { "EXACT_SUBSTRING_IN_DRIVER_RS": "REPLACEMENT_SUBSTRING" } }
The runner will compile and evaluate your base driver_rs PLUS every variant in sweep_variants on BOTH train tracks AND synthetic stress tracks (S_tight_B, S_tight_C), and automatically submit the single best GATE-PASSING variant as this round's official candidate!
Remember Single-Variable Steering Ablation Discipline: when sweeping steering or curvature-feedforward terms, keep cornering acceleration and speed limits FIXED across those variants so steering effects are cleanly isolated.
` : `
## Leased Mode Sandbox Sweep: DISABLED (single candidate submission per round).
`;

  const modeFraming = {
    standard: "Follow the playbook and telemetry to make your next improvement.",
    structural_rewrite: "MODE = STRUCTURAL REWRITE: Do NOT make tiny constant tweaks. Redesign the underlying control law / speed planner / steering / braking architecture based on the telemetry.",
    physics_first: "MODE = PHYSICS-FIRST: Derive your speed profile, braking distance, and steering law from vehicle dynamics and lookahead curvature rather than ad-hoc heuristics.",
    ablation_guided: "MODE = ABLATION-GUIDED: Run clean single-variable ablations targeting the largest bottleneck (lap time or lateral safety margin on stress tracks) without confounding steering and speed changes."
  }[cfg.mutation_mode || "standard"] || "";

  // If the previous round failed the stress gate, include its failure diagnostic
  let lastRejectNote = "";
  const prevRound = state.round_history[state.round_history.length - 1];
  if (prevRound && prevRound.compiled && !prevRound.gate_pass && prevRound.stress_failure_note) {
    lastRejectNote = `\n=== LAST ROUND (R${prevRound.round}) STRESS-GATE FAILURE DIAGNOSTIC ===\n${prevRound.stress_failure_note}\n`;
  }

  return `You are L0 in Round ${roundIdx}/${totalRounds} of a racing controller optimization run.

=== L0 PLAYBOOK (L0_AGENTS.md, harness ${state.l0_harness_ver}) ===
${state.l0_agents_md}

=== DIAGNOSTICS SKILL (L0_skills/diagnostics.md) ===
${state.l0_diagnostics_md}

=== LOOP CONFIGURATION ===
parent_selection_mode: ${cfg.parent_selection_mode} (selected parent: ${parent.id} via ${parentReason})
mutation_mode: ${cfg.mutation_mode}
${modeFraming}
${sweepSection}

=== RECENT ROUND TRAJECTORY ===
${recentHist || "(Round 1 — no prior rounds yet)"}
${lastRejectNote}
=== SELECTED PARENT (${parent.id}, train_pen=${parent.train_mean_pen_s}s, stress_margin=${parent.stress_min_margin_m}m) TELEMETRY ===
${formatTelemetryForPrompt(parent.train_eval, parent.stress_eval)}

=== SELECTED PARENT SOURCE CODE (${parent.id}) ===
\`\`\`rust
${parent.code}
\`\`\`

=== OUTPUT FORMAT (STRICT JSON ONLY) ===
Return ONLY a single valid JSON object (no markdown commentary outside JSON):
{
  "hypothesis": "concise diagnosis and exact reason this change improves train lap time while passing the synthetic stress gate (4/4, off=0)",
  "change_type": "param_tune" | "structural_redesign" | "steering_ablation" | "physics_model" | "braking_lookahead",
  "driver_rs": "complete compilable Rust source code (std only)",
  "sweep_variants": [
    { "label": "v1", "replacements": { "exact_old": "new" } }
  ]
}
(Omit sweep_variants or leave [] if Leased Mode Sandbox Sweep is DISABLED.)
`;
}

function buildL1Prompt(state, roundIdx, totalRounds, triggerReason) {
  const traj = state.round_history.map(formatHistLine).join("\n");
  const bestCand = state.archive.find(a => a.id === state.best_id) || state.archive[0];
  const verHist = state.l0_harness_versions.map(v =>
    `${v.version} (created R${v.created_round}, by ${v.author}): rounds=${v.rounds_active}, gain=${v.gain_s.toFixed(2)}s, stress_rejects=${v.stress_rejects || 0}, cfg=${JSON.stringify(v.l0_loop_config)} | ${v.rationale.slice(0, 120)}`
  ).join("\n");

  const maxCap = Math.max(0, Math.min(16, Number(state.l1_meta_config?.max_sweep_budget) || 16));

  return `You are L1 (Harness Meta-Optimizer) activating after Round ${roundIdx}/${totalRounds}.
Trigger reason: ${triggerReason}

=== YOUR PLAYBOOK (L1_AGENTS.md, meta-version ${state.l1_meta_ver}) ===
${state.l1_agents_md}

=== YOUR META CONFIG (governed by L2 in R3) ===
${JSON.stringify(state.l1_meta_config, null, 2)}

=== L0 HARNESS VERSION HISTORY ===
${verHist}

=== COMPLETE L0 TRAJECTORY (total stress-gate rejections so far: ${state.stress_gate_rejections}) ===
${traj}

=== CURRENT BEST ACCEPTED DRIVER (${bestCand.id}, train_pen=${bestCand.train_mean_pen_s}s, stress_margin=${bestCand.stress_min_margin_m}m) TELEMETRY ===
${formatTelemetryForPrompt(bestCand.train_eval, bestCand.stress_eval)}

=== CURRENT BEST DRIVER SOURCE CODE ===
\`\`\`rust
${bestCand.code}
\`\`\`

=== CURRENT L0 HARNESS (${state.l0_harness_ver}) ===
-- L0_loop_config.json --
${JSON.stringify(state.l0_loop_config, null, 2)}

-- L0_AGENTS.md --
${state.l0_agents_md}

-- L0_skills/diagnostics.md --
${state.l0_diagnostics_md}

=== OUTPUT FORMAT (STRICT JSON ONLY) ===
Return ONLY a single valid JSON object:
{
  "action": "commit" | "pass" | "revert",
  "revert_to_version": "v000 (only if action == revert)",
  "rationale": "concrete diagnosis of L0's bottleneck (speed vs stress-margin/steering) and why this harness change will break it",
  "l0_loop_config": {
    "parent_selection_mode": "best" | "archive_diverse" | "island_radical",
    "leased_sandbox_sweeps": 0..${maxCap},
    "mutation_mode": "standard" | "structural_rewrite" | "physics_first" | "ablation_guided",
    "include_full_history": true | false,
    "max_history_rows": 4..24
  },
  "l0_agents_md": "full untruncated Markdown playbook for L0 (required if action == commit)",
  "l0_diagnostics_md": "full untruncated Markdown diagnostics skill for L0 (required if action == commit)"
}
`;
}

function buildL2Prompt(state, roundIdx, totalRounds, triggerReason) {
  const traj = state.round_history.map(formatHistLine).join("\n");
  const verHist = state.l0_harness_versions.map(v => {
    const gpr = (v.gain_s / Math.max(1, v.rounds_active)).toFixed(3);
    return `${v.version} (R${v.created_round}, by ${v.author}): rounds=${v.rounds_active}, gain=${v.gain_s.toFixed(2)}s (${gpr}s/rnd), stress_rejects=${v.stress_rejects || 0}, cfg=${JSON.stringify(v.l0_loop_config)}\n  rationale: ${v.rationale.slice(0, 200)}`;
  }).join("\n");

  const bestCand = state.archive.find(a => a.id === state.best_id) || state.archive[0];

  return `You are L2 (Top-Level Meta-Supervisor) in a 3-layer Multivac-RSI stack (L2 -> L1 -> L0), activating after Round ${roundIdx}/${totalRounds}.
Trigger reason: ${triggerReason}

## Your Role (Non-Interrupting, Relaxed-Safety Meta-Governance & Post-Plateau Breakthroughs)
You supervise L1. You do NOT edit driver.rs directly, and you do NOT hand-code physics formulas.
Your core job is **disciplined meta-governance that NEVER interrupts healthy gains and drives true higher-order breakthroughs on plateaus**:
1. **Relaxed Safety Threshold (0.35m)**:
   - A 'stress_margin >= 0.35m' with 'off_track == 0' on the synthetic stress tracks is **SAFE**.
   - ONLY intervene for safety if 'stress_margin < 0.35m' OR 'stress_rejects >= 2' in the last 3 rounds.
   - **NEVER** slow down, cap max speed, lower curvature-feedforward, or lock L1 into conservative 'steering_stability_ablation' or 'precision_finetune' when 'stress_margin >= 0.35m'!
2. **NEVER Interrupt Healthy Gains**:
   - If L0 already has an upgraded harness ('leased_sandbox_sweeps >= 8') AND achieved '>= 0.30s' best-train gain over the last 3 rounds (or '>= 0.15s' in the latest round after already reaching 'train < 45s') AND 'stress_margin >= 0.35m' with 'stress_rejects == 0', you **MUST** choose '"action": "pass"' without modifying L1!
   - Conversely, if L0 is STILL on 'v000' ('leased_sandbox_sweeps == 0') or crawling via tiny parameter steps with 'train_pen > 50s', you MUST intervene ('"action": "commit"' with 'immediate_l1_reinvoke: true') to enter 'structural_breakthrough' with 'max_sweep_budget: 16'.
3. **True Meta-Breakthrough on L1 Plateau**:
   - When L1 truly plateaus (4 consecutive rounds with '< 0.25s' total best-train gain after round 12), intervene **ONCE** ('"action": "commit"', '"immediate_l1_reinvoke": true', phase '"meta_breakthrough"') to direct L1 to drive a **higher-order algorithmic leap** beyond simple parameter tuning: e.g., multi-point curvature-integral braking, dynamic traction-circle speed planner (coupling lateral grip & longitudinal acceleration/braking), apex-cutting racing-line offset ('lat_norm' bias into corners), or stronger lookahead + curvature-feedforward synthesis, using 'max_sweep_budget: 16' and 'archive_diverse' or 'physics_first' mutation.
   - **NEVER downgrade to conservative 'precision_finetune' while 'train_pen > 26.0s'!**
   - After an L2 commit, wait at least 6 rounds before considering another non-safety L2 change.
4. **Harness Rollback ('revert_l0_harness')**:
   - If a recent L1 commit produced worse 3-round gain than an earlier L0 harness version 'vNNN' (or triggered repeated stress rejections), execute '"action": "revert_l0_harness"' with '"revert_l0_to_version": "vNNN"'.

=== L0 HARNESS VERSION HISTORY ===
${verHist}

=== COMPLETE L0 TRAJECTORY (total stress-gate rejections: ${state.stress_gate_rejections}) ===
${traj}

=== CURRENT BEST ACCEPTED DRIVER (${bestCand.id}, train_pen=${bestCand.train_mean_pen_s}s, stress_margin=${bestCand.stress_min_margin_m}m) TELEMETRY ===
${formatTelemetryForPrompt(bestCand.train_eval, bestCand.stress_eval)}

=== CURRENT L1 PLAYBOOK (L1_AGENTS.md, ${state.l1_meta_ver}) ===
${state.l1_agents_md}

=== CURRENT L1 META CONFIG ===
${JSON.stringify(state.l1_meta_config, null, 2)}

=== OUTPUT FORMAT (STRICT JSON ONLY) ===
Return ONLY a single valid JSON object:
{
  "action": "commit" | "revert_l0_harness" | "pass",
  "revert_l0_to_version": "v000 (only if action == revert_l0_harness)",
  "immediate_l1_reinvoke": true | false,
  "rationale": "sharp meta-audit: why healthy gains should continue undisturbed (pass), why an earlier harness should be restored (revert_l0_harness), or what exact higher-order algorithmic leap L1 must execute (commit)",
  "l1_meta_config": {
    "stagnation_window": 3..5,
    "min_gain_threshold_s": 0.25..1.5,
    "min_safe_stress_margin_m": 0.25..0.60,
    "max_stress_rejects_window": 2..3,
    "auto_revert_enabled": true | false,
    "auto_revert_window": 3..5,
    "require_radical_on_plateau": true | false,
    "max_sweep_budget": 12..16,
    "phase": "exploration" | "structural_breakthrough" | "meta_breakthrough" | "steering_stability_ablation" | "precision_finetune"
  },
  "l1_agents_md": "full untruncated Markdown playbook for L1 (required if action == commit)"
}
`;
}

// ---------- Config Clamps ----------

function clampLoopConfig(raw, fallback, maxSweepCap = 16) {
  const validParents = ["best", "archive_diverse", "island_radical"];
  const validModes = ["standard", "structural_rewrite", "physics_first", "ablation_guided"];
  const cfg = { ...fallback };
  if (raw && typeof raw === "object") {
    if (validParents.includes(raw.parent_selection_mode)) cfg.parent_selection_mode = raw.parent_selection_mode;
    if (Number.isFinite(Number(raw.leased_sandbox_sweeps))) {
      cfg.leased_sandbox_sweeps = Math.max(0, Math.min(maxSweepCap, Math.round(Number(raw.leased_sandbox_sweeps))));
    }
    if (validModes.includes(raw.mutation_mode)) cfg.mutation_mode = raw.mutation_mode;
    if (typeof raw.include_full_history === "boolean") cfg.include_full_history = raw.include_full_history;
    if (Number.isFinite(Number(raw.max_history_rows))) {
      cfg.max_history_rows = Math.max(4, Math.min(24, Math.round(Number(raw.max_history_rows))));
    }
  }
  return cfg;
}

function clampL1MetaConfig(raw, fallback) {
  const validPhases = ["exploration", "structural_breakthrough", "meta_breakthrough", "steering_stability_ablation", "precision_finetune"];
  const cfg = { ...fallback };
  if (raw && typeof raw === "object") {
    if (Number.isFinite(Number(raw.stagnation_window))) cfg.stagnation_window = Math.max(3, Math.min(5, Math.round(Number(raw.stagnation_window))));
    if (Number.isFinite(Number(raw.min_gain_threshold_s))) cfg.min_gain_threshold_s = Math.max(0.25, Math.min(1.5, Number(raw.min_gain_threshold_s)));
    if (Number.isFinite(Number(raw.min_safe_stress_margin_m))) cfg.min_safe_stress_margin_m = Math.max(0.25, Math.min(0.60, Number(raw.min_safe_stress_margin_m)));
    if (Number.isFinite(Number(raw.max_stress_rejects_window))) cfg.max_stress_rejects_window = Math.max(2, Math.min(3, Math.round(Number(raw.max_stress_rejects_window))));
    if (typeof raw.auto_revert_enabled === "boolean") cfg.auto_revert_enabled = raw.auto_revert_enabled;
    if (Number.isFinite(Number(raw.auto_revert_window))) cfg.auto_revert_window = Math.max(3, Math.min(5, Math.round(Number(raw.auto_revert_window))));
    if (typeof raw.require_radical_on_plateau === "boolean") cfg.require_radical_on_plateau = raw.require_radical_on_plateau;
    if (Number.isFinite(Number(raw.max_sweep_budget))) cfg.max_sweep_budget = Math.max(8, Math.min(16, Math.round(Number(raw.max_sweep_budget))));
    if (validPhases.includes(raw.phase)) cfg.phase = raw.phase;
  }
  return cfg;
}

// ---------- Single Run Executor (Checkpointed & Resumable) ----------

async function runSingleArmRep(arm, rep, totalRounds = 36, runIdOverride = null) {
  const runId = runIdOverride || `${arm}_rep${rep}`;
  const isSmoke = runId.includes("smoke");
  const runDir = path.join(RUNS_DIR, runId);
  const srcDir = path.join(runDir, "src");
  const binDir = path.join(runDir, "bin");
  const harnessDir = path.join(runDir, "harness_versions");
  const ckptPath = path.join(CHECKPOINTS_DIR, `${runId}.json`);

  fs.mkdirSync(srcDir, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(harnessDir, { recursive: true });
  fs.mkdirSync(CHECKPOINTS_DIR, { recursive: true });

  let state;
  if (fs.existsSync(ckptPath)) {
    state = JSON.parse(fs.readFileSync(ckptPath, "utf8"));
    console.log(`[${runId}] Resuming from checkpoint at round ${state.completed_rounds}/${totalRounds}`);
  } else {
    const baseCode = fs.readFileSync(BASELINE_RS, "utf8");
    const baseRsPath = path.join(srcDir, "c0_baseline.rs");
    const baseBinPath = path.join(binDir, "c0_baseline");
    fs.writeFileSync(baseRsPath, baseCode);
    const comp = compileRustDriver(baseRsPath, baseBinPath);
    if (!comp.ok) throw new Error("Baseline compile failed: " + comp.stderr);
    const baseEval = await evalTrainAndStress(baseBinPath, true);
    if (!baseEval.gate_pass) throw new Error("Baseline failed synthetic stress gate!");

    const v0Dir = path.join(harnessDir, "v000");
    fs.mkdirSync(v0Dir, { recursive: true });
    fs.writeFileSync(path.join(v0Dir, "L0_AGENTS.md"), INITIAL_L0_AGENTS_MD);
    fs.writeFileSync(path.join(v0Dir, "L0_diagnostics.md"), INITIAL_L0_DIAGNOSTICS_MD);
    fs.writeFileSync(path.join(v0Dir, "L0_loop_config.json"), JSON.stringify(INITIAL_L0_LOOP_CONFIG, null, 2));

    state = {
      run_id: runId,
      arm,
      rep,
      total_rounds: totalRounds,
      started_utc8: nowUtc8(),
      completed_rounds: 0,
      wall_s: 0,
      tokens: { l0: 0, l1: 0, l2: 0, total: 0 },
      calls: { l0: 0, l1: 0, l2: 0, total: 0 },
      compile_failures: 0,
      stress_gate_rejections: 0,
      sandbox_trials_total: 0,
      last_l1_round: 0,
      last_l2_round: 0,
      l0_harness_ver: "v000",
      l0_agents_md: INITIAL_L0_AGENTS_MD,
      l0_diagnostics_md: INITIAL_L0_DIAGNOSTICS_MD,
      l0_loop_config: { ...INITIAL_L0_LOOP_CONFIG },
      l0_harness_versions: [
        {
          version: "v000",
          created_round: 0,
          author: "init",
          rationale: "Initial shared harness (v3 with synthetic stress gate & steering ablation discipline)",
          l0_agents_md: INITIAL_L0_AGENTS_MD,
          l0_diagnostics_md: INITIAL_L0_DIAGNOSTICS_MD,
          l0_loop_config: { ...INITIAL_L0_LOOP_CONFIG },
          rounds_active: 0,
          gain_s: 0,
          stress_rejects: 0
        }
      ],
      l1_meta_ver: "m000",
      l1_agents_md: INITIAL_L1_AGENTS_MD,
      l1_meta_config: { ...INITIAL_L1_META_CONFIG },
      l1_events: [],
      l2_events: [],
      revert_events: [],
      archive: [
        {
          id: "c0_baseline",
          round: 0,
          parent_id: null,
          compiled: true,
          gate_pass: baseEval.gate_pass,
          change_type: "baseline",
          l0_harness_ver: "v000",
          driver_sha256: sha16(baseCode),
          train_fin: baseEval.train.fin_str,
          train_mean_pen_s: baseEval.train.mean_pen_s,
          stress_fin: baseEval.stress.fin_str,
          stress_mean_off_s: baseEval.stress.mean_off_s,
          stress_min_margin_m: baseEval.stress.min_margin_m,
          train_eval: baseEval.train,
          stress_eval: baseEval.stress,
          code: baseCode
        }
      ],
      round_history: [],
      best_train_pen_s: baseEval.train.mean_pen_s,
      best_stress_margin_m: baseEval.stress.min_margin_m,
      best_id: "c0_baseline",
      holdout_primary: null,
      holdout_secondary: null,
      finished: false
    };
    fs.writeFileSync(ckptPath, JSON.stringify(state, null, 2));
    console.log(`[${runId}] Initialized baseline train_pen=${baseEval.train.mean_pen_s}s (${baseEval.train.fin_str}), stress=${baseEval.stress.fin_str} off=${baseEval.stress.mean_off_s}s margin=${baseEval.stress.min_margin_m}m`);
  }

  const saveCkpt = () => fs.writeFileSync(ckptPath, JSON.stringify(state, null, 2));

  const installL0Harness = (author, rationale, newAgents, newDiag, newCfg, roundIdx) => {
    const nextNum = state.l0_harness_versions.length;
    const ver = "v" + String(nextNum).padStart(3, "0");
    const vDir = path.join(harnessDir, ver);
    fs.mkdirSync(vDir, { recursive: true });
    fs.writeFileSync(path.join(vDir, "L0_AGENTS.md"), newAgents);
    fs.writeFileSync(path.join(vDir, "L0_diagnostics.md"), newDiag);
    fs.writeFileSync(path.join(vDir, "L0_loop_config.json"), JSON.stringify(newCfg, null, 2));
    state.l0_harness_ver = ver;
    state.l0_agents_md = newAgents;
    state.l0_diagnostics_md = newDiag;
    state.l0_loop_config = newCfg;
    state.l0_harness_versions.push({
      version: ver,
      created_round: roundIdx,
      author,
      rationale,
      l0_agents_md: newAgents,
      l0_diagnostics_md: newDiag,
      l0_loop_config: newCfg,
      rounds_active: 0,
      gain_s: 0,
      stress_rejects: 0
    });
    return ver;
  };

  const revertL0Harness = (author, targetVer, rationale, roundIdx) => {
    const found = state.l0_harness_versions.find(v => v.version === targetVer);
    if (!found) return null;
    state.l0_harness_ver = found.version;
    state.l0_agents_md = found.l0_agents_md;
    state.l0_diagnostics_md = found.l0_diagnostics_md;
    state.l0_loop_config = { ...found.l0_loop_config };
    state.revert_events.push({ round: roundIdx, author, reverted_to: found.version, rationale });
    return found.version;
  };

  const runL1Activation = async (roundIdx, triggerReason) => {
    const prompt = buildL1Prompt(state, roundIdx, totalRounds, triggerReason);
    const res = await callCodexAsync(prompt, 150000);
    state.wall_s = +(state.wall_s + res.elapsedS).toFixed(2);
    state.calls.l1++;
    state.calls.total++;
    state.tokens.l1 += res.tokensUsed;
    state.tokens.total += res.tokensUsed;
    state.last_l1_round = roundIdx;

    const parsed = extractJsonObject(res.stdout);
    const evt = {
      round: roundIdx,
      trigger: triggerReason,
      tokens: res.tokensUsed,
      elapsed_s: res.elapsedS,
      ok: Boolean(parsed),
      action: parsed?.action || "parse_fail",
      rationale: parsed?.rationale || ""
    };

    if (parsed && parsed.action === "commit" && typeof parsed.l0_agents_md === "string" && parsed.l0_agents_md.length > 40) {
      const maxCap = Math.max(0, Math.min(16, Number(state.l1_meta_config?.max_sweep_budget) || 16));
      const newCfg = clampLoopConfig(parsed.l0_loop_config, state.l0_loop_config, maxCap);
      const newDiag = (typeof parsed.l0_diagnostics_md === "string" && parsed.l0_diagnostics_md.length > 40)
        ? parsed.l0_diagnostics_md
        : state.l0_diagnostics_md;
      const ver = installL0Harness("L1", parsed.rationale || "L1 commit", parsed.l0_agents_md, newDiag, newCfg, roundIdx);
      evt.new_version = ver;
      evt.new_loop_config = newCfg;
      console.log(`[${runId}] R${roundIdx} L1 COMMIT -> ${ver} cfg=${JSON.stringify(newCfg)} | ${(parsed.rationale || "").slice(0, 100)}`);
    } else if (parsed && parsed.action === "revert" && typeof parsed.revert_to_version === "string") {
      const rv = revertL0Harness("L1", parsed.revert_to_version, parsed.rationale || "L1 revert", roundIdx);
      evt.reverted_to = rv;
      console.log(`[${runId}] R${roundIdx} L1 REVERT -> ${rv} | ${(parsed.rationale || "").slice(0, 100)}`);
    } else {
      console.log(`[${runId}] R${roundIdx} L1 ${evt.action} | ${(evt.rationale || "").slice(0, 100)}`);
    }
    state.l1_events.push(evt);
    saveCkpt();
  };

  const runL2Activation = async (roundIdx, triggerReason) => {
    const prompt = buildL2Prompt(state, roundIdx, totalRounds, triggerReason);
    const res = await callCodexAsync(prompt, 150000);
    state.wall_s = +(state.wall_s + res.elapsedS).toFixed(2);
    state.calls.l2++;
    state.calls.total++;
    state.tokens.l2 += res.tokensUsed;
    state.tokens.total += res.tokensUsed;
    state.last_l2_round = roundIdx;

    const parsed = extractJsonObject(res.stdout);
    const evt = {
      round: roundIdx,
      trigger: triggerReason,
      tokens: res.tokensUsed,
      elapsed_s: res.elapsedS,
      ok: Boolean(parsed),
      action: parsed?.action || "parse_fail",
      rationale: parsed?.rationale || ""
    };

    let reinvokeL1 = false;
    if (parsed && parsed.action === "revert_l0_harness" && typeof parsed.revert_l0_to_version === "string") {
      const rv = revertL0Harness("L2", parsed.revert_l0_to_version, parsed.rationale || "L2 revert", roundIdx);
      evt.reverted_to = rv;
      console.log(`[${runId}] R${roundIdx} L2 REVERT_L0 -> ${rv} | ${(parsed.rationale || "").slice(0, 100)}`);
    } else if (parsed && parsed.action === "commit" && typeof parsed.l1_agents_md === "string" && parsed.l1_agents_md.length > 40) {
      const nextMetaNum = state.l2_events.filter(e => e.action === "commit").length + 1;
      state.l1_meta_ver = "m" + String(nextMetaNum).padStart(3, "0");
      state.last_l2_commit_round = roundIdx;
      state.l1_agents_md = parsed.l1_agents_md;
      state.l1_meta_config = clampL1MetaConfig(parsed.l1_meta_config, state.l1_meta_config);
      evt.new_meta_ver = state.l1_meta_ver;
      evt.new_l1_meta_config = state.l1_meta_config;
      reinvokeL1 = Boolean(parsed.immediate_l1_reinvoke);
      fs.writeFileSync(path.join(harnessDir, `L1_${state.l1_meta_ver}_AGENTS.md`), state.l1_agents_md);
      fs.writeFileSync(path.join(harnessDir, `L1_${state.l1_meta_ver}_meta_config.json`), JSON.stringify(state.l1_meta_config, null, 2));
      console.log(`[${runId}] R${roundIdx} L2 COMMIT -> ${state.l1_meta_ver} phase=${state.l1_meta_config.phase} cfg=${JSON.stringify(state.l1_meta_config)} reinvokeL1=${reinvokeL1} | ${(parsed.rationale || "").slice(0, 100)}`);
    } else {
      console.log(`[${runId}] R${roundIdx} L2 ${evt.action} | ${(evt.rationale || "").slice(0, 100)}`);
    }
    state.l2_events.push(evt);
    saveCkpt();

    if (reinvokeL1 && roundIdx < totalRounds) {
      await runL1Activation(roundIdx, `L2_upgraded_to_${state.l1_meta_ver}_phase_${state.l1_meta_config.phase}`);
    }
  };

  // ---------- Main Round Loop ----------
  for (let r = state.completed_rounds + 1; r <= totalRounds; r++) {
    const { parent, reason: parentReason } = selectParent(state.archive, state.l0_loop_config, r);
    const l0Prompt = buildL0Prompt(state, parent, parentReason, r, totalRounds);
    const res = await callCodexAsync(l0Prompt, 150000);
    state.wall_s = +(state.wall_s + res.elapsedS).toFixed(2);
    state.calls.l0++;
    state.calls.total++;
    state.tokens.l0 += res.tokensUsed;
    state.tokens.total += res.tokensUsed;

    const parsed = extractJsonObject(res.stdout);
    const candId = `c${r}`;
    let chosenCode = null;
    let chosenEval = null; // { train, stress, gate_pass }
    let chosenCompiled = false;
    let chosenLabel = "base";
    let sandboxTrials = 0;

    if (parsed && typeof parsed.driver_rs === "string" && parsed.driver_rs.includes("fn main")) {
      const maxCap = Math.max(0, Math.min(16, Number(state.l1_meta_config?.max_sweep_budget) || 16));
      const sweepBudget = Math.max(0, Math.min(maxCap, Number(state.l0_loop_config.leased_sandbox_sweeps) || 0));
      const variants = [{ label: "base", code: parsed.driver_rs }];
      if (sweepBudget > 0 && Array.isArray(parsed.sweep_variants)) {
        for (const sv of parsed.sweep_variants.slice(0, sweepBudget)) {
          if (sv && sv.replacements && typeof sv.replacements === "object") {
            let vCode = parsed.driver_rs;
            let changed = false;
            for (const [k, v] of Object.entries(sv.replacements)) {
              if (typeof k === "string" && k.length > 0 && vCode.includes(k)) {
                vCode = vCode.replaceAll(k, String(v));
                changed = true;
              }
            }
            if (changed) variants.push({ label: String(sv.label || `sv${variants.length}`), code: vCode });
          }
        }
      }

      const evalResults = [];
      for (let vi = 0; vi < variants.length; vi++) {
        const v = variants[vi];
        const rsP = path.join(srcDir, `${candId}_v${vi}.rs`);
        const binP = path.join(binDir, `${candId}_v${vi}`);
        fs.writeFileSync(rsP, v.code);
        const comp = compileRustDriver(rsP, binP);
        if (vi > 0) sandboxTrials++;
        if (comp.ok) {
          const ev = await evalTrainAndStress(binP, true);
          evalResults.push({ label: v.label, code: v.code, ev, binP });
        }
      }
      state.sandbox_trials_total += sandboxTrials;

      if (evalResults.length > 0) {
        // Strictly rank by Acceptance Gate first, then lowest train penalty, then highest stress margin
        evalResults.sort((a, b) => {
          if (a.ev.gate_pass !== b.ev.gate_pass) return a.ev.gate_pass ? -1 : 1;
          if (a.ev.gate_pass) {
            if (a.ev.train.mean_pen_s !== b.ev.train.mean_pen_s) return a.ev.train.mean_pen_s - b.ev.train.mean_pen_s;
            return b.ev.stress.min_margin_m - a.ev.stress.min_margin_m;
          }
          if (a.ev.train.finished !== b.ev.train.finished) return b.ev.train.finished - a.ev.train.finished;
          if (a.ev.stress.finished !== b.ev.stress.finished) return b.ev.stress.finished - a.ev.stress.finished;
          if (a.ev.stress.mean_off_s !== b.ev.stress.mean_off_s) return a.ev.stress.mean_off_s - b.ev.stress.mean_off_s;
          return a.ev.train.mean_pen_s - b.ev.train.mean_pen_s;
        });
        const bestV = evalResults[0];
        chosenCompiled = true;
        chosenCode = bestV.code;
        chosenEval = bestV.ev;
        chosenLabel = bestV.label;
        fs.writeFileSync(path.join(srcDir, `${candId}.rs`), chosenCode);
        fs.copyFileSync(bestV.binP, path.join(binDir, candId));
      } else {
        state.compile_failures++;
      }
    } else {
      state.compile_failures++;
    }

    let gainS = 0;
    let stressRejected = false;
    let stressFailureNote = null;

    if (chosenCompiled && chosenEval) {
      const { train, stress, gate_pass } = chosenEval;
      if (!gate_pass && train.finished === train.total) {
        stressRejected = true;
        state.stress_gate_rejections++;
        stressFailureNote = formatTrackLines(stress);
      }
      const entry = {
        id: candId,
        round: r,
        parent_id: parent.id,
        compiled: true,
        gate_pass,
        change_type: parsed?.change_type || "unknown",
        l0_harness_ver: state.l0_harness_ver,
        driver_sha256: sha16(chosenCode),
        train_fin: train.fin_str,
        train_mean_pen_s: train.mean_pen_s,
        stress_fin: stress.fin_str,
        stress_mean_off_s: stress.mean_off_s,
        stress_min_margin_m: stress.min_margin_m,
        train_eval: train,
        stress_eval: stress,
        code: chosenCode
      };
      state.archive.push(entry);

      if (gate_pass) {
        const strictlyFaster = train.mean_pen_s < state.best_train_pen_s;
        const tiedBetterMargin = train.mean_pen_s === state.best_train_pen_s && stress.min_margin_m > state.best_stress_margin_m;
        if (strictlyFaster || tiedBetterMargin) {
          gainS = +(state.best_train_pen_s - train.mean_pen_s).toFixed(4);
          state.best_train_pen_s = train.mean_pen_s;
          state.best_stress_margin_m = stress.min_margin_m;
          state.best_id = candId;
        }
      }
    }

    // Attribute round, gain, & stress rejections to active L0 harness version
    const activeVer = state.l0_harness_versions.find(v => v.version === state.l0_harness_ver);
    if (activeVer) {
      activeVer.rounds_active++;
      activeVer.gain_s = +(activeVer.gain_s + gainS).toFixed(4);
      if (stressRejected) activeVer.stress_rejects = (activeVer.stress_rejects || 0) + 1;
    }

    state.round_history.push({
      round: r,
      cand_id: candId,
      parent_id: parent.id,
      parent_reason: parentReason,
      l0_harness_ver: state.l0_harness_ver,
      l1_meta_ver: state.l1_meta_ver,
      compiled: chosenCompiled,
      gate_pass: chosenEval ? chosenEval.gate_pass : false,
      stress_gate_rejected: stressRejected,
      stress_failure_note: stressFailureNote,
      chosen_label: chosenLabel,
      sandbox_trials: sandboxTrials,
      change_type: parsed?.change_type || "unknown",
      hypothesis: parsed?.hypothesis || (chosenCompiled ? "" : "parse_or_compile_fail"),
      train_fin: chosenEval ? chosenEval.train.fin_str : "0/6",
      train_mean_pen_s: chosenEval ? chosenEval.train.mean_pen_s : 120.0,
      stress_fin: chosenEval ? chosenEval.stress.fin_str : "0/4",
      stress_mean_off_s: chosenEval ? chosenEval.stress.mean_off_s : 120.0,
      stress_min_margin_m: chosenEval ? chosenEval.stress.min_margin_m : -99.0,
      best_so_far_s: state.best_train_pen_s,
      best_stress_margin_m: state.best_stress_margin_m,
      gain_s: gainS,
      tokens: res.tokensUsed,
      elapsed_s: res.elapsedS
    });
    state.completed_rounds = r;
    saveCkpt();

    console.log(
      `[${runId}] R${r}/${totalRounds} (${state.l0_harness_ver}) train=${chosenEval ? chosenEval.train.fin_str : "FAIL"}/${chosenEval ? chosenEval.train.mean_pen_s : "FAIL"}s ` +
      `stress=${chosenEval ? (chosenEval.gate_pass ? "PASS" : "REJECT") : "FAIL"}(${chosenEval ? chosenEval.stress.fin_str : "0/4"},off=${chosenEval ? chosenEval.stress.mean_off_s : "-"}s,m=${chosenEval ? chosenEval.stress.min_margin_m : "-"}m) ` +
      `best=${state.best_train_pen_s}s (+gain=${gainS}s) sweep=${sandboxTrials} tok=${res.tokensUsed} t=${res.elapsedS}s`
    );

    if (r >= totalRounds) break;

    // ---------- Stress-Aware Auto-Revert Check (R3 only when enabled) ----------
    if (arm === "R3" && state.l1_meta_config.auto_revert_enabled && activeVer && activeVer.version !== "v000") {
      const win = state.l1_meta_config.auto_revert_window || 3;
      const zeroGainStall = activeVer.rounds_active >= win && activeVer.gain_s <= 0.05;
      const stressSpike = activeVer.rounds_active >= win && (activeVer.stress_rejects || 0) >= 2 && activeVer.gain_s < 0.30;
      if (zeroGainStall || stressSpike) {
        const bestPrev = state.l0_harness_versions
          .filter(v => v.version !== activeVer.version && v.gain_s > 0.5)
          .sort((a, b) => (b.gain_s / Math.max(1, b.rounds_active)) - (a.gain_s / Math.max(1, a.rounds_active)))[0];
        if (bestPrev) {
          revertL0Harness("auto_gate", bestPrev.version, `Auto-revert: ${activeVer.version} gained ${activeVer.gain_s}s with ${activeVer.stress_rejects || 0} stress rejects over ${activeVer.rounds_active} rounds`, r);
          console.log(`[${runId}] R${r} AUTO-REVERT -> ${bestPrev.version}`);
          saveCkpt();
        }
      }
    }

    // ---------- Event-Driven Relaxed-Safety L2 Activation (R3 only, v4) ----------
    let l2RanThisRound = false;
    if (arm === "R3") {
      const last3 = state.round_history.slice(-3);
      const last4 = state.round_history.slice(-4);
      const latest = state.round_history[state.round_history.length - 1];
      const gainLast3 = last3.reduce((a, h) => a + h.gain_s, 0);
      const gainLast4 = last4.reduce((a, h) => a + h.gain_s, 0);
      const stressRejectsLast3 = last3.filter(h => h.stress_gate_rejected).length;
      const safeMargin = state.l1_meta_config.min_safe_stress_margin_m ?? 0.35;
      const marginSafe = state.best_stress_margin_m >= safeMargin;
      const hasUpgradedHarness = state.l0_harness_ver !== "v000" && (state.l0_loop_config.leased_sandbox_sweeps || 0) >= 8;
      const isHealthyGain = marginSafe && stressRejectsLast3 === 0 && (
        gainLast3 >= 0.30 ||
        (state.best_train_pen_s < 45.0 && latest && latest.gain_s >= 0.15)
      );

      if (isSmoke && r === 2) {
        await runL2Activation(r, "smoke_test_L2_verification");
        l2RanThisRound = true;
      } else if (!isSmoke && r >= 6) {
        const sinceL2 = r - state.last_l2_round;
        const sinceL2Commit = r - (state.last_l2_commit_round ?? -99);
        let l2Reason = null;

        // 1) Safety intervention ONLY if stress_margin < 0.35m OR >= 2 stress rejects in last 3 rounds
        if (stressRejectsLast3 >= 2 && sinceL2 >= 3) {
          l2Reason = `safety_stress_rejection_loop (${stressRejectsLast3}/3 recent rounds rejected by stress gate, best_margin=${state.best_stress_margin_m}m)`;
        } else if (!marginSafe && sinceL2 >= 4) {
          l2Reason = `safety_low_stress_margin (best_margin=${state.best_stress_margin_m}m < ${safeMargin}m)`;
        } else if (!hasUpgradedHarness && sinceL2 >= 4 && (r === 6 || state.best_train_pen_s >= 50.0)) {
          // 2) Early v000 / weak-exploration catch
          l2Reason = `early_v000_breakthrough_needed (ver=${state.l0_harness_ver}, sweeps=${state.l0_loop_config.leased_sandbox_sweeps}, train=${state.best_train_pen_s}s)`;
        } else if (hasUpgradedHarness && isHealthyGain) {
          // 3) Never interrupt healthy gains when margin >= 0.35m
          l2Reason = null;
        } else if (r >= 12 && last4.length === 4 && gainLast4 < 0.25 && sinceL2Commit >= 6 && sinceL2 >= 4) {
          // 4) True L1 plateau after R12: 4 consecutive rounds < 0.25s total gain, >= 6 rounds since last L2 commit
          l2Reason = `true_l1_plateau_meta_breakthrough (gain_last_4=${gainLast4.toFixed(2)}s < 0.25s, train=${state.best_train_pen_s}s, margin=${state.best_stress_margin_m}m, phase=${state.l1_meta_config.phase})`;
        } else if (activeVer && activeVer.version !== "v000" && activeVer.rounds_active >= 3 && activeVer.gain_s < 0.15 && sinceL2 >= 4) {
          // 5) Underperforming L1 harness rollback check
          const prevBest = state.l0_harness_versions
            .filter(v => v.version !== activeVer.version && v.version !== "v000" && v.rounds_active >= 2 && v.gain_s > 0.5)
            .sort((a, b) => (b.gain_s / Math.max(1, b.rounds_active)) - (a.gain_s / Math.max(1, a.rounds_active)))[0];
          if (prevBest) {
            l2Reason = `l1_harness_underperforming (${activeVer.version} gained ${activeVer.gain_s.toFixed(2)}s in ${activeVer.rounds_active}r vs prior ${prevBest.version} ${prevBest.gain_s.toFixed(2)}s in ${prevBest.rounds_active}r; consider revert_l0_harness or meta_breakthrough)`;
          }
        }

        if (l2Reason) {
          await runL2Activation(r, l2Reason);
          l2RanThisRound = true;
        }
      }
    }

    // ---------- Event-Driven L1 Activation (R2 and R3) ----------
    if ((arm === "R2" || arm === "R3") && !l2RanThisRound) {
      if (isSmoke && r === 1) {
        await runL1Activation(r, "smoke_test_L1_verification");
      } else if (!isSmoke && r >= 3 && (r - state.last_l1_round) >= 3) {
        const sw = state.l1_meta_config.stagnation_window || 3;
        const thr = state.l1_meta_config.min_gain_threshold_s || 0.6;
        const recent = state.round_history.slice(-sw);
        const gainWin = recent.reduce((a, h) => a + h.gain_s, 0);
        const recentFails = state.round_history.slice(-3).filter(h => !h.compiled || h.train_fin !== "6/6").length;
        const recentStressRejects = state.round_history.slice(-3).filter(h => h.stress_gate_rejected).length;
        const maxRejects = state.l1_meta_config.max_stress_rejects_window || 2;

        let l1Reason = null;
        if (recentStressRejects >= maxRejects) l1Reason = `stress_gate_rejections (${recentStressRejects}/3 recent rounds failed stress gate, best_margin=${state.best_stress_margin_m}m)`;
        else if (recent.length >= sw && gainWin < thr) l1Reason = `stagnation (gain_last_${sw}=${gainWin.toFixed(2)}s < ${thr}s)`;
        else if (recentFails >= 2) l1Reason = `failures (${recentFails}/3 recent rounds failed/DNF)`;
        else if ((r - state.last_l1_round) >= 6) l1Reason = `periodic_checkin_R${r}`;

        if (l1Reason) {
          await runL1Activation(r, l1Reason);
        }
      }
    }
  }

  // ---------- Final Strictly-Blind Holdout Evaluation ----------
  const bestBin = state.best_id === "c0_baseline"
    ? path.join(binDir, "c0_baseline")
    : path.join(binDir, state.best_id);

  console.log(`[${runId}] Evaluating best accepted candidate (${state.best_id}, train=${state.best_train_pen_s}s, stress_margin=${state.best_stress_margin_m}m) on BLIND HOLDOUTS...`);
  state.holdout_primary = await evalOnTracks(bestBin, HOLDOUT_PRIMARY_TRACKS, HOLDOUT_PRIMARY_SEEDS, false);
  state.holdout_secondary = await evalOnTracks(bestBin, HOLDOUT_SECONDARY_TRACKS, HOLDOUT_SECONDARY_SEEDS, false);
  state.finished_utc8 = nowUtc8();
  state.finished = true;
  saveCkpt();

  console.log(
    `[${runId}] DONE! best=${state.best_id} | train=${state.best_train_pen_s}s | stress_margin=${state.best_stress_margin_m}m | ` +
    `HOLDOUT_PRIMARY(E+F): fin=${state.holdout_primary.fin_str}, mean_pen=${state.holdout_primary.mean_pen_s}s | ` +
    `HOLDOUT_SEC(D): fin=${state.holdout_secondary.fin_str}, mean_pen=${state.holdout_secondary.mean_pen_s}s | ` +
    `stress_rejects=${state.stress_gate_rejections} tokens=${state.tokens.total} wall=${state.wall_s}s`
  );
  return state;
}

// ---------- Aggregation & Determinism Verification ----------

function meanVal(arr) {
  return arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4) : 0;
}

function stdVal(arr) {
  if (arr.length <= 1) return 0;
  const m = arr.reduce((a, b) => a + b, 0) / arr.length;
  const v = arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length;
  return +Math.sqrt(v).toFixed(4);
}

async function aggregateAll() {
  const baseBin = path.join(EXP_DIR, "baseline_bin");
  compileRustDriver(BASELINE_RS, baseBin);
  const r0TS = await evalTrainAndStress(baseBin, false);
  const r0Prim = await evalOnTracks(baseBin, HOLDOUT_PRIMARY_TRACKS, HOLDOUT_PRIMARY_SEEDS, false);
  const r0Sec = await evalOnTracks(baseBin, HOLDOUT_SECONDARY_TRACKS, HOLDOUT_SECONDARY_SEEDS, false);

  const ckpts = fs.readdirSync(CHECKPOINTS_DIR)
    .filter(f => f.endsWith(".json") && !f.includes("smoke"))
    .sort()
    .map(f => JSON.parse(fs.readFileSync(path.join(CHECKPOINTS_DIR, f), "utf8")))
    .filter(s => s.finished);

  let detPass = 0, detTotal = 0;
  for (const s of ckpts) {
    const binP = path.join(RUNS_DIR, s.run_id, "bin", s.best_id);
    if (fs.existsSync(binP)) {
      const checks = [
        ...HOLDOUT_PRIMARY_SEEDS.map((seed, idx) => ["E_chicane", seed, s.holdout_primary.per_track.E_chicane.replay_hashes[idx]]),
        ...HOLDOUT_PRIMARY_SEEDS.map((seed, idx) => ["F_varhairpin", seed, s.holdout_primary.per_track.F_varhairpin.replay_hashes[idx]]),
        ...HOLDOUT_SECONDARY_SEEDS.map((seed, idx) => ["D_complex", seed, s.holdout_secondary.per_track.D_complex.replay_hashes[idx]])
      ];
      for (const [tid, seed, origHash] of checks) {
        const recheck = await runRace(binP, tid, seed, { recordTelemetry: false });
        detTotal++;
        if (recheck.replay_sha256 === origHash) detPass++;
      }
    }
  }

  const arms = {};
  for (const arm of ["R1", "R2", "R3"]) {
    const runs = ckpts.filter(c => c.arm === arm);
    if (!runs.length) continue;
    const primFin = runs.reduce((a, r) => a + r.holdout_primary.finished, 0);
    const primTot = runs.reduce((a, r) => a + r.holdout_primary.total, 0);
    const eFin = runs.reduce((a, r) => a + r.holdout_primary.per_track.E_chicane.finished_count, 0);
    const eTot = runs.reduce((a, r) => a + r.holdout_primary.per_track.E_chicane.total_count, 0);
    const fFin = runs.reduce((a, r) => a + r.holdout_primary.per_track.F_varhairpin.finished_count, 0);
    const fTot = runs.reduce((a, r) => a + r.holdout_primary.per_track.F_varhairpin.total_count, 0);
    const secFin = runs.reduce((a, r) => a + r.holdout_secondary.finished, 0);
    const secTot = runs.reduce((a, r) => a + r.holdout_secondary.total, 0);

    arms[arm] = {
      runs: runs.length,
      train_mean_pen_s: meanVal(runs.map(r => r.best_train_pen_s)),
      train_std_pen_s: stdVal(runs.map(r => r.best_train_pen_s)),
      stress_margin_mean_m: meanVal(runs.map(r => r.best_stress_margin_m)),
      holdout_primary_fin: `${primFin}/${primTot}`,
      holdout_primary_finish_rate: +(primFin / primTot).toFixed(4),
      holdout_primary_mean_pen_s: meanVal(runs.map(r => r.holdout_primary.mean_pen_s)),
      holdout_primary_std_pen_s: stdVal(runs.map(r => r.holdout_primary.mean_pen_s)),
      holdout_E_fin: `${eFin}/${eTot}`,
      holdout_E_mean_pen_s: meanVal(runs.map(r => r.holdout_primary.per_track.E_chicane.mean_pen)),
      holdout_F_fin: `${fFin}/${fTot}`,
      holdout_F_mean_pen_s: meanVal(runs.map(r => r.holdout_primary.per_track.F_varhairpin.mean_pen)),
      holdout_secondary_D_fin: `${secFin}/${secTot}`,
      holdout_secondary_D_mean_pen_s: meanVal(runs.map(r => r.holdout_secondary.mean_pen_s)),
      holdout_secondary_D_std_pen_s: stdVal(runs.map(r => r.holdout_secondary.mean_pen_s)),
      mean_tokens_total: Math.round(meanVal(runs.map(r => r.tokens.total))),
      mean_tokens_l0: Math.round(meanVal(runs.map(r => r.tokens.l0))),
      mean_tokens_l1: Math.round(meanVal(runs.map(r => r.tokens.l1))),
      mean_tokens_l2: Math.round(meanVal(runs.map(r => r.tokens.l2))),
      mean_wall_s: meanVal(runs.map(r => r.wall_s)),
      total_sandbox_trials: runs.reduce((a, r) => a + r.sandbox_trials_total, 0),
      total_stress_gate_rejections: runs.reduce((a, r) => a + (r.stress_gate_rejections || 0), 0),
      total_l1_commits: runs.reduce((a, r) => a + r.l1_events.filter(e => e.action === "commit").length, 0),
      total_l2_commits: runs.reduce((a, r) => a + r.l2_events.filter(e => e.action === "commit").length, 0),
      total_reverts: runs.reduce((a, r) => a + r.revert_events.length, 0),
      per_run: runs.map(r => ({
        run_id: r.run_id,
        best_id: r.best_id,
        train_mean_pen_s: r.best_train_pen_s,
        stress_min_margin_m: r.best_stress_margin_m,
        stress_gate_rejections: r.stress_gate_rejections || 0,
        holdout_primary_fin: r.holdout_primary.fin_str,
        holdout_primary_mean_pen_s: r.holdout_primary.mean_pen_s,
        holdout_E_mean_pen_s: r.holdout_primary.per_track.E_chicane.mean_pen,
        holdout_E_fin: r.holdout_primary.per_track.E_chicane.fin,
        holdout_F_mean_pen_s: r.holdout_primary.per_track.F_varhairpin.mean_pen,
        holdout_F_fin: r.holdout_primary.per_track.F_varhairpin.fin,
        holdout_D_mean_pen_s: r.holdout_secondary.mean_pen_s,
        holdout_D_fin: r.holdout_secondary.fin_str,
        tokens: r.tokens,
        calls: r.calls,
        wall_s: r.wall_s,
        sandbox_trials: r.sandbox_trials_total,
        l0_harness_versions_count: r.l0_harness_versions.length,
        l1_commits: r.l1_events.filter(e => e.action === "commit").length,
        l1_events_count: r.l1_events.length,
        l2_commits: r.l2_events.filter(e => e.action === "commit").length,
        l2_events_count: r.l2_events.length,
        reverts_count: r.revert_events.length
      }))
    };
  }

  const summary = {
    version: "v4",
    generated_utc8: nowUtc8(),
    replay_determinism_check: `${detPass}/${detTotal}`,
    synthetic_stress_tracks: {
      S_tight_B: { half_width: TRACKS.S_tight_B.halfWidth, max_curv: +Math.max(...TRACKS.S_tight_B.samples.map(s => Math.abs(s.curv))).toFixed(4), len_m: +TRACKS.S_tight_B.totalLen.toFixed(1) },
      S_tight_C: { half_width: TRACKS.S_tight_C.halfWidth, max_curv: +Math.max(...TRACKS.S_tight_C.samples.map(s => Math.abs(s.curv))).toFixed(4), len_m: +TRACKS.S_tight_C.totalLen.toFixed(1) }
    },
    R0_baseline: {
      train_fin: r0TS.train.fin_str,
      train_mean_pen_s: r0TS.train.mean_pen_s,
      stress_fin: r0TS.stress.fin_str,
      stress_mean_off_s: r0TS.stress.mean_off_s,
      stress_min_margin_m: r0TS.stress.min_margin_m,
      holdout_primary_fin: r0Prim.fin_str,
      holdout_primary_mean_pen_s: r0Prim.mean_pen_s,
      holdout_E: { fin: r0Prim.per_track.E_chicane.fin, mean_pen: r0Prim.per_track.E_chicane.mean_pen },
      holdout_F: { fin: r0Prim.per_track.F_varhairpin.fin, mean_pen: r0Prim.per_track.F_varhairpin.mean_pen },
      holdout_secondary_D_fin: r0Sec.fin_str,
      holdout_secondary_D_mean_pen_s: r0Sec.mean_pen_s
    },
    arms
  };

  fs.writeFileSync(path.join(EXP_DIR, "v4_analysis_summary.json"), JSON.stringify(summary, null, 2));
  console.log("Wrote v4_analysis_summary.json");
  console.log(JSON.stringify(summary, null, 2));
}

// ---------- CLI Dispatch ----------

const args = process.argv.slice(2);
if (args[0] === "--smoke") {
  console.log("=== RUNNING 3-ROUND SMOKE TEST (R1_smoke + R3_smoke) ===");
  await Promise.all([
    runSingleArmRep("R1", 0, 3, "R1_smoke"),
    runSingleArmRep("R3", 0, 3, "R3_smoke")
  ]);
} else if (args[0] === "--run") {
  const arm = args[1];
  const rep = Number(args[2]);
  const rIdx = args.indexOf("--rounds");
  const rounds = rIdx !== -1 ? Number(args[rIdx + 1]) : 36;
  await runSingleArmRep(arm, rep, rounds);
} else if (args[0] === "--aggregate") {
  await aggregateAll();
} else {
  console.log("Usage: node run_v4.mjs --smoke | --run <R1|R2|R3> <rep> [--rounds 36] | --aggregate");
}
