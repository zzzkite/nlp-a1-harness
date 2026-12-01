# Research Results — Track A1, CUHKSZ NLP Final Project

> *From one sentence to an interactive 3D world*
>
> A reproducible evaluation harness for browser-based 3D generation.
> Companion documents: `README.md` (setup & reproduction), `Speaker.md` (oral script), `PROJECT_SUMMARY.md` (full step log).
> Status: all seven steps completed and deblinded · 2026-12-01.

---

## 1. Thesis in one paragraph

Around a single sentence — *"Create a polished, interactive three.js scene of a pelican riding a bicycle… Return one runnable HTML file"* — we built a **reproducible harness** that runs model-generated HTML in an isolated headless browser, captures console errors and multi-phase screenshots, replays a camera interaction, and scores the result with automated gates plus a human blind rubric. Under a **matched call budget** we compared one-shot generation against a repair loop, across three models and the required held-out variants. **The research contribution is the harness and the evaluation protocol; the pelican is only the test case.**

## 2. The research question

Does a loop that can *see executable feedback* beat one-shot generation — or repeated independent sampling — at the same call budget? And how much does each additional success cost? The model itself is just an API call; the engineering and the research live in three things: **isolation, replay, and scoring**. So we did not start by comparing models. We started by locking down the input and the ruler.

## 3. Method

### 3.1 Frozen input, frozen ruler

- The course prompt was stored verbatim in `step1/prompt.txt` (SHA-256 `5716dd82…`), not a word changed. Otherwise we could not tell whether a model difference came from model strength or from a lucky rephrasing.
- The rubric was frozen **before any score existed**: automated gates G1–G5 (launch, console clean, real rendering, controls, source compliance) plus human anchors H1 (visual identifiability), H2 (pedal–leg–wheel coordination, the single primary metric), H3 (interaction — **N/A** on static screenshots; controls are covered by gate G4). Success is a fixed formula: **all five gates pass AND H1 ≥ 3 AND H2 ≥ 3**.
- Six principles, each learned from a real mistake: dimensions must be meaningful for *every* variant; anchors must describe visible evidence, not intent; blind only the *source* variables (model/condition) but **reveal the task category**; keep one primary metric; define exceptions in advance (zero-screenshot failures → automatic fail, not score 1); and leave a version trail — any change that could make results look better is a new experiment requiring re-scoring.

### 3.2 Matched budget and precise blind scoring

Every cell gets exactly **3 model calls**: one-shot = 3 independent samples (temperature 0.8) with the best gate result; repair = 1 generation + 2 diagnostic repairs. Held-out variants (flamingo on a unicycle; pelican on a skateboard) were pre-declared to test whether our *method and conclusions* generalize — the models are frozen APIs with zero-shot generation, so there is no "memorized prompt" to detect.

The blind pack hides model and condition but shows the category. The first version hid the category too, and raters scored the skateboard and unicycle as if they were a bicycle — the entire round was discarded and re-scored. **This is the project's most important methodological lesson: blur only what biases fairness, never the task itself.**

## 4. The seven-step research arc

### Step 1 — Freeze the input, validate the chain

We upgraded the minimal demo into a **model-agnostic harness**: it does not rely on the model exposing a hook, but injects an `addInitScript` wrapper around WebGL `drawElements`/`drawArrays` to measure draw calls, triangles, distinct frames, phase diffs and camera movement. Real-API smoke tests showed all three providers can produce complete HTML through the same frozen prompt; DeepSeek truncation (`finish_reason=length`) was solved with the beta endpoint plus chat-prefix continuation. The same harness correctly judged both a failing artifact (duplicate `pedalMat` declaration → pageError, G1/G3 fail) and a clean one. **Signal already visible here: gates all green does not mean the picture is good — a GLM smoke sample passed G1–G5 while the pelican looked like a grey egg.**

### Step 2 — Feedback is text diagnostics, not screenshots

The brief lists feedback types (error text, rendered evidence, test results) as things to *compare* — "rendered evidence" means evidence measured after rendering, not necessarily an image. We tested image feedback across models: DeepSeek accepted it, GLM returned HTTP 400, Qwen ignored it. **Fixing screenshots as the feedback modality would have excluded GLM and Qwen from the repair condition entirely**, so structured text diagnostics became the common language. Three levels were defined — `error`, `diag`, `image`. A closed loop was confirmed on one failure (undefined `pelicanMesh`): error count 1→0, controls restored, gates green. But this proved only *that the loop turns*, and left the real question open: **what feedback makes the model draw better?**

