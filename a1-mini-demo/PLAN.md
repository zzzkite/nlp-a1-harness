# A1 计划与完成情况（历史存档，已全部执行）

> 本文件保留 Week 1 的原始规划，用来记录协议如何演化。所有条目均已完成，最终证据在 `../README.md`、`../RESULT.md` 与 `step1/`–`step7/`。注意：Step 2 证伪了截图回灌，正式 repair loop 使用**文本诊断**而非失败截图。

## 当前进度
- [x] 冻结 prompt：`prompt.txt`
- [x] rubric 定稿：`../step1/rubric.md`
- [x] harness 最小闭环：隔离运行 + 抓错 + 固定截图 + `report.json`
- [x] harness 能接受任意模型输出：改为 canvas 判定 + 定时取帧 + 截图 diff，不再依赖 `window.__A1__`
- [x] 真实 API 冒烟测试：DeepSeek 输出完整 HTML 并通过 harness（`../step1/trials/..._api/`）
- [x] repair loop（**文本反馈**，不是截图回灌；见 `../step2/`、`../step3/`）
- [x] held-out prompt variants（换动物 / 换载具，见 `../step3/`）
- [x] 正式 trials、盲评、results table、可复现包（见 `../step3/out/` 与仓库根目录）

## 先定死三件事（Week 1，已冻结）
1. **匹配预算**：每个条件 3 次模型调用。
   - one-shot：3 次独立生成，取最好的一份。
   - repair：1 次生成 + 2 次带反馈修复。
   - 运行时间单独报告，不算进预算。
2. **对比模型**：实际使用 3 个（DeepSeek `deepseek-chat`、GLM `glm-4.7-flash`、Qwen `qwen3-coder-flash`），记录 model version 与 temperature。
3. **评分协议**：rubric 写成可打分表，H1/H2 采用 5 分锚点；截图随机顺序盲评。实际只有一名评分者，因此用重复锚点估计评分漂移；H3 在静态截图下记为 N/A。

## Week 1（到 11/27）
- [x] 完成 rubric 打分表和盲评流程。
- [x] 在 `generate.mjs` 里跑通一次真实 API 调用，验证代码块提取逻辑。
- [x] 把第一份真实 artifact + report 存到 `trials/`，确认端到端可用。

## Week 2（到 12/4）
- [x] harness 改成 model-agnostic：
  - 不依赖 `window.__A1__`；用 Playwright clock 固定推进动画时间，在 0 / 0.5 / 1.0 / 1.5 秒截图。
  - 相机控件检查改成“拖拽前后截图 diff”，而不是读 `getState()`。
  - 保留 `window.__A1__` 作为可选快捷接口，仅用于 smoke test。
- [x] 新增 `repair.mjs`：输入 = 上一版 HTML + 文本诊断（错误 / 几何断言）；截图回灌经 Step 2 证伪后不采用。
- [x] 每次 trial 落盘完整 trace：prompt、response、所有 HTML 版本、report、截图。

## Week 3（到 12/11）
- [x] 在主 prompt 上跑 one-shot 和 repair，各 3 次调用预算。
- [x] 跑 2 个 held-out variants：换动物 + 换载具，检验是否只过拟合原题。
- [x] 做盲评：随机打乱截图顺序，隐藏 arm/model/condition，保留 prompt 类别可见；用重复锚点替代第二名评分者。

## Week 4（到 12/17 poster）
- [x] 产出 results table：跨模型 × 条件（one-shot / repair）× prompt（主 / held-out），列成功率、协调性、控制可用、成本。
- [x] 写 failure taxonomy（例如：模块解析失败、canvas 空白、腿没接踏板、轮子在转但车不动）。
- [x] 打包可复现材料：harness、全部生成 HTML、每相位截图、rubric sheets、README 里的环境版本和运行命令；根目录 `npm run setup` 可重建依赖与浏览器。

## 交付清单提醒（来自题目）
harness · all generated HTML files · screenshots per phase · rubric sheets · results table across models
