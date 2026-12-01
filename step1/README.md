# Step 1 — Week 1：冻结 prompt、定稿 rubric、真实 API 冒烟测试

## 这一步要干什么

对齐 A1 题目原文，Week 1 只要求两件事：**freeze prompt and rubric**。我们额外把“真实 API 冒烟测试”放进本周收尾，因为它能最早暴露“模型输出是否能被 harness 吃进去”的风险。

输入：题目给定的冻结 prompt，原文见 `prompt.txt`（与 `../a1-mini-demo/prompt.txt` 一致，禁止改动）。

输出：
1. `rubric.md` — 可直接使用的盲评打分表：自动门禁 + 人工 1–5 分锚点 + 双评分者流程。
2. `trials/<trial_id>/` — 一次端到端冒烟测试的完整记录：`candidate.html`、`meta.json`、`report.json`、截图目录。
3. `smoke_test.mjs` — 把“调用模型 → 存 artifact → 跑 harness”串成一条命令。

## 冒烟测试的两种模式

- **api 模式**（正式）：需要环境变量 `A1_API_KEY`、`A1_API_BASE`（可选，默认 OpenAI 兼容端点）、`A1_MODEL`。按冻结 prompt 调用真实模型，提取返回的单文件 HTML。
- **mock 模式**（仅验证链路）：没有密钥时，复制 `../a1-mini-demo/fixtures/candidate.html` 当候选。`meta.json` 会明确标记 `mode: "mock"`，**不能作为实验结果**，只用于确认目录结构和 harness 调用正常。

## 运行命令

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/step1"

# mock（无密钥时）
node smoke_test.mjs

# api（真实模型）
A1_API_KEY=... A1_MODEL=gpt-4o-mini A1_API_BASE=https://api.openai.com/v1 node smoke_test.mjs
```

产物写在 `trials/<timestamp>_<mode>_<model>/`（模型名来自 `A1_MODEL`，便于区分不同来源的 artifact）。

多 provider 的密钥分文件放，避免互相覆盖：

- `.env` — DeepSeek（默认读取）
- `.env.glm` — 智谱 GLM
- `.env.qwen` — 阿里百炼千问

切换 provider 时先加载对应文件，例如 GLM / 千问：

```bash
set -a && . ./.env.glm && set +a     # 智谱 GLM
set -a && . ./.env.qwen && set +a    # 阿里百炼千问
A1_MODE=api node smoke_test.mjs
```

`.env*` 已全部加入 `.gitignore`。`glm-4.7-flash` 免费但偶发限流（错误码 1305，HTTP 429）；遇到时重跑即可，脚本本身不改。

## 与后续步骤的关系

Step 1 只负责“输入冻结 + 评分协议冻结 + 第一份真实 artifact 入袋”。Week 2 的 model-agnostic 改造、repair loop 和 held-out variants 在 `../a1-mini-demo/PLAN.md` 里，不在本步做。

## 执行记录（2026-11-20 15:27）

- 已创建：`prompt.txt`（冻结原文）、`rubric.md`（盲评定稿）、`smoke_test.mjs`、`trials/`。
- 已执行：`node smoke_test.mjs`。
- 当前环境未检测到任何 API Key，因此本次是 **mock 模式**：候选 HTML 是手写基线，**不能作为实验结果**。
- 产物：`trials/2026-11-20T07-27-10-039Z_mock/`，含 `candidate.html`、`meta.json`、`report.json`、`vendor/three.module.js`、`shots/`（13 张）。
- 结果：`launchSuccess = true`，`consoleErrors = 0`，`pageErrors = 0`，`cameraMoved = true`，13 张截图。链路验证通过。
- 顺带修复了 harness：新增 `A1_OUT_DIR` 支持，截图现在正确落到对应 trial 目录，而不是固定写到 `a1-mini-demo/out`。

真实 API 冒烟测试已于 2026-11-20 15:39 用 DeepSeek 完成：

- Key 与端点配置存放在 `.env`（已加入 `.gitignore`，不要在回复或提交中展示密钥）。
- DeepSeek 主端点把 `max_tokens` 限制在 4096，首次输出被截断；改用 `https://api.deepseek.com/beta` 并做一次 chat-prefix 续写后拿到完整 HTML（`continuations = 1`，`finish_reason = stop`）。
- 产物：`trials/2026-11-20T07-39-07-363Z_api/`，含 `candidate.html`、`response.txt`、`meta.json`、`report.json`、`vendor/`、`shots/`（4 帧 + 相机重放，共 5 张）。
- 结果：`launchSuccess = true`，`consoleErrors = 0`，`pageErrors = 0`，`cameraMoved = true`，`hookUsed = false`。
- harness 已同步改为 model-agnostic：不再要求 `window.__A1__`；用 canvas 出现判定启动、按固定时间取帧、截图 diff 判定控件可用。真实模型输出没有 hook，链路依然通过。
- 截图中可见可辨识的鹈鹕骑车场景，说明这一份 artifact 至少通过 launch 和视觉初检。

GLM Key 于 2026-11-26 验证可用，同一把 Key 测了两个模型，差异明显：