### Step 3 — The main matched-budget experiment

An 18-cell matrix: 3 prompts × 3 models (DeepSeek/GLM/Qwen) × 2 conditions. At the automated layer one-shot passed 8/9 and repair 9/9; the single failure (`animal_deepseek_oneshot`, 1/5, drawCalls=0) was rescued to 5/5 by repair — the **only** direct evidence that repair helps, and based on one sample. At the blind layer the story reversed: **success 3/18**, H1/H2 both **1.82/5**; DeepSeek 3/6 (H2 3.40) versus GLM and Qwen 0/6 each (H2 1.17); one-shot 2/9 (H2 1.88) versus repair 1/9 (H2 1.78).

Three contributions: (1) the matched-budget comparison and cross-model table; (2) **exposing the limit of automated gates** — a sample with `distinctFrames=1` (four identical frames, static image) still passed 5/5, because G4 only checked camera motion; (3) held-out variants testing our *method's* boundary — notably the one failure that supported repair came from the held-out animal, not the development prompt `main`, so that evidence was not manufactured by tool-tuning. Every cell's full trace was stored (587 files, ~¥2.2, 61 min). **Conclusion: engineering runnability ≠ visual completeness; model differences dwarf condition differences; repair fixes "can it run", not "does it look right".**

### Step 4 — Feedback Lab: does more/better feedback help?

Fixing prompt, model (DeepSeek) and budget, we varied only the feedback strategy across 6 arms of increasing information (`oneshot`, `error`, `diag`, `visual_card`, `manifest`, `hybrid`), 48 cells / 144 calls. Overall H1 1.83 / H2 1.72, **success 1/47**. The best arm `manifest` reached only 2.25/2.00 and 1/8; the information-heavier `visual_card` and `hybrid` had the *lowest* H1. Structured feedback tripled failure recovery (37.5% vs 12.5%) — but `visual_card` had high recovery and the lowest H1, so **"rescued" and "drawn well" are different things**. Five pixel heuristics correlated with human scores at |r| < 0.26 — the pixel proxy failed. Looking at the 47 images revealed the real cause: cone-shaped beaks, hard-stacked penetrating parts, and wheel axes using x/y/z inconsistently (128× x, 28× z, 8× y). **The model lacks 3D spatial reasoning — not feedback information.**

### Step 5 — Move the intervention from feedback to generation

Three arms: A = no generation constraint (Step 4 `manifest` artifacts reused), B = constraint scaffold injected in the *generation* round (named anchors, `TubeGeometry` neck, `LatheGeometry` beak, shared kinematic constants), C = precise geometry-assertion instructions in the *repair* round. Four source-level assertions G6–G9 replaced the failed pixel heuristics. Geometry pass rate A 0.88/4 → B 3.25/4 → C 3.38/4; G6 (beak) and G9 (neck anchor) went 0/8 → 8/8; H1 1.88 → 2.25; H2 1.25 → 2.13 (B) / 2.00 (C); success 0/8 → 1/8 and 2/8. **But permutation tests were non-significant (p=0.113 / 0.395), and geo↔H2 correlation was only 0.39 (0.22 within B/C).** Arm C rep3 passed all four assertions yet scored 1/1 — the camera faced away and the beak was invisible. **Geometry assertions are not a visual ruler; the next bottleneck is camera and composition.** (Same Step-4 artifacts re-scored 0.75 lower on H2, a real batch drift — comparisons are only valid within one scoring batch.)

### Step 6 — Search for the best harness: expert-knowledge injection

We distilled online three.js expertise into five checkable contracts — K1 skeleton, K2 coordinates/hierarchy, K3 geometry/topology, K4 kinematics, K5 camera/composition — and ran 12 arms (baseline E0; singles S1–S5; full F; leave-one-out F1–F5), 96 cells / 288 calls, 102 blind scores with 6 anchors all identical. **The full contract was falsified:** H2 fell monotonically with module count (0 modules 1.50 → 1 1.93 → 4 1.68 → 5 1.25), and full injection (H2 1.25, 0/8) was worse than no injection. Leave-one-out contributions were almost all negative — modules compete for prompt budget. The frozen rule picked **S3 (K3 only)**: H1 2.00 / H2 2.13 / success 3/8, +3 successes and +0.63 H2 over baseline — but p=0.4583 and the largest H2 SD (1.64), so it is a direction, not a stable winner. Automatic proxies saturated completely (geo 3.38–4.00, G10≈1, geo↔H2 r=0.277). **A high-score digression yielded the most actionable insight: both 4/5 samples came from other arms, and their shared features were plain — 3/4 front-side view with visible beak, large centered subject, an eye, feet on pedals.**

