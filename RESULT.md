# Research Results — Track A1, CUHKSZ NLP Final Project

> *From one sentence to an interactive 3D world: a procedural pelican on a bicycle and a hand-built harness*
>
> A reproducible evaluation harness for browser-based 3D generation.
> Companion document: `README.md` (environment, keys, reproduction commands). All raw artifacts live under `step1/`–`step7/`.
> Status: all seven steps completed and deblinded · 2026-12-01.

---

## 1. Thesis in one paragraph

Around a single sentence — *"Create a polished, interactive three.js scene of a pelican riding a bicycle… Return one runnable HTML file"* — we built a **reproducible harness** that runs model-generated HTML in an isolated headless browser, captures console errors and multi-phase screenshots, replays a camera interaction, and scores the result with automated gates plus a human blind rubric. Under a **matched call budget** we compared one-shot generation against a repair loop, across three models and the required held-out variants. **The research contribution is the harness and the evaluation protocol; the pelican is only the test case.** The body of evidence is a chain of *negative* results: four successive attempts to improve the harness's constraint layer failed to stably raise visual quality, which is itself the finding.

## 2. The question, and where the research actually lives

The field's question is: **at the same call budget, does a loop that can see executable feedback beat one-shot generation — or repeated independent sampling? And how much does each extra success cost?** The model is just an API call; the engineering and the research live in three things: **isolation** (run untrusted HTML without letting it touch the host), **replay** (force the same deterministic phases and camera interaction every time), and **scoring** (separate "it runs" from "it looks right").

We deliberately did **not** start by comparing models. We first locked down the input and the ruler, because a comparison is only meaningful if the only thing allowed to vary is the variable under study. That decision shaped everything that followed: every apparent improvement had to survive a pre-registered scoring rule before we were willing to call it an improvement.

## 3. Method

### 3.1 Freeze the input before comparing anything

The course prompt was stored verbatim in `step1/prompt.txt` (SHA-256 `5716dd82…`), not a word changed — not even an article. Otherwise, when DeepSeek beat GLM we could not tell whether the model was stronger or that run's phrasing was luckier. We re-checked the hash across `step1/`, the minimal demo, and the formal experiments: identical, and identical to the course text.

The held-out variants (flamingo on a unicycle, pelican on a skateboard) were **pre-declared experimental conditions**, not ad-hoc edits to the main prompt. They are required by the brief. Since the three LLMs are frozen APIs used zero-shot, there is no "memorized prompt" to detect — the variants test whether **our method and conclusions** survive a change of task, not whether the model studied.

### 3.2 Freeze the ruler before any score exists

The rubric was frozen **before any score existed**: automated gates G1–G5 (launch, console clean, real rendering, controls, source compliance) plus human anchors H1 (visual identifiability), H2 (pedal–leg–wheel coordination, the single primary metric), H3 (interaction — **N/A** on static screenshots; controls are covered by gate G4). Success is a fixed formula: **all five gates pass AND H1 ≥ 3 AND H2 ≥ 3**. Gates and rubric are **serial layers**: an artifact that fails a gate never reaches human scoring (a zero-screenshot failure is recorded as a failure, not scored 1); only gate-clean artifacts are blind-rated.

Six principles, each learned from a real mistake:

1. **Dimensions must mean something on every variant.** Our first H2 said "pedal–leg–wheel coordination," but a skateboard has no pedals and a unicycle has one wheel — the first scoring round was voided.
2. **Anchors describe visible evidence, not intent.** "Feet roughly follow the pedals" can be seen; "natural, graceful posture" cannot be agreed on.
3. **Blind precisely: hide source variables, reveal the task category.** Model, condition and sample identity must be hidden; category must be visible, or rule 1 breaks again.
4. **One primary metric only.** H2 is it. Picking H1 after seeing the results would be data fishing.
5. **Define exceptions in advance.** No-screenshot → automatic failure, excluded from the mean; H3 → N/A, never filled in by guessing.
6. **Leave a version trail.** We are one rater, not the originally imagined two-plus-arbitrator setup; that clarification was written down before scoring. A later tidy rewrite kept a short changelog. Rule of thumb: **if a change would make the results look better, it is a new experiment and must be re-scored.**

### 3.3 Matched budget and a precise blind pack

Every cell gets exactly **3 model calls**: one-shot = 3 independent samples (temperature 0.8, because temperature 0 produces identical samples and makes best-of-3 meaningless) with the best gate result; repair = 1 generation + 2 diagnostic repairs. The blind pack hides model and condition but shows the category. The first version hid the category too, raters scored skateboard and unicycle as if they were a bicycle, and the entire round was discarded and re-run. **This is the project's most important methodological lesson: blur only what biases fairness, never the task itself.**

### 3.4 Two measurement layers, not one

| Layer | Who runs it | What it checks |
|---|---|---|
| Automated | harness scripts, no human | G1 launch, G2 console, G3 rendering, G4 controls, G5 source compliance |
| Human | single blind rater | H1 identifiability, H2 coordination; H3 = N/A |

G4 is *not* H3: it only checks whether the pixels change after a simulated drag (`cameraMoved`). It cannot tell whether the interaction feels right. Keeping these layers separate is the only reason we could later show that they disagree.

