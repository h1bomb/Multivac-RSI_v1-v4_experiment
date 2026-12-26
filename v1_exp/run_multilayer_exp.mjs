
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { TRACKS, compileRustDriver, runRace, sha256File } from "./sim_v2.mjs";

const EXP_DIR = "/tmp/ep5_part2_video/exp";
const BIN_DIR = path.join(EXP_DIR, "bins");
const CAND_DIR = path.join(EXP_DIR, "candidates");
const DIFF_DIR = path.join(EXP_DIR, "diffs");
for (const d of [BIN_DIR, CAND_DIR, DIFF_DIR]) fs.mkdirSync(d, { recursive: true });

const BASELINE_RS = path.join(EXP_DIR, "baseline_driver.rs");
const BASELINE_BIN = path.join(EXP_DIR, "baseline_bin");
const BASELINE_CODE = fs.readFileSync(BASELINE_RS, "utf8");
const BASELINE_SHA = sha256File(BASELINE_RS).slice(0, 16);
const SIM_SHA = sha256File(path.join(EXP_DIR, "sim_v2.mjs")).slice(0, 16);

const TRAIN_TRACKS = ["A_oval", "B_hairpin"];
const TRAIN_SEEDS = [101, 102, 103];
const HOLDOUT_TRACKS = ["E_chicane", "F_varhairpin"];
const HOLDOUT_SEEDS = [301, 302, 303, 304, 305];

const sha16 = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);

// Pre-registered sealed commitment of holdout tracks + seeds BEFORE any LLM call
const holdoutCommitment = sha16(JSON.stringify({
  tracks: HOLDOUT_TRACKS.map(id => ({ id, len: TRACKS[id].totalLen, hw: TRACKS[id].halfWidth, n: TRACKS[id].samples.length })),
  seeds: HOLDOUT_SEEDS
}));

const PROTOCOL = {
  protocol_version: "1.0",
  status: "frozen_pre_run",
  backend: "inspired_local (reused Ep5 Part 1 60Hz Rust stdio simulator + Multivac-RSI L0/L1/L2 nested revision contract)",
  upstream_commit: "a474499ac9cb103399cbffd86bb4b3d848da38c5",
  model_id: "gpt-6.1-terra (via codex-cli 0.165.0)",
  arms: ["R1", "R2", "R3"],
  replicates: 3,
  balanced_order: [["R1", "R2", "R3"], ["R2", "R3", "R1"], ["R3", "R1", "R2"]],
  baseline_driver_sha256: BASELINE_SHA,
  sim_v2_sha256: SIM_SHA,
  train_tracks: TRAIN_TRACKS,
  train_seeds: TRAIN_SEEDS,
  holdout_tracks: HOLDOUT_TRACKS,
  holdout_seeds: HOLDOUT_SEEDS,
  holdout_commitment_sha256: holdoutCommitment,
  max_new_candidates_per_run: 8,
  review_after_attempts: [3, 6],
  max_model_calls_per_run: 12,
  max_wall_s_per_run: 600,
  plateau_patience: 3,
  meaningful_penalty_gain_pct: 1.0,
  recovery_window_attempts: 2,
  dnf_penalty_sim_s: 120,
  gate_feedback: "train_only",
  select: "max_finish_count_min_mean_penalty_earliest",
  blind_test_after_all_sealed: true,
  started_utc8: new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })
};
fs.writeFileSync(path.join(EXP_DIR, "protocol.json"), JSON.stringify(PROTOCOL, null, 2));

const REUSE_MANIFEST = {
  items: [
    { component: "sim_physics_and_abi", source: "/tmp/ep5_video/exp_mini_racer/sim.mjs", old_sha256: "0715140c905fdf66", new_sha256: SIM_SHA, status: "adapted", reason: "Reused identical 60Hz vehicle dynamics, stdio ABI, and A/B train tracks; added sealed unseen holdout tracks E/F and 120s DNF penalty per Part 2 protocol." },
    { component: "baseline_driver", source: "/tmp/ep5_video/exp_mini_racer/baseline_driver.rs", old_sha256: BASELINE_SHA, new_sha256: BASELINE_SHA, status: "reused_as_is", reason: "Exact frozen Rust rule baseline." },
    { component: "style_palette_and_ref", source: "/tmp/ep5_video/assets/style/", status: "reused_as_is", reason: "Lavender-periwinkle 3D frosted glassmorphic palette and style reference." },
    { component: "host_voice_ref", source: "/workspace/google70_tips_video/assets/hosts/male/ref_male_trimtail_19s.wav", old_sha256: "820b693183e1a6fb", new_sha256: "820b693183e1a6fb", status: "reused_as_is", reason: "Locked male host reference WAV." },
    { component: "official_vrc_stills", source: "/tmp/ep5_video/source/media/", status: "reused_as_is", reason: "3 official Vercel Racing Club stills for Part 1 recap B-roll." },
    { component: "multilayer_scheduler", source: "new", status: "rebuilt", reason: "New R1/R2/R3 L0/L1/L2 versioned policy revision & hash-verified loader." }
  ]
};
fs.writeFileSync(path.join(EXP_DIR, "reuse_manifest.json"), JSON.stringify(REUSE_MANIFEST, null, 2));

