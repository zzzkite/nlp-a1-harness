# Poster text — ready to paste into the CUHK-SZ A1 template

> Note: the poster itself is in English (the course template is English). The Chinese section at the bottom is a translation for review only.

Base: the course's `Poster_LLM_zzk` template (CSC6203 Large Language Models, CUHK-SZ), two-column A2 layout with four blocks: **Introduction / Methodology / Motivation / Results**. Each block below matches the template's word count and is written in English to fit the template. Replace the HuatuoGPT placeholder text block by block. Figure suggestions are marked `[FIGURE ...]` — place them where the template has its current pictures.

---

## Title area (replace the placeholders at top)

**Title:** From one sentence to an interactive 3D world: a procedural pelican on a bicycle and a hand-built harness

**Authors:** Zhang Zhikui

**Student ID:** 225040235

**Email:** 225040235@link.cuhk.edu.cn

**Subtitle (optional, under title):** Track A1, CUHK-SZ NLP Final Project — the harness is the contribution; the pelican is one test case.

---

## Introduction  (≈ template's 180 words; goes in the top-left box)

In this project we study how to measure browser-generated 3D scenes, not how to make one scene prettier. The course prompt asks a model to return a single runnable three.js HTML file of a pelican riding a bicycle: procedural geometry, pedaling that follows the pedals, wheels that rotate consistently. We turn this into an execution-based benchmark. A model-agnostic harness runs each artifact in an isolated headless browser, instruments WebGL draw calls before page scripts load, captures four fixed pedal phases plus one camera replay, and applies automated launch gates before any human scoring. The research question is: at a matched call budget, does a repair loop that receives executable text feedback beat one-shot generation? We freeze the prompt and rubric in advance, define H2 (pedal–leg–wheel coordination) as the single primary blind metric, and test three LLMs across three prompts and two conditions. Our finding is negative but informative: automated gates pass in 17/18 cells while blinded success is only 3/18. Four follow-up studies all fail to stably raise H2. We therefore present the harness and evaluation protocol as the contribution, with the pelican as one test case.

`[FIGURE 1 — place in/next to this box: the 2×2 screenshot panel from the report, `report/figures/pelican_bicycle_high.png`, `pelican_bicycle_low.png`, `flamingo_unicycle.png`, `pelican_skateboard.png`. This replaces the HuatuoGPT intro illustration.]`

---

## Methodology  (≈ template's 180 words; top-right box, under the existing flow-diagram slot)

`[FIGURE 2 — the template's method flow diagram slot. Ready-to-paste PNGs in poster/figures/ (template-matched yellow/purple style): methodology_pipeline.png (7-step flow), methodology_two_layers.png (mind map: automated gates vs blind human), methodology_budget_table.png (one-shot vs repair budget). Pick one or two that fit the slot.]`

**I. Two measurement layers.**
The harness separates "can it run" from "does it look right." Before page scripts run, `addInitScript` wraps WebGL `drawElements`/`drawArrays`, so no model-side hook is needed. Gates G1–G5 check launch, console/page errors, real rendering, controls, and source compliance (no SVG, 2D canvas, external models, or prerendered animation). Later studies add four source-level geometry assertions (G6–G9) and a camera-motion proxy (G10). Each artifact yields four phase frames plus one camera replay — the five screenshots the rubric describes. Human scoring is blind to model, condition, and sample but reveals the task category: a skateboard has no pedals and a unicycle has one wheel, so hiding the category makes H2 undefined.

**II. Matched budget and text feedback.**
Each cell gets exactly three model calls: one-shot = three independent samples (temperature 0.8) with the best gate result; repair = one generation plus two diagnostic repairs (temperature 0). Screenshot feedback was ruled out — GLM returned HTTP 400 and Qwen ignored images — so structured text diagnostics became the common language shared by all three models. A cell is a success only if all gates pass and H1 ≥ 3 and H2 ≥ 3.

---

## Motivation  (left-middle box; template has a screenshot + a comparison table + two QR codes)