## 4. The research arc, step by step

Each step below follows the same logic: **why we did it → what we held fixed → what we found → what it taught us.**

### Step 0 (precondition) — Prove the pipe before designing the experiment

`a1-mini-demo/` established the minimal chain: `generate.mjs` calls the model for a single-file HTML; `runner.mjs` drives Playwright headless Chromium in an isolated context, captures console/page errors, takes fixed-phase screenshots, simulates a drag, and writes `report.json` plus images. This was not a result, it was a feasibility check: isolated rendering, error capture, screenshot persistence, and consumption of one HTML artifact all worked. **The harness as a research instrument had a floor to stand on.**

### Step 1 — Freeze the input, validate the chain

We upgraded the demo into a **model-agnostic harness**: it does not rely on the model exposing a hook, but injects an `addInitScript` wrapper around WebGL `drawElements`/`drawArrays` to measure draw calls, triangles, distinct frames, phase diffs and camera movement. Real-API smoke tests showed all three providers can produce complete HTML through the same frozen prompt; DeepSeek truncation (`finish_reason=length`) was solved with the beta endpoint plus chat-prefix continuation. The same harness correctly judged both a failing artifact (duplicate `pedalMat` declaration → pageError, G1/G3 fail, G5 still pass) and a clean one (G1–G5 pass, four phase frames, working camera). **Signal already visible here: gates all green does not mean the picture is good — a GLM smoke sample passed G1–G5 while the pelican looked like a grey egg.** After the final rubric merge we re-ran the chain: same hash, 4 phase frames + 1 replay image = the 5 screenshots the rubric describes.

### Step 2 — Feedback is text diagnostics, not screenshots

The brief lists feedback types (error text, rendered evidence, test results) as things to *compare* — "rendered evidence" means evidence measured after rendering, not necessarily an image. We probed image feedback across models: DeepSeek accepted it, GLM returned HTTP 400, Qwen ignored it. **Fixing screenshots as the feedback modality would have excluded GLM and Qwen from the repair condition entirely**, so structured text diagnostics became the common language. Three levels were defined — `error`, `diag`, `image`. On one failure (undefined `pelicanMesh`) all three drove error count 1→0, restored controls, and turned gates green. But that is **one sample, one error type, one model**: it proves the loop turns, not which feedback draws better. A process lesson: the `error` arm first failed because output ballooned to 107 KB and three continuations did not close the HTML — an output-control problem, not an information problem, so the continuation cap was raised to 6 before comparing.

### Step 3 — The main matched-budget experiment

An 18-cell matrix: 3 prompts × 3 models (DeepSeek/GLM/Qwen) × 2 conditions. The rationale for each required piece: matched calls make the comparison fair; a cross-model table exposes the largest effect source; held-out variants test our method's boundary. At the automated layer one-shot passed 8/9 and repair 9/9; the single failure (`animal_deepseek_oneshot`, 1/5, drawCalls=0 — zero screenshots) was rescued to 5/5 by repair — the **only** direct evidence that repair helps, and based on one sample. Notably `main` was our *development* set (Step 1 smoke, Step 2 repair debugging), yet the rescue came from the held-out `animal` cell: the key evidence was not manufactured by tool-tuning on the development prompt.

At the blind layer the story reversed: **success 3/18**, H1/H2 both **1.82/5**; DeepSeek 3/6 (H2 3.40) versus GLM and Qwen 0/6 each (H2 1.17); one-shot 2/9 (H2 1.88) versus repair 1/9 (H2 1.78). Three contributions: (1) the matched-budget comparison and cross-model table; (2) **exposing the limit of automated gates** — a sample with `distinctFrames=1` (four identical frames, a static picture) still passed 5/5 because G4 only checked camera motion, and GLM samples passed with heads floating above wheels; (3) held-out variants testing our *method's* boundary in both directions — positive (the rescue came from held-out) and negative (the rubric itself mismatched the variants, voiding round one). Every cell's response, HTML versions, feedback prompts, harness reports, screenshots, metadata and cost/time were stored (587 files, ~¥2.2, 61 min). **Conclusion: engineering runnability ≠ visual completeness; model differences dwarf condition differences; repair fixes "can it run", not "does it look right".**

### Step 4 — Feedback Lab: does more/better feedback help?

Step 3 compared *workflows*, not feedback *content*. So we fixed prompt (main), model (DeepSeek) and budget (3 calls), and varied only the feedback strategy across 6 arms of increasing information (`oneshot`, `error`, `diag`, `visual_card`, `manifest`, `hybrid`), 8 repeats each, 48 cells / 144 calls. A 9-cell pilot first showed the automatic `visualScore` was useless (100 in every arm) — a warning that became a theme. Overall H1 1.83 / H2 1.72, **success 1/47** (one `diag` sample had zero screenshots and was auto-failed). The best arm `manifest` reached only 2.25/2.00 and 1/8; the information-heavier `visual_card` and `hybrid` had the *lowest* H1 (1.63). Structured feedback tripled failure recovery (37.5% vs 12.5%) — but `visual_card` had high recovery and the lowest H1, so **"rescued" and "drawn well" are different things**. Five pixel heuristics correlated with human scores at |r| < 0.26 — the pixel proxy failed. Reading the 47 images exposed the real cause: cone-shaped beaks (a `ConeGeometry` tip reads as a spike on the head), hard-stacked parts with no connecting topology, and wheel axes used inconsistently (128× x, 28× z, 8× y across 48 HTML files). **The model lacks 3D spatial reasoning — geometry is a symbol to it, not a scene. More feedback information cannot fix that.**

