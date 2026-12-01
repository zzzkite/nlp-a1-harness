# Step 3 总结报告 — A1 正式对照实验

> 最后更新：2026-11-26。18/18 cell 全部完成（DeepSeek + GLM + Qwen 三家），Qwen 欠费 blocker 已解除并补齐。
> 本文是 Step 3 的总结入口；设计细节见 `README.md`，交付/盲评交接见 `HANDOFF.md`。

---

## 一、这一步做了什么（对照题目原文）

题目 A1 要求在一个代码生成评测台上，比较 **one-shot** 与 **能接收 browser errors + rendered evidence 的 repair loop**，在 **matched call budget** 下，跨模型给出 results table，并用 held-out 变体检验过拟合、用盲评尺子评视觉项。Step 3 把这套设计完整跑了一遍。

**关于 held-out 的准确表述**：三家 LLM 是冻结的 API、零样本生成，没有经过训练，不存在"背下 prompt"或"模型过拟合"的问题。held-out 变体检验的是**我们自己的方法与结论**——harness、rubric 和 "repair 是否优于 one-shot" 的判断——是否过拟合到主 prompt。以下设计都据此理解：

- **冻结输入**：主 prompt（题目原文）+ 两个 held-out 变体（换动物 flamingo+unicycle、换载具 pelican+skateboard），SHA-256 全部记录。
- **匹配预算**：每条件固定 **3 次模型调用**。one-shot = 3 次独立采样（temp=0.8）取门禁最好；repair = 1 次生成（temp=0.8）+ 2 次带结构化诊断的修复（temp=0）。运行时间/token/成本单列，不计入预算。
- **矩阵**：3 prompt × 3 model × 2 condition = **18 cells**，全部跑完。
- **隔离测量**：每个 artifact 在全新无头浏览器上下文运行，增强 harness 输出 G1–G5 门禁 + WebGL 实测（drawCalls/triangles）+ 相位帧 diff + 相机 diff + 源码合规扫描。
- **完整 trace**：每个 cell 的 response、所有 HTML 版本、反馈 prompt、harness report、每相位截图、meta/summary 全部落盘，可重放。

## 二、参与模型

| provider | model | 端点 | 备注 |
|---|---|---|---|
| DeepSeek | `deepseek-chat` | `api.deepseek.com/beta` | 需 chat-prefix 续写（主端点 4096 token 会截断 HTML） |
| 智谱 GLM | `glm-4.7-flash` | `open.bigmodel.cn/api/paas/v4` | 免费档，批量时频繁 429，需长退避 |
| 阿里百炼 Qwen | `qwen3-coder-flash` | `dashscope.aliyuncs.com/compatible-mode/v1` | 一次返回完整 HTML；中途欠费，续费后已补齐 |

## 三、最终结果（自动门禁 G1–G5）

完整表见 `out/results_table.md` / `.csv`。`success` 在此仅指自动门禁全过，**不含视觉项 H1–H3**。

| prompt | model | condition | gates | drawCalls | distinctFrames | cost(CNY) | time(s) | success |
|---|---|---|---|---|---|---|---|---|
| animal | deepseek | oneshot | **1/5** | 0 | 0 | 1.034 | 344 | **false** |
| animal | deepseek | repair | 5/5 | 5539 | 4 | 0.244 | 105 | true |
| animal | glm | oneshot | 5/5 | 675 | 4 | 0 | 432 | true |
| animal | glm | repair | 5/5 | 966 | 4 | 0 | 401 | true |
| animal | qwen | oneshot | 5/5 | 1036 | 4 | 0.015 | 97 | true |
| animal | qwen | repair | 5/5 | 1050 | **1** ⚠ | 0.018 | 105 | true |
| main | deepseek | oneshot | 5/5 | 11160 | 4 | 0.331 | 138 | true |
| main | deepseek | repair | 5/5 | 3410 | 4 | 0.190 | 81 | true |
| main | glm | oneshot | 5/5 | 1950 | 4 | 0 | 395 | true |
| main | glm | repair | 5/5 | 2917 | 4 | 0 | 283 | true |
| main | qwen | oneshot | 5/5 | 3120 | 4 | 0.019 | 119 | true |
| main | qwen | repair | 5/5 | 1320 | 4 | 0.018 | 98 | true |
| vehicle | deepseek | oneshot | 5/5 | 2782 | 4 | 0.163 | 87 | true |
| vehicle | deepseek | repair | 5/5 | 2277 | 4 | 0.144 | 64 | true |
| vehicle | glm | oneshot | 5/5 | 875 | 4 | 0 | 359 | true |
| vehicle | glm | repair | 5/5 | 734 | 4 | 0 | 349 | true |
| vehicle | qwen | oneshot | 5/5 | 1386 | 4 | 0.017 | 115 | true |
| vehicle | qwen | repair | 5/5 | 713 | 4 | 0.016 | 90 | true |

