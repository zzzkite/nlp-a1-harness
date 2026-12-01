# Step 5 · Constraint geometry lab (constraint-geometry-lab)

> An experiment that grew out of the failures of the Step 4 feedback lab: Step 4 showed that feedback wording can fix "whether it runs" but not "whether it looks right"; the root cause is the model's lack of 3D spatial reasoning. This experiment shifts the intervention point from "after-the-fact feedback" to "constraints at generation time," and uses a controlled-variable approach to test which change genuinely improves geometric correctness.
> The full account is in Step 5 of `../RESULT.md` (English first, Chinese second); the causal analysis is in `../step4/lab/GEOMETRY_ANALYSIS.md`; the final conclusion is in `CONCLUSION.md`. This experiment does not modify the data already delivered in step3/step4.

## Experimental design (frozen protocol in out/protocol.json)

Fixed: the original main prompt (SHA `5716dd82…`), DeepSeek only, strictly 3 calls per cell, the same harness/rubric, and 8 independent repeats per arm. The only thing that varies is **at which stage and in what form the constraints are given to the model**:

| arm | generation round | repair round | question answered |
|---|---|---|---|
| **A control** | bare prompt | manifest semantic self-check list | Baseline (reuses the 8 artifacts from the Step 4 manifest arm, 0 new calls) |
| **B generation constraint** | inject scaffold (named anchors + Tube/Lathe + unified kinematics) | exactly the same manifest feedback as A | Does front-loading the constraints to generation time help? |
| **C geometry feedback** | same as A, no scaffold | specific instructions from static geometry assertions ("change ConeGeometry on line 42 to LatheGeometry facing -X") | Precise numeric feedback vs semantic self-check, which works better? |

B−A = net effect of generation constraints; C−A = net effect of precise geometry feedback; B vs C = front-loaded constraints vs after-the-fact refinement.

## Primary metric: static geometry assertions G6–G9

`geo_assert.mjs` checks the **source code** of the generated HTML to detect whether constrained geometry patterns actually landed:

- **G6** beak_not_cone: the beak does not use ConeGeometry (a cone beak looks like "a cone stuck on the head" when viewed from the front)
- **G7** wheel_axis_consistent: all wheels rotate around the same axis, not the Y axis (inconsistent wheel axes)
- **G8** shared_kinematics: there exists a shared phase variable that drives both wheels and legs (disconnected kinematics)
- **G9** neck_anchored: the neck uses a curve/lathe + ≥2 named anchors (clipping/penetration protection)

**Important limitation**: G6–G9 are source-level **proxy metrics**; they measure "whether constrained patterns were adopted," not the geometric ground truth after rendering (the harness does not expose the three.js scene, so Box3 runtime assertions are impossible). Their consistency with human H1/H2 is verified by blinded evaluation.

## Commands

```bash
cd step5
node run_geo.mjs --arms=A --reps=8       # arm A reuses Step 4 artifacts, 0 API calls
node run_geo.mjs --arms=B,C --reps=8     # fresh B/C runs, 16 cells / 48 calls
node collect_geo.mjs                      # auto summary: geo_results.md / .csv
node make_blind_pack.mjs                  # build a blind pack with arms hidden (manual scoring required)
node merge_blind.mjs                      # deblind after scoring: blind_results.md
```

## Files

- `CONCLUSION.md` — **final conclusion after deblinding**: three-arm blinded evaluation, significance, proxy metric limitations, and next steps
- `geo_assert.mjs` — four static geometry assertions + failure instruction generation
- `run_geo.mjs` — three-arm runner (A reuse / B scaffold / C geometry feedback)
- `collect_geo.mjs` — automatic aggregation (geo pass rate, gates, cost)
- `make_blind_pack.mjs` — blinded evaluation pack (hidden arm, A-arm screenshot path adaptation)
- `merge_blind.mjs` — deblinding merge (H1/H2 × arm × geo)
- `prompts/scaffold.txt` — B-arm generation constraints (frozen SHA in protocol)
- `prompts/geo_feedback.txt` — C-arm geometry feedback template
- `trials/<cell>/` — full trace: HTML, response, feedback prompt, harness report, and screenshot for each round
- `out/protocol.json` / `geo_results.md` / `blind_results.md` / `blind_pack/`

## Scope and limits

- 8 samples per arm, single model and single prompt, single rater; differences serve only as directional evidence and are not statistically generalized.
- Arm A reuses old Step 4 artifacts and was not generated in the same batch as B/C, so there is slight batch drift; for tighter control one can opt for three fully fresh arms (rerun A as well, +24 calls).
- H3 is N/A throughout the blinded evaluation (interaction cannot be assessed from static screenshots).
- The API key is read from `../step1/.env` and is not written into any deliverable file.