### Step 7 — The minimal visual-contract experiment

We turned those four features into one short visual contract V and ran E0 / V / K3, 10 fresh samples each. **V missed the pre-frozen criterion** (Δsuccess = −1, ΔH2 = +0.40 versus the best control; requirement ≥2 successes and ≥+0.5 H2), so no winner was declared. E0 1.70/1.70, 2/10; V 1.50/2.10, 1/10; K3 1.60/1.60, 0/10; all permutation p > 0.52. V produced the only perfect 4/5 sample, matching all four contracts — but its H2 SD was the highest (1.66) and 8 of 10 samples still scored 1–2. **V is a recipe for a perfect frame, not a stable recipe.** Rater anchors agreed 0/3 verbatim (H2 r=0.50), so the ~0.4–0.5 effects are the same size as scoring noise.

## 5. Results at a glance

| Step | Question | Headline result |
|---|---|---|
| 1–2 | Can the loop run, and what feedback modality works? | Loop validated; text diagnostics chosen (image feedback fails on GLM/Qwen) |
| 3 | one-shot vs repair, matched budget | Gates 17/18 vs blind success 3/18; repair rescues 1 launch failure but does not raise H2; model gap ≫ condition gap |
| 4 | Does richer feedback help? | Success 1/47; recovery 37.5% vs 12.5%; pixel proxies \|r\|<0.26 |
| 5 | Does generation-time geometry constraint help? | geo 0.88→3.25/3.38; G6/G9 0/8→8/8; H2 up but non-significant; geo↔H2 0.39 |
| 6 | Is the full expert contract optimal? | No — full H2 1.25 < baseline 1.50; best single K3 2.13 / 3/8, p=0.46 |
| 7 | Does a minimal visual contract reach the top? | Only 4/5 sample, but misses criterion; Δsuccess −1, ΔH2 +0.40; scoring noise ≈ effect |

## 6. Nine conclusions

1. **The harness is the contribution; the picture is the test case.** A reproducible chain (isolated browser, error capture, phase screenshots, camera replay, gates, blind scoring) is worth more than any single pretty frame.
2. **Automated gates ≠ visual quality.** Artifacts passing G1–G5 can be unidentifiable, occluded, or completely static.
3. **Model differences dwarf condition differences.** DeepSeek H2 3.40 versus GLM/Qwen 1.17; one-shot and repair barely differ on H2 (1.88 vs 1.78).
4. **Repair/feedback improves runnability, not visual completion.** Structured feedback triples failure recovery but does not raise H2.
5. **Blind design determines scoring validity.** Hide model/condition; reveal task category — otherwise the rubric is measuring the wrong thing.
6. **Automatic visual proxies are unusable.** Gate checks only runnability; pixel heuristics never exceed |r| = 0.26.
7. **Small samples + single rater = directional evidence.** No strong statistical generalization is claimed.
8. **More constraints are not better.** Full expert injection scored below baseline; modules compete for prompt budget.
9. **The bottleneck is not the harness's constraint layer.** Four consecutive rounds — feedback wording, geometry constraints, full expert knowledge, and a minimal visual contract — all failed to stably raise visual quality. H1 and H2 are independent dimensions, proxies failed three times, and scoring noise matches the effect size. **A1 requirements are met; the work should be delivered, not extended with another harness search.**

## 7. Scope and next steps

All Step 4–7 differences are directional (single rater, 8–10 samples/arm). H3 is N/A on static shots, with controls covered by G4. "Rendered evidence" is operationalized as text diagnostics because image feedback is not cross-model compatible. Cost and timing are in `step3/out/results_table.csv`. The frozen prompt was never changed and all constraints remain procedural three.js code.

A1's required deliverables — one-shot vs repair under matched budget, held-out variants, automated + blind measurement, cross-model results, full traces — were all completed in **Step 3**; Steps 4–7 are additional research. No Step 8 is needed. Future work should prioritize a second rater or 20+ samples per arm to solve the noise-versus-effect problem, and complete the poster and six-page report.

---

# 中文版

# 研究成果 — 香港中文大学（深圳）NLP 期末项目 Track A1