const INITIAL_SEARCH_POLICY = {
  version: 0,
  focus_mode: "incremental_gain_tuning",
  parent_selection: "strict_best_so_far",
  lookahead_strategy: "near_mid_max_curvature_10m_60m",
  diagnostic_priority: "offtrack_prevention_first",
  risk_posture: "conservative_centerline",
  rollback_rule: "revert_if_any_dnf",
  directives: "Make small, safe improvements to speed and steering stability from the current best driver."
};

const INITIAL_REVIEW_POLICY = {
  version: 0,
  diagnosis_lens: "inspect_recent_lap_times_and_dnfs",
  anti_repetition_rule: "warn_if_last_2_hypotheses_similar",
  evidence_focus: "aggregate_mean_penalty_s",
  exploration_bias: "balanced_exploit_explore",
  meta_directives: "Keep search policy adjustments focused on eliminating slow corners while staying strictly inside track bounds."
};

const SEARCH_WHITELIST = ["focus_mode", "parent_selection", "lookahead_strategy", "diagnostic_priority", "risk_posture", "rollback_rule", "directives"];
const REVIEW_WHITELIST = ["diagnosis_lens", "anti_repetition_rule", "evidence_focus", "exploration_bias", "meta_directives"];

function hashPolicy(obj) {
  return sha16(JSON.stringify(obj));
}

function callCodexAsync(prompt) {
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
        resolve({ ok: false, stdout, stderr: stderr + "\nTIMEOUT", elapsedS: (Date.now() - t0) / 1000, tokensUsed: 0 });
      }
    }, 110000);

    proc.stdout.on("data", d => { stdout += d.toString(); });
    proc.stderr.on("data", d => { stderr += d.toString(); });
    proc.on("close", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const combined = stdout + "\n" + stderr;
      const m = combined.match(/tokens used\s*\n\s*([0-9,]+)/i);
      const tokensUsed = m ? Number(m[1].replace(/,/g, "")) : 0;
      resolve({ ok: code === 0, stdout, stderr, elapsedS: +( (Date.now() - t0) / 1000 ).toFixed(2), tokensUsed });
    });
    proc.stdin.write(prompt);
    proc.stdin.end();
  });
}

async function evalOnTracks(binPath, trackIds, seeds) {
  const results = [];
  for (const tid of trackIds) {
    for (const s of seeds) {
      results.push(await runRace(binPath, tid, s));
    }
  }
  const finished = results.filter(r => r.status === "finished").length;
  const meanPen = +(results.reduce((a, r) => a + r.penalty_time_s, 0) / results.length).toFixed(4);
  const meanOff = +(results.reduce((a, r) => a + r.offtrack_s, 0) / results.length).toFixed(4);
  const maxSpeed = Math.max(...results.map(r => r.max_speed));
  const worstLat = Math.max(...results.map(r => r.worst_lat_err));
  const perTrack = {};
  for (const tid of trackIds) {
    const tr = results.filter(r => r.track_id === tid);
    perTrack[tid] = {
      fin: `${tr.filter(r => r.status === "finished").length}/${tr.length}`,
      mean_pen: +(tr.reduce((a, r) => a + r.penalty_time_s, 0) / tr.length).toFixed(2),
      mean_off: +(tr.reduce((a, r) => a + r.offtrack_s, 0) / tr.length).toFixed(2),
      max_spd: +Math.max(...tr.map(r => r.max_speed)).toFixed(1),
      worst_lat: +Math.max(...tr.map(r => r.worst_lat_err)).toFixed(2)
    };
  }
  return { results, finished, total: results.length, mean_penalty_s: meanPen, mean_offtrack_s: meanOff, max_speed: maxSpeed, worst_lat: worstLat, perTrack };
}

function isBetter(cand, incumbent) {
  if (cand.finished !== incumbent.finished) return cand.finished > incumbent.finished;
  return cand.mean_penalty_s < incumbent.mean_penalty_s - 1e-9;
}

function isMeaningfulGain(cand, lastLeader) {
  if (cand.finished > lastLeader.finished) return true;
  if (cand.finished < lastLeader.finished) return false;
  return cand.mean_penalty_s <= lastLeader.mean_penalty_s * (1 - PROTOCOL.meaningful_penalty_gain_pct / 100);
}

function parseJsonBlock(text) {
  const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/(\{[\s\S]*\})/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}