# 中文版

# Step 5 · 约束式几何实验（constraint-geometry-lab）

> 从 Step 4 feedback lab 的失败里长出来的实验：Step 4 证明 feedback 话术修得了"能不能跑"、修不了"画得像不像"；根因是模型缺 3D 空间推理。本实验把干预点从"事后反馈"转移到"生成时的约束"，用控制变量法检验哪种改动真正提升几何正确性。
> 完整讲述在 `../RESULT.md` 的 Step 5（英文在前、中文在后）；成因分析在 `../step4/lab/GEOMETRY_ANALYSIS.md`；最终结论在 `CONCLUSION.md`。本实验不改 step3/step4 已交付数据。

## 实验设计（冻结协议见 out/protocol.json）

固定：main prompt 原文（SHA `5716dd82…`）、只用 DeepSeek、每 cell 严格 3 次调用、同一 harness/rubric、每臂 8 个独立重复。唯一变化的是**约束在哪个环节、以什么形式交给模型**：

| arm | 生成轮 | 修复轮 | 回答的问题 |
|---|---|---|---|
| **A 对照** | 裸 prompt | manifest 语义自检清单 | 基线（复用 Step 4 manifest 臂的 8 个产物，0 次新调用） |
| **B 生成约束** | 注入 scaffold（命名锚点 + Tube/Lathe + 统一运动学） | 与 A 完全相同的 manifest 反馈 | 约束前置到生成时，有没有用 |
| **C 几何反馈** | 与 A 相同，无 scaffold | 静态几何断言的具体指令（"第 42 行 ConeGeometry 改 LatheGeometry 朝 -X"） | 精确数字反馈 vs 语义自检，哪个有效 |

B−A = 生成约束净效应；C−A = 精确几何反馈净效应；B vs C = 前置约束 vs 事后精修。

## 主指标：静态几何断言 G6–G9

`geo_assert.mjs` 从生成的 HTML **源码**检测约束式几何写法是否落地：

- **G6** beak_not_cone：喙未用 ConeGeometry（锥喙正面看像"头上插锥"）
- **G7** wheel_axis_consistent：轮子全部绕同一轴、非 Y 轴（轮轴错乱）
- **G8** shared_kinematics：存在同时驱动轮子与腿的共享相位变量（运动学脱节）
- **G9** neck_anchored：脖子用曲线/旋转体 + ≥2 个命名锚点（穿模防护）

**重要局限**：G6–G9 是源码级**代理指标**，测的是"是否采用了约束式写法"，不是渲染后的几何真值（harness 不暴露 three.js scene，无法做 Box3 运行时断言）。它们与人工 H1/H2 的一致性由盲评验证。

## 运行

```bash
cd step5
node run_geo.mjs --arms=A --reps=8       # A 臂复用 Step4 产物，0 API 调用
node run_geo.mjs --arms=B,C --reps=8     # B/C 新跑，16 cell / 48 calls
node collect_geo.mjs                      # 自动汇总：geo_results.md / .csv
node make_blind_pack.mjs                  # 生成隐藏 arm 的盲评包（需人工评分）
node merge_blind.mjs                      # 评分后解盲：blind_results.md
```

## 文件

- `CONCLUSION.md` — **解盲后最终结论**：三臂盲评、显著性、代理指标局限与下一步
- `geo_assert.mjs` — 四条静态几何断言 + 失败指令生成
- `run_geo.mjs` — 三臂 runner（A 复用 / B scaffold / C 几何反馈）
- `collect_geo.mjs` — 自动汇总（geo 通过率、门禁、成本）
- `make_blind_pack.mjs` — 盲评包（隐藏 arm，A 臂截图路径适配）
- `merge_blind.mjs` — 解盲合并（H1/H2 × arm × geo）
- `prompts/scaffold.txt` — B 臂生成约束（冻结 SHA 见 protocol）
- `prompts/geo_feedback.txt` — C 臂几何反馈模板
- `trials/<cell>/` — 完整 trace：每轮 HTML、response、feedback prompt、harness 报告、截图
- `out/protocol.json` / `geo_results.md` / `blind_results.md` / `blind_pack/`

## 边界

- 每臂 8 样本、单模型单 prompt、单人评分，差异只作方向性证据不作统计推广。
- A 臂复用 Step 4 旧产物，与 B/C 非同批次生成，存在轻微批次漂移；若要严格控制可选全新鲜三臂（A 也重跑，多 24 calls）。
- 盲评 H3 全程 N/A（静态截图无法评交互）。
- 密钥从 `../step1/.env` 读取，不写入任何交付文件。