### Step 5 — Move the intervention from feedback to generation

We decomposed "change the harness" into three things: feedback wording (exhausted in Step 4), measurement (a ruler, not a medicine — pixel heuristics had failed), and **generation constraints** (what the model sees before writing line one, never touched before). That made the controlled variable the *presence of generation constraints*, not the amount of feedback. Three arms: A = no generation constraint (Step 4 `manifest` artifacts reused), B = constraint scaffold injected in the *generation* round (named anchors `NECK_TIP`/`WHEEL_AXIS_Z`, `TubeGeometry` neck, `LatheGeometry` beak, shared kinematic constants), C = precise geometry-assertion instructions in the *repair* round. Four source-level assertions G6–G9 replaced the failed pixel heuristics. Geometry pass rate A 0.88/4 → B 3.25/4 → C 3.38/4; G6 (beak) and G9 (neck anchor) went 0/8 → 8/8; H1 1.88 → 2.25; H2 1.25 → 2.13 (B) / 2.00 (C); success 0/8 → 1/8 and 2/8. **But permutation tests were non-significant (p=0.113 / 0.395), and geo↔H2 correlation was only 0.39 (0.22 within B/C; G8 even −0.05).** Arm C rep3 passed all four assertions yet scored 1/1 — the camera faced away and the beak was invisible. **Geometry assertions are not a visual ruler; the next bottleneck is camera and composition.** Also an honest caveat: the reused Step-4 images scored H2 0.75 lower on re-rating — real batch drift, so comparisons only hold within one scoring batch.

### Step 6 — Search for the best harness: expert-knowledge injection

Step 4 ruled out feedback wording; Step 5 suggested constraints were worth pursuing. So the question became **which constraints, and how many?** We distilled online three.js expertise (official manual, Discover three.js, procedural-geometry skills, MDN canvas/DPR) into five checkable contracts — K1 skeleton, K2 coordinates/hierarchy, K3 geometry/topology, K4 kinematics, K5 camera/composition — and ran 12 arms (baseline E0; singles S1–S5; full F; leave-one-out F1–F5), 96 cells / 288 calls, 102 blind scores with 6 identical hidden anchors. Fixing main + DeepSeek + 3 calls + the repair-round geometry feedback meant the only variable was the generation-round injection. The design answers three questions at once: single-module effect `Si−E0`, total effect `F−E0`, and each module's marginal contribution `F−Fi`.

**The full contract was falsified:** H2 fell monotonically with module count (0 modules 1.50 → 1 1.93 → 4 1.68 → 5 1.25), and full injection (H1 1.13 / H2 1.25, 0/8) was worse than no injection (H1 1.88 / H2 1.50, 0/8). Leave-one-out contributions were almost all negative (removing K2/K3/K5 *raised* full H2 by 0.63/0.75/0.50) — modules compete for prompt budget rather than composing. The frozen rule (success → H2 → variance) picked **S3 (K3 only)**: H1 2.00 / H2 2.13 / success 3/8, +3 successes and +0.63 H2 over baseline — but p=0.4583 and the largest H2 SD (1.64), so a direction, not a stable winner. Automatic proxies saturated completely (geo 3.38–4.00, G10≈1, geo↔H2 r=0.277, G10↔H2 r=0.067). A high-score digression yielded the most actionable insight: both 4/5 samples came from *other* arms, and their shared features were plain — 3/4 front-side view with visible beak, large centered subject, an eye, feet on pedals. **It is not how much three.js one knows; it is whether the view, likeness and pedals are right.** A programmatic recheck of those features on 96 screenshots correlated with human scores below 0.18 — the pixel proxy failed a third time.

### Step 7 — The minimal visual-contract experiment

We turned those four features into one short **textual** visual contract V — not screenshot re-injection, which Step 2 had ruled out — and ran E0 / V / K3, 10 fresh samples each, repair round fixed. V **missed the pre-frozen criterion** (Δsuccess = −1, ΔH2 = +0.40 versus the best control; the bar was ≥2 more successes and ≥+0.5 H2), so no winner was declared. E0 1.70/1.70, 2/10; V 1.50/2.10, 1/10; K3 1.60/1.60, 0/10; all permutation p > 0.52. V produced the only perfect 4/5 sample, matching all four contracts — but its H2 SD was the highest (1.66) and 8 of 10 samples still scored 1–2. **V is a recipe for a perfect frame, not a stable recipe.** Rater anchors agreed 0/3 verbatim (H2 r=0.50), weaker than Step 6's 6/6 — real scoring drift, not a pairing error — so a 0.4–0.5 effect is the same size as the noise. G10 passed 30/30 with no variance; geo↔H2 0.405 but with no discriminative power.

## 5. Cross-cutting lessons