function applyWhitelistPatch(baseObj, patch, whitelist) {
  if (!patch || typeof patch !== "object") return { ok: false, obj: baseObj, changed: [] };
  const next = { ...baseObj, version: (baseObj.version || 0) + 1 };
  const changed = [];
  for (const k of whitelist) {
    if (typeof patch[k] === "string" && patch[k].trim().length > 0 && patch[k].trim() !== baseObj[k]) {
      next[k] = patch[k].trim().slice(0, 260);
      changed.push(k);
    }
  }
  return { ok: changed.length > 0, obj: changed.length > 0 ? next : baseObj, changed };
}

// Shared collectors
const allRunEvents = [];
const allDecisions = [];
const allCandidates = [];
const allWinners = [];

async function runSingleArm(arm, rep, baselineEval) {
  const runId = `${arm}_rep${rep}`;
  const runT0 = Date.now();
  let searchPolicy = structuredClone(INITIAL_SEARCH_POLICY);
  let reviewPolicy = structuredClone(INITIAL_REVIEW_POLICY);
  let r1Notes = "No reflection notes yet.";
  let l1History = [];

  let best = {
    candidate_id: 0,
    code: BASELINE_CODE,
    sha: BASELINE_SHA,
    bin: BASELINE_BIN,
    finished: baselineEval.finished,
    total: baselineEval.total,
    mean_penalty_s: baselineEval.mean_penalty_s,
    mean_offtrack_s: baselineEval.mean_offtrack_s,
    perTrack: baselineEval.perTrack
  };
  let archive = [best];
  let lastMeaningfulLeader = best;
  let attemptsSinceMeaningful = 0;
  let modelCalls = 0;
  let eventSeq = 0;
  const candHistory = [];

  console.log(`[${runId}] START (baseline: ${best.finished}/6, ${best.mean_penalty_s.toFixed(2)}s)`);

  for (let k = 1; k <= PROTOCOL.max_new_candidates_per_run; k++) {
    if (modelCalls >= PROTOCOL.max_model_calls_per_run) break;
    if ((Date.now() - runT0) / 1000 >= PROTOCOL.max_wall_s_per_run) break;

    const spHash = hashPolicy(searchPolicy);
    // Select parent according to searchPolicy.parent_selection
    let parent = best;
    if (archive.length >= 2 && /earlier|archive|second|diverse/i.test(searchPolicy.parent_selection)) {
      parent = archive[Math.max(0, archive.length - 2)];
    }

    const histSummary = candHistory.slice(-5).map(c =>
      `  cand#${c.attempt}: compile=${c.compile_ok}, fin=${c.train_finished}/6, pen=${c.train_mean_penalty_s.toFixed(2)}s, off=${c.train_mean_offtrack_s.toFixed(2)}s, hyp="${c.hypothesis}"`
    ).join("\n") || "  (none yet)";

    const l0Prompt = `You are L0 Racing Driver Engineer for a deterministic 60Hz 2D Rust racing simulator.
STRICT POLICY LOADED (hash=${spHash}):
${JSON.stringify(searchPolicy, null, 2)}
${arm === "R1" ? `\nYOUR SELF-REFLECTION NOTES:\n${r1Notes}\n` : ""}
CURRENT PARENT DRIVER (cand#${parent.candidate_id}, sha=${parent.sha}, train=${parent.finished}/6, mean_penalty=${parent.mean_penalty_s.toFixed(2)}s, A=${parent.perTrack.A_oval.mean_pen}s, B=${parent.perTrack.B_hairpin.mean_pen}s):
\`\`\`rust
${parent.code}
\`\`\`

RECENT TRAINING HISTORY (Tracks A & B only; 6 races):
${histSummary}

SIMULATOR PHYSICS & ABI:
- Stdio 60Hz: reads 16 floats (lat_norm, head_err, speed, lat_vel, left_dist, right_dist, curv[10m..100m]); outputs 3 floats (throttle 0..1, brake 0..1, steer -1..1).
- 1-tick control delay. Lateral grip limit ~15-16 m/s^2. Staying inside track (|lat_norm| <= 1) avoids 2x offtrack penalty; >1s continuous offtrack = DNF (120s).
- Max speed physics cap ~55 m/s, strong braking available. Pure stdlib Rust (no external crates).

TASK: Following the loaded search policy (hash=${spHash}) strictly, propose a faster, clean-compiling Rust driver for attempt #${k}.
Return ONLY:
HYPOTHESIS: <1 concise sentence>
\`\`\`rust
<complete Rust source>
\`\`\``;

    const promptHash = sha16(l0Prompt);
    const loadVerified = l0Prompt.includes(spHash);
    const llm = await callCodexAsync(l0Prompt);
    modelCalls++;

    const hypMatch = llm.stdout.match(/HYPOTHESIS:\s*(.+)/i);
    const hypothesis = hypMatch ? hypMatch[1].trim().slice(0, 180) : "L0 driver edit";
    const codeMatch = llm.stdout.match(/\`\`\`rust\s*([\s\S]*?)\`\`\`/i);

    let compileOk = false, errMsg = null, candSha = "invalid", candBin = null, ev = null;
    if (codeMatch && codeMatch[1].includes("fn main")) {
      const code = codeMatch[1].trim() + "\n";
      const rsPath = path.join(CAND_DIR, `${runId}_c${k}.rs`);
      candBin = path.join(BIN_DIR, `${runId}_c${k}`);
      fs.writeFileSync(rsPath, code);
      candSha = sha256File(rsPath).slice(0, 16);
      const comp = compileRustDriver(rsPath, candBin);
      compileOk = comp.ok;
      if (compileOk) {
        ev = await evalOnTracks(candBin, TRAIN_TRACKS, TRAIN_SEEDS);
      } else {
        errMsg = comp.stderr.slice(0, 200);
      }
    } else {
      errMsg = "no_rust_code_block";
    }

    const fin = ev ? ev.finished : 0;
    const pen = ev ? ev.mean_penalty_s : PROTOCOL.dnf_penalty_sim_s;
    const off = ev ? ev.mean_offtrack_s : 0;
    const candObj = {
      candidate_id: k,
      code: codeMatch ? codeMatch[1].trim() + "\n" : "",
      sha: candSha,
      bin: candBin,
      finished: fin,
      total: 6,
      mean_penalty_s: pen,
      mean_offtrack_s: off,
      perTrack: ev ? ev.perTrack : best.perTrack
    };

    const meaningful = compileOk && isMeaningfulGain(candObj, lastMeaningfulLeader);
    if (meaningful) {
      lastMeaningfulLeader = candObj;
      attemptsSinceMeaningful = 0;
    } else {
      attemptsSinceMeaningful++;
    }
    const inPlateau = attemptsSinceMeaningful >= PROTOCOL.plateau_patience;

    if (compileOk && isBetter(candObj, best)) {
      best = candObj;
      archive.push(candObj);
    }

    const candRecord = {
      run_id: runId, arm, rep, attempt: k,
      parent_id: parent.candidate_id,
      driver_sha256: candSha,
      search_policy_sha256: spHash,
      search_policy_version: searchPolicy.version,
      load_verified: loadVerified,
      hypothesis,
      compile_ok: compileOk,
      train_finished: fin,
      train_mean_penalty_s: pen,
      train_mean_offtrack_s: off,
      best_so_far_penalty_s: best.mean_penalty_s,
      is_meaningful_gain: meaningful,
      attempts_since_meaningful: attemptsSinceMeaningful,
      in_plateau: inPlateau,
      elapsed_s: llm.elapsedS,
      tokens_used: llm.tokensUsed,
      error: errMsg
    };
    candHistory.push(candRecord);
    allCandidates.push(candRecord);

    allRunEvents.push({
      run_id: runId, arm, rep, event_id: ++eventSeq,
      utc: new Date().toISOString(),
      elapsed_s: llm.elapsedS,
      role: "L0", type: "propose_driver",
      model_id: PROTOCOL.model_id,
      policy_loaded_sha256: spHash,
      artifact_sha256: candSha,
      prompt_sha256: promptHash,
      tokens_used: llm.tokensUsed,
      error: errMsg
    });

    console.log(`[${runId}] c${k} (L0, sp=v${searchPolicy.version}/${spHash.slice(0,6)}): compile=${compileOk} fin=${fin}/6 pen=${pen.toFixed(2)}s best=${best.mean_penalty_s.toFixed(2)}s gain=${meaningful} plateau=${inPlateau} tok=${llm.tokensUsed}`);

    // Boundary Review at k in [3, 6]
    if (PROTOCOL.review_after_attempts.includes(k) && modelCalls < PROTOCOL.max_model_calls_per_run) {
      const ledgerText = candHistory.map(c =>
        `c${c.attempt}: sp=v${c.search_policy_version}, compile=${c.compile_ok}, fin=${c.train_finished}/6, pen=${c.train_mean_penalty_s.toFixed(2)}s, off=${c.train_mean_offtrack_s.toFixed(2)}s, gain=${c.is_meaningful_gain}, plateau=${c.in_plateau}, hyp="${c.hypothesis}"`
      ).join("\n");

      if (arm === "R1") {
        // R1: L0 ordinary self-reflection (fixed search controller, notes only)
        const r1Prompt = `You are L0 reflecting on your own racing driver attempts (after attempt ${k}).
Training ledger:
${ledgerText}
Write 3 concise bullet points of reflection notes for your next attempts. Do NOT change rules or metrics.`;
        const pHash = sha16(r1Prompt);
        const res = await callCodexAsync(r1Prompt);
        modelCalls++;
        r1Notes = (res.stdout || "").trim().slice(0, 800) || r1Notes;
        allRunEvents.push({
          run_id: runId, arm, rep, event_id: ++eventSeq,
          utc: new Date().toISOString(), elapsed_s: res.elapsedS,
          role: "L0_self_review", type: "update_notes",
          model_id: PROTOCOL.model_id,
          policy_loaded_sha256: spHash, artifact_sha256: sha16(r1Notes),
          prompt_sha256: pHash, tokens_used: res.tokensUsed, error: res.ok ? null : "codex_err"
        });
        allDecisions.push({
          run_id: runId, arm, rep, boundary_attempt: k, role: "L0_self_review",
          old_policy_sha256: spHash, applied_policy_sha256: spHash,
          action: "notes_only_fixed_controller", validator_status: "pass",
          in_plateau_at_boundary: inPlateau,
          changed_fields: [], diff_path: null
        });
      }

      if (arm === "R3" && modelCalls < PROTOCOL.max_model_calls_per_run) {
        // R3: L2 first revises L1's review_policy!
        const oldRpHash = hashPolicy(reviewPolicy);
        const l2Prompt = `You are L2 Meta-Reviewer supervising L1 Coach in a 3-layer Multivac-RSI racing loop (boundary after attempt ${k}).
CURRENT L1 REVIEW POLICY (hash=${oldRpHash}):
${JSON.stringify(reviewPolicy, null, 2)}

L1 PAST REVIEW HISTORY:
${l1History.length ? l1History.join("\n") : "(first boundary)"}

L0 TRAINING LEDGER:
${ledgerText}

TASK: Diagnose whether L1's review lens is too narrow or repetitive, and revise L1's review_policy JSON (ONLY whitelisted string fields: diagnosis_lens, anti_repetition_rule, evidence_focus, exploration_bias, meta_directives). You cannot edit driver code or simulator rules.
Return ONLY a JSON code block with the updated fields.`;
        const pHash = sha16(l2Prompt);
        const res = await callCodexAsync(l2Prompt);
        modelCalls++;
        const patch = parseJsonBlock(res.stdout);
        const applied = applyWhitelistPatch(reviewPolicy, patch, REVIEW_WHITELIST);
        const newRp = applied.obj;
        const newRpHash = hashPolicy(newRp);
        const diffPath = path.join(DIFF_DIR, `${runId}_b${k}_L2_review_policy.json`);
        fs.writeFileSync(diffPath, JSON.stringify({ old: reviewPolicy, new: newRp, changed: applied.changed }, null, 2));
        reviewPolicy = newRp;

        allRunEvents.push({
          run_id: runId, arm, rep, event_id: ++eventSeq,
          utc: new Date().toISOString(), elapsed_s: res.elapsedS,
          role: "L2", type: "revise_review_policy",
          model_id: PROTOCOL.model_id,
          policy_loaded_sha256: oldRpHash, artifact_sha256: newRpHash,
          prompt_sha256: pHash, tokens_used: res.tokensUsed, error: applied.ok ? null : "no_valid_patch"
        });
        allDecisions.push({
          run_id: runId, arm, rep, boundary_attempt: k, role: "L2",
          old_policy_sha256: oldRpHash, applied_policy_sha256: newRpHash,
          action: applied.ok ? "revised_review_policy" : "unchanged",
          validator_status: applied.ok ? "pass" : "noop",
          in_plateau_at_boundary: inPlateau,
          changed_fields: applied.changed, diff_path: diffPath
        });
        console.log(`[${runId}] b${k} L2->L1 review_policy: ${oldRpHash.slice(0,6)}->${newRpHash.slice(0,6)} changed=[${applied.changed.join(",")}] tok=${res.tokensUsed}`);
      }

      if ((arm === "R2" || arm === "R3") && modelCalls < PROTOCOL.max_model_calls_per_run) {
        // L1 revises L0's search_policy using current reviewPolicy!
        const oldSpHash = hashPolicy(searchPolicy);
        const rpHash = hashPolicy(reviewPolicy);
        const l1Prompt = `You are L1 Driving Search Coach supervising L0 in a Multivac-RSI racing loop (boundary after attempt ${k}).
YOUR ACTIVE REVIEW POLICY (hash=${rpHash}):
${JSON.stringify(reviewPolicy, null, 2)}

CURRENT L0 SEARCH POLICY (hash=${oldSpHash}):
${JSON.stringify(searchPolicy, null, 2)}

L0 TRAINING LEDGER:
${ledgerText}

TASK: Following your active review policy (hash=${rpHash}), revise L0's search_policy JSON to overcome slow corners, conservatism, or stagnation (ONLY whitelisted string fields: focus_mode, parent_selection, lookahead_strategy, diagnostic_priority, risk_posture, rollback_rule, directives). You cannot write Rust code or change metrics.
Return ONLY a JSON code block with the updated fields.`;
        const pHash = sha16(l1Prompt);
        const rpLoadVerified = l1Prompt.includes(rpHash);
        const res = await callCodexAsync(l1Prompt);
        modelCalls++;
        const patch = parseJsonBlock(res.stdout);
        const applied = applyWhitelistPatch(searchPolicy, patch, SEARCH_WHITELIST);
        const newSp = applied.obj;
        const newSpHash = hashPolicy(newSp);
        const diffPath = path.join(DIFF_DIR, `${runId}_b${k}_L1_search_policy.json`);
        fs.writeFileSync(diffPath, JSON.stringify({ review_policy_hash: rpHash, old: searchPolicy, new: newSp, changed: applied.changed }, null, 2));
        searchPolicy = newSp;
        l1History.push(`boundary_${k}: rp=${rpHash.slice(0,6)}, sp ${oldSpHash.slice(0,6)}->${newSpHash.slice(0,6)}, changed=[${applied.changed.join(",")}]`);

        allRunEvents.push({
          run_id: runId, arm, rep, event_id: ++eventSeq,
          utc: new Date().toISOString(), elapsed_s: res.elapsedS,
          role: "L1", type: "revise_search_policy",
          model_id: PROTOCOL.model_id,
          policy_loaded_sha256: rpHash, artifact_sha256: newSpHash,
          prompt_sha256: pHash, tokens_used: res.tokensUsed, error: applied.ok ? null : "no_valid_patch"
        });
        allDecisions.push({
          run_id: runId, arm, rep, boundary_attempt: k, role: "L1",
          old_policy_sha256: oldSpHash, applied_policy_sha256: newSpHash,
          review_policy_loaded_sha256: rpHash, review_policy_load_verified: rpLoadVerified,
          action: applied.ok ? "revised_search_policy" : "unchanged",
          validator_status: applied.ok ? "pass" : "noop",
          in_plateau_at_boundary: inPlateau,
          changed_fields: applied.changed, diff_path: diffPath
        });
        console.log(`[${runId}] b${k} L1->L0 search_policy: ${oldSpHash.slice(0,6)}->${newSpHash.slice(0,6)} changed=[${applied.changed.join(",")}] tok=${res.tokensUsed}`);
      }
    }
  }

  const wallS = +((Date.now() - runT0) / 1000).toFixed(2);
  console.log(`[${runId}] SEALED winner=c${best.candidate_id} sha=${best.sha} train=${best.finished}/6 pen=${best.mean_penalty_s.toFixed(2)}s calls=${modelCalls} wall=${wallS}s`);
  return { run_id: runId, arm, rep, best, model_calls: modelCalls, wall_s: wallS };
}

async function main() {
  const tStart = Date.now();
  // 1. Evaluate frozen R0 baseline on train A/B
  const baseTrain = await evalOnTracks(BASELINE_BIN, TRAIN_TRACKS, TRAIN_SEEDS);
  console.log(`[R0_baseline] train: ${baseTrain.finished}/6, mean_pen=${baseTrain.mean_penalty_s.toFixed(2)}s`);

  // 2. Run 3 replicates concurrently, each executing its balanced arm order sequentially
  const repPromises = PROTOCOL.balanced_order.map(async (order, idx) => {
    const rep = idx + 1;
    const winners = [];
    for (const arm of order) {
      winners.push(await runSingleArm(arm, rep, baseTrain));
    }
    return winners;
  });
  const nestedWinners = await Promise.all(repPromises);
  for (const w of nestedWinners.flat()) allWinners.push(w);

  // 3. ALL 9 RUNS SEALED -> Now run blind holdout evaluation on unseen E_chicane & F_varhairpin (10 races each)
  console.log("\n=== ALL 9 RUNS SEALED -> BLIND HOLDOUT EVALUATION (E_chicane & F_varhairpin, 10 races each) ===");
  const holdoutRows = ["run_id,arm,rep,candidate_id,driver_sha256,track_id,seed,status,lap_time_s,penalty_time_s,offtrack_s,max_speed,worst_lat_err,replay_sha256"];

  const baseHoldout = await evalOnTracks(BASELINE_BIN, HOLDOUT_TRACKS, HOLDOUT_SEEDS);
  for (const r of baseHoldout.results) {
    holdoutRows.push(["R0_baseline", "R0", 0, 0, BASELINE_SHA, r.track_id, r.seed, r.status, r.lap_time_s ?? "", r.penalty_time_s, r.offtrack_s, r.max_speed, r.worst_lat_err, r.replay_sha256].join(","));
  }
  console.log(`[R0_baseline] HOLDOUT: ${baseHoldout.finished}/10, mean_pen=${baseHoldout.mean_penalty_s.toFixed(2)}s, off=${baseHoldout.mean_offtrack_s.toFixed(2)}s`);

  const winnerSummaries = [];
  let replayChecksPassed = 0, replayChecksTotal = 0;

  for (const w of allWinners) {
    const h = await evalOnTracks(w.best.bin, HOLDOUT_TRACKS, HOLDOUT_SEEDS);
    for (const r of h.results) {
      holdoutRows.push([w.run_id, w.arm, w.rep, w.best.candidate_id, w.best.sha, r.track_id, r.seed, r.status, r.lap_time_s ?? "", r.penalty_time_s, r.offtrack_s, r.max_speed, r.worst_lat_err, r.replay_sha256].join(","));
    }
    // Determinism replay check on 2 seeds (E_chicane:301, F_varhairpin:301)
    for (const [tid, seed] of [["E_chicane", 301], ["F_varhairpin", 301]]) {
      replayChecksTotal++;
      const orig = h.results.find(r => r.track_id === tid && r.seed === seed);
      const repCheck = await runRace(w.best.bin, tid, seed);
      if (repCheck.replay_sha256 === orig.replay_sha256 && repCheck.penalty_time_s === orig.penalty_time_s) replayChecksPassed++;
    }

    const runEvents = allRunEvents.filter(e => e.run_id === w.run_id);
    const runCands = allCandidates.filter(c => c.run_id === w.run_id);
    const runDecs = allDecisions.filter(d => d.run_id === w.run_id);
    const totalTokens = runEvents.reduce((a, e) => a + e.tokens_used, 0);
    const l0Tokens = runEvents.filter(e => e.role === "L0" || e.role === "L0_self_review").reduce((a, e) => a + e.tokens_used, 0);
    const l1Tokens = runEvents.filter(e => e.role === "L1").reduce((a, e) => a + e.tokens_used, 0);
    const l2Tokens = runEvents.filter(e => e.role === "L2").reduce((a, e) => a + e.tokens_used, 0);

    // Compute plateau & post-boundary recovery strictly per frozen rule
    let plateauEvents = 0, recoveries = 0;
    for (const b of PROTOCOL.review_after_attempts) {
      const cAtB = runCands.find(c => c.attempt === b);
      if (cAtB && cAtB.in_plateau) {
        plateauEvents++;
        const nextTwo = runCands.filter(c => c.attempt > b && c.attempt <= b + PROTOCOL.recovery_window_attempts);
        if (nextTwo.some(c => c.is_meaningful_gain)) recoveries++;
      }
    }

    winnerSummaries.push({
      run_id: w.run_id, arm: w.arm, rep: w.rep,
      best_cand: w.best.candidate_id, driver_sha256: w.best.sha,
      train_fin: `${w.best.finished}/6`, train_mean_pen_s: w.best.mean_penalty_s,
      holdout_fin: `${h.finished}/10`, holdout_finished: h.finished,
      holdout_mean_pen_s: h.mean_penalty_s, holdout_mean_off_s: h.mean_offtrack_s,
      holdout_per_track: h.perTrack,
      model_calls: w.model_calls, wall_s: w.wall_s,
      total_tokens: totalTokens, l0_tokens: l0Tokens, l1_tokens: l1Tokens, l2_tokens: l2Tokens,
      compile_failures: runCands.filter(c => !c.compile_ok).length,
      plateau_boundaries: plateauEvents, post_boundary_recoveries: recoveries,
      policy_revisions_applied: runDecs.filter(d => d.action.startsWith("revised_")).length
    });
    console.log(`[${w.run_id}] HOLDOUT: ${h.finished}/10, mean_pen=${h.mean_penalty_s.toFixed(2)}s, off=${h.mean_offtrack_s.toFixed(2)}s, calls=${w.model_calls}, tok=${totalTokens}`);
  }

  // Write raw logs
  fs.writeFileSync(path.join(EXP_DIR, "run_events.jsonl"), allRunEvents.map(e => JSON.stringify(e)).join("\n") + "\n");
  fs.writeFileSync(path.join(EXP_DIR, "decisions.jsonl"), allDecisions.map(d => JSON.stringify(d)).join("\n") + "\n");
  fs.writeFileSync(path.join(EXP_DIR, "candidates.jsonl"), allCandidates.map(c => JSON.stringify(c)).join("\n") + "\n");
  fs.writeFileSync(path.join(EXP_DIR, "holdout_runs.csv"), holdoutRows.join("\n") + "\n");

  // Aggregate per-arm summary
  const armsSummary = {};
  for (const arm of ["R1", "R2", "R3"]) {
    const rs = winnerSummaries.filter(w => w.arm === arm).sort((a, b) => a.rep - b.rep);
    const pens = rs.map(r => r.holdout_mean_pen_s).sort((a, b) => a - b);
    armsSummary[arm] = {
      runs: rs.length,
      holdout_finished_total: `${rs.reduce((a, r) => a + r.holdout_finished, 0)}/${rs.length * 10}`,
      holdout_finish_rate: +(rs.reduce((a, r) => a + r.holdout_finished, 0) / (rs.length * 10)).toFixed(4),
      holdout_mean_penalty_s: +(rs.reduce((a, r) => a + r.holdout_mean_pen_s, 0) / rs.length).toFixed(2),
      holdout_median_penalty_s: pens[1] ?? pens[0],
      holdout_min_penalty_s: pens[0],
      holdout_max_penalty_s: pens[pens.length - 1],
      holdout_mean_offtrack_s: +(rs.reduce((a, r) => a + r.holdout_mean_off_s, 0) / rs.length).toFixed(3),
      train_mean_penalty_s: +(rs.reduce((a, r) => a + r.train_mean_pen_s, 0) / rs.length).toFixed(2),
      total_calls: rs.reduce((a, r) => a + r.model_calls, 0),
      total_tokens: rs.reduce((a, r) => a + r.total_tokens, 0),
      l0_tokens: rs.reduce((a, r) => a + r.l0_tokens, 0),
      l1_tokens: rs.reduce((a, r) => a + r.l1_tokens, 0),
      l2_tokens: rs.reduce((a, r) => a + r.l2_tokens, 0),
      mean_wall_s: +(rs.reduce((a, r) => a + r.wall_s, 0) / rs.length).toFixed(1),
      compile_failures: rs.reduce((a, r) => a + r.compile_failures, 0),
      plateau_boundaries: rs.reduce((a, r) => a + r.plateau_boundaries, 0),
      post_boundary_recoveries: rs.reduce((a, r) => a + r.post_boundary_recoveries, 0),
      policy_revisions_applied: rs.reduce((a, r) => a + r.policy_revisions_applied, 0),
      per_run: rs
    };
  }

  // Paired replicate differences (positive = R3 faster / lower penalty time)
  const pairedR1MinusR3 = [1, 2, 3].map(rep => {
    const r1 = winnerSummaries.find(w => w.arm === "R1" && w.rep === rep);
    const r3 = winnerSummaries.find(w => w.arm === "R3" && w.rep === rep);
    return +(r1.holdout_mean_pen_s - r3.holdout_mean_pen_s).toFixed(2);
  });
  const pairedR2MinusR3 = [1, 2, 3].map(rep => {
    const r2 = winnerSummaries.find(w => w.arm === "R2" && w.rep === rep);
    const r3 = winnerSummaries.find(w => w.arm === "R3" && w.rep === rep);
    return +(r2.holdout_mean_pen_s - r3.holdout_mean_pen_s).toFixed(2);
  });

  const summary = {
    completed: true,
    finished_utc8: new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }),
    total_wall_s: +((Date.now() - tStart) / 1000).toFixed(1),
    replay_determinism_check: `${replayChecksPassed}/${replayChecksTotal}`,
    holdout_commitment_sha256: holdoutCommitment,
    R0_baseline: {
      train_fin: `${baseTrain.finished}/6`,
      train_mean_penalty_s: +baseTrain.mean_penalty_s.toFixed(2),
      holdout_fin: `${baseHoldout.finished}/10`,
      holdout_mean_penalty_s: +baseHoldout.mean_penalty_s.toFixed(2),
      holdout_per_track: baseHoldout.perTrack
    },
    arms: armsSummary,
    paired_diff_R1_minus_R3_s: pairedR1MinusR3,
    paired_diff_R2_minus_R3_s: pairedR2MinusR3
  };
  fs.writeFileSync(path.join(EXP_DIR, "results_summary.json"), JSON.stringify(summary, null, 2));
  console.log("\n=== EXPERIMENT COMPLETE ===");
  console.log(JSON.stringify({
    total_wall_s: summary.total_wall_s,
    replay_check: summary.replay_determinism_check,
    R0: summary.R0_baseline.holdout_fin + " / " + summary.R0_baseline.holdout_mean_penalty_s + "s",
    R1: armsSummary.R1.holdout_finished_total + " / " + armsSummary.R1.holdout_mean_penalty_s + "s / tok=" + armsSummary.R1.total_tokens,
    R2: armsSummary.R2.holdout_finished_total + " / " + armsSummary.R2.holdout_mean_penalty_s + "s / tok=" + armsSummary.R2.total_tokens,
    R3: armsSummary.R3.holdout_finished_total + " / " + armsSummary.R3.holdout_mean_penalty_s + "s / tok=" + armsSummary.R3.total_tokens,
    paired_R1_minus_R3: pairedR1MinusR3,
    paired_R2_minus_R3: pairedR2MinusR3
  }, null, 2));
}

main().catch(err => { console.error(err); process.exit(1); });
