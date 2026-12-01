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
