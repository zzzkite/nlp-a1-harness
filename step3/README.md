# Formal matched-budget experiment (including blinded evaluation and final results)

> This directory is the complete entry point for the official A1 experiment: 18-cell generation and automated measurement, category-wise blinded evaluation, and the merged final results are all completed here.

## Course requirement (verbatim)

> Compare: one-shot generation · a repair loop that receives browser errors and rendered evidence, at a matched call budget; a few held-out prompt variants (another animal, another vehicle).
> Measure: launch success, visual recognizability, pedal–leg–wheel coordination, working controls: automated checks where possible, a short blinded rubric for visual criteria.
> Deliver: the harness, all generated HTML files, screenshots per phase, rubric sheets, and a results table across models.
> What "matched budget" means: Fix the number of model calls ... give the same budget to every condition. Report runtime separately.
> Run every artifact in a clean, isolated environment ..., and store the full generation trace so the comparison can be replayed.

## Experiment design (fixed before running)

- **matched budget = 3 model calls per condition**
  - `oneshot`: 3 independent samples (temperature=0.8); pick the best by the number of gates passed (tie-break: drawCalls, distinctFrames).
  - `repair`: 1 generation (temp=0.8) + 2 repairs (temp=0, feeding back browser errors + rendered diagnostics); take the final version.
  - Reason: 3 generations at temp=0 are identical, making best-of-3 meaningless; independent sampling requires temp>0. This decision is frozen and will not be changed after the runs.
- **Matrix**: 3 prompts (main / animal / vehicle) × 3 models × 2 conditions = 18 cells, 3 calls per cell.
- **rendered evidence = structured diagnostics** (error text + WebGL drawCalls/triangles + phase-frame diff + camera diff + compliance scan), not screenshot images. See `../step2/README.md` for the design revision.
- **Measurement**: enhanced `a1-mini-demo/runner.mjs`, G1–G5 gates + diagnostics; all artifacts run in isolated browser contexts.
- **Runtime, tokens, and cost are reported separately** and do not count toward the budget. Costs are estimates based on public prices; the actual bill takes precedence.
- **Exact meaning of "held-out"**: the three LLMs are frozen APIs with zero-shot generation, so there is no way to "memorize the questions." The variants test whether **our method and conclusions** still hold on a different task, not whether the models overfit.

## Frozen prompts (SHA-256 in results_table.md)

- `prompts/main.txt` — original task prompt, identical to `../step1/prompt.txt`.
- `prompts/variant_animal.txt` — replaced with flamingo + unicycle (animal swap).
- `prompts/variant_vehicle.txt` — replaced with pelican + skateboard (vehicle swap).

Constraints are identical except for the animal/vehicle, to avoid introducing extra variables.

## Files

- `lib/common.mjs` — shared utilities (env, localize, harness invocation, gate aggregation)
- `lib/llm.mjs` — LLM client (retries, DeepSeek continuation, cost estimation, feedback construction)
- `run_trial.mjs` — single cell: `--provider --prompt --condition`, 3-call budget
- `run_batch.mjs` — batch: run 6 cells per provider, supports resume
- `collect_results.mjs` — aggregate results table + failure taxonomy
- `make_blind_pack.mjs` — generate the category-wise blinded evaluation pack (folders by category, single reviewer, H3=N/A); refuses to rebuild if scores have been filled in
- `merge_scores.mjs` — merge human blinded scores with automated gates into the final results (GBK/UTF-8 compatible)
- `trials/<prompt>_<provider>_<condition>/` — all generated HTML, responses, feedback prompts, harness reports/screenshots, meta/summary/results
- `out/` — results table, failures, valid blinded evaluation pack `blind_pack/`, final_results, batch logs and progress

