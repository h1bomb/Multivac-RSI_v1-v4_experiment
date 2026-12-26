# Multivac-RSI 四轮实测（v1 → v4）实验项目包

打包日期：2026-12-26（UTC+8）

## 1. 项目简介

本包整理了「为什么叫QQ」频道 Multivac-RSI 四轮本地实测的实验代码、协议、运行记录、候选驾驶器源码、检查点与分析汇总。

实验是受论文启发的本地复现（`inspired_local`）：在确定性 60 Hz 二维 Mini-Racer 模拟器上，让模型迭代改进一个 Rust 规则驾驶器，对比三种监督深度：

- **R0**：冻结的基线驾驶器 `baseline_driver.rs`
- **R1**：单层，仅 L0（固定初始 harness）
- **R2**：两层，L1 → L0（L1 修改 L0 harness 与可执行 loop_config）
- **R3**：三层，L2 → L1 → L0（L2 监督并修改 L1 元 harness，含回退）

上游与论文：

- 上游仓库：https://github.com/biuboomc/Multivac-RSI
- 固定 commit：`a474499ac9cb103399cbffd86bb4b3d848da38c5`（2026-12-25 16:54:42 UTC+8）
- 论文：arXiv:2612.39353v1《Multivac-RSI: Enabling General Recursive Self-Improvement with a Unified Loop and Gate》
- 模型后端：`codex exec --skip-git-repo-check -`（v1 协议记录为 gpt-6.1-terra，codex-cli 0.165.0）

论文本身没有赛车基准；本地任务是受其多层监督思路启发搭建的，不等同于论文原始实验。

## 2. 四轮设计演进

| 轮次 | 轮数 / 重复 | 训练集 | 盲测集 | 相对上一轮的核心变化 |
|---|---|---|---|---|
| v1 | 每 run 最多 8 个新候选，R1/R2/R3 各 3 次重复 | A_oval、B_hairpin，seeds 101–103 | E_chicane、F_varhairpin，seeds 301–305 | 首轮：复用 60 Hz Rust stdio 模拟器与冻结基线，新建 R1/R2/R3 多层调度器；门控反馈仅来自训练集 |
| v2 | 24 轮，各 2 次重复 | A_oval、B_hairpin、C_scurves，seeds 1–2 | 主盲测 E+F，次盲测 D_complex，seeds 101–105 | 加入完整诊断遥测、不截断的可变 harness、Leased 模式本地沙盒 sweep、多分支 archive、事件驱动 L1/L2 与层级回退；新增次盲测 D |
| v3 | 24 轮，各 2 次重复 | 同 v2，另加合成压力赛道 S_tight_B（B_hairpin 缩放 0.46×）、S_tight_C（C_scurves 缩放 0.58×） | 同 v2 | 加入严格盲的合成压力门控（训练 6/6、压力 4/4、压力出界 0 s）与横向余量遥测；R3 的 L2 改为非抖动的阶段治理策略 |
| v4 | 36 轮，R2/R3 各 2 次重复，R1 仅 1 次 36 轮锚点 | 同 v3 | 同 v2 | 轮数 24 → 36；L2 压力余量安全阈值 1.0 m → 0.35 m；健康增益不被打断；L1 平台期后触发一次 L2 元突破（带冷却）；近期 L1 提交表现变差时允许 L2 回退 harness |

各轮协议原文见 `v1_exp/protocol.json`、`exp_v2/protocol_v2.json`、`exp_v3/protocol_v3.json`、`exp_v4/protocol_v4.json`。

注意：v1 的训练/盲测种子与赛道划分和 v2–v4 不同，v1 的绝对秒数不能直接与 v2–v4 横向比较。

## 3. 实测汇总结果

以下数字全部摘自各轮结果 JSON。惩罚时间（penalized time）越低越好；未完赛按 120 s 计。标准差为样本标准差（n−1）。

### v1（`v1_exp/results_summary.json`）