- **`glm-4.7-flash`（推荐，已设为 `.env.glm` 默认）**：推理模型，内容在 `content`，给足 token 后能产出完整代码。产物 `trials/2026-11-26T03-28-02-013Z_api_glm-4.7-flash/`，21KB 完整 HTML。结果：`launchSuccess = true`，`consoleErrors = 0`，`pageErrors = 0`，`cameraMoved = true`，`hookUsed = false`，5 张截图。首次请求遇 429 限流，重跑即成功。**但视觉初检偏弱**：截图中鹈鹕像个灰色蛋加几条腿，自行车不清晰——正好说明自动门禁全绿不等于视觉达标，H1 必须人工盲评。
- **`glm-4-flash`（不推荐）**：非推理模型，直接拒绝写完整代码，只给带 `// ...` 占位的骨架，运行时报 `pelicanMesh is not defined`。产物 `trials/2026-11-26T03-26-46-470Z_api_glm-4-flash/` 保留作为失败样本。

GLM 与 DeepSeek 用的是同一份冻结 prompt（SHA-256 一致：`5716dd82…`），可以直接进入跨模型对照。

千问 Key 于 2026-11-26 验证可用，存于 `.env.qwen`，端点 `https://dashscope.aliyuncs.com/compatible-mode/v1`，模型 `qwen3-coder-flash`（该 Key 下唯一可用的编码专用模型；`qwen3-coder-plus` 等返回 model_not_found）。产物 `trials/2026-11-26T03-32-40-652Z_api_qwen3-coder-flash/`，15KB 完整 HTML，一次成功（无限流）。结果：`launchSuccess = true`，`consoleErrors = 0`，`pageErrors = 0`，`cameraMoved = true`，5 张截图。视觉初检：能辨认奶白色鹈鹕 + 橙红色车架，但被树遮挡、场景杂乱——同样说明自动门禁全绿不等于视觉达标。

至此三家 provider 都跑通真实冒烟测试，且三份 artifact 使用同一份冻结 prompt（SHA-256 一致 `5716dd82…`）：

| provider | 模型 | trial | 自动门禁 | 视觉初检 |
|---|---|---|---|---|
| DeepSeek | deepseek-chat | `...07-39-07-363Z_api` | 全绿 | 可辨识鹈鹕骑车 |
| 智谱 GLM | glm-4.7-flash | `...03-28-02-013Z_api_glm-4.7-flash` | 全绿 | 鹈鹕像灰蛋，较弱 |
| 阿里百炼 | qwen3-coder-flash | `...03-32-40-652Z_api_qwen3-coder-flash` | 全绿 | 可辨识但被树遮挡 |

**Step 1 至此完成。** 后续 repair loop、held-out variants 和正式 trials 见 `../a1-mini-demo/PLAN.md`。

## 执行记录（2026-11-27 复核重跑）

按重新总结的评分表设计原则复核 Step 1，`rubric.md` 新增第六节执行澄清（盲评边界/维度对齐/取最好规则/H3=N/A/无截图样本/截图数量），并在第二节原文旁加交叉引用标记（原文保留记录协议演进）。冻结 prompt 复核：与题目原文逐字一致，SHA-256 `5716dd82…`，三处（step1 / a1-mini-demo / step3）一致。

真实 API 完整重跑两次：

- `trials/2026-11-27T06-02-48-664Z_api_deepseek-chat/`：失败样本。模型在输出中把 `pedalMat` 声明了两次，运行报 `Identifier 'pedalMat' has already been declared`，harness 正确捕获 pageError 并判 G1/G3 失败（G5 合规）。保留为"解释清楚的失败"，证明 harness 能抓真实 JS 错误。
- `trials/2026-11-27T06-04-02-534Z_api_deepseek-chat/`：成功样本。G1–G5 全过，`drawCalls=6109`、`triangles=525096`、`distinctFrames=4`、`cameraMoved=true`、5 张截图；视觉初检主体清晰可辨。产物含 `candidate.html` / `response.txt` / `meta.json` / `report.json` / `shots/` / `vendor/`。

结论：生成 → 隔离运行 → 抓错 → 固定相位截图 → 相机回放 → 报告的完整链路再次验证通过；同一 harness 对成功与失败 artifact 都能正确判定。

## 执行记录（2026-11-27 rubric 合入后重跑）

`rubric.md` 已重写为**合并后的干净最终版**：第五、六节的所有澄清直接写进正文，删除"原始设想/已被取代"双层标记，截图数量改为实际的 **4 相位帧 + 1 相机重放图（共 5 张）**，文末仅保留简短版本记录。H1/H2/H3 锚点、主指标 H2、success 公式、匹配预算均未变。

合入后完整重跑：`trials/2026-11-27T06-13-04-849Z_api_deepseek-chat/`，一次跑通，G1–G5 全过，`drawCalls=5668`、`triangles=397176`、`distinctFrames=4`、`cameraMoved=true`、5 张截图；`prompt_sha256` 仍为 `5716dd82…`。产物含 `candidate.html` / `response.txt` / `meta.json` / `report.json` / `shots/` / `vendor/`，共 11 个文件。这同时印证了 rubric 中"5 张截图"的描述与 harness 实际产出一致。
