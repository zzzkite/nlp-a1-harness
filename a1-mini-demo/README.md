# A1 minimal demo: getting the harness running first

The research subject of A1 is the **harness**, not the pelican. This directory first builds a closed loop that requires no API key:

```
Hand-written baseline HTML  →  isolated browser run  →  capture console/page errors  →  fixed-view + pedal-phase screenshots  →  report.json
```

In the real experiment, replace the first step with "model-generated HTML"; the rest of the pipeline stays the same.

## Running

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo"
npm install
PLAYWRIGHT_BROWSERS_PATH="F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo/.playwright-browsers" npx playwright install chromium
npm run demo
```

The first run needs to download Chromium; afterwards the browser lives in the project's `.playwright-browsers/`. `runner.mjs` also points the browser path here by default, so no environment variable needs to be set at runtime.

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

## Next steps (not yet done)

1. Add a repair loop after `runner.mjs`: feed the error text + one failing screenshot back to the model, with the same call budget.
2. Add held-out prompt variants (swap animal/vehicle) to check whether it overfits the visible prompt.
3. Build a results table: one-shot vs repair, success rate, coordination and cost under the same budget.

# 中文版

# A1 最小 demo：先把 harness 跑通

A1 的研究对象是 **harness**，不是鹈鹕。这个目录先做一个不需要 API Key 的闭环：

```
手写基线 HTML  →  隔离浏览器运行  →  抓 console/page error  →  固定视角+踩踏相位截图  →  report.json
```

真实实验时，把第一步换成“模型生成 HTML”，其余链路不变。

## 运行

```bash
cd "F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo"
npm install
PLAYWRIGHT_BROWSERS_PATH="F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo/.playwright-browsers" npx playwright install chromium
npm run demo
```

第一次需要下载 Chromium，之后浏览器会放在项目内的 `.playwright-browsers/`。`runner.mjs` 也默认把浏览器路径指向这里，所以运行时不需要再设环境变量。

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

## 下一步（还没做）

1. 在 `runner.mjs` 后加 repair loop：把错误文本 + 一张失败截图回灌给模型，限定同样调用次数。
2. 加 held-out prompt variants（换动物/载具），验证是否过拟合可见 prompt。
3. 做 results table：one-shot vs repair，同预算下成功率、协调性、成本。