`[FIGURE 3 — replace the template's Chinese chat screenshot with a conceptual diagram: motivation_conflation.png ("one screenshot" → three questions: launch / recognizable / coordinated). No pelican screenshot needed here — the Introduction already has those.]`

**Why a harness, not a screenshot?** Generated HTML is executable code, not a picture. One screenshot conflates three properties — whether it launches, renders a recognizable scene, and coordinates motion. Our harness separates them. It caught a duplicated `pedalMat` declaration that raised a page error (G1/G3 fail, G5 still passes), and later a sample with four identical frames that passed all launch gates. Screenshot-only review misses both.

| Layer | What it checks | Result |
|---|---|---|
| Automated gates (G1–G5) | launch, errors, render, controls, source | 17/18 cells pass |
| Blind human H1/H2 | identifiability, coordination | 3/18 success |
| Automatic proxies | pixel / geometry / camera | saturate or r < 0.26 |

`[FIGURE 4 — replace the template's comparison table with motivation_layer_table.png (three layers: automated gates 17/18 pass, blind human 3/18 success, proxies saturate). No QR codes needed — print the repo URL https://github.com/zzzkite/nlp-a1-harness as plain text in the footer instead.]`

---

## Results  (right-middle box; template has two evaluation heatmaps + a conclusion paragraph)

`[FIGURE 5 — replace the two heatmaps with the three ready-to-paste PNGs in report/figure/: (a) gates_vs_success.png (8/9 & 9/9 gates vs 2/9 & 1/9 blind success), (b) h2_by_model.png (DeepSeek 3.40 vs GLM/Qwen 1.17, success in parentheses), (c) h1_h2_across_arms.png (H1/H2 across 11 arms). Same data as the 6-page report, rendered poster-style.]`

**Step 3 — main result.** Gates and blind success diverge: automated checks pass in 17/18 cells, yet only 3/18 succeed under blind scoring. Repair fixes "can it run," not "does it look right"; model differences dwarf condition differences.

**Steps 4–7 — follow-ups.** Four harness variants (feedback wording, geometry constraints, full expert knowledge, minimal visual contract) were tested at matched budget. None stably raised the primary metric: geometry and proxy scores improved while blind H2 did not, the full expert contract scored below its own baseline, and blind-scoring noise matched the effect sizes.

**Conclusion.** The deliverable is a reproducible, model-agnostic harness — isolated execution, error capture, phase frames, camera replay, gates, and a blind rubric — that survives cross-model and held-out testing. The finding is clear: model identity dominates, repair improves launch but not coordination, and no harness variant stably raises visual quality. The pelican is one test case.

---

## Notes for pasting

- Total body text ≈ 700 words across the four blocks, close to the HuatuoGPT template's density. If a block overflows, cut the last sentence of its conclusion paragraph first.
- Keep the template's yellow section headers (Introduction / Methodology / Motivation / Results), purple header/footer bars, and CUHK-SZ logo.
- The template's bottom-center website row (HuatuoGPT Demo / Github) → replace with the GitHub repo URL and, if you have one, a demo/result page.
- All numbers above are cross-checked against `RESULT.md` and the 6-page report `report/main.pdf`. Do not change a number without re-checking those files.
- Ready-to-paste figures: `poster/figures/*.png` (Methodology + Motivation) and `report/figure/*.png` (Results), all rendered at 2× for crisp printing. Methodology: `methodology_pipeline.png`, `methodology_two_layers.png`, `methodology_budget_table.png`. Motivation: `motivation_conflation.png`, `motivation_layer_table.png`. Results: `gates_vs_success.png`, `h2_by_model.png`, `h1_h2_across_arms.png`. Source HTML + renderer: `poster/figures/figures.html`, `poster/figures/render.mjs`, `report/figure/results.html`, `report/figure/render.mjs`. The three pelican screenshots belong in Introduction (already placed); no QR codes needed.

---
---

# 中文版（仅审核对照，海报本身用英文）

> 以下为上面英文稿的逐段对照翻译，方便你审核。海报模板是英文（CUHK-SZ 课程模板），实际粘贴请用英文部分。

