# A1 Final Project — Reproducible Evaluation Harness for Browser-Based 3D Generation

> CUHKSZ NLP Final Project · Track A1 — *From one sentence to an interactive 3D world: a procedural pelican on a bicycle and a hand-built harness*
>
> **Research contribution: the harness and evaluation protocol. The pelican is only the test case.**
>
> **Headline: automated gates pass in 17/18 cells, but blind human scoring finds only 3/18 successes.**

This repository contains a fully reproducible pipeline that turns a single sentence (`Create a polished, interactive three.js scene of a pelican riding a bicycle`) into a runnable single-file HTML, executes it in an isolated headless browser, captures errors and multi-phase screenshots, replays a camera interaction, and scores the result with automated gates plus a human blind rubric. On top of the A1-required experiment (Step 3), four further studies (Steps 4–7) probe what kind of feedback and constraints actually improve visual quality.

---

## 1. What is measured

- **Automated gates G1–G5**: launch success, no console/page errors, WebGL activity, frame animation, and controls/camera replay. Static geometry assertions G6–G10 are computed as diagnostic proxies only.
- **Human rubric H1/H2** (1–5): H1 = visual identifiability; H2 = pedal–leg–wheel coordination. H3 (interaction) is **N/A** for static screenshots; controls are covered by gate G4 instead.
- **Success** = all five gates pass **and** H1 ≥ 3 **and** H2 ≥ 3.
- **Matched budget**: every condition gets exactly 3 model calls (one-shot = 3 samples take best; repair = 1 generation + 2 feedback repairs).
- **Blind protocol**: model and condition are hidden from the rater; the task category (bicycle / scooter / unicycle) is shown, because H2 depends on it.

## 2. Repository layout

| Path | Contents |
|---|---|
| `a1-mini-demo/` | **Canonical harness runtime** used by Step 1–3 (`runner.mjs` browser executor, `generate.mjs` mock generator); originally the minimal demo |
| `package.json`, `scripts/setup.mjs` | Root npm scripts (`setup`, `smoke`, `step3`, `step3:collect`, `repro:main`, `verify:paths`) and one-command environment bootstrap with a path guard |
| `step1/` | Frozen prompt (SHA-256 `5716dd82…`) and rubric, API smoke test |
| `step2/` | Correction of "rendered evidence" to structured text diagnostics; repair-loop validation |
| `step3/` | **A1 main experiment**: 18-cell matrix (3 prompts × 3 models × 2 conditions), trials, blind pack, results tables |
| `step4/` | Feedback Lab: `pilot/` (9-cell) + `lab/` (48-cell), plus `lab/GEOMETRY_ANALYSIS.md` |
| `step5/` | Constraint-geometry experiment: 3 arms, source-level geometry assertions |
| `step6/` | Best-harness search: 12 arms, expert-knowledge injection (K1–K5), full + leave-one-out |
| `step7/` | Minimal visual-contract experiment: E0 / V / K3, 3 arms |
| `RESULT.md` | Bilingual (EN then ZH) full research results: question, method, seven-step arc with rationale, cross-cutting lessons, results table, nine conclusions |
| `report/` | **Final 6-page paper** (ICLR-style LaTeX template), English + Chinese: `main.tex`/`main.pdf` and `main_zh.tex`/`main_zh.pdf`; includes four representative screenshots, contribution statement and generative-AI use statement |

Each experiment directory contains its own `README.md`, `CONCLUSION.md` (where applicable), scripts, `prompts/`, `trials/` (full traces: HTML, responses, feedback, harness reports, screenshots), and `out/` (results tables, blind packs, deblinded results, frozen `protocol.json`).

## 3. Environment & dependencies

- **Node.js** ≥ 18 (ES modules, `type: module`); tested on Node 22 / Windows.
- **Playwright** `^1.65.1` with a project-local headless Chromium under `a1-mini-demo/.playwright-browsers/`; runners resolve this path relative to `a1-mini-demo/runner.mjs` and only set `PLAYWRIGHT_BROWSERS_PATH` if it is not already set.
- **three.js** `^0.160.0` is vendored per artifact (each generated HTML carries its own `vendor/three.module.js`), so artifacts run in isolation with no CDN.

Install dependencies and Chromium from the repository root (only needed to re-run generation; inspecting results requires nothing):

```bash
npm run setup          # npm install in a1-mini-demo/ + playwright install chromium
npm run verify:paths   # guard: no drive-letter absolute paths in .mjs runners
```

## 4. API keys

All runners read credentials from `step1/`, using the key names `A1_API_BASE`, `A1_API_KEY`, `A1_MODEL`:

| Provider | File | Base URL | Model |
|---|---|---|---|
| DeepSeek | `step1/.env` | `https://api.deepseek.com/beta` | `deepseek-chat` |
| GLM | `step1/.env.glm` | `https://open.bigmodel.cn/api/paas/v4` | `glm-4.7-flash` |
| Qwen | `step1/.env.qwen` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen3-coder-flash` |

Copy `step1/.env.example` to the three files above and fill in your own keys. **The `.env*` files are gitignored and must never be committed.**

## 5. Reproducing the experiments

All commands run from the repository root. Existing artifacts are skipped unless `--force` is set, so re-runs are cheap and idempotent.

One command reproduces the main table (after the three `.env*` files are filled in):

```bash
npm run repro:main     # npm run setup && npm run step3 && npm run step3:collect
```

The individual steps:

```bash
# Step 1 — smoke test with the frozen prompt
node step1/smoke_test.mjs

# Step 2 — repair-loop validation (feedback = error | diag | image)
node step2/repair.mjs --feedback=diag

# Step 3 — A1 main experiment (3 models × 3 prompts × 2 conditions, 3 calls each)
node step3/run_batch.mjs --providers=deepseek,glm,qwen --prompts=main,animal,vehicle --conditions=oneshot,repair
node step3/collect_results.mjs

# Step 5 — constraint geometry (3 arms × 8 reps)
cd step5 && node run_geo.mjs --arms=A,B,C --reps=8 && node collect_geo.mjs && cd ..

# Step 6 — expert-knowledge injection (12 arms × 8 reps)
cd step6 && node run_step6.mjs --arms=E0,S1,S2,S3,S4,S5,F,F1,F2,F3,F4,F5 --reps=8 && node collect_step6.mjs && cd ..