| 组 | 盲测完赛 | 盲测平均惩罚时间 | 训练平均惩罚时间 | 模型调用 |
|---|---|---|---|---|
| R0 基线 | 5/10 | 117.22 s | 97.72 s | — |
| R1（3 次） | 15/30 | 116.41 s | 94.87 s | 30 |
| R2（3 次） | 15/30 | 116.66 s | 95.73 s | 30 |
| R3（3 次） | 15/30 | 116.45 s | 95.11 s | 36 |

- 回放确定性检查：18/18。
- 配对差 R1−R3：0.65、−0.26、−0.49 s；R2−R3：0.63、0.14、−0.13 s。三组盲测完赛率都停在 50%，惩罚时间几乎相同，没有拉开差距。

### v2（`exp_v2/v2_analysis_summary.json`）

| Run | 最优候选 | 训练惩罚 | 主盲测 E+F 完赛 / 平均惩罚 | 次盲测 D 完赛 / 平均惩罚 |
|---|---|---|---|---|
| R0 基线 | — | 101.05 s | 5/10 / 117.215 s | 0/5 / 120 s |
| R1_rep1 | c24 | 59.9805 s | 5/10 / 94.8167 s | 5/5 / 81.7333 s |
| R1_rep2 | c24 | 46.3695 s | 10/10 / 70.7533 s | 5/5 / 77.0667 s |
| R2_rep1 | c24 | 30.9444 s | 10/10 / 49.2617 s | 5/5 / 46.89 s |
| R2_rep2 | c24 | 40.0222 s | 10/10 / 55.5834 s | 5/5 / 58.4167 s |
| R3_rep1 | c24 | 38.6528 s | 0/10 / 120 s | 5/5 / 58.7833 s |
| R3_rep2 | c22 | 42.15 s | 10/10 / 60.7 s | 5/5 / 65.0667 s |

组均值（E+F 平均惩罚）：R1 82.785 ± 17.0154 s，R2 52.4226 ± 4.4701 s，R3 90.35 ± 41.9314 s。
D 平均惩罚：R1 79.4 ± 3.2998 s，R2 52.6534 ± 8.1506 s，R3 61.925 ± 4.443 s。

- R3_rep1 训练 38.65 s，但 E、F 均 0/5 冲出赛道（dnf_offtrack），是本轮 R3 均值变差的主因；根因分析见汇总 JSON 的 `R3_rep1_root_cause`。
- 回放确定性：6 个 run 的最优二进制在 E/F/D 上重跑，18/18 赛道组哈希一致。

### v3（`exp_v3/v3_analysis_summary.json`）

| Run | 最优候选 | 训练惩罚 | 主盲测 E+F 完赛 / 平均惩罚 | 次盲测 D 完赛 / 平均惩罚 |
|---|---|---|---|---|
| R0 基线 | — | 101.05 s | 5/10 / 117.215 s | 0/5 / 120 s |
| R1_rep1 | c24 | 46.4945 s | 0/10 / 120 s | 5/5 / 72.75 s |
| R1_rep2 | c24 | 74.15 s | 10/10 / 92.895 s | 5/5 / 100.45 s |
| R2_rep1 | c24 | 29.1778 s | 10/10 / 43.3083 s | 5/5 / 43.92 s |
| R2_rep2 | c24 | 32.4833 s | 10/10 / 43.9417 s | 5/5 / 47.3833 s |
| R3_rep1 | c23 | 25.9444 s | 10/10 / 35.35 s | 5/5 / 36.2167 s |
| R3_rep2 | c24 | 34.9972 s | 10/10 / 50.7967 s | 5/5 / 54.0667 s |

E+F 两次均值：R1 106.4475 s，R2 43.625 s，R3 43.0734 s。
D 两次均值：R1 86.6 ± 19.5869 s，R2 45.6517 ± 2.4489 s，R3 45.1417 ± 12.6219 s。

- 排序检查结论（汇总 JSON 原文）：**NO**。R3 在 rep1 主盲测上优于 R2（35.35 s vs 43.31 s），rep2 上劣于 R2（50.80 s vs 43.94 s）；两次均值几乎持平。R2 两次都优于 R1。
- 回放确定性：90/90。

### v4（`exp_v4/v4_analysis_summary.json`）

