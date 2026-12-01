# Step 6 — Best harness search: expert knowledge layered injection experiment

**Ultimate goal**: find the best harness configuration that enables the LLM to reliably produce three.js HTML that is "recognizable, coherent, and geometrically sound," for Step 7 to perform cross-model / cross-prompt generalization testing.

> **Status (2026-11-30, all complete)**: 12 arms × 8 repeats = 96 cells / 288 calls all completed (0 failures); 102 blinded evaluations (including 6 dark-inserted anchors, all verbatim consistent) have been deblinded. **Conclusion: the full expert contract is falsified (arm F H2 1.25, success 0/8, below baseline); the winner is S3 (only K3 geometry topology injected, H2 2.13, success 3/8, decided by the frozen decision rule, but permutation p=0.4583 is not significant)**. Automatic proxies have saturated (geo5 all clustered in 3.38–4.0, G10 rate ≈1), the geo5–H2 correlation is only 0.28, and the final conclusion relies on blinded evaluation. Full interpretation in `CONCLUSION.md`, data in `out/blind_results.md` and `out/step6_results.md`. Next: a confirmation experiment with 12 fresh repeats each for S3 vs E0, then proceed to Step 7 generalization testing.

> Step 5 has shown: front-loading constraints to the generation round (B) or writing feedback as precise geometry assertions (C) both raise structural patterns from 0/8 to 8/8, but visual H2/success improved only directionally (p=0.113/0.395), and the next bottleneck shifted to camera/composition. Step 6 no longer tunes feedback wording; instead it systematically searches the harness independent variable of "expert knowledge injected into the LLM."

## 1. Research questions

1. How large is the effect of each of the five expert knowledge modules (K1–K5) when injected **individually**?
2. Does **full injection** (all methods added together) really outperform any single module? Is it synergy or mutual dilution?
3. Within the full combination, which modules are **truly necessary** (clear score drop after leave-one-out), and which are **replaceable/redundant or even harmful**?

## 2. Expert knowledge modules (from the three.js official manual / Discover three.js / Procedural Geometry Skill / MDN, rewritten for the local isolated environment)

| module | file | core constraints |
|---|---|---|
| K1 engineering skeleton | `prompts/K1_skeleton.txt` | minimal single-file skeleton; explicit fov/aspect/near/far; resize trio; DPR≤2; only change transforms inside the loop, do not create new geometries |
| K2 coordinates and hierarchy | `prompts/K2_coordinates.txt` | 1 unit=1m; ground at y=0, +Y up, travel along X; named anchor blocks; model locally + attach to anchors; use `Group` as pivot; radians |
| K3 geometry/topology | `prompts/K3_geometry.txt` | beak uses Lathe/long sphere, not Cone; neck uses Tube+CatmullRom; separately named meshes; declare contact/support/clearance/motion envelope |
| K4 kinematics | `prompts/K4_kinematics.txt` | single phase θ drives wheels/cranks/legs; Δx≈R·Δθ; delta time for frame-rate independence; reuse vectors to avoid in-loop allocation |
| K5 camera/composition | `prompts/K5_camera.txt` | front-side 3/4 view with beak and cart both visible; subject occupies 40–70%; near/far do not clip; `lookAt` the subject; forbid the default z=5 frontal view |

All modules are **injected at the harness system layer**, without changing the frozen prompt (SHA `5716dd82…`); all are procedural three.js code, complying with "no external models / no prerendered animation."

## 3. Twelve-arm design (single module + full + leave-one-out)

Fixed main + DeepSeek + 3 calls per cell + 8 fresh repeats; **the repair round is fixed to the Step 5 C precise geometry assertions**, and only the generation-round injected content varies.

| category | arm | generation-round injection | question answered |
|---|---|---|---|
| baseline | E0 | none | Clean control (fresh reproduction of Step 5 C) |
| single module | S1 | K1 | Is the skeleton useful on its own? |
| | S2 | K2 | Is the coordinate system useful on its own? |
| | S3 | K3 | Is geometry topology useful on its own? |
| | S4 | K4 | Is kinematics useful on its own? |
| | S5 | K5 | Is camera/composition useful on its own? |
| full | F | K1+K2+K3+K4+K5 | Effect of adding all methods together |
| leave-one-out | F1 | full minus K1 | Marginal contribution of K1 in the combination |
| | F2 | full minus K2 | Marginal contribution of K2 |
| | F3 | full minus K3 | Marginal contribution of K3 |
| | F4 | full minus K4 | Marginal contribution of K4 |
| | F5 | full minus K5 | Marginal contribution of K5 |

- Single-module net effect `Si − E0`; full total effect `F − E0`; combination marginal contribution `F − Fi`.
- If `F − E0 < max(Si − E0)` → the combination dilutes itself; if some `Fi > F` → that module is harmful in the combination and should be removed.
- If a module is ineffective alone but the score drops after leave-one-out → it only works within the combination (complementary).