1. **"Runs" and "right" are separate variables, and we caught the gap three times.** GLM's grey egg in Step 1, `distinctFrames=1` passing 5/5 in Step 3, and Step 5's four-assertions-pass/1-score sample. Any future harness must score them separately or it will optimize the wrong thing.
2. **An automatic proxy that does not correlate is not a metric.** Pixel heuristics never exceeded |r| = 0.26; geometry assertions fell to 0.22 within arms; G10 saturated at ~1. Proxies are useful as diagnostic evidence and useless as an optimization target.
3. **Blindness must be precise.** Hide model/condition/sample; reveal category. Over-blinding destroyed an entire scoring round.
4. **Constraints compete, they do not accumulate.** Full expert injection scored below baseline; leave-one-out contributions were mostly negative. More prompt text is not more capability.
5. **The ruler has a resolution limit.** A 0.75 H2 batch drift between Step 4 and Step 5, 0/3 verbatim anchors in Step 7, and p values near 0.5 mean our 0.4–0.5 effects cannot be distinguished from scoring noise. This is a property of the measurement, not of the models.
6. **Held-out variants test the method, not model memory.** `main` was the development set; the one repair rescue came from held-out `animal`, which is why the evidence is not circular — and the rubric mismatch on the same variants is why we had to discard a scoring round.
7. **Success is cheap to declare and expensive to verify.** The only hard successes came from one model on a handful of cells; the cost/time table in `step3/out/results_table.csv` records what each one cost.

## 6. Results at a glance

| Step | Question | Headline result |
|---|---|---|
| 0–1 | Can the loop run, and how do we compare fairly? | Isolated chain validated on 3 providers; prompt + rubric frozen before scoring |
| 2 | What feedback modality works across models? | Text diagnostics; image feedback fails on GLM/Qwen; loop closes on one known error |
| 3 | one-shot vs repair, matched budget | Gates 17/18 vs blind success 3/18; repair rescues 1 launch failure, does not raise H2; model gap ≫ condition gap |
| 4 | Does richer feedback help? | Success 1/47; recovery 37.5% vs 12.5%; pixel proxies \|r\|<0.26 |
| 5 | Does generation-time geometry constraint help? | geo 0.88→3.25/3.38; G6/G9 0/8→8/8; H2 up but non-significant; geo↔H2 0.39 |
| 6 | Is the full expert contract optimal? | No — full H2 1.25 < baseline 1.50; best single K3 2.13 / 3/8, p=0.46 |
| 7 | Does a minimal visual contract reach the top? | Only 4/5 sample, but misses criterion; Δsuccess −1, ΔH2 +0.40; noise ≈ effect |

## 7. Nine conclusions

1. **The harness is the contribution; the picture is the test case.** A reproducible chain (isolated browser, error capture, phase screenshots, camera replay, gates, blind scoring) is worth more than any single pretty frame.
2. **Automated gates ≠ visual quality.** Artifacts passing G1–G5 can be unidentifiable, occluded, or completely static.
3. **Model differences dwarf condition differences.** DeepSeek H2 3.40 versus GLM/Qwen 1.17; one-shot and repair barely differ on H2 (1.88 vs 1.78).
4. **Repair/feedback improves runnability, not visual completion.** Structured feedback triples failure recovery but does not raise H2.
5. **Blind design determines scoring validity.** Hide model/condition; reveal task category — otherwise the rubric measures the wrong thing.
6. **Automatic visual proxies are unusable as targets.** Gates only test runnability; pixel heuristics never exceed |r| = 0.26; geometry and camera proxies saturate.
7. **Small samples + single rater = directional evidence.** No strong statistical generalization is claimed.
8. **More constraints are not better.** Full expert injection scored below baseline; modules compete for prompt budget.
9. **The bottleneck is not the harness's constraint layer.** Four consecutive rounds — feedback wording, geometry constraints, full expert knowledge, and a minimal visual contract — all failed to stably raise visual quality. H1 and H2 are independent dimensions, proxies failed three times, and scoring noise matches the effect size. **A1 requirements are met; the work should be delivered, not extended with another harness search.**

## 8. Scope, limitations, and deliberate non-actions

- A1's minimum — one-shot vs repair, matched budget, held-out animal/vehicle variants, automated + blind rubric, cross-model table — was **complete at Step 3**. Steps 4–7 are additional research, not requirements.
- Single rater, 8–18 samples per arm, H3 = N/A. We do not claim inter-rater agreement, significance, or that our ranking generalizes to other models or prompts.
- The 9-cell pilot is reported separately and **not pooled** into formal results; no scores were edited after seeing outcomes; no gate threshold was tuned to make results look better.
- **No Step 8.** Four negative results already answer the question; another arm would not change the conclusion. If resources allowed, the highest-value next step would be a second rater or 20+ samples for Step 7 — fixing the measurement resolution, not searching for another harness.
- Remaining deliverables are the poster and the 6-page report; construction details and reproduction commands are in `README.md`.

---

# 中文版

# 研究成果 — 香港中文大学（深圳）NLP 期末项目 Track A1

> *从一句话到交互式 3D 世界：程序化生成的骑车鹈鹕与手工搭建的 harness*
>
> 浏览器 3D 生成的可复现评测 harness。
> 配套文档：`README.md`（环境、密钥、复现命令）。全部原始产物位于 `step1/`–`step7/`。
> 状态：七步全部完成并解盲 · 2026-12-01。

