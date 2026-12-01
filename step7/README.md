# Step 7 — High-score template visual contract experiment (Vision Contract)

## 1. What this step asks

Step 6 yielded two conclusions: **(a)** the more abstract expert knowledge injected, the worse the result (all 5 modules H2 1.25, even lower than 1.50 with no injection); **(b)** the two perfect-score samples in the whole experiment (H1=4/H2=5) were not in the mean-winner S3, but came from S4 (kinematics only) and F2 (full minus coordinates). Looking at the high-score samples one by one, four plain visual commonalities were distilled: **front-side 3/4 view with the beak visible, large centered subject, eyes on the head, and legs on the pedals in a riding posture**.

Step 7 tests a design principle opposite to Step 6: **instead of teaching abstract domain knowledge, textualize this project's own high-score sample features into a minimal "visual acceptance contract" V, inject it into the harness generation round, and see whether the image can reliably move toward the highest score — i.e., "less is more precise."**

> **The template is textualized visual features, not screenshot feed-back and not the random seed of a perfect-score sample.** Step 2 falsified image feedback (GLM 400 / Qwen ignored it), and it is incompatible across LLMs; the user has explicitly stated that rendered evidence ≠ screenshot feed-back. Therefore the V contract is 4 injectable text constraints, applied at the harness system layer, leaving the frozen prompt unchanged down to the last word.

## 2. Experimental design (user confirmed: 10 per arm, no V+ added)

Fixed **main prompt (SHA `5716dd82…`) + DeepSeek + strictly 3 calls per cell + the same harness/rubric + H3=N/A + single-rater blinded evaluation**. All three arms run fresh in the same batch, with no reuse of Step 6 artifacts.

| arm | generation-round injection | role |
|---|---|---|
| **E0** | none | Clean baseline (same protocol as Step 6) |
| **V** | only V1–V4 visual contract (newly written in this step) | Core: can the high-score feature contract push the image toward a perfect score? |
| **K3** | Step 6 geometry/topology contract (reusing `step6/prompts/K3_geometry.txt`) | Known strongest abstract module control: does V beat "teaching knowledge"? |

**Only independent variable**: generation-round injected content. **The repair round is uniformly fixed for all three arms to the Step 5 C precise geometry feedback** (`step5/prompts/geo_feedback.txt`), ensuring 100% of the difference comes from the generation-round contract. All contracts are injected at the harness system layer without changing the user prompt; geometry remains procedural three.js code, complying with the task constraints.

## 3. V visual contract (`prompts/V_visual.txt`, 4 clauses, deliberately minimal)

1. **V1 view/composition**: default front-side 3/4 (about 30–45°), beak and wheels both clearly visible, subject occupies 40–70% of frame width and is centered, `lookAt` the subject, near/far do not clip; no rear view or purely frontal/side view.
2. **V2 beak**: pelican-style long beak + clearly drooping pouch, so the "long beak + pouch" silhouette is readable from the side; no cone shape, no flat duck-bill double-flap.
3. **V3 head**: the pelican head has at least one visible eye, recognizable as a pelican at a glance.
4. **V4 riding posture**: feet on the pedals and body leaning forward in a riding posture; no rigid upright standing; wheels/cranks/legs driven by a single phase.

## 4. Measurement and decision rule (frozen before running)

- **Automatic layer**: G1–G5 gates, G6–G9 geometry assertions, G10 camera proxy — **diagnostics only**. Step 6 showed they are saturated and non-discriminative, so they are not used as a basis for conclusions.
- **Human layer**: blinded evaluation pack with arm/rep/injected content hidden, screenshots only, H1 (recognizability) / H2 (coherence) scored 1–5, H3 left blank as N/A. Three dark-inserted repeated anchors quantify rating drift.
- **Final arbiter**: blinded H1/H2 and success (gates 5/5 and H1≥3 and H2≥3).
- **Primary criterion**: whether arm V's success is higher than both E0 and K3.
- **Secondary criteria** (directly corresponding to "moving toward the highest score"): H2 mean and the proportion of high-score samples (number of samples with H1+H2≥7).
- **Frozen rule**: V must have **≥2 more successes and H2 ≥ +0.5** than the best control (max(E0, K3)) to count as a clear gain; otherwise honestly declare no gain and do not force a choice. Report the permutation test (10 vs 10 exact enumeration C(20,10)=184756) and effect size; small samples serve only as directional evidence.

## 5. Workflow

1. Freeze this README + `prompts/V_visual.txt`; the runner generates `out/protocol.json` (recording SHA-256 of all prompts/templates).
2. Smoke test: 1 sample each for E0 / V, verifying the full pipeline of API, harness, injection, and assertions.
3. Full run: three arms × 10 = 30 cells / 90 calls, interleaving arm order to prevent temporal drift.
4. `collect_step7.mjs` performs automatic aggregation; `make_blind_pack.mjs` generates the blinded evaluation pack (30 real samples + 3 anchors).
5. Human raters fill in H1/H2 (33 sheets) → `merge_blind.mjs` deblinds and decides by the frozen decision rule.