> *From one sentence to an interactive 3D world*
>
> 浏览器 3D 生成的可复现评测 harness。
> 配套文档：`README.md`（环境与复现）、`Speaker.md`（口播稿）、`PROJECT_SUMMARY.md`（逐步完整记录）。
> 状态：七步全部完成并解盲 · 2026-12-01。

---

## 1. 一句话论点

围绕一句话——*"Create a polished, interactive three.js scene of a pelican riding a bicycle… Return one runnable HTML file"*——我们建了一套**可复现的 harness**：把模型生成的 HTML 放进隔离的无头浏览器运行，捕获控制台错误与多相位截图，回放一次相机交互，再用自动门禁加人工盲评打分。在**匹配调用预算**下比较一次生成与修复循环，跨三个模型和题目要求的 held-out 变体。**研究贡献是 harness 与评测协议；鹈鹕只是测试用例。**

## 2. 研究问题

在相同调用预算下，一个"能看到可执行反馈"的循环，是否胜过一次生成、或多次独立采样？每多一次成功又花了多少钱？模型本身只是一次 API 调用，真正的工作与研究都落在三件事上：**隔离、回放、打分**。所以我们没有急着比模型，而是先锁定输入与尺子。

## 3. 方法

### 3.1 冻结输入、冻结尺子

- 课程 prompt 逐字存入 `step1/prompt.txt`（SHA-256 `5716dd82…`），一个字不改。否则说不清模型差异来自模型本身，还是某次措辞更巧。
- rubric 在**任何分数产生之前**冻结：自动门禁 G1–G5（启动、控制台干净、真实渲染、控件、源码合规），加人工锚点 H1（视觉可辨识度）、H2（踏板—腿—车轮协调性，唯一主指标）、H3（交互——静态截图记 **N/A**，控件由 G4 覆盖）。成功写成死公式：**五道门禁全过 且 H1 ≥ 3 且 H2 ≥ 3**。
- 六条原则，每条都来自真实的坑：维度必须对所有变体成立；锚点写可见证据而非意图；只盲**来源变量**（模型/条件），**必须露出任务类别**；只留一个主指标；例外规则预先定好（零截图失败直接判负、不按 1 分计）；变更留痕——任何可能让结果更好看的改动都算新实验，须重新盲评。

### 3.2 匹配预算与精准盲评

每个 cell 恰好 **3 次模型调用**：one-shot = 3 次独立采样（温度 0.8）取门禁最好；repair = 1 次生成 + 2 次诊断修复。held-out 变体（火烈鸟独轮车、鹈鹕滑板）预先声明，检验的是**我们的方法与结论**能否泛化——三家模型是冻结 API、零样本生成，不存在"背下 prompt"。

盲评包隐藏模型与条件，但显示类别。第一版把类别也藏了，评分者把滑板、独轮车都当自行车评，整轮作废、全部重评。**这是本项目最重要的方法学教训：只模糊会破坏公平判断的无关变量，永远不要模糊任务本身。**

## 4. 七步研究脉络

### Step 1 — 冻结输入，验证链路

把最小 demo 升级成**model-agnostic harness**：不依赖模型暴露接口，而是用 `addInitScript` 包住 WebGL 的 `drawElements`/`drawArrays`，测量 draw calls、三角形数、不同帧数、相位差异与相机移动。真实 API 冒烟测试证明三家 provider 都能通过同一份冻结 prompt 产出完整 HTML；DeepSeek 截断（`finish_reason=length`）用 beta 端点加 chat-prefix 续写解决。同一个 harness 对失败样本（`pedalMat` 重复声明 → pageError，G1/G3 失败）和干净样本都给出了正确判定。**很早就浮现的信号：门禁全绿不等于画面好——GLM 冒烟样本 G1–G5 全过，截图里的鹈鹕却像个灰蛋。**

### Step 2 — 反馈是文本诊断，不是截图

题目把 feedback 类型（error text、rendered evidence、test results）列为**待比较变量**——"rendered evidence"指渲染后测到的证据，并非必须是图片。我们实测图片反馈：DeepSeek 接受，GLM 返回 HTTP 400，Qwen 忽略。**把截图固定为反馈模态，会让 GLM 与 Qwen 的 repair 条件根本跑不起来**，因此结构化文本诊断成为共同语言。定义三档 `error`、`diag`、`image`。在一个失败样本（未定义 `pelicanMesh`）上确认闭环：error 1→0、控件恢复、门禁转绿。但这只证明**循环能转**，真正的问题留了下来：**什么反馈能让模型画得更好？**

### Step 3 — 正式匹配预算实验