## Running

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/step3"
node run_batch.mjs --providers=deepseek
node run_batch.mjs --providers=glm
node run_batch.mjs --providers=qwen    # requires an active account
node collect_results.mjs
node make_blind_pack.mjs   # build the categorized blind pack; refuses to rebuild once scores are filled
# manually fill in out/blind_pack/rubric_sheets.csv
node merge_scores.mjs      # merge into out/final_results.csv / .md
```

API keys are read from `../step1/.env*` and are not stored in this directory.

## Blinded evaluation protocol (the most important methodological lesson of this project)

- **Single reviewer**: the task only requires "a short blinded rubric for visual criteria" and does not specify a number of reviewers.
- **What to hide and what to reveal**: hide model/condition (written to `SECRET_mapping.json`; do not open it during scoring), but **the category must be visible** — the meaning of H1/H2 changes with the category (a skateboard has no pedals; a unicycle has only one wheel). Hiding the category in the first round caused a semantic mismatch for H2 and voided the entire round.
- **H3=N/A**: static screenshots are insufficient to assess interaction, so H3 is not counted toward success.
- **No-screenshot samples**: artifacts that fail to launch and have no screenshot are marked as failures and excluded from the visual averages (`animal_deepseek_oneshot`).

## Completion status (final, 2026-11-27)

- **18/18 cells completed**: DeepSeek / GLM / Qwen each 6/6, 3 calls per cell, full traces saved to disk.
- **Qwen's insufficient balance resolved**: after top-up, the remaining work was completed via resume; no outstanding blockers.
- **Valid blinded evaluation pack**: `out/blind_pack/` (sorted by category, scored); the voided first-round pack is in `_obsolete_archive/step3_blind_pack_v1_void/`.
- **Final results**: `out/final_results.csv` / `.md`, `out/rubric_sheet_snapshot.csv`.
- See **`SUMMARY.md`** for the summary and **`HANDOFF.md`** for the handoff.

## Key results

- **Automated gates**: one-shot 8/9, repair 9/9; the only failure, `animal_deepseek_oneshot` (duplicate variable declaration, drawCalls=0), succeeded in its repair version. Total cost approximately ¥2.208, total runtime 61 minutes.
- **Final results**: success **3/18**, H2 mean **1.82**; differences between models far exceed differences between conditions — DeepSeek 3/6 (H2 3.40), GLM/Qwen 0/6 each (H2 1.17); one-shot 2/9 (H2 1.88) vs repair 1/9 (H2 1.78); **repair improves runnability but does not improve visual H2**.
- **Scope and limits**: passing all automated gates ≠ meeting visual standards (G4 only checks the camera, so a static frame with `distinctFrames=1` also passes); single-reviewer scoring with 18 cells serves only as directional evidence.

See `SUMMARY.md` for the full analysis and limitations.

# 中文版

# 正式 matched-budget 实验（含盲评与最终结果）

> 本目录是 A1 正式实验的完整入口：18-cell 生成与自动测量、分类盲评、并表最终结果都在这里完成。

## 题目依据（逐字核对）

> Compare: one-shot generation · a repair loop that receives browser errors and rendered evidence, at a matched call budget; a few held-out prompt variants (another animal, another vehicle).
> Measure: launch success, visual recognizability, pedal–leg–wheel coordination, working controls: automated checks where possible, a short blinded rubric for visual criteria.
> Deliver: the harness, all generated HTML files, screenshots per phase, rubric sheets, and a results table across models.
> What "matched budget" means: Fix the number of model calls ... give the same budget to every condition. Report runtime separately.
> Run every artifact in a clean, isolated environment ..., and store the full generation trace so the comparison can be replayed.

## 实验设计（跑之前定死）

- **matched budget = 3 model calls per condition**
  - `oneshot`：3 次独立采样（temperature=0.8），按 gates 通过数选最好（tie-break: drawCalls, distinctFrames）。
  - `repair`：1 次生成（temp=0.8）+ 2 次修复（temp=0，回灌 browser errors + rendered diagnostics），取最终版。
  - 原因：temp=0 的 3 次生成完全相同，best-of-3 失去意义；independent sampling 需要 temp>0。此决策冻结，跑后不改。
- **矩阵**：3 prompt（main / animal / vehicle）× 3 model × 2 condition = 18 cells，每 cell 3 次调用。
- **rendered evidence = 结构化诊断**（错误文本 + WebGL drawCalls/triangles + 相位帧 diff + 相机 diff + 合规扫描），非截图图片。依据见 `../step2/README.md` 的设计修正。
- **测量**：`a1-mini-demo/runner.mjs` 增强版，G1–G5 门禁 + diagnostics，所有 artifact 在独立浏览器上下文中运行。
- **运行时间、token、成本单列**，不计入预算。成本为公开价格估算，以账单为准。
- **held-out 的准确含义**：三家 LLM 是冻结 API、零样本生成，无从"背题"。变体检验的是**我们的方法与结论**换个任务还成不成立，不是模型过拟合。

## 冻结的 prompt（SHA-256 见 results_table.md）

- `prompts/main.txt` — 题目原文，与 `../step1/prompt.txt` 一致。
- `prompts/variant_animal.txt` — 换成 flamingo + unicycle（换动物）。
- `prompts/variant_vehicle.txt` — 换成 pelican + skateboard（换载具）。

除动物/载具外约束完全一致，避免引入额外变量。

## 文件

- `lib/common.mjs` — 共享工具（env、localize、harness 调用、门禁汇总）
- `lib/llm.mjs` — LLM client（重试、DeepSeek 续写、成本估算、反馈构造）
- `run_trial.mjs` — 单个 cell：`--provider --prompt --condition`，3 次调用预算
- `run_batch.mjs` — 批量：按 provider 跑 6 个 cell，支持断点续跑
- `collect_results.mjs` — 汇总 results table + failure taxonomy
- `make_blind_pack.mjs` — 生成分类盲评包（按类别分目录、单人评分、H3=N/A）；已填分时拒绝重建
- `merge_scores.mjs` — 把人工盲评与自动门禁并成最终结果（兼容 GBK/UTF-8）
- `trials/<prompt>_<provider>_<condition>/` — 全部生成 HTML、response、feedback prompt、harness report/截图、meta/summary/results
- `out/` — results table、failures、有效盲评包 `blind_pack/`、final_results、batch 日志和进度

## 运行

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/step3"
node run_batch.mjs --providers=deepseek
node run_batch.mjs --providers=glm
node run_batch.mjs --providers=qwen    # 需要账户状态正常
node collect_results.mjs
node make_blind_pack.mjs   # 生成分类盲评包；评分表已填分时会拒绝重建
# 人工填写 out/blind_pack/rubric_sheets.csv
node merge_scores.mjs      # 合并出 out/final_results.csv / .md
```

