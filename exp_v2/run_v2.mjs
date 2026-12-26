#!/usr/bin/env node
// Multivac-RSI v2 Controlled Benchmark Runner
// Faithful implementation of arXiv:2612.39353v1 multi-layer RSI with:
//   - Full diagnostic telemetry (recordTelemetry: true)
//   - Untruncated mutable harness (L0_AGENTS.md, L0_skills/diagnostics.md, L0_loop_config.json)
//   - Authentic Leased Mode local sandbox sweeps (sweep_variants)
//   - Multi-branch archive (best / archive_diverse / island_radical)
//   - Event-driven L1 & L2 activation + layer revert vNNN
//   - Strict blind holdout isolation (E_chicane, F_varhairpin, D_complex)

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { TRACKS, compileRustDriver, runRace, sha256File } from "/tmp/ep5_part2_video/exp/sim_v2.mjs";

const EXP_DIR = "/tmp/ep5_part2_video/exp_v2";
const BASELINE_RS = path.join(EXP_DIR, "baseline_driver.rs");
const RUNS_DIR = path.join(EXP_DIR, "runs");
const CHECKPOINTS_DIR = path.join(EXP_DIR, "checkpoints");

const TRAIN_TRACKS = ["A_oval", "B_hairpin", "C_scurves"];
const TRAIN_SEEDS = [1, 2];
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

// ---------- Initial Harnesses (100% Identical Starting Point, Zero Answer Leakage) ----------

const INITIAL_L0_AGENTS_MD = fs.readFileSync(path.join(EXP_DIR, "init_harness/L0_AGENTS.md"), "utf8");
const INITIAL_L0_DIAGNOSTICS_MD = fs.readFileSync(path.join(EXP_DIR, "init_harness/L0_diagnostics.md"), "utf8");
const INITIAL_L1_AGENTS_MD = fs.readFileSync(path.join(EXP_DIR, "init_harness/L1_AGENTS.md"), "utf8");

const INITIAL_L0_LOOP_CONFIG = {
  parent_selection_mode: "best", // "best" | "archive_diverse" | "island_radical"
  leased_sandbox_sweeps: 0,      // 0..12 local sandbox variants tested before official gate submission
  mutation_mode: "standard",     // "standard" | "structural_rewrite" | "physics_first" | "ablation_guided"
  include_full_history: false,
  max_history_rows: 4
};