---

## 1. 一句话论点

围绕一句话——*"Create a polished, interactive three.js scene of a pelican riding a bicycle… Return one runnable HTML file"*——我们建了一套**可复现的 harness**：把模型生成的 HTML 放进隔离的无头浏览器运行，捕获控制台错误与多相位截图，回放一次相机交互，再用自动门禁加人工盲评打分。在**匹配调用预算**下比较一次生成与修复循环，跨三个模型和题目要求的 held-out 变体。**研究贡献是 harness 与评测协议；鹈鹕只是测试用例。** 更准确地说，证据主体是一条**否定性证据链**：四次改进 harness 约束层的尝试都没能稳定提升视觉质量，这本身就是结论。

## 2. 研究问题，以及研究到底落在哪里

这个领域要问的是：**在相同调用预算下，一个能看到可执行反馈的循环，是否胜过一次生成、或多次独立采样？每多一次成功又花了多少钱？** 模型本身只是一次 API 调用，真正的工程与研究落在三件事上：**隔离**（让不可信 HTML 不碰宿主）、**回放**（每次强制相同的相位与相机动作）、**打分**（把"能跑"和"画得对"分开）。

我们刻意**没有**从比模型开始，而是先锁定输入与尺子——因为只有当唯一允许变化的量就是被研究的变量时，比较才有意义。这个决定贯穿始终：任何看似改进的东西，都必须先通过事前定好的评分规则，我们才愿意称之为改进。

## 3. 方法

### 3.1 比较之前先冻结输入

课程 prompt 逐字存入 `step1/prompt.txt`（SHA-256 `5716dd82…`），一个字不改，连冠词都不动。否则 DeepSeek 赢了 GLM，我们说不清是模型更强，还是那次措辞更巧。我们复核过 `step1/`、最小 demo、正式实验三处的哈希：完全一致，也与课程原文一致。

held-out 变体（火烈鸟独轮车、鹈鹕滑板）是**预先声明的实验条件**，不是对主 prompt 的临时改动，而且是题目明确要求的。三家 LLM 是冻结 API、零样本生成，不存在"背下 prompt"这回事——变体检验的是**我们的方法与结论**能否换任务后依然成立，而不是模型有没有背题。

### 3.2 出分之前先冻结尺子

rubric 在**任何分数产生之前**冻结：自动门禁 G1–G5（启动、控制台干净、真实渲染、控件、源码合规），加人工锚点 H1（视觉可辨识度）、H2（踏板—腿—车轮协调性，唯一主指标）、H3（交互——静态截图记 **N/A**，控件由 G4 覆盖）。成功写成死公式：**五道门禁全过 且 H1 ≥ 3 且 H2 ≥ 3**。门禁与人工层是**串联**的：门禁不过的 artifact 根本不进人工评分（零截图样本直接判失败、不按 1 分计），只有门禁全过的才做盲评。

六条原则，每条都来自真实的坑：

1. **维度必须对所有变体成立。** 最初的 H2 写"踩踏—腿—车轮协调"，可滑板没有踏板、独轮车只有一个轮——第一轮评分整轮作废。
2. **锚点写可见证据，不写意图。** "脚大致跟随踏板"能看；"动作自然、姿态优美"无法达成共识。
3. **精准地盲：藏来源变量，露任务类别。** 模型、条件、采样身份必须藏；类别必须可见，否则第 1 条的错配会重演。
4. **主指标只有一个。** 就是 H2。看完结果再改报 H1 是挑数据。
5. **例外规则预先定好。** 无截图 → 自动失败、不计入均分；H3 → N/A，不靠猜填充。
6. **变更要留痕。** 实际只有一位评分者，不是最初设想的"两人加仲裁"，这条澄清在出分前写明；后来 rubric 重写成干净最终版，仍保留简短版本记录。经验法则：**任何会让结果更好看的改动，都算新实验，必须重评。**

### 3.3 匹配预算与精准盲评包

每个 cell 恰好 **3 次模型调用**：one-shot = 3 次独立采样（温度 0.8——温度 0 的三个样本完全一样，best-of-3 没有意义）取门禁最好；repair = 1 次生成 + 2 次诊断修复。盲评包隐藏模型与条件，但显示类别。第一版把类别也藏了，评分者把滑板、独轮车都当自行车评，整轮作废重评。**这是本项目最重要的方法学教训：只模糊会破坏公平判断的无关变量，永远不要模糊任务本身。**

### 3.4 两层测量，不是一层

| 层 | 谁执行 | 检查什么 |
|---|---|---|
| 自动层 | harness 脚本，无需人 | G1 启动、G2 控制台、G3 渲染、G4 控件、G5 源码合规 |
| 人工层 | 单人盲评 | H1 可辨识度、H2 协调性；H3 = N/A |

G4 **不是** H3：它只看模拟拖拽后像素有没有变化（`cameraMoved`），判断不了交互手感。正是把两层分开，我们后来才能证明它们会给出相反结论。

## 4. 七步研究脉络

每一步都遵循同一逻辑：**为什么做 → 固定了什么 → 发现了什么 → 学到了什么。**

### Step 0（前置）— 先证明管道，再设计实验