密钥从 `../step1/.env*` 读取，不在本目录存放。

## 盲评协议（本项目最重要的方法学教训）

- **单人盲评**：题目只要求 "a short blinded rubric for visual criteria"，未规定人数。
- **藏什么、露什么**：隐藏 model/condition（写入 `SECRET_mapping.json`，评分时勿开），但**类别必须可见**——H1/H2 的含义随类别变化（滑板无踏板、独轮车只有一个轮）。首轮隐藏类别导致 H2 语义错配、整轮作废。
- **H3=N/A**：静态截图不足以评交互，不纳入 success。
- **无截图样本**：启动失败、无截图的 artifact 判失败、不计入视觉均值（`animal_deepseek_oneshot`）。

## 完成状态（2026-11-27 最终）

- **18/18 cell 全部完成**：DeepSeek / GLM / Qwen 各 6/6，每 cell 3 次调用，完整 trace 落盘。
- **Qwen 欠费已解除**：续费后断点续跑补齐，无遗留 blocker。
- **有效盲评包**：`out/blind_pack/`（按类别分类、已评分）；首轮作废包在 `_obsolete_archive/step3_blind_pack_v1_void/`。
- **最终结果**：`out/final_results.csv` / `.md`、`out/rubric_sheet_snapshot.csv`。
- 总结见 **`SUMMARY.md`**，交接见 **`HANDOFF.md`**。

## 关键结果

- **自动门禁**：one-shot 8/9、repair 9/9；唯一失败 `animal_deepseek_oneshot`（重复变量声明、drawCalls=0）的 repair 版成功。总成本约 ¥2.208、总运行 61 分钟。
- **最终结果**：success **3/18**，H2 均值 **1.82**；模型差异远大于条件差异——DeepSeek 3/6（H2 3.40），GLM/Qwen 各 0/6（H2 1.17）；one-shot 2/9（H2 1.88）vs repair 1/9（H2 1.78），**repair 提升可运行性但不提升视觉 H2**。
- **边界**：自动门禁全过 ≠ 视觉达标（G4 只判相机，`distinctFrames=1` 的静止画面也会通过）；单人评分 + 18 cell 只作方向性证据。

完整分析与边界见 `SUMMARY.md`。