const INITIAL_L1_META_CONFIG = {
  stagnation_window: 3,
  min_gain_threshold_s: 0.8,
  auto_revert_enabled: false,
  auto_revert_window: 3,
  require_radical_on_plateau: false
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

  // 5 equal time-bucket sectors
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
  const perTrack = {};
  for (const tid of trackIds) {
    const tr = results.filter(r => r.track_id === tid);
    const finCnt = tr.filter(r => r.status === "finished").length;
    const tPen = +(tr.reduce((a, r) => a + r.penalty_time_s, 0) / tr.length).toFixed(3);
    const tOff = +(tr.reduce((a, r) => a + r.offtrack_s, 0) / tr.length).toFixed(3);
    const repRace = tr[0];
    perTrack[tid] = {
      fin: `${finCnt}/${tr.length}`,
      finished_count: finCnt,
      total_count: tr.length,
      mean_pen: tPen,
      mean_off: tOff,
      max_spd: +Math.max(...tr.map(r => r.max_speed)).toFixed(2),
      worst_lat: +Math.max(...tr.map(r => r.worst_lat_err)).toFixed(2),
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
    per_track: perTrack
  };
}

function formatTelemetryForPrompt(evalRes) {
  const lines = [
    `Overall: fin=${evalRes.fin_str}, mean_penalty_time_s=${evalRes.mean_pen_s}s, mean_offtrack_s=${evalRes.mean_off_s}s`
  ];
  for (const [tid, pt] of Object.entries(evalRes.per_track)) {
    const ts = pt.telemetry_summary;
    if (!ts) {
      lines.push(`- ${tid}: fin=${pt.fin}, mean_pen=${pt.mean_pen}s, off=${pt.mean_off}s, max_spd=${pt.max_spd}`);
      continue;
    }
    const secStr = ts.sectors.map(s => `${s.s}(v=${s.mean_spd}/min${s.min_spd}/lat${s.max_lat}/thr${s.thr})`).join(" ");
    lines.push(
      `- ${tid}: fin=${pt.fin}, pen=${pt.mean_pen}s, off=${pt.mean_off}s, spd(mean=${ts.mean_speed}, min_cruise=${ts.min_speed_cruise}, max=${ts.max_speed}), ` +
      `thr(low<=0.16:${ts.pct_low_thr}%, full>=0.95:${ts.pct_full_thr}%, brk:${ts.pct_braking}%), worst_lat=${ts.worst_lat_err}m, max_slip=${ts.max_slip}m/s\n  sectors: ${secStr}`
    );
  }
  return lines.join("\n");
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
  // 1. Try fenced code blocks from last to first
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
  // 2. Try direct parse
  try {
    const obj = JSON.parse(text.trim());
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
  } catch {}
  // 3. Scan balanced braces from outermost candidates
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
  const valid = archive.filter(a => a.compiled && a.train_fin === "6/6");
  const pool = valid.length ? valid : archive;
  const sorted = pool.slice().sort((a, b) => a.train_mean_pen_s - b.train_mean_pen_s);
  const mode = loopConfig.parent_selection_mode || "best";

  if (mode === "island_radical" && roundIdx % 2 === 1) {
    // Pick baseline or a structurally distinct earlier ancestor to break local optima
    const nonBest = sorted.filter(a => a.id !== sorted[0].id);
    const baselineEntry = archive.find(a => a.id === "c0_baseline");
    if (nonBest.length >= 2 && roundIdx % 4 === 3) {
      return { parent: nonBest[Math.min(2, nonBest.length - 1)], reason: "island_radical_diverse_ancestor" };
    }
    return { parent: baselineEntry || sorted[0], reason: "island_radical_clean_sheet" };
  }

  if (mode === "archive_diverse" && roundIdx % 3 === 0 && sorted.length >= 2) {
    // Prefer a top candidate with a different change_type than the current best
    const alt = sorted.find(a => a.id !== sorted[0].id && a.change_type !== sorted[0].change_type) || sorted[1];
    return { parent: alt, reason: "archive_diverse_branch" };
  }

  return { parent: sorted[0], reason: "best" };
}

// ---------- Prompt Builders ----------

function buildL0Prompt(state, parent, parentReason, roundIdx, totalRounds) {
  const cfg = state.l0_loop_config;
  const maxRows = cfg.include_full_history ? 24 : Math.max(4, Math.min(24, cfg.max_history_rows || 4));
  const recentHist = state.round_history.slice(-maxRows).map(h =>
    `R${h.round} [h=${h.l0_harness_ver}, parent=${h.parent_id}, type=${h.change_type}, sandbox=${h.sandbox_trials}]: ` +
    (h.compiled ? `fin=${h.train_fin}, pen=${h.train_mean_pen_s}s (best=${h.best_so_far_s}s)` : `COMPILE_FAIL`) +
    ` | hyp: ${(h.hypothesis || "").slice(0, 140)}`
  ).join("\n");

  const sweepBudget = Math.max(0, Math.min(12, Number(cfg.leased_sandbox_sweeps) || 0));
  const sweepSection = sweepBudget > 0 ? `
## Leased Mode Sandbox Sweep (ENABLED: up to ${sweepBudget} extra variants!)
You have access to a local training sandbox sweep of up to ${sweepBudget} variants in this round at ZERO extra round cost.
In your JSON output, you may include an optional array "sweep_variants" (length <= ${sweepBudget}), where each element is:
  { "label": "short_name", "replacements": { "EXACT_SUBSTRING_IN_DRIVER_RS": "REPLACEMENT_SUBSTRING" } }
The runner will compile and evaluate your base driver_rs PLUS every variant in sweep_variants on the training tracks, and automatically submit the single best valid variant as this round's official candidate!
Use this to design a strong control-law structure in driver_rs and sweep key numeric gains/thresholds in one round.
` : `
## Leased Mode Sandbox Sweep: DISABLED (single candidate submission per round).
`;

  const modeFraming = {
    standard: "Follow the playbook and telemetry to make your next improvement.",
    structural_rewrite: "MODE = STRUCTURAL REWRITE: Do NOT make tiny constant tweaks. Redesign the underlying control law / speed planner / steering / braking architecture based on the telemetry.",
    physics_first: "MODE = PHYSICS-FIRST: Derive your speed profile, braking distance, and steering law from vehicle dynamics and lookahead curvature rather than ad-hoc heuristics.",
    ablation_guided: "MODE = ABLATION-GUIDED: Identify the single largest time loss in the telemetry sectors and target it directly with a clear hypothesis."
  }[cfg.mutation_mode || "standard"] || "";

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

=== SELECTED PARENT (${parent.id}) TELEMETRY ON TRAINING TRACKS ===
${formatTelemetryForPrompt(parent.train_eval)}

=== SELECTED PARENT (${parent.id}) SOURCE CODE (driver.rs) ===
\`\`\`rust
${parent.code}
\`\`\`

=== OUTPUT FORMAT (STRICT JSON ONLY) ===
Return ONLY a single valid JSON object (no markdown prose outside the JSON):
{
  "hypothesis": "concise technical diagnosis & what you are changing",
  "change_type": "parametric" | "structural" | "hybrid",
  "driver_rs": "complete compilable Rust source code for driver.rs"${sweepBudget > 0 ? ',\n  "sweep_variants": [ { "label": "v1", "replacements": { "old": "new" } } ]' : ''}
}
`;
}

function buildL1Prompt(state, roundIdx, totalRounds, triggerReason) {
  const traj = state.round_history.map(h =>
    `R${h.round} [h=${h.l0_harness_ver}, parent=${h.parent_id}, type=${h.change_type}, sweep=${h.sandbox_trials}]: ` +
    (h.compiled ? `fin=${h.train_fin}, pen=${h.train_mean_pen_s}s, best=${h.best_so_far_s}s` : `COMPILE_FAIL`) +
    ` | ${(h.hypothesis || "").slice(0, 120)}`
  ).join("\n");

  const bestCand = state.archive.slice().sort((a, b) => a.train_mean_pen_s - b.train_mean_pen_s)[0];
  const verHist = state.l0_harness_versions.map(v =>
    `${v.version} (created R${v.created_round}, by ${v.author}): rounds=${v.rounds_active}, gain=${v.gain_s.toFixed(2)}s, cfg=${JSON.stringify(v.l0_loop_config)} | ${v.rationale.slice(0, 120)}`
  ).join("\n");

  return `You are L1 (Harness Meta-Optimizer) activating after Round ${roundIdx}/${totalRounds}.
Trigger reason: ${triggerReason}

=== YOUR PLAYBOOK (L1_AGENTS.md, meta-version ${state.l1_meta_ver}) ===
${state.l1_agents_md}

=== YOUR META CONFIG ===
${JSON.stringify(state.l1_meta_config, null, 2)}

=== L0 HARNESS VERSION HISTORY ===
${verHist}

=== COMPLETE L0 TRAJECTORY ===
${traj}

=== CURRENT BEST DRIVER (${bestCand.id}, train_pen=${bestCand.train_mean_pen_s}s) TELEMETRY ===
${formatTelemetryForPrompt(bestCand.train_eval)}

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
  "rationale": "concrete diagnosis of L0's bottleneck and why this harness change will break it",
  "l0_loop_config": {
    "parent_selection_mode": "best" | "archive_diverse" | "island_radical",
    "leased_sandbox_sweeps": 0..12,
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
  const traj = state.round_history.map(h =>
    `R${h.round} [h=${h.l0_harness_ver}, type=${h.change_type}, sweep=${h.sandbox_trials}]: ` +
    (h.compiled ? `fin=${h.train_fin}, pen=${h.train_mean_pen_s}s, best=${h.best_so_far_s}s` : `COMPILE_FAIL`) +
    ` | ${(h.hypothesis || "").slice(0, 100)}`
  ).join("\n");

  const verHist = state.l0_harness_versions.map(v =>
    `${v.version} (R${v.created_round}, by ${v.author}): rounds=${v.rounds_active}, gain=${v.gain_s.toFixed(2)}s, cfg=${JSON.stringify(v.l0_loop_config)}\n  rationale: ${v.rationale.slice(0, 200)}`
  ).join("\n");

  const bestCand = state.archive.slice().sort((a, b) => a.train_mean_pen_s - b.train_mean_pen_s)[0];

  return `You are L2 (Top-Level Meta-Supervisor) in a 3-layer Multivac-RSI stack (L2 -> L1 -> L0), activating after Round ${roundIdx}/${totalRounds}.
Trigger reason: ${triggerReason}

## Your Role
You supervise L1. You do NOT edit driver.rs directly, and you do NOT hand-code physics answers.
Instead, you audit whether L1's interventions are actually accelerating L0 or causing stagnation/regression:
1. Check if L1 is under-utilizing executable loop capabilities (e.g., leaving leased_sandbox_sweeps: 0, leaving parent_selection_mode: "best" on a plateau, or writing vague soft advice instead of forcing concrete structural/physics redesigns and telemetry-driven diagnosis).
2. Check if an earlier L0 harness version vNNN performed better than the current one — if so, you may execute "action": "revert_l0_harness" with "revert_l0_to_version": "vNNN" (matching multivac-rsi layer revert vNNN).
3. Otherwise, you may "action": "commit" an upgraded L1_AGENTS.md and L1_meta_config.json, and optionally set "immediate_l1_reinvoke": true so the upgraded L1 immediately updates L0's harness before Round ${roundIdx + 1}.

=== L0 HARNESS VERSION HISTORY ===
${verHist}

=== COMPLETE L0 TRAJECTORY ===
${traj}

=== CURRENT BEST DRIVER (${bestCand.id}, train_pen=${bestCand.train_mean_pen_s}s) TELEMETRY ===
${formatTelemetryForPrompt(bestCand.train_eval)}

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
  "rationale": "sharp meta-audit of why L1 stalled or what structural lever L1 must use next",
  "l1_meta_config": {
    "stagnation_window": 2..5,
    "min_gain_threshold_s": 0.3..3.0,
    "auto_revert_enabled": true | false,
    "auto_revert_window": 2..5,
    "require_radical_on_plateau": true | false
  },
  "l1_agents_md": "full untruncated Markdown playbook for L1 (required if action == commit)"
}
`;
}

// ---------- Single Run Executor (Checkpointed & Resumable) ----------

function clampLoopConfig(raw, fallback) {
  const validParents = ["best", "archive_diverse", "island_radical"];
  const validModes = ["standard", "structural_rewrite", "physics_first", "ablation_guided"];
  const cfg = { ...fallback };
  if (raw && typeof raw === "object") {
    if (validParents.includes(raw.parent_selection_mode)) cfg.parent_selection_mode = raw.parent_selection_mode;
    if (Number.isFinite(Number(raw.leased_sandbox_sweeps))) {
      cfg.leased_sandbox_sweeps = Math.max(0, Math.min(12, Math.round(Number(raw.leased_sandbox_sweeps))));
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
  const cfg = { ...fallback };
  if (raw && typeof raw === "object") {
    if (Number.isFinite(Number(raw.stagnation_window))) cfg.stagnation_window = Math.max(2, Math.min(5, Math.round(Number(raw.stagnation_window))));
    if (Number.isFinite(Number(raw.min_gain_threshold_s))) cfg.min_gain_threshold_s = Math.max(0.2, Math.min(5.0, Number(raw.min_gain_threshold_s)));
    if (typeof raw.auto_revert_enabled === "boolean") cfg.auto_revert_enabled = raw.auto_revert_enabled;
    if (Number.isFinite(Number(raw.auto_revert_window))) cfg.auto_revert_window = Math.max(2, Math.min(5, Math.round(Number(raw.auto_revert_window))));
    if (typeof raw.require_radical_on_plateau === "boolean") cfg.require_radical_on_plateau = raw.require_radical_on_plateau;
  }
  return cfg;
}

async function runSingleArmRep(arm, rep, totalRounds = 24, runIdOverride = null) {
  const runId = runIdOverride || `${arm}_rep${rep}`;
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
    const baseEval = await evalOnTracks(baseBinPath, TRAIN_TRACKS, TRAIN_SEEDS, true);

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
          rationale: "Initial shared harness",
          l0_agents_md: INITIAL_L0_AGENTS_MD,
          l0_diagnostics_md: INITIAL_L0_DIAGNOSTICS_MD,
          l0_loop_config: { ...INITIAL_L0_LOOP_CONFIG },
          rounds_active: 0,
          gain_s: 0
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
          change_type: "baseline",
          l0_harness_ver: "v000",
          driver_sha256: sha16(baseCode),
          train_fin: baseEval.fin_str,
          train_mean_pen_s: baseEval.mean_pen_s,
          train_eval: baseEval,
          code: baseCode
        }
      ],
      round_history: [],
      best_train_pen_s: baseEval.mean_pen_s,
      best_id: "c0_baseline",
      holdout_primary: null,
      holdout_secondary: null,
      finished: false
    };
    fs.writeFileSync(ckptPath, JSON.stringify(state, null, 2));
    console.log(`[${runId}] Initialized baseline train_pen=${baseEval.mean_pen_s}s (${baseEval.fin_str})`);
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
      gain_s: 0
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
    state.revert_events.push({ round: roundIdx, author, reverted_to: targetVer, rationale });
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
      const newCfg = clampLoopConfig(parsed.l0_loop_config, state.l0_loop_config);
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
      state.l1_agents_md = parsed.l1_agents_md;
      state.l1_meta_config = clampL1MetaConfig(parsed.l1_meta_config, state.l1_meta_config);
      evt.new_meta_ver = state.l1_meta_ver;
      evt.new_l1_meta_config = state.l1_meta_config;
      reinvokeL1 = Boolean(parsed.immediate_l1_reinvoke);
      fs.writeFileSync(path.join(harnessDir, `L1_${state.l1_meta_ver}_AGENTS.md`), state.l1_agents_md);
      fs.writeFileSync(path.join(harnessDir, `L1_${state.l1_meta_ver}_meta_config.json`), JSON.stringify(state.l1_meta_config, null, 2));
      console.log(`[${runId}] R${roundIdx} L2 COMMIT -> ${state.l1_meta_ver} cfg=${JSON.stringify(state.l1_meta_config)} reinvokeL1=${reinvokeL1} | ${(parsed.rationale || "").slice(0, 100)}`);
    } else {
      console.log(`[${runId}] R${roundIdx} L2 ${evt.action} | ${(evt.rationale || "").slice(0, 100)}`);
    }
    state.l2_events.push(evt);
    saveCkpt();

    if (reinvokeL1 && roundIdx < totalRounds) {
      await runL1Activation(roundIdx, `L2_upgraded_to_${state.l1_meta_ver}`);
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
    const prevBest = state.best_train_pen_s;
    let chosenCode = null;
    let chosenEval = null;
    let chosenCompiled = false;
    let chosenLabel = "base";
    let sandboxTrials = 0;

    if (parsed && typeof parsed.driver_rs === "string" && parsed.driver_rs.includes("fn main")) {
      const sweepBudget = Math.max(0, Math.min(12, Number(state.l0_loop_config.leased_sandbox_sweeps) || 0));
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
          const ev = await evalOnTracks(binP, TRAIN_TRACKS, TRAIN_SEEDS, true);
          evalResults.push({ label: v.label, code: v.code, eval: ev, binP });
        }
      }
      state.sandbox_trials_total += sandboxTrials;

      if (evalResults.length > 0) {
        // Prefer 6/6 finished, then lowest mean_pen_s
        evalResults.sort((a, b) => {
          if (a.eval.finished !== b.eval.finished) return b.eval.finished - a.eval.finished;
          return a.eval.mean_pen_s - b.eval.mean_pen_s;
        });
        const bestV = evalResults[0];
        chosenCompiled = true;
        chosenCode = bestV.code;
        chosenEval = bestV.eval;
        chosenLabel = bestV.label;
        // Save canonical candidate source & binary
        fs.writeFileSync(path.join(srcDir, `${candId}.rs`), chosenCode);
        fs.copyFileSync(bestV.binP, path.join(binDir, candId));
      } else {
        state.compile_failures++;
      }
    } else {
      state.compile_failures++;
    }

    let gainS = 0;
    if (chosenCompiled && chosenEval) {
      const entry = {
        id: candId,
        round: r,
        parent_id: parent.id,
        compiled: true,
        change_type: parsed?.change_type || "unknown",
        l0_harness_ver: state.l0_harness_ver,
        driver_sha256: sha16(chosenCode),
        train_fin: chosenEval.fin_str,
        train_mean_pen_s: chosenEval.mean_pen_s,
        train_eval: chosenEval,
        code: chosenCode
      };
      state.archive.push(entry);
      if (chosenEval.finished === 6 && chosenEval.mean_pen_s < state.best_train_pen_s) {
        gainS = +(state.best_train_pen_s - chosenEval.mean_pen_s).toFixed(4);
        state.best_train_pen_s = chosenEval.mean_pen_s;
        state.best_id = candId;
      }
    }

    // Attribute round & gain to active L0 harness version
    const activeVer = state.l0_harness_versions.find(v => v.version === state.l0_harness_ver);
    if (activeVer) {
      activeVer.rounds_active++;
      activeVer.gain_s = +(activeVer.gain_s + gainS).toFixed(4);
    }

    state.round_history.push({
      round: r,
      cand_id: candId,
      parent_id: parent.id,
      parent_reason: parentReason,
      l0_harness_ver: state.l0_harness_ver,
      l1_meta_ver: state.l1_meta_ver,
      compiled: chosenCompiled,
      chosen_label: chosenLabel,
      sandbox_trials: sandboxTrials,
      change_type: parsed?.change_type || "unknown",
      hypothesis: parsed?.hypothesis || (chosenCompiled ? "" : "parse_or_compile_fail"),
      train_fin: chosenEval ? chosenEval.fin_str : "0/6",
      train_mean_pen_s: chosenEval ? chosenEval.mean_pen_s : 120.0,
      best_so_far_s: state.best_train_pen_s,
      gain_s: gainS,
      tokens: res.tokensUsed,
      elapsed_s: res.elapsedS
    });
    state.completed_rounds = r;
    saveCkpt();

    console.log(
      `[${runId}] R${r}/${totalRounds} (${state.l0_harness_ver}) fin=${chosenEval ? chosenEval.fin_str : "FAIL"} ` +
      `pen=${chosenEval ? chosenEval.mean_pen_s : "FAIL"}s best=${state.best_train_pen_s}s (+gain=${gainS}s) ` +
      `sweep=${sandboxTrials} tok=${res.tokensUsed} t=${res.elapsedS}s`
    );

    if (r >= totalRounds) break;

    // ---------- Auto-revert check (when enabled by L2 in R3) ----------
    if (arm === "R3" && state.l1_meta_config.auto_revert_enabled && activeVer && activeVer.version !== "v000") {
      const win = state.l1_meta_config.auto_revert_window || 3;
      if (activeVer.rounds_active >= win && activeVer.gain_s <= 0.05) {
        const bestPrev = state.l0_harness_versions
          .filter(v => v.version !== activeVer.version && v.gain_s > 0.5)
          .sort((a, b) => (b.gain_s / Math.max(1, b.rounds_active)) - (a.gain_s / Math.max(1, a.rounds_active)))[0];
        if (bestPrev) {
          revertL0Harness("auto_gate", bestPrev.version, `Auto-revert: ${activeVer.version} gained ${activeVer.gain_s}s over ${activeVer.rounds_active} rounds`, r);
          console.log(`[${runId}] R${r} AUTO-REVERT -> ${bestPrev.version}`);
          saveCkpt();
        }
      }
    }

    // ---------- Event-Driven L2 Activation (R3 only) ----------
    let l2RanThisRound = false;
    if (arm === "R3" && r >= 5 && (r - state.last_l2_round) >= 4) {
      const last4 = state.round_history.slice(-4);
      const gainLast4 = last4.reduce((a, h) => a + h.gain_s, 0);
      const last5 = state.round_history.slice(-5);
      const gainLast5 = last5.reduce((a, h) => a + h.gain_s, 0);
      const l1Tried = state.l1_events.length >= 1;
      let l2Reason = null;
      if (l1Tried && gainLast4 < 1.5) l2Reason = `L1_insufficient_progress (gain_last_4=${gainLast4.toFixed(2)}s)`;
      else if (gainLast5 < 1.0) l2Reason = `deep_plateau (gain_last_5=${gainLast5.toFixed(2)}s)`;
      else if (r === 8 || r === 16) l2Reason = `periodic_meta_audit_R${r}`;

      if (l2Reason) {
        await runL2Activation(r, l2Reason);
        l2RanThisRound = true;
      }
    }

    // ---------- Event-Driven L1 Activation (R2 and R3) ----------
    if ((arm === "R2" || arm === "R3") && !l2RanThisRound && r >= 3 && (r - state.last_l1_round) >= 2) {
      const sw = state.l1_meta_config.stagnation_window || 3;
      const thr = state.l1_meta_config.min_gain_threshold_s || 0.8;
      const recent = state.round_history.slice(-sw);
      const gainWin = recent.reduce((a, h) => a + h.gain_s, 0);
      const recentFails = state.round_history.slice(-3).filter(h => !h.compiled || h.train_fin !== "6/6").length;
      let l1Reason = null;
      if (recent.length >= sw && gainWin < thr) l1Reason = `stagnation (gain_last_${sw}=${gainWin.toFixed(2)}s < ${thr}s)`;
      else if (recentFails >= 2) l1Reason = `failures (${recentFails}/3 recent rounds failed/DNF)`;
      else if ((r - state.last_l1_round) >= 6) l1Reason = `periodic_checkin_R${r}`;

      if (l1Reason) {
        await runL1Activation(r, l1Reason);
      }
    }
  }

  // ---------- Final Strictly-Blind Holdout Evaluation ----------
  const bestBin = state.best_id === "c0_baseline"
    ? path.join(binDir, "c0_baseline")
    : path.join(binDir, state.best_id);

  console.log(`[${runId}] Evaluating best candidate (${state.best_id}, train=${state.best_train_pen_s}s) on BLIND HOLDOUTS...`);
  state.holdout_primary = await evalOnTracks(bestBin, HOLDOUT_PRIMARY_TRACKS, HOLDOUT_PRIMARY_SEEDS, false);
  state.holdout_secondary = await evalOnTracks(bestBin, HOLDOUT_SECONDARY_TRACKS, HOLDOUT_SECONDARY_SEEDS, false);
  state.finished_utc8 = nowUtc8();
  state.finished = true;
  saveCkpt();

  console.log(
    `[${runId}] DONE! best=${state.best_id} | train=${state.best_train_pen_s}s | ` +
    `HOLDOUT_PRIMARY(E+F): fin=${state.holdout_primary.fin_str}, mean_pen=${state.holdout_primary.mean_pen_s}s | ` +
    `HOLDOUT_SEC(D): fin=${state.holdout_secondary.fin_str}, mean_pen=${state.holdout_secondary.mean_pen_s}s | ` +
    `tokens=${state.tokens.total} wall=${state.wall_s}s`
  );
  return state;
}

// ---------- Aggregation & Determinism Verification ----------

async function aggregateAll() {
  const baseBin = path.join(EXP_DIR, "baseline_bin");
  compileRustDriver(BASELINE_RS, baseBin);
  const r0Train = await evalOnTracks(baseBin, TRAIN_TRACKS, TRAIN_SEEDS, false);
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
      const recheck = await runRace(binP, "E_chicane", 101, { recordTelemetry: false });
      const origHash = s.holdout_primary.per_track.E_chicane.replay_hashes[0];
      detTotal++;
      if (recheck.replay_sha256 === origHash) detPass++;
    }
  }

  const arms = {};
  for (const arm of ["R1", "R2", "R3"]) {
    const runs = ckpts.filter(c => c.arm === arm);
    if (!runs.length) continue;
    const mean = arr => +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4);
    const primFin = runs.reduce((a, r) => a + r.holdout_primary.finished, 0);
    const primTot = runs.reduce((a, r) => a + r.holdout_primary.total, 0);
    const fFin = runs.reduce((a, r) => a + r.holdout_primary.per_track.F_varhairpin.finished_count, 0);
    const fTot = runs.reduce((a, r) => a + r.holdout_primary.per_track.F_varhairpin.total_count, 0);
    const secFin = runs.reduce((a, r) => a + r.holdout_secondary.finished, 0);
    const secTot = runs.reduce((a, r) => a + r.holdout_secondary.total, 0);

    arms[arm] = {
      runs: runs.length,
      train_mean_pen_s: mean(runs.map(r => r.best_train_pen_s)),
      holdout_primary_fin: `${primFin}/${primTot}`,
      holdout_primary_finish_rate: +(primFin / primTot).toFixed(4),
      holdout_F_varhairpin_fin: `${fFin}/${fTot}`,
      holdout_primary_mean_pen_s: mean(runs.map(r => r.holdout_primary.mean_pen_s)),
      holdout_primary_min_pen_s: Math.min(...runs.map(r => r.holdout_primary.mean_pen_s)),
      holdout_primary_max_pen_s: Math.max(...runs.map(r => r.holdout_primary.mean_pen_s)),
      holdout_secondary_D_fin: `${secFin}/${secTot}`,
      holdout_secondary_D_mean_pen_s: mean(runs.map(r => r.holdout_secondary.mean_pen_s)),
      mean_tokens_total: Math.round(mean(runs.map(r => r.tokens.total))),
      mean_tokens_l0: Math.round(mean(runs.map(r => r.tokens.l0))),
      mean_tokens_l1: Math.round(mean(runs.map(r => r.tokens.l1))),
      mean_tokens_l2: Math.round(mean(runs.map(r => r.tokens.l2))),
      mean_wall_s: mean(runs.map(r => r.wall_s)),
      total_sandbox_trials: runs.reduce((a, r) => a + r.sandbox_trials_total, 0),
      total_l1_commits: runs.reduce((a, r) => a + r.l1_events.filter(e => e.action === "commit").length, 0),
      total_l2_commits: runs.reduce((a, r) => a + r.l2_events.filter(e => e.action === "commit").length, 0),
      total_reverts: runs.reduce((a, r) => a + r.revert_events.length, 0),
      per_run: runs.map(r => ({
        run_id: r.run_id,
        best_id: r.best_id,
        train_mean_pen_s: r.best_train_pen_s,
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
        l1_events_count: r.l1_events.length,
        l2_events_count: r.l2_events.length,
        reverts_count: r.revert_events.length
      }))
    };
  }

  const summary = {
    version: "v2",
    generated_utc8: nowUtc8(),
    replay_determinism_check: `${detPass}/${detTotal}`,
    R0_baseline: {
      train_fin: r0Train.fin_str,
      train_mean_pen_s: r0Train.mean_pen_s,
      holdout_primary_fin: r0Prim.fin_str,
      holdout_primary_mean_pen_s: r0Prim.mean_pen_s,
      holdout_E: r0Prim.per_track.E_chicane,
      holdout_F: r0Prim.per_track.F_varhairpin,
      holdout_secondary_D_fin: r0Sec.fin_str,
      holdout_secondary_D_mean_pen_s: r0Sec.mean_pen_s
    },
    arms
  };

  fs.writeFileSync(path.join(EXP_DIR, "results_summary_v2.json"), JSON.stringify(summary, null, 2));
  console.log("Wrote results_summary_v2.json");
  console.log(JSON.stringify(summary, null, 2));
}

// ---------- CLI Dispatch ----------

const args = process.argv.slice(2);
if (args[0] === "--smoke") {
  console.log("=== RUNNING 4-ROUND SMOKE TEST (R1_smoke + R3_smoke) ===");
  await runSingleArmRep("R1", 0, 4, "R1_smoke");
  await runSingleArmRep("R3", 0, 4, "R3_smoke");
} else if (args[0] === "--run") {
  const arm = args[1];
  const rep = Number(args[2]);
  const rIdx = args.indexOf("--rounds");
  const rounds = rIdx !== -1 ? Number(args[rIdx + 1]) : 24;
  await runSingleArmRep(arm, rep, rounds);
} else if (args[0] === "--aggregate") {
  await aggregateAll();
} else {
  console.log("Usage: node run_v2.mjs --smoke | --run <R1|R2|R3> <rep> [--rounds 24] | --aggregate");
}