18-cell 矩阵：3 prompt × 3 模型（DeepSeek/GLM/Qwen）× 2 条件。自动层 one-shot 8/9、repair 9/9；唯一失败（`animal_deepseek_oneshot`，1/5、drawCalls=0）被 repair 救回 5/5——这是 repair 有效**唯一**的直接证据，且只有一个样本。盲评层故事反转：**success 3/18**，H1/H2 均 **1.82/5**；DeepSeek 3/6（H2 3.40），GLM、Qwen 各 0/6（H2 1.17）；one-shot 2/9（H2 1.88）对 repair 1/9（H2 1.78）。

三条贡献：(1) 完成 matched-budget 对照并给出跨模型结果表；(2) **暴露自动门禁的边界**——某样本 `distinctFrames=1`（四帧全同、画面静止）仍 5/5 通过，因为 G4 只看相机有没有动；(3) held-out 变体检验**我们方法**的边界——唯一支撑 repair 增益的失败样本来自 held-out 的 animal 而非开发集 main，这条证据不是靠调工具刷出来的。每个 cell 完整 trace 落盘（587 个文件，约 ¥2.2、61 分钟）。**结论：工程可运行性 ≠ 视觉完成度；模型差异远大于条件差异；repair 解决"能不能跑"，不解决"画得好不好"。**

### Step 4 — Feedback Lab：更多/更好的反馈有帮助吗？

固定 prompt、模型（DeepSeek）与预算，只变反馈策略，6 个 arm 按信息量递增（`oneshot`、`error`、`diag`、`visual_card`、`manifest`、`hybrid`），48 cell / 144 calls。总体 H1 1.83 / H2 1.72，**success 1/47**。最好的 `manifest` 也只有 2.25/2.00、1/8；信息量更大的 `visual_card`、`hybrid` 反而 H1 最低。结构化反馈把失败恢复率提高 3 倍（37.5% vs 12.5%），但 `visual_card` 恢复率高、H1 却最低——**"救活"和"画好"是两件事**。五个像素启发式与人工分相关全部 |r| < 0.26，像素代理失败。看那 47 张图发现了真正原因：锥形喙、硬堆叠穿模、轮轴用了 x/y/z 三种轴（128 次 x、28 次 z、8 次 y）。**模型缺的是 3D 空间推理，不是反馈信息量。**

### Step 5 — 把干预从事后反馈前移到生成时

三臂：A 不注入生成约束（复用 Step 4 的 `manifest` 产物）；B 在**生成轮**前置约束 scaffold（命名锚点、`TubeGeometry` 脖颈、`LatheGeometry` 喙、共享运动学常量）；C 在**修复轮**给精确几何断言指令。四条源码级断言 G6–G9 取代失效的像素启发式。几何通过率 A 0.88/4 → B 3.25/4 → C 3.38/4；G6（喙）与 G9（脖颈锚点）0/8 → 8/8；H1 1.88 → 2.25；H2 1.25 → 2.13（B）/ 2.00（C）；success 0/8 → 1/8 和 2/8。**但置换检验不显著（p=0.113 / 0.395），geo↔H2 相关只有 0.39（B/C 内部 0.22）。** C 臂 rep3 四条断言全过却得 1/1——相机背对镜头、喙看不见。**几何断言不是视觉尺子，下一层瓶颈是相机与构图。**（同一批 Step 4 产物重评 H2 低了 0.75，是真实的批次漂移，比较只在同批盲评内成立。）

### Step 6 — 搜索最佳 harness：专家知识注入

把网上 three.js 专家技巧提炼成五个可检验契约——K1 工程骨架、K2 坐标层级、K3 几何拓扑、K4 运动学、K5 相机构图——做 12 臂（基线 E0、单模块 S1–S5、全量 F、留一 F1–F5），96 cell / 288 calls，102 份盲评，6 个锚点全部逐字一致。**全量契约被证伪：** H2 随模块数单调递减（0 模块 1.50 → 1 模块 1.93 → 4 模块 1.68 → 5 模块 1.25），全量注入（H2 1.25、0/8）比无注入还差。留一边际贡献几乎全负——模块在抢 prompt 预算。冻结规则裁定 **S3（只注入 K3）**：H1 2.00 / H2 2.13 / success 3/8，比基线多 3 个 success、H2 高 0.63——但 p=0.4583，且 H2 标准差全臂最大（1.64），只是方向、不是稳定赢家。自动代理彻底饱和（geo 3.38–4.00、G10≈1、geo↔H2 r=0.277）。**逐张看高分样本得到最有价值的洞察：两个 4/5 样本都不在赢家臂里，共性却很朴素——侧前 3/4 视角看得到喙、主体大且居中、头部有眼睛、脚踩踏板。**

