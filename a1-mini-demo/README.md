# A1 harness runtime (minimal demo origin)

> **Status:** this directory is the **canonical harness runtime** used by `step1/`, `step2/`, `step3/` and the proxy analyses. It is not a discarded demo. `runner.mjs` is the shared browser executor; `generate.mjs` is the optional mock generator. From the repository root, run `npm run setup` to install dependencies and a project-local Chromium. All paths are relative to this file, so no drive letter is assumed.

The research subject of A1 is the **harness**, not the pelican. This directory first builds a closed loop that requires no API key:

```
Hand-written baseline HTML  →  isolated browser run  →  capture console/page errors  →  fixed-view + pedal-phase screenshots  →  report.json
```

In the real experiment, replace the first step with "model-generated HTML"; the rest of the pipeline stays the same.

## Running

```bash
# from the repository root
npm run setup

# then, to exercise only this minimal demo
cd a1-mini-demo
npm run demo
```

The first setup downloads Chromium into this directory's `.playwright-browsers/`. `runner.mjs` resolves that folder relative to its own location and sets `PLAYWRIGHT_BROWSERS_PATH` only if you have not set it already, so the same command works on any machine.

Artifacts:
- `artifacts/candidate.html`: the "model output" under evaluation (a hand-written baseline in mock mode)
- `out/report.json`: whether launch succeeded, errors, drawCalls, whether the camera responds, screenshot inventory
- `out/shots/*.png`: 3 views × 4 pedaling phases + 1 camera-replay screenshot

## Connecting a real model

```bash
A1_MODE=api A1_API_KEY=... A1_MODEL=gpt-4o-mini npm run demo
```

`generate.mjs` reads `prompt.txt` (the frozen original task), calls the OpenAI-compatible `/chat/completions`, extracts the code block and writes it to `artifacts/candidate.html`. `runner.mjs` is then left completely unchanged.

## Why this is the "minimal first step"

It validates the three things most likely to go wrong in A1 up front:
1. **Isolation**: every run happens in a fresh browser context, so it cannot contaminate the next one.
2. **Observability**: console errors / pageerror / renderer statistics all go into JSON, instead of relying on the naked eye.
3. **Replayability**: fixed `setView` + `setPedalPhase` make screenshots comparable; camera drags can also be replayed by script.

## Follow-up work (completed in later steps)

1. [x] Repair loop after `runner.mjs`: text diagnostics fed back to the model under a matched call budget (`step2/`, `step3/`). Screenshot re-injection was tested and rejected.
2. [x] Held-out prompt variants (flamingo/unicycle, pelican/skateboard) in `step3/`.
3. [x] Results table across models and conditions in `step3/out/results_table.csv`, with blinded H1/H2 sheets.

# 中文版

# A1 harness 运行时（最初的最小 demo）

> **状态说明**：本目录是 `step1/`、`step2/`、`step3/` 与各代理分析共同使用的**正式 harness 运行时**，不是废弃 demo。`runner.mjs` 是共用的浏览器执行器，`generate.mjs` 只是可选的 mock 生成器。在仓库根目录运行 `npm run setup` 即可装依赖和项目内 Chromium。所有路径都相对本文件解析，不依赖盘符。

A1 的研究对象是 **harness**，不是鹈鹕。这个目录先做一个不需要 API Key 的闭环：

```
手写基线 HTML  →  隔离浏览器运行  →  抓 console/page error  →  固定视角+踩踏相位截图  →  report.json
```

真实实验时，把第一步换成“模型生成 HTML”，其余链路不变。

## 运行

```bash
# 在仓库根目录
npm run setup

# 然后只跑这个最小 demo
cd a1-mini-demo
npm run demo
```

第一次 setup 会把 Chromium 下载到本目录的 `.playwright-browsers/`。`runner.mjs` 相对自身位置解析该目录，且只在用户未设置 `PLAYWRIGHT_BROWSERS_PATH` 时才写入默认值，所以换机器也能用同一条命令。

产物：
- `artifacts/candidate.html`：被评测的“模型输出”（mock 模式下是手写基线）
- `out/report.json`：launch 是否成功、错误、drawCalls、相机是否响应、截图清单
- `out/shots/*.png`：3 个视角 × 4 个踩踏相位 + 1 张相机重放截图

## 接真实模型

```bash
A1_MODE=api A1_API_KEY=... A1_MODEL=gpt-4o-mini npm run demo
```

`generate.mjs` 会读取 `prompt.txt`（冻结的原题），调用兼容 OpenAI 的 `/chat/completions`，提取代码块并写入 `artifacts/candidate.html`。之后 `runner.mjs` 完全不改。

## 为什么这就是“最小第一步”

它把 A1 里最容易出错的三件事先验证了：
1. **隔离**：每次都在新 browser context 里跑，不污染下一次。
2. **可观测**：console error / pageerror / renderer 统计都进 JSON，不靠肉眼。
3. **可重放**：固定 `setView` + `setPedalPhase`，截图可比较；相机拖拽也可脚本重放。

## 后续工作（已在后续步骤完成）

1. [x] 在 `runner.mjs` 后加 repair loop：把文本诊断按匹配预算回灌给模型（`step2/`、`step3/`）；截图回灌已测试并排除。
2. [x] 加 held-out prompt variants（火烈鸟/独轮车、鹈鹕/滑板），见 `step3/`。
3. [x] 跨模型、跨条件结果表：`step3/out/results_table.csv`，配套盲评 H1/H2 表。