# Step 7 — visual contract (3 arms × 10 reps)
cd step7 && node run_step7.mjs --arms=E0,V,K3 --reps=10 && node collect_step7.mjs && cd ..
```

Blind scoring and deblinding (fill `rubric_sheets.csv` first, then run):

```bash
cd step7
node make_blind_pack.mjs     # generates out/blind_pack/ with arm hidden
# ... fill H1_reviewer1 / H2_reviewer1 in out/blind_pack/rubric_sheets.csv ...
node merge_blind.mjs         # deblinds, runs permutation tests, reports winner
```

The same pattern applies to `step3/`, `step5/`, and `step6/`.

## 6. Headline results

| Step | Question | Key finding |
|---|---|---|
| 3 | one-shot vs repair, matched budget | Gates 17/18 pass but blind success only **3/18**; repair fixes 1 launch failure (1/5→5/5) but does not improve visual H2. Model gap ≫ condition gap (DeepSeek H2 3.40 vs GLM/Qwen 1.17). |
| 4 | Does more/better feedback help? | Structural feedback triples failure recovery (37.5% vs 12.5%) yet visual success is only 1/47; `visual_card`/`hybrid` score worst. Pixel proxies fail (\|r\|<0.26). |
| 5 | Does constraining geometry at generation help? | G6 (beak) and G9 (neck anchor) go 0/8→8/8; H2 and success improve in the same direction but permutation tests are non-significant. geo↔H2 correlation only 0.39. |
| 6 | Is a full expert-knowledge contract best? | **No** — full injection H2 1.25, worse than no-injection 1.50; H2 declines monotonically with module count. Best single module K3 (H2 2.13, 3/8) but p=0.46. |
| 7 | Does a minimal visual contract reach the top scores? | V produces the only 4/5 sample but misses the frozen criterion (Δsuccess = −1, ΔH2 = +0.40); raters disagree with themselves, automatic proxies saturate. |

**Overall conclusion**: automated gates measure *runnability*, not *visual quality*; the bottleneck is not in the harness's constraint layer. Details in `RESULT.md` and each step's `CONCLUSION.md`.

## 7. Scope and limitations

- Single rater, 8–10 samples per arm: all step 4–7 differences are **directional evidence**, not statistically generalizable.
- H3 is N/A for static screenshots; interaction is assessed automatically via gate G4.
- "Rendered evidence" is operationalized as structured text diagnostics, because image feedback is rejected by GLM and ignored by Qwen (Step 2).
- Cost per successful artifact and raw timing are recorded in `step3/out/results_table.csv`.
- The frozen prompt was never modified; all injected constraints are harness-level additions and remain procedural three.js code (no external models, no SVG, no 2D canvas).

---

# 中文版

# A1 期末项目 — 浏览器 3D 生成的可复现评测 Harness

> 香港中文大学（深圳）NLP 期末项目 · Track A1 — *从一句话到交互式 3D 世界：程序化生成的骑车鹈鹕与手工搭建的 harness*
>
> **研究贡献是 harness 与评测协议；鹈鹕只是测试用例。**
>
> **核心数字：自动门禁在 17/18 个 cell 通过，但盲评人工打分只认定 3/18 成功。**

本仓库包含一套完整可复现的流程：把一句话（`Create a polished, interactive three.js scene of a pelican riding a bicycle`）变成可运行的单文件 HTML，在隔离的无头浏览器中执行，捕获错误与多相位截图，回放相机交互，并用自动门禁加人工盲评细则打分。在 A1 要求的主实验（Step 3）之外，还有六步研究（Step 4–7）追问"怎样的反馈与约束才能真正提升画面质量"。

## 1. 测量什么

- **自动门禁 G1–G5**：启动成功、无 console/page 错误、WebGL 活跃、帧动画、控件与相机重放。静态几何断言 G6–G10 只作诊断代理。
- **人工细则 H1/H2**（1–5 分）：H1 = 视觉可辨识度；H2 = 踏板—腿—车轮协调性。H3（交互）对静态截图为 **N/A**，控件由门禁 G4 覆盖。
- **成功** = 五道门禁全过 **且** H1 ≥ 3 **且** H2 ≥ 3。
- **匹配预算**：每个条件恰好 3 次模型调用（one-shot = 3 次采样取最好；repair = 1 次生成 + 2 次反馈修复）。
- **盲评协议**：对评分者隐藏模型与条件，但显示任务类别（自行车 / 滑板 / 独轮车），因为 H2 的定义依赖类别。

## 2. 目录结构

| 路径 | 内容 |
|---|---|
| `a1-mini-demo/` | **正式 harness 运行时**，Step 1–3 共用（`runner.mjs` 浏览器执行器、`generate.mjs` mock 生成器）；最初是最小 demo |
| `package.json`、`scripts/setup.mjs` | 根级 npm 脚本（`setup`、`smoke`、`step3`、`step3:collect`、`repro:main`、`verify:paths`）与一键环境 bootstrap，含路径守卫 |
| `step1/` | 冻结的 prompt（SHA-256 `5716dd82…`）与 rubric，API 冒烟测试 |
| `step2/` | 把 "rendered evidence" 修正为结构化文本诊断；repair 闭环验证 |
| `step3/` | **A1 主实验**：18-cell 矩阵（3 prompt × 3 模型 × 2 条件）、trials、盲评包、结果表 |
| `step4/` | Feedback Lab：`pilot/`（9-cell）+ `lab/`（48-cell），及 `lab/GEOMETRY_ANALYSIS.md` |
| `step5/` | 约束式几何实验：三臂，源码级几何断言 |
| `step6/` | 最佳 harness 搜索：12 臂，专家知识注入（K1–K5），全量 + 留一 |
| `step7/` | 极简视觉契约实验：E0 / V / K3 三臂 |
| `RESULT.md` | 双语研究成果（英文在前、中文在后）：研究问题、方法、七步脉络（含实验思路与反思）、结果一览、九条结论 |
| `report/` | **6 页期末报告**（ICLR LaTeX 模板），英文 + 中文：`main.tex`/`main.pdf` 与 `main_zh.tex`/`main_zh.pdf`，含四张代表性截图、贡献声明与生成式 AI 使用声明 |

每个实验目录都有自己的 `README.md`、适用时的 `CONCLUSION.md`、脚本、`prompts/`、`trials/`（完整 trace：HTML、response、feedback、harness 报告、截图）和 `out/`（结果表、盲评包、解盲结果、冻结的 `protocol.json`）。

## 3. 环境与依赖

- **Node.js** ≥ 18（ES module，`type: module`）；在 Node 22 / Windows 上测试。
- **Playwright** `^1.65.1`，项目内无头 Chromium 位于 `a1-mini-demo/.playwright-browsers/`；runner 相对 `a1-mini-demo/runner.mjs` 解析该目录，且仅在用户未设置 `PLAYWRIGHT_BROWSERS_PATH` 时写入默认值。
- **three.js** `^0.160.0` 随每个 artifact 一起 vendor（每份 HTML 自带 `vendor/three.module.js`），因此产物在隔离环境运行、不依赖 CDN。

在仓库根目录安装依赖与 Chromium（仅重新生成时需要，查看结果不需要）：

```bash
npm run setup          # 在 a1-mini-demo/ 执行 npm install + playwright install chromium
npm run verify:paths   # 守卫：.mjs runner 中不得出现盘符绝对路径
```

## 4. API 密钥

所有 runner 从 `step1/` 读取凭据，键名为 `A1_API_BASE`、`A1_API_KEY`、`A1_MODEL`：

| 提供方 | 文件 | Base URL | 模型 |
|---|---|---|---|
| DeepSeek | `step1/.env` | `https://api.deepseek.com/beta` | `deepseek-chat` |
| GLM | `step1/.env.glm` | `https://open.bigmodel.cn/api/paas/v4` | `glm-4.7-flash` |
| Qwen | `step1/.env.qwen` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen3-coder-flash` |

把 `step1/.env.example` 复制成上面三个文件并填入自己的密钥。**`.env*` 文件已被 gitignore，绝不能提交。**

## 5. 复现实验

以下命令都从仓库根目录运行。已有 artifact 会跳过，除非加 `--force`，因此重跑成本低且幂等。

三条 `.env*` 填好后，一条命令即可复现主结果表：

```bash
npm run repro:main     # 等价于 npm run setup && npm run step3 && npm run step3:collect
```

分步命令：

```bash
# Step 1 — 用冻结 prompt 做冒烟测试
node step1/smoke_test.mjs