基础：课程提供的 `Poster_LLM_zzk` 模板（CSC6203 Large Language Models，香港中文大学深圳），A2 两栏布局，四个区块：**Introduction / Methodology / Motivation / Results**。下面每块字数与模板相当。逐块替换 HuatuoGPT 的占位文字。配图建议用 `[FIGURE ...]` 标出，放在模板现有图片的位置。

---

## 标题区（替换顶部占位符）

**标题：** 从一句话到交互式 3D 世界：程序化生成的骑车鹈鹕与手工搭建的 harness

**作者：** 张智奎

**学号：** 225040235

**邮箱：** 225040235@link.cuhk.edu.cn

**副标题（可选，标题下方）：** Track A1，CUHK-SZ NLP Final Project —— harness 才是贡献，鹈鹕只是一个测试用例。

---

## Introduction（约 180 词，放左上框）

本项目研究如何**测量**浏览器生成的 3D 场景，而不是把某一个场景画得更好看。课程要求模型返回一个可运行的 three.js HTML 文件：一只骑车的鹈鹕，程序化几何构建，踩踏跟随踏板、车轮一致旋转。我们把它变成一个执行式基准。一个与模型无关的 harness 在隔离的无头浏览器里运行每个产物，在页面脚本加载前注入 WebGL draw call 插桩，抓取四个固定踩踏相位帧加一张相机重放图，并在任何人工评分之前先跑自动启动门禁。研究问题是：在匹配调用预算下，接收可执行文本反馈的修复循环能否胜过一次生成？我们预先冻结 prompt 与 rubric，把 H2（踩踏—腿—车轮协调度）定为唯一的盲评主指标，在三个 prompt、两种条件上测试三个 LLM。我们的发现是负面的但有信息量：自动门禁在 17/18 个 cell 通过，而盲评成功只有 3/18。四项后续研究都未能稳定提升 H2。因此我们把 harness 与评测协议作为贡献，鹈鹕只是一个测试用例。

`[配图 1 — 放在本框内或旁边：报告里的 2×2 截图面板，`report/figures/pelican_bicycle_high.png`、`pelican_bicycle_low.png`、`flamingo_unicycle.png`、`pelican_skateboard.png`。替换 HuatuoGPT 的介绍插图。]`

---

## Methodology（约 180 词，右上框，放在模板流程图槽下方）

`[配图 2 — 模板的方法流程图槽。poster/figures/ 下已备好可直接粘贴的 PNG（沿用模板黄/紫配色）：methodology_pipeline.png（7 步流程）、methodology_two_layers.png（思维导图：自动门禁 vs 人工盲评）、methodology_budget_table.png（一次生成 vs 修复的预算对照）。按槽位大小选一两张。]`

**I. 两层测量。**
harness 把"能不能跑"与"画得对不对"分开。在页面脚本运行前，`addInitScript` 包装 WebGL 的 `drawElements`/`drawArrays`，因此不需要模型侧埋点。门禁 G1–G5 检查启动、console/page 错误、真实渲染、控件、源码合规（不用 SVG、2D canvas、外部模型、预渲染动画）。后续研究增加四条源码级几何断言（G6–G9）和一个相机运动代理（G10）。每个产物产出四张相位帧加一张相机重放——即 rubric 描述的五张截图。人工评分对模型、条件、样本盲，但**显示任务类别**：滑板没有踏板、独轮车只有一个轮，隐藏类别会让 H2 无法定义。

**II. 匹配预算与文本反馈。**
每个 cell 恰好三次模型调用：一次生成 = 三个独立样本（温度 0.8），取门禁最好者；修复 = 一次生成 + 两次诊断修复（温度 0）。截图反馈被排除——GLM 返回 HTTP 400、Qwen 忽略图片——所以结构化文本诊断成为三个模型共用的语言。一个 cell 只有门禁全过且 H1 ≥ 3、H2 ≥ 3 才算成功。

---

## Motivation（左中框；模板是一张截图 + 一个对比表 + 两个二维码）