## 6. Scope and risks

1. **Overfitting risk from post-hoc reverse inference**: V comes from observations on the same batch of Step 6 data; it must be run fresh + blinded evaluation with hidden arm; if V wins, it should be confirmed once more with entirely new samples to be considered solid.
2. **Sample size**: 10 per arm (Step 6 had only 2/96 perfect scores); an "increase in the high-score proportion" may not show up within 10 samples; this is a trade-off under the course project budget.
3. **Single model, single prompt**: validated only on main + DeepSeek; cross-model / cross-prompt generalization is left to later steps.
4. **Three failures of automatic proxies**: the Step 4 pixel proxy, Step 6 G6–G10 saturation, and the Step 6 coverage proxy cannot replace blinded evaluation; this step's conclusion relies only on H1/H2.
5. **Honest positioning**: even if V wins, it is directional evidence and statistical significance is not pursued; Step 7 only determines whether the design principle of "a minimal and precise visual contract" is worth continuing.

## 7. Files

- `prompts/V_visual.txt` — V1–V4 visual contract (core independent variable of this step)
- `run_step7.mjs` — three-arm runner (reuses step3 harness/LLM, step5 geometry assertions and feedback template, step6 G10 and K3)
- `geo6_assert.mjs` — reused from step6 (G10 camera proxy), not reimplemented
- `collect_step7.mjs` — automatic aggregation
- `make_blind_pack.mjs` / `merge_blind.mjs` — blinded evaluation pack and deblinding decision

> **Status (2026-12-01, complete)**: three arms × 10 = 30 cells / 90 calls all completed (0 failures; `K3 r3` once failed due to a process interruption and was successfully rerun separately with `--only=3 --force`). 33 blinded evaluations have been deblinded: **V did not meet the frozen decision rule** (relative to the best control E0, Δsuccess=−1, ΔH2=+0.40), so there is no clear winner. E0/V/K3 have H2 of 1.70/2.10/1.60 and success of 2/10/1/10/0/10 respectively; V produced the only perfect score in the whole experiment, but its H2 SD of 1.66 is the highest across all arms. Anchors were verbatim consistent in 0/3 cases (genuine rating drift). Conclusions and the Step 8 necessity judgment are in `CONCLUSION.md`; the automatic aggregation is `out/step7_results.md` and the deblinding report is `out/blind_results.md`. The API key is read from `step1/.env` and is not written into any deliverable file.

# 中文版

# Step 7 — 高分模板视觉契约实验（Vision Contract）

## 一、这一步要回答什么

Step 6 得出两个结论：**(a)** 注入越多抽象专家知识越差（全量 5 模块 H2 1.25，比无注入 1.50 还低）；**(b)** 全场两个满分样本（H1=4/H2=5）都不在均值赢家 S3 里，而出自 S4（只注入运动学）和 F2（全量去掉坐标）。逐张看高分样本，提炼出四条朴素的视觉共性：**侧前 3/4 视角且喙可见、主体大且居中、头部有眼睛、腿踩踏板呈骑行姿态**。

Step 7 检验一个与 Step 6 相反的设计原则：**不再教抽象领域知识，而是把本项目自己的高分样本特征文本化成一条极简"视觉验收契约" V，注入 harness 生成轮，看画面能否稳定向最高分靠近——即"越少越准"。**

> **模板是文本化的视觉特征，不是截图回灌、不是满分样本的随机种子。** Step 2 已证伪图片反馈（GLM 400 / Qwen 忽略），且跨 LLM 不兼容；用户已明确 rendered evidence ≠ 截图回灌。因此 V 契约是 4 条可注入的文本约束，作为 harness 系统层，冻结 prompt 一个字不改。

## 二、实验设计（用户已确认：每臂 10，不加 V+）

固定 **main prompt（SHA `5716dd82…`）+ DeepSeek + 每 cell 严格 3 次调用 + 同一 harness/rubric + H3=N/A + 单人盲评**。三臂全部同批次新鲜运行，不复用 Step 6 产物。

| 臂 | 生成轮注入 | 作用 |
|---|---|---|
| **E0** | 无 | 干净基线（与 Step 6 同协议） |
| **V** | 仅 V1–V4 视觉契约（本步新写） | 核心：高分特征契约能否把画面推向满分 |
| **K3** | Step 6 的几何/拓扑契约（复用 `step6/prompts/K3_geometry.txt`） | 已知最强抽象模块对照：V 是否胜过"教知识" |

**唯一自变量**：生成轮注入内容。**修复轮三臂统一固定为 Step 5 C 的精确几何反馈**（`step5/prompts/geo_feedback.txt`），保证差异 100% 来自生成轮契约。契约全部作为 harness 系统层注入，不改用户 prompt；几何仍为程序化 three.js 代码，符合题目约束。

