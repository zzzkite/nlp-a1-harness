# Step 3 交付说明

## 已完成

- 18-cell 实验设计 **18/18 全部跑完**（DeepSeek 6 + GLM 6 + Qwen 6）。Qwen 曾因欠费阻塞，用户续费后已补齐。
- 每 cell 严格 3 次模型调用预算，完整 trace 落盘（response / 所有 HTML 版本 / feedback prompt / harness report / 每相位截图 / meta / summary）。
- 所有 artifact 在独立浏览器上下文运行，测量用增强 harness（G1–G5 + WebGL diagnostics）。
- 自动结果表、failure taxonomy、去标识盲评包全部生成。

## 自动化结果（G1–G5 全过 = success）

| prompt | model | condition | gates | drawCalls | cost(CNY) | time(s) | success |
|---|---|---|---|---|---|---|---|
| animal | deepseek | oneshot | 1/5 | 0 | 1.034 | 344 | **false** |
| animal | deepseek | repair | 5/5 | 5539 | 0.244 | 105 | true |
| animal | glm | oneshot | 5/5 | 675 | 0 | 432 | true |
| animal | glm | repair | 5/5 | 966 | 0 | 401 | true |
| main | deepseek | oneshot | 5/5 | 11160 | 0.331 | 138 | true |
| main | deepseek | repair | 5/5 | 3410 | 0.190 | 81 | true |
| main | glm | oneshot | 5/5 | 1950 | 0 | 395 | true |
| main | glm | repair | 5/5 | 2917 | 0 | 283 | true |
| vehicle | deepseek | oneshot | 5/5 | 2782 | 0.163 | 87 | true |
| vehicle | deepseek | repair | 5/5 | 2277 | 0.144 | 64 | true |
| vehicle | glm | oneshot | 5/5 | 875 | 0 | 359 | true |
| vehicle | glm | repair | 5/5 | 734 | 0 | 349 | true |
| animal | qwen | oneshot | 5/5 | 1036 | 0.015 | 97 | true |
| animal | qwen | repair | 5/5 | 1050 | 0.018 | 105 | true |
| main | qwen | oneshot | 5/5 | 3120 | 0.019 | 119 | true |
| main | qwen | repair | 5/5 | 1320 | 0.018 | 98 | true |
| vehicle | qwen | oneshot | 5/5 | 1386 | 0.017 | 115 | true |
| vehicle | qwen | repair | 5/5 | 713 | 0.016 | 90 | true |

**成功率**：DeepSeek oneshot 2/3 vs repair 3/3；GLM 3/3 vs 3/3；Qwen 3/3 vs 3/3（合计 oneshot 8/9、repair 9/9）。
唯一失败是 `animal_deepseek_oneshot`（`Identifier 'wheelGroup' has already been declared`，drawCalls=0），对应 repair 版本成功——这是 repair loop 有效的直接证据（1 个样本，不足以统计推广）。

**注意 1**：自动门禁全过 ≠ 视觉达标。初看截图发现 GLM main/oneshot 虽然 5/5，但鹈鹕身体严重错位（头悬在轮上方、身体倒挂），H1/H2 应为 2 左右。这正是题目要盲评视觉标准的原因。
**注意 2**：`animal_qwen_repair` 的 `distinctFrames=1`（四相位帧相同、画面静止）却仍 5/5——因为 G4 只判 `cameraMoved`，未把 distinctFrames 纳入门禁。该 artifact 的 H2 应重点盲评。

## Blocker

**全部解除。** Qwen 曾在批量运行期间返回 `Arrearage / overdue-payment`（HTTP 400）导致 6 个 cell 阻塞；用户续费后已清理空目录、断点续跑补齐，结果表与盲评包已重新生成。GLM 免费档 429 限流通过长退避 + cell 间隔缓解，6/6 完成。当前无遗留 blocker。

## 盲评与最终结果

题目要求 "a short blinded rubric for visual criteria" 和 "rubric sheets"，未规定评分者人数，按单人执行——盲评核心是评分者不看模型/条件映射，Agent 不能代填。

**盲评协议的关键修正**：初版隐藏了 prompt 类别，导致 H2（踩踏协调）被误用到滑板/独轮车变体，那一轮作废。有效盲评包按类别分子目录重建在 `out/blind_pack/`；规则为单人、隐藏模型/条件但暴露任务类别、H3 记 N/A。首轮作废包在 `_obsolete_archive/step3_blind_pack_v1_void/`，仅留档。

最终并表结果：`out/final_results.csv` / `.md`（success = G1–G5 全过 + H1≥3 且 H2≥3）。失败样本 `animal_deepseek_oneshot` 无截图，判门禁失败、不参与视觉均值。结论：**3/18 success、H2 均值 1.82；模型差异远大于条件差异；repair 只提升可运行性不提升视觉。**

## 可复现包清单

- harness：`../a1-mini-demo/runner.mjs`
- 冻结 prompt：`prompts/`（main 与 step1 一致；animal/vehicle 变体 SHA-256 见 results_table.md）
- 全部生成 HTML + response + 截图：`trials/<cell>/`
- 结果表：`out/results_table.csv` / `.md`
- 失败分类：`out/failures.json`
- 有效盲评包：`out/blind_pack/`（首轮作废包在 `_obsolete_archive/`）
- 最终结果：`out/final_results.csv` / `.md` + `out/rubric_sheet_snapshot.csv`
- 脚本：`lib/` + `run_trial.mjs` + `run_batch.mjs` + `collect_results.mjs` + `make_blind_pack.mjs` + `merge_scores.mjs`
- 运行日志：`out/batch_*.log` + `out/progress_*.jsonl`

密钥从 `../step1/.env*` 读取，不写入任何交付文件。
