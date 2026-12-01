# Step 2 — repair loop and rendered evidence validation

## What this step does

Aligned with the Compare requirement of the A1 brief: validate whether **the repair loop that feeds browser errors and rendered evidence back to the model** actually improves the artifact. This is only a **small-sample closed-loop validation**, not a formal controlled experiment (formal trials / held-out / blinded evaluation are in step 3).

Original brief:
> a repair loop that receives browser errors and rendered evidence, at a matched call budget

Track A research question, original text:
> Which kind of feedback matters: error text, test results, rendered evidence, or a profiler trace? Which one gives the largest gain per extra call?

## An important design correction (2026-11-26 11:57)

Initially "rendered evidence" was implemented directly as "feeding screenshot images to the model". **This was a misreading**:

- The brief only says the harness should "capture fixed viewpoints and pedal phases"; these screenshots serve Measure's blinded rubric and Deliver's screenshots per phase; **there is no requirement to feed them to the model**.
- Track A lists "rendered evidence" and "error text" side by side as **different feedback types**, indicating it is a variable to be compared, not a fixed modality.
- Feeding images introduces a confound the brief does not have (the model's visual capability) and excludes GLM/Qwen from the full repair condition.

**Correction**: rendered evidence = **structured rendering diagnostics measured by the harness in the isolated browser (plain-text intermediate output)**, which the model can receive without seeing any image; the `image` level is retained for exploration.

## What rendered diagnostics contain (new in the harness)

`a1-mini-demo/runner.mjs` uses `addInitScript` to intercept `HTMLCanvasElement.getContext` before page scripts and wraps WebGL's `drawElements/drawArrays/(*Instanced)`, so it can measure **without relying on the model exposing `window.__A1__`**:

- `webglDrawCalls` / `webglTriangles` — actual rendering volume
- `animationFrames` — number of rAF calls
- `distinctFrames` — how many of the four fixed-phase screenshots differ (whether the animation is actually moving)
- `adjacentFrameDiffRatios` — pixel diff ratio between adjacent frames
- `cameraDragDiffRatio` — screenshot diff before/after dragging (G4)
- `sourceViolations` — G5 source-compliance scan results (SVG / 2d canvas / external models / video)

The report also adds `gates` (per-item G1–G5 verdicts). This is the unified measurement protocol to be used in the formal experiment.

## Three feedback levels

| Level | Fed-back content | Corresponding term in the brief |
|---|---|---|
| `error` | console/page errors only | error text |
| `diag` (default) | errors + structured rendering diagnostics | rendered evidence |
| `image` | errors + diagnostics + screenshots (vision models only) | extra exploration |

GLM/Qwen do not support image input, so `image` automatically falls back to `diag`.

## Files

- `README.md` — this document
- `probe_multimodal.mjs` — probes whether a model accepts image input
- `repair.mjs` — main repair-loop script (`--provider` / `--feedback` / `--rounds` / `--v1`)
- `trials/<id>/` — complete trace for each round

## Running

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/step2"
node probe_multimodal.mjs

node repair.mjs --provider=deepseek --feedback=diag --rounds=1
node repair.mjs --provider=deepseek --feedback=error --rounds=1
node repair.mjs --provider=deepseek --feedback=image --rounds=1
# non-vision model: node repair.mjs --provider=glm --feedback=diag --rounds=1
```

Keys are not written into this directory; they are always read from `../step1/.env*`.

## Results obtained (2026-11-26 12:03)

### 1. Multimodal probing

| Model | Image input | Evidence |
|---|---|---|
| DeepSeek `deepseek-chat` | ✅ accepted | `prompt_tokens=597`, answered "robot" |
| GLM `glm-4.7-flash` | ❌ rejected | HTTP 400, content.type only allows `text` |
| Qwen `qwen3-coder-flash` | ❌ ignored | answered "cannot see any image", `prompt_tokens=23` |

### 2. Harness upgrade validation

Re-ran with the Qwen artifact: without any hook it measured `drawCalls=4200`, `triangles=295500`, `distinctFrames=4`, and G1–G5 all passed. This proves rendered evidence can be structured and model-agnostic.

### 3. Three-level comparison of the repair closed loop

Unified v1 = the GLM-4-flash failure sample (`pelicanMesh is not defined`), repaired by DeepSeek for 1 round, all measured before/after with the enhanced harness:

| feedback | trial | gates before | gates after | continuations | improved |
|---|---|---|---|---|---|
| `error` | `...04-02-38-748Z_repair_deepseek_error_deepseek-chat` | G1/G3/G4 fail, drawCalls=0 | G1–G5 all pass, drawCalls=5278 | 0 | ✅ |
| `diag` | `...03-58-44-284Z_repair_deepseek_diag_deepseek-chat` | G1/G3/G4 fail, drawCalls=0 | G1–G5 all pass, drawCalls=2756 | — | ✅ |
| `image` | `...04-01-41-415Z_repair_deepseek_image_deepseek-chat` | G1/G3/G4 fail, drawCalls=0 | G1–G5 all pass, drawCalls=3288 | — | ✅ |

**Process lesson**: the `error` level failed in the first round because the model output ballooned to 107KB and three continuations still did not close the HTML (`finish_reason=length`) — an output-control problem, not a feedback-information problem. After raising the continuation cap to 6 and re-running, all three levels succeeded under fair conditions. **This kind of truncation must be recorded as an independent failure type in the formal experiment.**

**Current conclusion (single sample)**: the closed loop works; for this "undefined variable" error class, error-only is sufficient and diag/image add no extra gain. This **cannot be generalized** — it is just 1 sample, 1 error type, 1 model. To answer the brief's "which feedback matters", a matched-budget comparison across multiple failure types is required.

Each trial's `trace.json` stores all before/after measurements; `round_1/` stores candidate.html / response.txt / meta.json / the harness report and screenshots, so it can be fully replayed.

## Subsequent actual execution (steps 3–5, completed)

> This section originally had a "next steps plan" written on 2026-11-26, whose item 5 read "two raters score H1–H3" as imagined at the time. Actual execution followed the final version of `../step1/rubric.md` and changed to **single-rater blinded evaluation, task category revealed, H3=N/A**. What follows is what actually happened; the original plan is kept only as a historical record.

1. **Formal trials (step 3, completed)**: 3 models × 3 prompts (main / flamingo on a unicycle / pelican on a skateboard) × 2 conditions = 18 cells; 3 calls per condition under a matched budget (one-shot = 3 samples take best; repair = 1 generation + 2 repairs); runtime and cost reported separately. GLM/Qwen do not support the `image` level; this is noted faithfully.
2. **Failure taxonomy (step 3, completed)**: see `step3/out/failures.json`, covering launch failures, no screenshots, static frames, occlusion, uncoordinated motion and other types.
3. **Held-out variants (step 3, completed)**: both variants — swapped animal (flamingo on a unicycle) and swapped vehicle (pelican on a skateboard) — were frozen and run through both conditions.
4. **Blinded evaluation + results table (formal experiment, completed)**: following the final version of `../step1/rubric.md` — random IDs, shuffled order, **single-rater** blinded evaluation, task category revealed, H3=N/A; results table in `step3/out/final_results.csv`.
5. **Harness-improvement pilot (step 4, completed)**: a three-arm pilot of visual diagnostic cards and best-of-N screening, validated by an independent blinded evaluation (see `step4/pilot/BLIND_CONCLUSION.md`).
6. **Reproducibility package**: the harness, all HTML, per-phase screenshots, rubric sheets, traces, and README environment versions, distributed across `step1/`–`step5/`.

### Subsequent correction to the Step 2 conclusion

Step 2 had concluded, based on a single sample (undefined-variable error class), that "error-only is sufficient and diag/image add no extra gain". This conclusion **was not supported as a general rule by the formal experiment**: step 4 showed repair does not improve visual H2; step 4 showed diagnostic feedback (`visual_repair`) even scored below pure screening (`visual_rank`) in blinded evaluation. Step 2's value lies in **validating the closed-loop pipeline and the correctness of the feedback taxonomy**, not in giving the final answer to "which feedback is best".

## Review record (2026-11-27)

- Reviewed against the final version of `../step1/rubric.md`: the positioning of rendered evidence as structured diagnostics is consistent with the brief; no change to the core protocol needed.
- Fix: `repair.mjs`'s `pickShot()` no longer hardcodes `step1` as the screenshot path base; a report directory was added as a fallback base, so `--v1` can fetch images from any specified artifact.
- Fix: the "next steps plan" wording above about two raters / H1–H3 was updated to the actual single-rater / H3=N/A execution, with its historical source noted.

## Review re-run (2026-11-27)

Full re-run after the fixes, everything passed:

| Check | Command | Result |
|---|---|---|
| Syntax | `node --check repair.mjs` / `probe_multimodal.mjs` | Passed |
| Multimodal probing | `node probe_multimodal.mjs` | Reproduced consistently: DeepSeek accepts images, GLM 400 rejects, Qwen ignores |
| repair `diag` | `--feedback=diag --rounds=1` | error 1→0, controls false→true, gates false→true, improved=true |
| repair `error` | `--feedback=error --rounds=1` | Same as above, improved=true |
| repair `image` + non-step1 v1 | `--feedback=image --v1=<step2 trial>/round_1` | Ran through; `screenshot_used=frame_0.png`, proving both path fixes work |

All three repair trials have `prompt_sha256` = `5716dd82…`, identical to the frozen prompt. Trial IDs: `...06-33-42...` (diag), `...06-34-34...` (error), `...06-35-42...` (image).

# 中文版

# Step 2 — repair loop 与 rendered evidence 验证

## 这一步要干什么

对齐 A1 题目的 Compare 要求：验证 **"把浏览器错误和渲染证据回灌给模型"的修复循环** 是否真的能改善 artifact。这里只做**小样本闭环验证**，不是正式对照实验（正式 trials / held-out / 盲评在 step 3）。

题目原文：
> a repair loop that receives browser errors and rendered evidence, at a matched call budget

Track A 研究问题原文：
> Which kind of feedback matters: error text, test results, rendered evidence, or a profiler trace? Which one gives the largest gain per extra call?

## 一个重要的设计修正（2026-11-26 11:57）

最初把 "rendered evidence" 直接实现成"把截图图片喂给模型"。**这是误读**：

- 题目只说 harness "capture fixed viewpoints and pedal phases"，这些截图服务于 Measure 的 blinded rubric 和 Deliver 的 screenshots per phase，**没有要求喂给模型**。
- Track A 把 "rendered evidence" 和 "error text" 并列为**不同的反馈类型**，说明它是一个待比较的变量，不是固定模态。
- 喂图片会引入题目没有的混淆变量（模型视觉能力），并把 GLM/Qwen 排除在完整 repair 条件之外。

**修正方案**：rendered evidence = harness 在隔离浏览器里测出的**结构化渲染诊断（纯文本中间输出）**，模型不看图也能收到；同时保留 `image` 档做探索。

## rendered diagnostics 包含什么（harness 新增）

`a1-mini-demo/runner.mjs` 用 `addInitScript` 在页面脚本前拦截 `HTMLCanvasElement.getContext`，包裹 WebGL 的 `drawElements/drawArrays/(*Instanced)`，因此**不依赖模型暴露 `window.__A1__`** 也能测到：

- `webglDrawCalls` / `webglTriangles` — 真实渲染量
- `animationFrames` — rAF 次数
- `distinctFrames` — 四个固定相位截图中有几张不同（动画是否在动）
- `adjacentFrameDiffRatios` — 相邻帧像素 diff 比例
- `cameraDragDiffRatio` — 拖拽前后截图 diff（G4）
- `sourceViolations` — G5 源码合规扫描结果（SVG / 2d canvas / 外部模型 / video）

report 还新增 `gates`（G1–G5 逐项判定）。这是正式实验要用的统一测量协议。

## feedback 三档

| 档 | 回灌内容 | 对应题目 |
|---|---|---|
| `error` | 仅 console/page error | error text |
| `diag`（默认） | error + 结构化渲染诊断 | rendered evidence |
| `image` | error + 诊断 + 截图（仅视觉模型） | 额外探索 |

GLM/Qwen 不支持图片输入，`image` 会自动降级为 `diag`。

## 文件

- `README.md` — 本说明
- `probe_multimodal.mjs` — 探测模型是否接受图片输入
- `repair.mjs` — 修复循环主脚本（`--provider` / `--feedback` / `--rounds` / `--v1`）
- `trials/<id>/` — 每轮完整 trace

## 运行

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/step2"
node probe_multimodal.mjs

node repair.mjs --provider=deepseek --feedback=diag --rounds=1
node repair.mjs --provider=deepseek --feedback=error --rounds=1
node repair.mjs --provider=deepseek --feedback=image --rounds=1
# 非视觉模型：node repair.mjs --provider=glm --feedback=diag --rounds=1
```

密钥不写进本目录，统一从 `../step1/.env*` 读取。

## 已进行的结果（2026-11-26 12:03）

### 1. 多模态探测

| 模型 | 图片输入 | 证据 |
|---|---|---|
| DeepSeek `deepseek-chat` | ✅ 接受 | `prompt_tokens=597`，回答 "robot" |
| GLM `glm-4.7-flash` | ❌ 拒绝 | HTTP 400，content.type 只允许 `text` |
| Qwen `qwen3-coder-flash` | ❌ 忽略 | 回答 "cannot see any image"，`prompt_tokens=23` |

### 2. harness 升级验证

用 Qwen artifact 重跑：无需 hook 即测得 `drawCalls=4200`、`triangles=295500`、`distinctFrames=4`，G1–G5 全过。证明 rendered evidence 可结构化、model-agnostic。

### 3. repair 闭环三档对照

统一 v1 = GLM-4-flash 失败样本（`pelicanMesh is not defined`），DeepSeek 修 1 轮，全部使用增强后的 harness 测量 before/after：

| feedback | trial | before 门禁 | after 门禁 | 续写 | improved |
|---|---|---|---|---|---|
| `error` | `...04-02-38-748Z_repair_deepseek_error_deepseek-chat` | G1/G3/G4 fail, drawCalls=0 | G1–G5 全过, drawCalls=5278 | 0 | ✅ |
| `diag` | `...03-58-44-284Z_repair_deepseek_diag_deepseek-chat` | G1/G3/G4 fail, drawCalls=0 | G1–G5 全过, drawCalls=2756 | — | ✅ |
| `image` | `...04-01-41-415Z_repair_deepseek_image_deepseek-chat` | G1/G3/G4 fail, drawCalls=0 | G1–G5 全过, drawCalls=3288 | — | ✅ |

**过程教训**：第一轮 `error` 档曾失败，原因是模型输出膨胀到 107KB、续写 3 次仍未闭合 HTML（`finish_reason=length`），属输出控制问题而非反馈信息量问题。把续写上限提到 6 后重跑，三档在公平条件下都成功。**这类截断必须在正式实验里作为独立失败类型记录。**

**当前结论（单样本）**：闭环成立；对这个"未定义变量"类错误，error-only 已足够，diag/image 无额外增益。这**不能推广**——只是 1 个样本、1 个错误类型、1 个模型。要回答题目 "which feedback matters"，必须在多种失败类型上做 matched-budget 对照。

每个 trial 的 `trace.json` 存 before/after 全部测量，`round_1/` 存 candidate.html / response.txt / meta.json / harness report 与截图，可完整复演。

## 后续实际执行（step 3–5，已完成）

> 这一节原有"下一步计划"写于 2026-11-26，其中第 5 条按当时设想写的是"双评分者打 H1–H3"。实际执行已按 `../step1/rubric.md` 最终版改为**单人盲评、暴露任务类别、H3=N/A**。以下为实际发生的事，计划原文仅为历史记录。

1. **正式 trials（step 3，已完成）**：3 模型 × 3 prompt（main / 火烈鸟独轮车 / 鹈鹕滑板）× 2 条件 = 18 cell；每条件 3 次调用 matched budget（one-shot = 3 采样取最好，repair = 1 生成 + 2 修复）；运行时间与成本单独报告。GLM/Qwen 不支持 `image` 档，已如实标注。
2. **failure taxonomy（step 3，已完成）**：见 `step3/out/failures.json`，覆盖启动失败、无截图、静止画面、遮挡、动作不协调等类型。
3. **held-out variants（step 3，已完成）**：换动物（火烈鸟独轮车）、换载具（鹈鹕滑板）两个变体均已冻结并跑完两条件。
4. **盲评 + results table（正式实验，已完成）**：按 `../step1/rubric.md` 最终版——随机 ID、乱序、**单人**盲评、暴露任务类别、H3=N/A；results table 见 `step3/out/final_results.csv`。
5. **harness 改进 pilot（step 4，已完成）**：视觉诊断卡与 best-of-N 筛选的三 arm pilot，并通过独立盲评验证（见 `step4/pilot/BLIND_CONCLUSION.md`）。
6. **可复现包**：harness、全部 HTML、每相位截图、rubric sheets、trace、README 环境版本，分布在 `step1/`–`step5/`。

### 对 Step 2 结论的后续修正

Step 2 当时基于单样本（未定义变量类错误）得出"error-only 已足够，diag/image 无额外增益"。这个结论**没有被正式实验支持为普遍规律**：step 4 显示 repair 并不提升视觉 H2；step 4 显示诊断式 feedback（visual_repair）在盲评中甚至不如纯筛选（visual_rank）。Step 2 的价值在于**验证了闭环链路和 feedback 分类的正确性**，而不是给出了"哪种 feedback 最好"的最终答案。

## 复核记录（2026-11-27）

- 按 `../step1/rubric.md` 最终版复核：rendered evidence 的结构化诊断定位与题目一致，无需改动核心协议。
- 整改：`repair.mjs` 的 `pickShot()` 不再硬编码 `step1` 为截图路径基准，增加 report 目录作为回退基准，使 `--v1` 指定任意 artifact 都能取到图。
- 整改：上文"下一步计划"的双评分者/H1–H3 表述已更新为实际执行的单人/H3=N/A，并标注历史来源。
## 复核重跑（2026-11-27）

整改后完整重跑，全部通过：

| 验证项 | 命令 | 结果 |
|---|---|---|
| 语法 | `node --check repair.mjs` / `probe_multimodal.mjs` | 通过 |
| 多模态探测 | `node probe_multimodal.mjs` | 复现一致：DeepSeek 接受图、GLM 400 拒绝、Qwen 忽略 |
| repair `diag` | `--feedback=diag --rounds=1` | error 1→0、控件 false→true、门禁 false→true、improved=true |
| repair `error` | `--feedback=error --rounds=1` | 同上，improved=true |
| repair `image` + 非 step1 v1 | `--feedback=image --v1=<step2 trial>/round_1` | 跑通；`screenshot_used=frame_0.png`，证明两处路径整改生效 |

三次 repair trial 的 `prompt_sha256` 均为 `5716dd82…`，与冻结 prompt 一致。trial ID：`...06-33-42...`（diag）、`...06-34-34...`（error）、`...06-35-42...`（image）。
