# A1 下一步计划（对齐课程要求）

## 当前进度
- [x] 冻结 prompt：`prompt.txt`
- [x] rubric 定稿：`../step1/rubric.md`
- [x] harness 最小闭环：隔离运行 + 抓错 + 固定截图 + `report.json`
- [x] harness 能接受任意模型输出：改为 canvas 判定 + 定时取帧 + 截图 diff，不再依赖 `window.__A1__`
- [x] 真实 API 冒烟测试：DeepSeek 输出完整 HTML 并通过 harness（`../step1/trials/..._api/`）
- [ ] repair loop（把错误和截图回灌给模型）
- [ ] held-out prompt variants（换动物 / 换载具）
- [ ] 正式 trials、盲评、results table、可复现包

## 先定死三件事（Week 1）

1. **匹配预算**：每个条件 3 次模型调用。
   - one-shot：3 次独立生成，取最好的一份。
   - repair：1 次生成 + 2 次带反馈修复。
   - 运行时间单独报告，不算进预算。
2. **对比模型**：至少 2 个（建议 1 个强 API 模型 + 1 个便宜/开源模型），记录 model version 和 temperature。
3. **评分协议**：把 `rubric.md` 写成可打分表，每项给 1–5 分锚点；两名评分者、随机顺序、盲评。主指标建议 `launch success + pedal–leg–wheel coordination`，视觉好看只作次级指标。

## 本周（Week 1，到 11/27）
- [ ] 完成 rubric 打分表和盲评流程。
- [ ] 在 `generate.mjs` 里跑通一次真实 API 调用，验证代码块提取逻辑。
- [ ] 把第一份真实 artifact + report 存到 `trials/`，确认端到端可用。

## Week 2（到 12/4）
- [ ] harness 改成 model-agnostic：
  - 不依赖 `window.__A1__`；用 Playwright clock 固定推进动画时间，在 0 / 0.5 / 1.0 / 1.5 秒截图。
  - 相机控件检查改成“拖拽前后截图 diff”，而不是读 `getState()`。
  - 保留 `window.__A1__` 作为可选快捷接口，仅用于 smoke test。
- [ ] 新增 `repair.mjs`：输入 = 上一版 HTML + console/page error + 一张失败截图；输出 = 修订版 HTML。
- [ ] 每次 trial 落盘完整 trace：prompt、response、所有 HTML 版本、report、截图。

## Week 3（到 12/11）
- [ ] 在主 prompt 上跑 one-shot 和 repair，各 3 次调用预算。
- [ ] 跑 2 个 held-out variants：换动物 + 换载具，检验是否只过拟合原题。
- [ ] 做盲评：随机打乱截图顺序，两名评分者独立打分。

## Week 4（到 12/17 poster）
- [ ] 产出 results table：跨模型 × 条件（one-shot / repair）× prompt（主 / held-out），列成功率、协调性、控制可用、成本。
- [ ] 写 failure taxonomy（例如：模块解析失败、canvas 空白、腿没接踏板、轮子在转但车不动）。
- [ ] 打包可复现材料：harness、全部生成 HTML、每相位截图、rubric sheets、README 里的环境版本和运行命令。

## 交付清单提醒（来自题目）
harness · all generated HTML files · screenshots per phase · rubric sheets · results table across models