### 成功率汇总（自动门禁）

| 模型 | one-shot | repair | 结论 |
|---|---|---|---|
| DeepSeek | 2/3 | **3/3** | repair 救回唯一失败样本 |
| GLM | 3/3 | 3/3 | 无差异 |
| Qwen | 3/3 | 3/3 | 无差异 |
| **合计** | **8/9** | **9/9** | 方向上 repair 不劣于 one-shot |

### 成本与耗时

| 模型 | cells | 总成本 | 总运行时间 |
|---|---|---|---|
| DeepSeek | 6 | ¥2.106 | 13.6 min |
| GLM | 6 | ¥0（免费档） | 37.0 min（限流拖慢） |
| Qwen | 6 | ¥0.103 | 10.4 min |
| **合计** | **18** | **¥2.208** | **61.0 min** |

价格仅为公开费率估算，以账单为准；运行时间和成本按题目要求单列，不计入 3 次调用预算。

## 四、核心发现（诚实边界）

1. **repair 在唯一失败样本上有效**：`animal_deepseek_oneshot` 因 `Identifier 'wheelGroup' has already been declared` 起不来（drawCalls=0、1/5），其 repair 版本 5/5、drawCalls=5539。这是 matched budget 下 repair 优于 one-shot 的直接证据——**但只有 1 个失败样本，不足以统计推广**。其余 8 个 prompt×模型组合两边都过，repair 无从体现增益。

2. **自动门禁区分度低**：18 个 cell 中 17 个 G1–G5 全过。门禁只能证明"能启动、无报错、有绘制、控件可动、源码合规"，**不能证明画得对**。这决定了视觉项必须靠盲评，不能拿门禁当结论。

3. **门禁存在真实盲点**：`animal_qwen_repair` 的 `distinctFrames=1`（四个相位帧完全相同，即动画静止）却仍 5/5 通过——因为 G4 只判 `cameraMoved`，`distinctFrames` 未纳入门禁。该 artifact 的踩踏协调性（H2）应重点盲评。这是 harness 的已知局限，已如实标注，未事后修改门禁标准。

4. **门禁全过 ≠ 视觉达标**：初检发现 GLM main/oneshot 虽 5/5，但鹈鹕身体严重错位（头悬在轮上方、身体倒挂），H1/H2 应在 2 分左右。再次印证题目为何要求盲评视觉标准。

5. **provider 工程差异**：DeepSeek 主端点 4096 token 截断需续写；GLM 免费档 429 需长退避；Qwen 中途欠费。这些都是运行期外部约束，已通过脚本重试/续写处理或如实记为 blocker，不影响实验设计的可比性。

6. **held-out 检验的是方法与结论的泛化边界，有两面证据**：
   - **正面**：唯一支撑 repair 增益的失败样本 `animal_deepseek_oneshot` 来自 held-out 变体 animal，而 main 才是开发集（Step 1 冒烟、Step 2 repair 调试都在 main 上打磨）。因此 repair 的关键证据不是在调过工具的样本上刷出来的。
   - **反面**：泛化确实暴露过问题——初版 rubric 的 H2 写成"踩踏—腿—车轮协调"，但滑板无踏板、独轮车只有一个轮子，同一把尺子语义错配，导致第一轮盲评整轮作废（见 `../step1/rubric.md`）。
   - 因此 held-out 的作用是暴露我们方法和结论的边界，**不是**证明"模型没背题"（模型零样本、无训练，无从记忆）。

## 五、Blocker 处理

