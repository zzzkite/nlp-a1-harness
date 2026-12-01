# Step 4 思考与计划：用 harness 提升 A1 生成效果

## 1. 文献启发

### 1.1 `pelican-bicycle` 仓库

- 原始 benchmark 只有一句 prompt：`Generate an SVG of a pelican riding a bicycle`。
- 它测的不是“模型会不会画图”，而是文本模型能否生成**可渲染的代码 artifact**。
- 任务困难来自三点：自行车结构复杂、鹈鹕结构复杂、鹈鹕与自行车之间的骑乘关系不自然。
- 这和我们 A1 的任务高度相似：模型输出单 HTML / three.js artifact，画面必须同时满足对象识别、空间关系、动画协调和交互。

### 1.2 Simon Willison 2025 文章

关键启发：

- 传统 benchmark 和数字排行榜不足以回答“这个模型对我有没有用”；自建任务 + 视觉检查更可靠。
- `pelican riding a bicycle` 的价值在于难、怪、可渲染、可并排比较。
- 作者用截图、并排比较网页、结构化输出和 Elo 排名，把主观视觉判断变成可重复流程。
- 作者强调 `tools + reasoning`：模型能检查结果、调整策略、再试，效果会明显变好。
- 输入上下文必须受控；无关 memory 会把错误背景带进生成结果。

对本项目启发：

- 不能只看 G1–G5 工程门禁；必须把渲染后的视觉失败转成可操作反馈。
- 反馈应结构化、简短、按优先级排列，避免让模型面对一大段原始日志。

### 1.3 Simon Willison 2026 文章

关键启发：

- 2026 年的重点是模型 + coding agent harness 的组合，而不是裸模型。
- 当目标清晰、指令无歧义、工具齐备时，模型可以通过 brute force 解决很多问题。
- 人类不读代码后，验证成为核心。
- demo 看起来像，不代表功能真的完整。
- benchmark 会被污染或过拟合；需要变体测试。

对本项目启发：

- harness 应该提供清晰目标和验证工具，而不是替模型写完整答案。
- 要保留 `animal` / `vehicle` 变体，避免只优化原始 prompt 的表面表现。
- “看起来像”不等于 H2 真协调；必须继续用 H2 和自动动画诊断验收。

## 2. 当前项目的问题

正式实验结果说明：

- 自动门禁 repair 9/9，one-shot 8/9；
- 但人工盲评只有 2/18 success；
- H2 主指标均值只有 1.65；
- 主要失败不是 console error，而是视觉语义失败：
  - 相机被树冠或主体挡住；
  - 主体不可辨识；
  - 四帧静止；
  - 腿、踏板、车轮不协调；
  - 画面能跑但看不到鹈鹕或自行车。

因此，旧 harness 的反馈偏向“工程可运行”，没有充分覆盖“视觉正确性”。

## 3. 核心研究假设

> H：在相同模型与 3 次调用预算下，加入视觉诊断和候选排序的 harness，会提高最终 artifact 的自动视觉代理分数，并优于旧 diag repair 的视觉表现。

这里不声称 harness 改变模型内在能力，只研究它是否能提高**最终保留下来的 artifact 质量**。

## 4. 改进方向

### 4.1 Visual diagnostic card

把 harness 已能观察到的渲染证据转成短结构化诊断：

- `launch/runtime`：启动错误、pageerror、console error；
- `render`：drawCalls、triangles、是否空帧；
- `visibility`：截图文件是否为空、四相位是否相同、相机拖拽后是否有变化；
- `animation`：frameDiffs、distinctFrames、wheel/phase 相关代理；
- `controls`：拖拽和缩放是否产生有效变化；
- `next_action`：给模型一个明确的单项修复建议。

这是“rendered evidence”，不是把截图直接 reloop 给模型。

### 4.2 Visual ranker

one-shot 的 3 次采样不能只按自动门禁选。加入确定性视觉代理排序：

- 门禁通过优先；
- 截图非空优先；
- distinctFrames 高优先；
- frameDiff 高优先；
- cameraMoved 为真优先；
- 明显遮挡/空画面候选降权。

这个 ranker 不额外调用 LLM，避免破坏 3 次调用预算。

### 4.3 Scene manifest self-check

要求模型在 HTML 注释或 `<script>` 内暴露一个简短 scene manifest：

- 鹈鹕部件；
- 自行车部件；
- 相机位置；
- 踏板相位与腿部映射；
- 车轮旋转映射。

harness 读取不到时记为弱证据，但不直接判失败。它用于让模型先规划，再生成。

## 5. Pilot 设计

### 5.1 范围

为控制时间和成本，先做 DeepSeek-only pilot，不扩展到 GLM/Qwen：

- 模型：`deepseek/deepseek-chat`；
- prompt：`main`、`animal`、`vehicle`；
- 三个 arm：
  1. `baseline_diag`：Step 3 风格的 1 次生成 + 2 次 diag 修复；
  2. `visual_repair`：1 次生成 + 2 次 visual-diag 修复；
  3. `visual_rank`：3 次独立生成 + 确定性视觉排序，无修复。

每个 arm 每种 prompt 使用 3 次调用，预算匹配。

总计：

- 9 个 cell；
- 27 次模型调用；
- 与原 Step 3 的 matched budget 规则一致。

### 5.2 输入冻结

- prompt 文本直接复用 `../../step3/prompts/`；
- 先计算 SHA-256 写入 `out/protocol.json`；
- 不修改正式实验的 prompt、rubric 或门禁标准；
- Step 4 feedback 模板单独冻结在 `prompts/`。

### 5.3 成功标准

Pilot 成功不要求人工盲评达到某个绝对分，而要求至少满足：

1. 全流程能稳定跑通，9/9 cell 有 harness report；
2. `visual_repair` 或 `visual_rank` 的视觉代理均值高于 `baseline_diag`；
3. 至少产生一个可直接观察的改进案例；
4. 成本和调用数记录完整；
5. 局限与失败案例被如实写入 `SUMMARY.md`。

### 5.4 人工盲评边界

- 本 pilot 自动流程完成后，会生成 `out/blind_pack/`；
- 是否做人工盲评由用户决定；
- 在人工盲评前，不把 pilot 结果写成正式结论；
- Step 4 总结只报告自动证据与方向性判断。

## 6. 不做的事

- 不改正式实验的最终结果；
- 不把用户 H1/H2 分数作为反馈；
- 不在结果出来后修改门禁阈值；
- 不把 harness 提供的 scaffold 当成模型原始能力；
- 不声称 9-cell pilot 有统计显著性。

## 7. 预期结论形态

最可能的结果是：

- H1 类问题（空画面、遮挡、静止）会更容易被 harness 发现；
- H2 协调性提升会更困难，除非视觉诊断能精确到部件和相位；
- visual ranker 可能比 visual repair 更稳，因为它不依赖模型能否正确理解并执行诊断；
- GLM/Qwen 是否受益未知，因此本 pilot 只先测 DeepSeek。