# Step 2 — repair 闭环验证（feedback = error | diag | image）
node step2/repair.mjs --feedback=diag

# Step 3 — A1 主实验（3 模型 × 3 prompt × 2 条件，每条件 3 calls）
node step3/run_batch.mjs --providers=deepseek,glm,qwen --prompts=main,animal,vehicle --conditions=oneshot,repair
node step3/collect_results.mjs

# Step 5 — 约束式几何（三臂 × 8 重复）
cd step5 && node run_geo.mjs --arms=A,B,C --reps=8 && node collect_geo.mjs && cd ..

# Step 6 — 专家知识注入（12 臂 × 8 重复）
cd step6 && node run_step6.mjs --arms=E0,S1,S2,S3,S4,S5,F,F1,F2,F3,F4,F5 --reps=8 && node collect_step6.mjs && cd ..

# Step 7 — 视觉契约（三臂 × 10 重复）
cd step7 && node run_step7.mjs --arms=E0,V,K3 --reps=10 && node collect_step7.mjs && cd ..
```

盲评与解盲（先填 `rubric_sheets.csv`，再运行）：

```bash
cd step7
node make_blind_pack.mjs     # 生成 out/blind_pack/，隐藏 arm
# ... 在 out/blind_pack/rubric_sheets.csv 填 H1_reviewer1 / H2_reviewer1 ...
node merge_blind.mjs         # 解盲、置换检验、裁定赢家
```

`step3/`、`step5/`、`step6/` 用同样流程。

## 6. 核心结果

| Step | 问题 | 关键发现 |
|---|---|---|
| 3 | one-shot vs repair，匹配预算 | 门禁 17/18 过，但盲评成功仅 **3/18**；repair 救回 1 个启动失败（1/5→5/5），却不提升视觉 H2。模型差距 ≫ 条件差距（DeepSeek H2 3.40 vs GLM/Qwen 1.17）。 |
| 4 | 更多/更好的反馈有帮助吗？ | 结构化反馈把失败恢复率提高 3 倍（37.5% vs 12.5%），但视觉成功仅 1/47；`visual_card`/`hybrid` 最差。像素代理失败（\|r\|<0.26）。 |
| 5 | 生成时约束几何有帮助吗？ | G6（喙）与 G9（脖颈锚点）从 0/8 升到 8/8；H2 与 success 同向改善，但置换检验不显著。geo↔H2 相关仅 0.39。 |
| 6 | 全量专家知识契约最好吗？ | **不是** — 全量注入 H2 1.25，低于无注入 1.50；H2 随模块数单调递减。最好单模块 K3（H2 2.13、3/8），但 p=0.46。 |
| 7 | 极简视觉契约能到最高分吗？ | V 产出全场唯一 4/5 样本，但未达冻结判据（Δsuccess = −1、ΔH2 = +0.40）；评分者自身不一致，自动代理饱和。 |

**总体结论**：自动门禁测的是*能不能跑*，不是*画面好不好*；瓶颈不在 harness 的约束层。详见 `RESULT.md` 和各步的 `CONCLUSION.md`。

## 7. 范围与局限

- 单人评分、每臂 8–10 样本：Step 4–7 的所有差异都是**方向性证据**，不作统计推广。
- 静态截图下 H3 为 N/A；交互由门禁 G4 自动检查。
- "Rendered evidence" 操作化为结构化文本诊断，因为图片反馈被 GLM 拒绝、被 Qwen 忽略（Step 2）。
- 每次成功产物的成本与原始耗时记录在 `step3/out/results_table.csv`。
- 冻结 prompt 从未修改；所有注入约束都是 harness 层增量，且仍是程序化 three.js 代码（无外部模型、无 SVG、无 2D canvas）。