`[配图 3 — 把模板的中文对话截图换成概念图 motivation_conflation.png（"一张截图" → 三个问题：能否启动 / 是否可辨认 / 运动是否协调）。这里不再用鹈鹕截图，Introduction 里已经放了。]`

**为什么要 harness，不要截图？** 生成的 HTML 是可执行代码，不是图片。一张截图会把三件事混在一起——能否启动、能否渲染出可辨认的场景、能否协调运动。我们的 harness 把它们分开。它抓到过 `pedalMat` 重复声明触发页面错误（G1/G3 失败、G5 仍通过），也抓到过四帧完全相同却通过全部启动门禁的样本。只看截图会漏掉这两类。

| 层 | 检查什么 | 结果 |
|---|---|---|
| 自动门禁（G1–G5） | 启动、错误、渲染、控件、源码 | 17/18 个 cell 通过 |
| 人工盲评 H1/H2 | 可辨识度、协调度 | 3/18 成功 |
| 自动代理 | 像素 / 几何 / 相机 | 饱和或 r < 0.26 |

`[配图 4 — 把模板的对比表换成 motivation_layer_table.png（三层：自动门禁 17/18 通过、人工盲评 3/18 成功、代理饱和）。不需要二维码——仓库地址 https://github.com/zzzkite/nlp-a1-harness 直接以纯文本放在页脚即可。]`

---

## Results（右中框；模板是两张评测热力图 + 一段结论）

`[配图 5 — 把两张热力图换成 report/figure/ 下三张可直接粘贴的 PNG：(a) gates_vs_success.png（门禁 8/9、9/9 对盲评成功 2/9、1/9），(b) h2_by_model.png（DeepSeek 3.40 对 GLM/Qwen 1.17，括号为成功数），(c) h1_h2_across_arms.png（11 个臂的 H1/H2）。数据与 6 页报告一致，海报风格重绘。]`

**Step 3 — 主结果。** 门禁与盲评结果背离：自动检查在 17/18 个 cell 通过，但盲评成功只有 3/18。修复解决"能不能跑"，不解决"画得对不对"；模型差异远大于条件差异。

**Steps 4–7 — 后续实验。** 在匹配预算下测试了四种 harness 变体（反馈话术、几何约束、全量专家知识、极简视觉契约）。没有一种能稳定提升主指标：几何与代理分数上升，但盲评 H2 没有；全量专家契约得分低于自身基线；盲评噪声与测出的效应同量级。

**结论。** 交付物是一个可复现、与模型无关的 harness——隔离执行、错误捕获、相位帧、相机重放、门禁、盲评 rubric——经得起跨模型与留存变体测试。发现清楚：模型身份主导结果，修复提升启动率却不提升协调度，没有任何 harness 变体能稳定提升视觉质量。鹈鹕只是一个测试用例。

---

## 粘贴注意事项

- 四块正文合计约 700 词，接近 HuatuoGPT 模板的文字密度。若某块溢出，先删该块结论段最后一句。
- 保留模板的黄色分区标题（Introduction / Methodology / Motivation / Results）、紫色页眉页脚条、CUHK-SZ 校徽。
- 模板底部中间的网站行（HuatuoGPT Demo / Github）→ 换成 GitHub 仓库 URL，如有 demo/结果页也一并放上。
- 上面所有数字都与 `RESULT.md` 和 6 页报告 `report/main.pdf` 交叉核对过。改数字前务必回查这两份文件。
- 可直接粘贴的图：`poster/figures/*.png`（Methodology + Motivation）和 `report/figure/*.png`（Results），均为 2× 分辨率，打印清晰。Methodology：`methodology_pipeline.png`、`methodology_two_layers.png`、`methodology_budget_table.png`；Motivation：`motivation_conflation.png`、`motivation_layer_table.png`；Results：`gates_vs_success.png`、`h2_by_model.png`、`h1_h2_across_arms.png`。源文件：`poster/figures/figures.html`、`render.mjs`，`report/figure/results.html`、`render.mjs`。三张鹈鹕截图放 Introduction（已放好）；不需要二维码。