## 4. Measurement

- **Automatic proxies**: G1–G5 gates, G6–G9 Step 5 static geometry assertions, plus the new G10 static camera/composition proxy (`camera_composed`). Used only for screening and feedback, **not as conclusion evidence**.
- **Human blinded evaluation (final arbiter)**: arm/rep hidden, only 5 screenshots shown, H1 visual recognizability, H2 coherence, H3=N/A. Six dark-inserted repeated anchor samples quantify rating drift.
- **success** = gates 5/5 and H1≥3 and H2≥3.

## 5. Decision rule (frozen before running)

1. Highest success wins; ties broken by higher H2 mean; further ties broken by smaller variance.
2. If the leader does not simultaneously satisfy "≥2 more successes than E0 and H2 ≥ +0.5," declare **no clear winner** this round; do not force a choice.
3. Multiple comparisons: report permutation tests and effect sizes, but do not treat p<0.05 as the sole criterion.
4. If there is a winner, run a confirmation experiment: winner vs E0 with 12 fresh repeats each (24 cells / 72 calls), a new blinded evaluation pack, and a one-directional hypothesis.

## 6. Budget and workflow

- Screening: 12 arms × 8 repeats × 3 calls = **288 calls** (~¥19, ~3.2 hours of API time); human ratings 96 + 6 anchors = 102 sheets.
- Confirmation (if there is a winner): 72 calls (~¥5, 50 minutes), 24 human rating sheets.

```bash
cd step6
node run_step6.mjs --arms=E0,S1,S2,S3,S4,S5,F,F1,F2,F3,F4,F5 --reps=8   # full run
node collect_step6.mjs                    # auto summary
node make_blind_pack.mjs                  # build blind pack (with 6 anchors)
# manually fill in H1/H2 in out/blind_pack/rubric_sheets.csv
node merge_blind.mjs                      # deblind + effects + permutation tests
```

## 7. Scope and limits

- 8 samples per arm, single rater; differences serve only as directional evidence; all arms run in the same batch, with no reuse of Step 4/5 artifacts.
- Do not let G6–G10 serve as both optimization targets and conclusion evidence; the final conclusion relies only on blinded H1/H2 and success.
- The API key is read from `../step1/.env` and is not written into any deliverable file.

# 中文版

# Step 6 — 最佳 harness 搜索：专家知识分层注入实验

**最终目标**：找到能让 LLM 稳定画出"可辨、协调、几何成立"的 three.js HTML 的最佳 harness 配置，供 Step 7 做跨模型 / 跨 prompt 的泛化检验。

> **状态（2026-11-30，全部完成）**：12 臂 × 8 重复 = 96 cell / 288 calls 全部完成（0 失败）；102 份盲评（含 6 暗插锚点，全部逐字一致）已解盲。**结论：全量专家契约被证伪（F 臂 H2 1.25、success 0/8，低于基线），赢家是 S3（只注入 K3 几何拓扑，H2 2.13、success 3/8，冻结判据裁定，但置换 p=0.4583 不显著）**。自动代理已饱和（geo5 全挤在 3.38–4.0、G10 率≈1），geo5–H2 相关仅 0.28，最终结论靠盲评。完整解读见 `CONCLUSION.md`，数据见 `out/blind_results.md` 与 `out/step6_results.md`。下一步：S3 vs E0 各 12 新鲜重复的确认实验，再进 Step 7 泛化检验。

> Step 5 已证明：把约束前置到生成轮（B）或把反馈写成精确几何断言（C），都能把结构性写法从 0/8 拉到 8/8，但视觉 H2/success 只是方向性改善（p=0.113/0.395），且下一层瓶颈转移到相机/构图。Step 6 不再调反馈话术，而是系统搜索"注入给 LLM 的专家知识"这一 harness 自变量。

## 一、研究问题

1. 五个专家知识模块（K1–K5）**单独注入**各自有多大效果？
2. **全量注入**（所有方法同时加入）是否真的优于任何单模块？是协同还是互相稀释？
3. 在全量组合中，哪些模块是**真正必要的**（留一后明显掉分），哪些是**可替代/冗余甚至有害**的？

## 二、专家知识模块（来自 three.js 官方手册 / Discover three.js / 程序化几何 Skill / MDN，已改写为本地隔离环境适用）