- **Qwen 欠费（已解除）**：批量运行期间 Qwen 账户返回 `Arrearage / overdue-payment`（HTTP 400），6 个 cell 当时全部阻塞。用户续费后，清理空目录并用 `node run_batch.mjs --providers=qwen` 断点续跑，**6/6 全部补齐**，结果表与盲评包已重新生成。当前无遗留 blocker。
- **GLM 限流（已缓解）**：免费档 429，通过 429 长退避（10/20/30/60s + 抖动）与 cell 间隔 20s 处理，6/6 全部完成。

## 六、盲评与最终结果

题目要求 "a short blinded rubric for visual criteria"——用盲评尺子打 H1（视觉可辨识度）、H2（踩踏–腿部–车轮协调性）、H3（交互控件）。按 `../step1/rubric.md` 最终版执行：**单人盲评、隐藏模型/条件但暴露任务类别、H3 因静态截图证据不足记 N/A**。

**盲评协议有一次关键修正**：最初 `out/blind_pack/` 隐藏了 prompt 类别，导致评分者把 H2（踩踏协调）误用到滑板和独轮车上，那一轮评分整轮作废。修正后的有效盲评包按类别分子目录、CSV 带 `global_order`/`category`/`folder` 对应，重建在 `out/blind_pack/`；作废包已移入 `_obsolete_archive/step3_blind_pack_v1_void/`，仅作留档。**盲必须精准：藏 model/condition，但要露任务类别**——这是本项目最重要的方法学教训。

**并表规则**：`success = G1–G5 全过 且 H1≥3 且 H2≥3`；无截图样本判失败、不计视觉均值；H3=N/A 不纳入判定。

### 最终结论（v2 有效数据）

| 指标 | 结果 |
|---|---|
| 最终 success | **3/18** |
| H1 / H2 均值 | **1.82 / 1.82** |
| one-shot | 2/9，H2 1.88 |
| repair | 1/9，H2 1.78 |
| 自动门禁 | one-shot 8/9、repair 9/9 |

1. **门禁与视觉是两码事**：17/18 门禁全过，但只有 3/18 最终成功。门禁能证明"能跑、能渲染、控件有响应"，证明不了视觉完成度。
2. **repair 只提升工程可运行性，不提升视觉**：门禁层 9/9 vs 8/9，但 H2 上 one-shot 反而略高（1.88 vs 1.78）。
3. **模型差异远大于条件差异**：DeepSeek 3/6（H2 3.40），GLM/Qwen 各 0/6（H2 1.17）；3 个成功样本全部来自 DeepSeek。
4. **只看狭义 A1 任务 `main`（6 cell）**：success 1/6、H2 2.50，唯一成功是 `main_deepseek_oneshot`。

## 七、交付清单（可复现包）

- `README.md` / `HANDOFF.md` / `SUMMARY.md` — 设计、交接、总结
- `prompts/` — 3 份冻结 prompt（main/animal/vehicle，SHA-256 见结果表）
- `lib/` + `run_trial.mjs` + `run_batch.mjs` + `collect_results.mjs` + `make_blind_pack.mjs` + `merge_scores.mjs` — 全部脚本
- `trials/<cell>/` — 587 个文件：全部生成 HTML、response、反馈 prompt、harness report、每相位截图、meta/summary
- `out/results_table.csv` / `.md` — 18-cell 自动门禁结果表
- `out/failures.json` — failure taxonomy（1 个 runtime error）
- `out/blind_pack/` — **有效**分类盲评包（按类别分目录、已评分）；首轮作废包在 `_obsolete_archive/step3_blind_pack_v1_void/`
- `out/final_results.csv` / `.md` + `out/rubric_sheet_snapshot.csv` — 盲评并表最终结果
- `out/batch_*.log` + `out/progress_*.jsonl` — 运行日志与进度
- harness：`../a1-mini-demo/runner.mjs`（G1–G5 + WebGL diagnostics，model-agnostic）

密钥从 `../step1/.env*` 读取，不写入任何交付文件。

## 八、一句话结论

在 3 次调用的匹配预算下，18-cell 对照跑完后：自动门禁层 repair 不劣于 one-shot（9/9 vs 8/9），唯一失败样本被 repair 救回；但人工盲评显示只有 **3/18** 最终成功、H2 均值 **1.82**，且 repair 在视觉上不升反降（1.78 vs 1.88）。**工程可运行性不等于视觉完成度，模型差异远大于条件差异，自动评分不能替代人工盲评。** 样本量与单人评分决定了这些只是方向性证据。