| Run | 最优候选（轮次） | 训练惩罚 | 主盲测 E+F 完赛 / 平均惩罚 | 次盲测 D 完赛 / 平均惩罚 |
|---|---|---|---|---|
| R0 基线 | — | 101.05 s | 5/10 / 117.215 s | 0/5 / 120 s |
| R1_rep1（36 轮锚点） | c36（36） | 48.9084 s | 10/10 / 90.6283 s | 5/5 / 98.1667 s |
| R2_rep1 | c35（35） | 34.7861 s | 10/10 / 51.4617 s | 5/5 / 53.4067 s |
| R2_rep2 | c35（35） | 29.1333 s | 5/10 / 110.8667 s | 0/5 / 120 s |
| R3_rep1 | c26（26） | 30.7555 s | 10/10 / 42.125 s | 5/5 / 45.1 s |
| R3_rep2 | c36（36） | 29.1778 s | 10/10 / 38.1834 s | 5/5 / 41.3333 s |

组均值：

- E+F 平均惩罚：R1 90.6283 s（n=1），R2 81.1642 ± 42.0057 s，R3 40.1542 ± 2.7871 s。
- D 平均惩罚：R1 98.1667 s（n=1），R2 86.7034 ± 47.0886 s，R3 43.2167 ± 2.6635 s。
- E+F 完赛合计：R2 15/20，R3 20/20；D 完赛合计：R2 5/10，R3 10/10。

- 排序检查结论（汇总 JSON 原文）：**YES（就记录结果而言）**。R3 在两次重复中，E+F 与 D 都优于配对的 R2，且两次 R3 都是 E+F 10/10、D 5/5。
- 注意事项：n=2；rep2 的差距主要来自 R2_rep2 的泛化崩塌，rep1 差距较温和（E+F 42.13 s vs 51.46 s，D 45.10 s vs 53.41 s）。R2_rep2 训练时间是所有 run 中最好的（29.13 s），说明训练成绩不能预测盲测成绩。
- 回放确定性：75/75。

## 4. 目录结构

```
Multivac-RSI_v1-v4_experiment_bundle/
├── README.md                      本说明
├── MANIFEST.sha256                包内每个文件的 SHA-256（不含本清单自身）
├── upstream/
│   ├── UPSTREAM_COMMIT.txt        上游 commit、日期、远端地址
│   └── Multivac-RSI/              上游源码（commit a474499a…，已去掉 .git、__pycache__、*.pyc 与本地生成的 *.egg-info）
├── v1_exp/                        v1 实验（原目录 /tmp/ep5_part2_video/exp）
│   ├── run_multilayer_exp.mjs     v1 运行器
│   ├── sim_v2.mjs                 60 Hz 模拟器（v2 也引用它）
│   ├── smoke_v2.mjs
│   ├── protocol.json / results_summary.json / reuse_manifest.json / upstream_check.log
│   ├── candidates/ diffs/         候选驾驶器源码与策略 diff
│   └── candidates.jsonl decisions.jsonl run_events.jsonl holdout_runs.csv
├── exp_v2/                        v2：run_v2.mjs、protocol_v2.json、init_harness/、checkpoints/、runs/、日志、v2_analysis_summary.json
├── exp_v3/                        v3：run_v3.mjs、sim_v3.mjs、protocol_v3.json、checkpoints/、runs/、日志、v3_analysis_summary.json，以及以 . 开头的分析脚本与中间结果
├── exp_v3_passbug_backup/         v3 早期一轮（15:38 开始的 R1/R2/R3 rep1）备份，未计入 v3 正式汇总
├── exp_v4/                        v4：run_v4.mjs、sim_v3.mjs、protocol_v4.json、checkpoints/、runs/、日志、v4_analysis_summary.json
├── analysis/
│   ├── v2_analysis/               原 /workspace/t19_v2_analysis：v2 统计、取证遥测、harness diff、反事实驾驶器源码
│   └── v4_audit/                  原 /workspace/v4_audit：v4 各 run 最优驾驶器源码、内置汇总输出、诊断脚本
└── reference/
    └── v1_claims_reference.csv    论文与上游仓库的事实核对表
```