| 模块 | 文件 | 核心约束 |
|---|---|---|
| K1 工程骨架 | `prompts/K1_skeleton.txt` | 单文件最小骨架；显式 fov/aspect/near/far；resize 三件套；DPR≤2；循环内只改 transform、不新建几何体 |
| K2 坐标与层级 | `prompts/K2_coordinates.txt` | 1 unit=1m；地面 y=0、+Y 上、行进沿 X；命名锚点块；本地建模 + 锚点挂接；`Group` 当枢轴；弧度制 |
| K3 几何/拓扑 | `prompts/K3_geometry.txt` | 喙用 Lathe/长球不用 Cone；脖颈用 Tube+CatmullRom；独立命名 mesh；声明接触/支撑/间隙/运动包络 |
| K4 运动学 | `prompts/K4_kinematics.txt` | 单一相位 θ 驱动轮/曲柄/腿；Δx≈R·Δθ；delta time 帧率无关；复用向量避免循环内分配 |
| K5 相机/构图 | `prompts/K5_camera.txt` | 前侧 3/4 视角、喙与车同时可见；主体占 40–70%；near/far 不裁剪；`lookAt` 主体；禁止默认 z=5 正面 |

所有模块均作为 **harness 系统层注入**，不改冻结 prompt（SHA `5716dd82…`）；全部是程序化 three.js 代码，不违反"no external models / no prerendered animation"。

## 三、12 臂设计（单模块 + 全量 + 留一）

固定 main + DeepSeek + 每 cell 3 calls + 8 个新鲜重复；**修复轮固定为 Step 5 C 的精确几何断言**，只变生成轮注入内容。

| 类别 | 臂 | 生成轮注入 | 回答什么 |
|---|---|---|---|
| 基线 | E0 | 无 | 干净对照（Step 5 C 的 fresh 复现） |
| 单模块 | S1 | K1 | 骨架单独有用吗 |
| | S2 | K2 | 坐标系单独有用吗 |
| | S3 | K3 | 几何拓扑单独有用吗 |
| | S4 | K4 | 运动学单独有用吗 |
| | S5 | K5 | 相机构图单独有用吗 |
| 全量 | F | K1+K2+K3+K4+K5 | 所有方法同时加入的效果 |
| 留一 | F1 | 全量去掉 K1 | K1 在组合中的边际贡献 |
| | F2 | 全量去掉 K2 | K2 的边际贡献 |
| | F3 | 全量去掉 K3 | K3 的边际贡献 |
| | F4 | 全量去掉 K4 | K4 的边际贡献 |
| | F5 | 全量去掉 K5 | K5 的边际贡献 |

- 单模块净效应 `Si − E0`；全量总效应 `F − E0`；组合边际贡献 `F − Fi`。
- 若 `F − E0 < max(Si − E0)` → 组合互相稀释；若某 `Fi > F` → 该模块在组合里有害，应删除。
- 若某模块单独无效但留一后掉分 → 只在组合中起作用（互补）。

## 四、测量

- **自动代理**：G1–G5 门禁、G6–G9 Step5 静态几何断言、新增 G10 相机构图静态代理（`camera_composed`）。只用于筛选和反馈，**不当结论证据**。
- **人工盲评（最终裁判）**：隐藏 arm/rep，只看 5 张截图，H1 视觉可辨识度、H2 协调性，H3=N/A。暗插 6 个重复锚点样本量化评分漂移。
- **success** = 门禁 5/5 且 H1≥3 且 H2≥3。

## 五、判据（开跑前冻结）

1. success 最高者优先；并列取 H2 均值高者；再并列取方差小者。
2. 若领先者未同时满足"比 E0 多 ≥2 个 success 且 H2 ≥ +0.5"，宣布本轮**无明确赢家**，不硬选。
3. 多重比较：报告置换检验与效应量，但不把 p<0.05 当唯一判据。
4. 若有赢家，做确认实验：赢家 vs E0 各 12 个新鲜重复（24 cell / 72 calls），新盲评包、单方向假设。

## 六、预算与流程

- 筛选：12 臂 × 8 重复 × 3 calls = **288 calls**（约 ¥19、API 约 3.2 小时）；人工评分 96+6 锚点 = 102 份。
- 确认（如有赢家）：72 calls（约 ¥5、50 分钟），人工评分 24 份。

```bash
cd step6
node run_step6.mjs --arms=E0,S1,S2,S3,S4,S5,F,F1,F2,F3,F4,F5 --reps=8   # 全量
node collect_step6.mjs                    # 自动汇总
node make_blind_pack.mjs                  # 生成盲评包（含 6 锚点）
# 人工填 out/blind_pack/rubric_sheets.csv 的 H1/H2
node merge_blind.mjs                      # 解盲 + 效应 + 置换检验
```

## 七、边界

- 每臂 8 样本、单人评分，差异只作方向性证据；所有臂同批次运行，不复用 Step4/5 产物。
- 不让 G6–G10 同时当优化目标和结论证据；最终结论只看盲评 H1/H2 与 success。
- 密钥从 `../step1/.env` 读取，不写入任何交付文件。