### Step 7 — 极简视觉契约实验

把那四条特征写成一条很短的视觉契约 V，做 E0 / V / K3 三臂，每臂 10 个新鲜样本。**V 未达到开跑前冻结的判据**（相对最好对照 Δsuccess = −1、ΔH2 = +0.40，门槛是 ≥2 success 且 H2 ≥ +0.5），因此不裁定赢家。E0 1.70/1.70、2/10；V 1.50/2.10、1/10；K3 1.60/1.60、0/10；置换检验 p 全 > 0.52。V 产出全场唯一满分 4/5 样本，完全命中四条契约——但 H2 标准差全臂最高（1.66），10 个里 8 个仍是 1–2 分。**V 是"满分配方"，不是"稳定配方"。** 锚点 0/3 逐字一致（H2 r=0.50），约 0.4–0.5 的效应与评分噪声同量级。

## 5. 结果一览

| Step | 问题 | 核心结果 |
|---|---|---|
| 1–2 | 循环能转吗？什么反馈模态可行？ | 闭环验证；选文本诊断（图片反馈对 GLM/Qwen 不可用） |
| 3 | one-shot vs repair，匹配预算 | 门禁 17/18 但盲评 3/18；repair 救回 1 个启动失败却不提升 H2；模型差距 ≫ 条件差距 |
| 4 | 更丰富的反馈有帮助吗？ | success 1/47；失败恢复率 37.5% vs 12.5%；像素代理 \|r\|<0.26 |
| 5 | 生成时几何约束有帮助吗？ | geo 0.88→3.25/3.38；G6/G9 0/8→8/8；H2 上升但不显著；geo↔H2 0.39 |
| 6 | 全量专家知识最优吗？ | 不是——全量 H2 1.25 < 基线 1.50；最好单模块 K3 2.13 / 3/8，p=0.46 |
| 7 | 极简视觉契约能到最高分吗？ | 唯一 4/5 样本，但未达判据；Δsuccess −1、ΔH2 +0.40；评分噪声 ≈ 效应 |

## 6. 九条结论

1. **Harness 是贡献，画面是测试用例。** 完整可复现的评测链（隔离浏览器、错误捕获、相位截图、相机回放、门禁、盲评）比任何单张好看的截图更有价值。
2. **自动门禁 ≠ 视觉质量。** G1–G5 全过的产物可能主体不可辨、被遮挡、或完全静止。
3. **模型差异远大于条件差异。** DeepSeek H2 3.40，GLM/Qwen 1.17；one-shot 与 repair 的 H2 几乎无差别（1.88 vs 1.78）。
4. **Repair / feedback 提升可执行性，不提升视觉完成度。** 结构化反馈把失败恢复率提高 3 倍，却不提升 H2。
5. **盲评设计决定评分效度。** 隐藏模型/条件、露出任务类别——否则尺子量错了东西。
6. **自动视觉代理不可用。** 门禁只测可运行性；像素启发式相关从未超过 |r| = 0.26。
7. **小样本 + 单人 = 方向性证据。** 不作强统计推广。
8. **约束不是越多越好。** 全量专家注入低于基线；模块之间抢 prompt 预算。
9. **瓶颈不在 harness 的约束层。** 四轮实验——调反馈话术、约束几何写法、堆专家知识、极简视觉契约——都没能稳定提升视觉质量。H1 与 H2 是两个独立维度；自动代理三次失效；评分噪声与效应同量级。**A1 要求已达标，研究应收尾交付，而不是再搜一个 harness。**

## 7. 范围与下一步

Step 4–7 的所有差异都是方向性证据（单人评分、每臂 8–10 样本）。静态截图下 H3 为 N/A，控件由 G4 覆盖。"Rendered evidence" 因跨模型不兼容操作化为文本诊断。成本与耗时见 `step3/out/results_table.csv`。冻结 prompt 从未修改，所有约束仍是程序化 three.js 代码。

A1 要求的交付——匹配预算下 one-shot 对 repair、held-out 变体、自动加盲评测量、跨模型结果表、完整 trace——**在 Step 3 已全部完成**，Step 4–7 是额外研究。不需要 Step 8。后续最有价值的是换评分者或每臂扩到 20+ 样本，解决"噪声与效应同量级"的问题，并完成 poster 与 6 页报告。