`a1-mini-demo/` 建立了最小链路：`generate.mjs` 调模型生成单文件 HTML；`runner.mjs` 用 Playwright 无头 Chromium 在隔离环境运行、抓 console/page error、按固定相位截图、模拟拖拽，输出 `report.json` 与截图。这不是结果，而是可行性检查：隔离渲染、错误捕获、截图落盘、消费单个 HTML 都成立。**harness 作为研究工具有了立足之地。**

### Step 1 — 冻结输入，验证链路

把 demo 升级成 **model-agnostic harness**：不依赖模型暴露接口，而是用 `addInitScript` 包住 WebGL 的 `drawElements`/`drawArrays`，测量 draw calls、三角形数、不同帧数、相位差异与相机移动。真实 API 冒烟测试证明三家 provider 都能通过同一份冻结 prompt 产出完整 HTML；DeepSeek 截断（`finish_reason=length`）用 beta 端点加 chat-prefix 续写解决。同一个 harness 对失败样本（`pedalMat` 重复声明 → pageError，G1/G3 失败、G5 仍通过）和干净样本（G1–G5 全过、四相位帧、相机生效）都给出正确判定。**很早就浮现的信号：门禁全绿不等于画面好——GLM 冒烟样本 G1–G5 全过，截图里的鹈鹕却像个灰蛋。** 合入最终 rubric 后重跑，哈希不变，4 相位帧 + 1 重放图 = rubric 写的 5 张截图。

### Step 2 — 反馈是文本诊断，不是截图

题目把 feedback 类型（error text、rendered evidence、test results）列为**待比较变量**——"rendered evidence"指渲染后测到的证据，并非必须是图片。实测图片反馈：DeepSeek 接受，GLM 返回 HTTP 400，Qwen 忽略。**把截图固定为反馈模态，会让 GLM 与 Qwen 的 repair 条件根本跑不起来**，因此结构化文本诊断成为共同语言。定义三档 `error`、`diag`、`image`。在一个失败样本（未定义 `pelicanMesh`）上，三档都把 error 从 1 降到 0、控件恢复、门禁转绿。但这只是**一个样本、一种错误、一个模型**：证明循环能转，不证明哪种反馈画得更好。过程教训：`error` 档第一次因输出膨胀到 107 KB、续写三次未闭合 HTML 而失败——这是输出控制问题，不是信息量问题，于是把续写上限提到 6 再比较。

### Step 3 — 正式匹配预算实验

18-cell 矩阵：3 prompt × 3 模型（DeepSeek/GLM/Qwen）× 2 条件。每一块都有明确理由：匹配调用保证公平；跨模型表暴露最大效应来源；held-out 变体检验方法边界。自动层 one-shot 8/9、repair 9/9；唯一失败（`animal_deepseek_oneshot`，1/5、drawCalls=0、零截图）被 repair 救回 5/5——这是 repair 有效**唯一**的直接证据，且只有一个样本。值得注意的是，`main` 其实是**开发集**（Step 1 冒烟、Step 2 repair 调试都在它上面打磨），而那次救回恰好来自 held-out 的 `animal`——关键证据不是在调工具的地方刷出来的。

盲评层故事反转：**success 3/18**，H1/H2 均 **1.82/5**；DeepSeek 3/6（H2 3.40），GLM、Qwen 各 0/6（H2 1.17）；one-shot 2/9（H2 1.88）对 repair 1/9（H2 1.78）。三条贡献：(1) 完成 matched-budget 对照与跨模型结果表；(2) **暴露自动门禁的边界**——某样本 `distinctFrames=1`（四帧全同、画面静止）仍 5/5 通过，因为 G4 只看相机有没有动，GLM 样本也出现门禁全过却头悬在轮子上方；(3) held-out 双向检验方法边界——正面是救回来自 held-out，反面是尺子本身错配、第一轮评分作废。每个 cell 的 response、HTML 版本、反馈 prompt、harness 报告、截图、成本耗时全部落盘（587 个文件，约 ¥2.2、61 分钟）。**结论：工程可运行性 ≠ 视觉完成度；模型差异远大于条件差异；repair 解决"能不能跑"，不解决"画得好不好"。**

### Step 4 — Feedback Lab：更多/更好的反馈有帮助吗？

Step 3 比的是**流程**，不是反馈**内容**。于是固定 prompt（main）、模型（DeepSeek）、预算（3 次调用），只变反馈策略，6 个 arm 按信息量递增（`oneshot`、`error`、`diag`、`visual_card`、`manifest`、`hybrid`），每臂 8 次独立重复，共 48 cell / 144 calls。9-cell pilot 先显示自动 `visualScore` 全臂 100、毫无区分度——这个警告后来成了主题。总体 H1 1.83 / H2 1.72，**success 1/47**（一个 `diag` 样本零截图、自动判失败）。最好的 `manifest` 也只有 2.25/2.00、1/8；信息量更大的 `visual_card`、`hybrid` 反而 H1 最低（1.63）。结构化反馈把失败恢复率提高 3 倍（37.5% vs 12.5%），但 `visual_card` 恢复率高、H1 却最低——**"救活"和"画好"是两件事**。五个像素启发式与人工分相关全部 |r| < 0.26，像素代理失败。看那 47 张图发现真正原因：锥形喙（`ConeGeometry` 尖端正面看像头上插了根锥子）、部件硬堆叠没有连接拓扑、轮轴不统一（48 个 HTML 中 x 轴 128 次、z 轴 28 次、y 轴 8 次）。**模型缺的是 3D 空间推理——几何对它是符号不是场景，更多反馈信息修不了这个。**