### 有意排除的内容

- **编译产物**：各 `bin/`、`bins/` 目录和 `baseline_bin` 里的 ELF 可执行文件（约 4500 个，合计约 50 GB）未打包。它们都能由同名候选的 `.rs` 源码用 `rustc -O` 重新编译得到，源码已全部保留。
- 视频、音频、PPT 渲染帧等媒体素材未包含。
- 论文全文抽取文本（`paper.txt`）未包含，请按 arXiv 编号自行获取。
- `__pycache__`、`*.pyc`、`.pytest_cache`、`.DS_Store`、`.git` 未包含。

## 5. 复现与分析

### 环境

- Node.js（实验时为 v24.24.0）
- Rust `rustc`（实验时为 1.85.1），模拟器通过 `rustc -O <driver.rs> -o <bin>` 编译驾驶器
- 重新跑优化需要已登录的 `codex` CLI（`codex exec --skip-git-repo-check -`）。只做回放评估和分析不需要模型。

### 路径说明

运行器与分析脚本里写死了原始绝对路径：

- `/tmp/ep5_part2_video/exp`（即本包 `v1_exp/`）
- `/tmp/ep5_part2_video/exp_v2`、`exp_v3`、`exp_v4`
- `/workspace/t19_v2_analysis`（即本包 `analysis/v2_analysis/`）
- `/workspace/v4_audit`（即本包 `analysis/v4_audit/`）

复现前可以建立对应目录或符号链接，例如：

```bash
mkdir -p /tmp/ep5_part2_video /workspace
ln -s "$PWD/v1_exp" /tmp/ep5_part2_video/exp
ln -s "$PWD/exp_v2" /tmp/ep5_part2_video/exp_v2
ln -s "$PWD/exp_v3" /tmp/ep5_part2_video/exp_v3
ln -s "$PWD/exp_v4" /tmp/ep5_part2_video/exp_v4
ln -s "$PWD/analysis/v2_analysis" /workspace/t19_v2_analysis
ln -s "$PWD/analysis/v4_audit" /workspace/v4_audit
```

如果这些路径上已经有原始实验目录，请不要覆盖，改为直接在原目录运行或先修改脚本中的路径。

### 运行

```bash
# v1：直接运行会执行完整的 9 个 run（会调用 codex 并覆盖 results_summary.json，建议先复制一份）
cd /tmp/ep5_part2_video/exp && node run_multilayer_exp.mjs

# v2（默认 24 轮）
cd /tmp/ep5_part2_video/exp_v2
node run_v2.mjs --smoke
node run_v2.mjs --run R3 1 --rounds 24
node run_v2.mjs --aggregate

# v3（默认 24 轮）
cd /tmp/ep5_part2_video/exp_v3
node run_v3.mjs --smoke
node run_v3.mjs --run R2 2 --rounds 24
node run_v3.mjs --aggregate

# v4（默认 36 轮）
cd /tmp/ep5_part2_video/exp_v4
node run_v4.mjs --smoke
node run_v4.mjs --run R3 1 --rounds 36
node run_v4.mjs --aggregate
```

v3 的分析脚本：`exp_v3/.summarize.mjs`、`exp_v3/.replay_check.mjs`、`exp_v3/.extract.mjs`、`exp_v3/.r0check.mjs`。
v2 的分析脚本：`analysis/v2_analysis/stats.mjs`、`build.mjs`、`forensic.mjs`、`r0.mjs`、`cf.mjs`、`sv.mjs`。
v4 的诊断脚本：`analysis/v4_audit/diag.mjs`。

重新运行 `--run` 会调用模型，结果受模型随机性影响，不会逐字复现已记录的数字；已记录结果以各 `checkpoints/`、日志和 `*_analysis_summary.json` 为准。对已保存的候选源码做回放评估是确定性的（各轮回放哈希检查均全部一致）。

### 校验包内文件

```bash
cd Multivac-RSI_v1-v4_experiment_bundle
sha256sum -c MANIFEST.sha256
```