## 三、V 视觉契约（`prompts/V_visual.txt`，4 条，刻意极短）

1. **V1 视角/构图**：默认前侧 3/4（约 30–45°），喙与车轮同时清晰可见，主体占画面宽 40–70% 且居中，`lookAt` 主体，near/far 不裁剪；禁止背向或纯正面/侧面。
2. **V2 喙**：鹈鹕式长喙 + 明显下垂喉囊（pouch），侧面能读出"长喙 + 囊"轮廓；禁止圆锥形、鸭嘴双瓣扁平状。
3. **V3 头部**：鹈鹕头部至少有一只可见眼睛，一眼能认出是鹈鹕。
4. **V4 骑行姿态**：脚踩在踏板上、身体前倾呈骑行姿态，禁止笔直站立；轮/曲柄/腿由单一相位驱动。

## 四、测量与判据（开跑前冻结）

- **自动层**：G1–G5 门禁、G6–G9 几何断言、G10 相机代理——**只作诊断**。Step 6 已证明它们饱和、无区分度，不作为结论依据。
- **人工层**：隐藏 arm/rep/注入内容的盲评包，只看截图，H1（可辨识度）/H2（协调性）1–5 分，H3 留空按 N/A。暗插 3 个重复锚点量化评分漂移。
- **最终裁判**：盲评 H1/H2 与 success（门禁 5/5 且 H1≥3 且 H2≥3）。
- **主判据**：V 臂 success 是否同时高于 E0 和 K3。
- **次级判据**（直接对应"靠近最高分"）：H2 均值、高分样本比例（H1+H2≥7 的样本数）。
- **冻结规则**：V 需比最好对照（max(E0, K3)）**多 ≥2 个 success 且 H2 ≥ +0.5**，才算明确收益；否则诚实宣布无收益，不硬选。报告置换检验（10 vs 10 精确枚举 C(20,10)=184756）与效应量，小样本只作方向性证据。

## 五、流程

1. 冻结本 README + `prompts/V_visual.txt`；runner 生成 `out/protocol.json`（记录所有 prompt/模板 SHA-256）。
2. 冒烟：E0 / V 各 1 样本，验证 API、harness、注入、断言全链路。
3. 全量：三臂 × 10 = 30 cell / 90 calls，交错臂顺序防时间漂移。
4. `collect_step7.mjs` 自动汇总；`make_blind_pack.mjs` 生成盲评包（30 真实样本 + 3 锚点）。
5. 人工填 H1/H2（33 份）→ `merge_blind.mjs` 解盲，按冻结判据裁定。

## 六、边界与风险

1. **事后反推的过拟合风险**：V 来自 Step 6 同批数据的观察，必须 fresh 运行 + 盲评隐藏 arm；若 V 胜出，应再用全新样本确认一次才算稳固。
2. **样本量**：每臂 10（Step 6 满分仅 2/96），"高分比例提升"可能无法在 10 样本内显现；这是课程项目预算下的权衡。
3. **单模型单 prompt**：只在 main + DeepSeek 上验证；跨模型/跨 prompt 的泛化留给后续步骤。
4. **自动代理三次失败**：Step 4 像素代理、Step 6 G6–G10 饱和、Step 6 coverage 代理，均不能替代盲评；本步结论只看 H1/H2。
5. **诚实定位**：即使 V 胜出也是方向性证据，不追求统计显著；Step 7 只确定"少而准的视觉契约"这条设计原则是否值得继续。

## 七、文件

- `prompts/V_visual.txt` — V1–V4 视觉契约（本步核心自变量）
- `run_step7.mjs` — 三臂 runner（复用 step3 harness/LLM、step5 几何断言与反馈模板、step6 G10 与 K3）
- `geo6_assert.mjs` — 复用 step6（G10 相机代理），不重复实现
- `collect_step7.mjs` — 自动汇总
- `make_blind_pack.mjs` / `merge_blind.mjs` — 盲评包与解盲裁定

> **状态（2026-12-01，已完成）**：三臂 × 10 = 30 cell / 90 calls 全部完成（0 失败；`K3 r3` 曾因进程中断失败，已用 `--only=3 --force` 单独补跑成功）。33 份盲评已解盲：**V 未达到冻结判据**（相对最好对照 E0，Δsuccess=−1、ΔH2=+0.40），无明确赢家。E0/V/K3 的 H2 分别 1.70/2.10/1.60、success 2/10/1/10/0/10；V 出全场唯一满分但 H2 SD 1.66 全臂最高。锚点 0/3 逐字一致（真实评分漂移）。结论与 Step 8 必要性判断见 `CONCLUSION.md`；自动汇总是 `out/step7_results.md`，解盲报告是 `out/blind_results.md`。密钥从 `step1/.env` 读取，不写入任何交付文件。