### Step 5 — 把干预从事后反馈前移到生成时

我们把"改 harness"拆成三件事：反馈话术（Step 4 已走到头）、测量（是尺子不是药——像素启发式已失败）、**生成约束**（模型写第一行代码前看到的东西，此前从未碰过）。于是控制变量变成"生成约束的有无"，而不是"反馈的多少"。三臂：A 不注入生成约束（复用 Step 4 `manifest` 产物）；B 在**生成轮**前置 scaffold（命名锚点 `NECK_TIP`/`WHEEL_AXIS_Z`、脖颈 `TubeGeometry`、喙 `LatheGeometry`、共享运动学常量）；C 在**修复轮**给精确几何断言指令。四条源码断言 G6–G9 取代失效的像素启发式。几何通过率 A 0.88/4 → B 3.25/4 → C 3.38/4；G6（喙）与 G9（脖颈锚点）0/8 → 8/8；H1 1.88 → 2.25；H2 1.25 → 2.13（B）/ 2.00（C）；success 0/8 → 1/8 和 2/8。**但置换检验不显著（p=0.113 / 0.395），geo↔H2 相关只有 0.39（B/C 内部 0.22，G8 甚至是 −0.05）。** C 臂 rep3 四条断言全过却得 1/1——相机背对镜头、喙完全看不见。**几何断言不是视觉尺子，下一层瓶颈是相机与构图。** 还有个诚实提醒：复用的 Step 4 图在重评时 H2 低了 0.75，是真实的批次漂移，比较只在同批盲评内成立。

### Step 6 — 搜索最佳 harness：专家知识注入

Step 4 排除了反馈话术，Step 5 提示约束值得走。问题于是变成**加什么约束、加多少？** 我们把网上 three.js 专家技巧（官方手册、Discover three.js、程序化几何资料、MDN canvas/DPR）提炼成五个可检验契约——K1 工程骨架、K2 坐标层级、K3 几何拓扑、K4 运动学、K5 相机构图——做 12 臂（基线 E0、单模块 S1–S5、全量 F、留一 F1–F5），96 cell / 288 calls，102 份盲评含 6 个逐字一致的暗插锚点。固定 main + DeepSeek + 3 calls + 修复轮几何反馈，唯一变量就是生成轮注入。这个设计一次回答三个问题：单模块净效应 `Si−E0`、全量总效应 `F−E0`、每个模块在组合里的边际贡献 `F−Fi`。

**全量契约被证伪：** H2 随模块数单调递减（0 模块 1.50 → 1 模块 1.93 → 4 模块 1.68 → 5 模块 1.25），全量注入（H1 1.13 / H2 1.25，0/8）比无注入（H1 1.88 / H2 1.50，0/8）还差。留一边际贡献几乎全负——去掉 K2/K3/K5，全量 H2 反而分别升 0.63/0.75/0.50——模块在抢 prompt 预算而非叠加。冻结规则（success 优先 → H2 → 方差）裁定 **S3（只注入 K3）**：H1 2.00 / H2 2.13 / success 3/8，比基线多 3 个 success、H2 高 0.63——但 p=0.4583，且 H2 标准差全臂最大（1.64），只是方向、不是稳定赢家。自动代理彻底饱和（geo 3.38–4.00、G10≈1、geo↔H2 r=0.277、G10↔H2 r=0.067）。逐张看高分样本得到最有价值的洞察：两个 4/5 样本都不在赢家臂里，共性却很朴素——侧前 3/4 视角看得到喙、主体大且居中、头部有眼睛、脚踩踏板。**决定画面的不是懂多少 three.js 技巧，而是视角对不对、像不像、腿有没有踩踏板。** 对 96 张截图程序化复核这些特征，与人工分相关低于 0.18——像素代理第三次失败。

### Step 7 — 极简视觉契约实验

把那四条特征写成一条很短的**文本**视觉契约 V——不是截图回灌，Step 2 已排除这条路——做 E0 / V / K3 三臂，每臂 10 个新鲜样本，修复轮统一。V **未达到开跑前冻结的判据**（相对最好对照 Δsuccess = −1、ΔH2 = +0.40，门槛是 ≥2 success 且 H2 ≥ +0.5），因此不裁定赢家。E0 1.70/1.70、2/10；V 1.50/2.10、1/10；K3 1.60/1.60、0/10；置换检验 p 全 > 0.52。V 产出全场唯一满分 4/5 样本、完全命中四条契约——但 H2 标准差全臂最高（1.66），10 个里 8 个仍是 1–2 分。**V 是"满分配方"，不是"稳定配方"。** 锚点 0/3 逐字一致（H2 r=0.50），弱于 Step 6 的 6/6，是真实评分漂移而非配对错误——0.4–0.5 的效应与噪声同量级。G10 30/30 全过、没有方差；geo↔H2 0.405 但无区分力。

## 5. 贯穿各步的反思

1. **"能跑"和"画得对"是两个变量，我们三次抓到它们的裂缝。** Step 1 的 GLM 灰蛋、Step 3 的 `distinctFrames=1` 仍 5/5、Step 5 的四断言全过却 1 分。未来的 harness 必须分开评，否则会优化错东西。
2. **不相关的自动代理不是指标。** 像素启发式从未超过 |r| = 0.26；几何断言在臂内只剩 0.22；G10 饱和在 1 附近。代理适合当诊断证据，不适合当优化目标。
3. **盲必须精准。** 藏模型/条件/采样，露类别。过度盲评毁掉过整整一轮评分。
4. **约束不叠加，而是互相竞争。** 全量专家注入低于基线，留一边际贡献几乎全负。更多 prompt 文字不等于更多能力。
5. **尺子有分辨率极限。** Step 4→5 的 H2 批次漂移 0.75、Step 7 锚点 0/3 逐字一致、p 值普遍接近 0.5——我们的 0.4–0.5 效应无法与评分噪声区分。这是测量本身的属性，不是模型的属性。
6. **held-out 检验的是方法，不是模型记忆。** `main` 是开发集，而唯一的 repair 救回来自 held-out `animal`，这条证据不是循环的；同一批变体上尺子错配、导致一轮作废，则说明了为什么必须做 held-out。
7. **成功容易宣布，难以核实。** 少数硬成功都来自一个模型、几个 cell；`step3/out/results_table.csv` 记录了每次成功的成本与耗时。

## 6. 结果一览

| Step | 问题 | 核心结果 |
|---|---|---|
| 0–1 | 循环能转吗？如何公平比较？ | 隔离链路在三家 provider 上验证；出分前冻结 prompt 与 rubric |
| 2 | 什么反馈模态跨模型可用？ | 文本诊断；图片反馈对 GLM/Qwen 不可用；在一个已知错误上闭环成立 |
| 3 | one-shot vs repair，匹配预算 | 门禁 17/18 但盲评 3/18；repair 救回 1 个启动失败却不提升 H2；模型差距 ≫ 条件差距 |
| 4 | 更丰富的反馈有帮助吗？ | success 1/47；失败恢复率 37.5% vs 12.5%；像素代理 \|r\|<0.26 |
| 5 | 生成时几何约束有帮助吗？ | geo 0.88→3.25/3.38；G6/G9 0/8→8/8；H2 上升但不显著；geo↔H2 0.39 |
| 6 | 全量专家知识最优吗？ | 不是——全量 H2 1.25 < 基线 1.50；最好单模块 K3 2.13 / 3/8，p=0.46 |
| 7 | 极简视觉契约能到最高分吗？ | 唯一 4/5 样本，但未达判据；Δsuccess −1、ΔH2 +0.40；噪声 ≈ 效应 |

## 7. 九条结论

1. **Harness 是贡献，画面是测试用例。** 完整可复现的评测链（隔离浏览器、错误捕获、相位截图、相机回放、门禁、盲评）比任何单张好看的截图更有价值。
2. **自动门禁 ≠ 视觉质量。** G1–G5 全过的产物可能主体不可辨、被遮挡、或完全静止。
3. **模型差异远大于条件差异。** DeepSeek H2 3.40，GLM/Qwen 1.17；one-shot 与 repair 的 H2 几乎无差别（1.88 vs 1.78）。
4. **Repair / feedback 提升可执行性，不提升视觉完成度。** 结构化反馈把失败恢复率提高 3 倍，却不提升 H2。
5. **盲评设计决定评分效度。** 隐藏模型/条件，露出任务类别——否则尺子量错了东西。
6. **自动视觉代理不能当优化目标。** 门禁只测可运行性；像素启发式从未超过 |r| = 0.26；几何与相机代理饱和。
7. **小样本 + 单人 = 方向性证据。** 不作强统计推广。
8. **约束不是越多越好。** 全量专家注入低于基线；模块之间抢 prompt 预算。
9. **瓶颈不在 harness 的约束层。** 四轮实验——调反馈话术、约束几何写法、堆专家知识、极简视觉契约——都没能稳定提升视觉质量。H1 与 H2 是两个独立维度；自动代理三次失效；评分噪声与效应同量级。**A1 要求已达标，研究应收尾交付，而不是再搜一个 harness。**

## 8. 范围、局限与刻意不做的事

- A1 的最低要求——one-shot 对 repair、匹配预算、held-out 动物/载具变体、自动加盲评、跨模型结果表——**在 Step 3 就全部完成**。Step 4–7 是额外研究，不是硬性要求。
- 单人评分、每臂 8–18 样本、H3 = N/A。我们不声称跨评分者一致性、显著性，也不声称排名能推广到其他模型或 prompt。
- 9-cell pilot 单独报告，**不并入**正式结果；没有在看到结果后改分，也没有为让结果好看而调门禁阈值。
- **不做 Step 8。** 四轮否定性证据已经回答了问题，再加一个 arm 不会改变结论。若资源允许，最有价值的下一步是给 Step 7 换评分者或扩到 20+ 样本——提高测量分辨率，而不是再搜 harness。
- 剩余交付物是 poster 与 6 页报告；构建细节与复现命令见 `README.md`。
