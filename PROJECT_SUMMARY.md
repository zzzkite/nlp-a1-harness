# A1 Final Project 全局总结（Step 1–7）

> 课程：CUHKSZ NLP Final Project · Track A1 — From one sentence to an interactive 3D world
> 最后更新：2026-12-01 · 基于全部七步解盲后的最终结果
> 所有文件位于 `F:\University\Postgraduate2\NLP\Final Project`

---

## 0. 项目一句话

围绕“`pelican riding a bicycle`”这一句话，我们建了一套**可复现的浏览器 3D 生成评测 harness**，在 matched budget 下比较 one-shot 与 repair loop，跨 3 个模型 + 题目要求的 held-out 变体做实验，并用人工盲评验收视觉质量。**研究贡献是 harness 与评测流程，不是画面本身。**

---

## Step 0（前置）：a1-mini-demo — 跑通最小闭环

**做了什么**：搭了最小 demo——`generate.mjs` 调模型生成单文件 HTML，`runner.mjs` 用 Playwright 无头 Chromium 在隔离环境跑 artifact、抓 console/page error、固定视角/相位截图、模拟拖拽，输出 `report.json` + 截图。

**为什么**：先证明“生成 → 隔离运行 → 抓错/截图 → 报告”这条链路能跑通，再往上加实验设计。

**验证了**：浏览器隔离渲染可行、错误捕获有效、截图能落盘、单 HTML artifact 能被消费。

**证明了**：最小闭环成立，harness 作为研究工具的地基可用。

---

## Step 1 — 冻结输入与评分协议

**做了什么**：
- `prompt.txt` 冻结题目 A1 原文（SHA-256 `5716dd82…`），禁止改动；
- `rubric.md` 定稿评分尺：自动门禁 G1–G5 + 人工 H1/H2/H3（1–5 锚点）+ 成功判定；
- `smoke_test.mjs` 串起“调用模型 → 存 artifact → 跑 harness”，用真实 API 做冒烟测试；
- 分文件存放 DeepSeek / GLM / Qwen 的密钥（`.env*` 进 `.gitignore`）；
- **执行澄清**：单人盲评（用户只有一人），在出分前写明降级规则，避免事后改标准。

**为什么**：冻结 prompt 才能公平比较；冻结 rubric 才能避免看到结果后改尺子（HARKing）；冒烟测试能最早暴露“模型输出能不能被 harness 吃进去”的风险。

**验证了**：三家 provider 都能用同一份冻结 prompt 产出完整 HTML；DeepSeek 输出会截断（`finish_reason=length`），改 beta 端点 + chat-prefix 续写解决。

**证明了**：跨模型实验的输入可比；自动门禁 + 人工锚点 + 单人盲评的协议在出分前已锁死。

---

## Step 2 — 修正 rendered evidence 的理解，验证 repair loop

**做了什么**：
- 重读题目，发现最初把“rendered evidence”实现成“把截图图片喂给模型”是**误读**；
- 改为**结构化文本诊断**：`webglDrawCalls`、`webglTriangles`、`distinctFrames`、帧 diff、相机移动、源码合规扫描；
- 在 `a1-mini-demo/runner.mjs` 用 `addInitScript` 拦截 `getContext`，不依赖模型暴露 hook 也能测 WebGL；
- `repair.mjs` 支持 `--feedback=error|diag|image` 三档，做小样本闭环验证。

**为什么**：题目把 rendered evidence 与 error text 并列为**待比较的反馈类型**，不是固定模态；喂图片会引入“模型视觉能力”这个混淆变量，还会把 GLM/Qwen 排除在完整 repair 条件外。

**验证了**：DeepSeek 能收图、GLM 拒绝、Qwen 忽略 → 多模态反馈跨模型不可用；文本诊断三模型通用。

**证明了**：用结构化诊断作为 repaired feedback 是正确且可推广的设计；`diag` 成为后续实验的默认反馈档。

---

## Step 3 — 正式 matched-budget 实验与盲评

**做了什么**：
- 18-cell 矩阵：3 prompt（`main` 鹈鹕骑自行车 / `animal` 火烈鸟独轮车 / `vehicle` 鹈鹕滑板）× 3 模型（DeepSeek / GLM / Qwen）× 2 条件（oneshot / repair）；
- matched budget = 每 cell 3 次调用：oneshot = 3 次独立采样取最好，repair = 1 生成 + 2 次 diag 修复；
- 生成 `results_table.csv`、失败分类、盲评包；所有 artifact 存完整 trace（HTML、response、feedback、harness report、截图）；
- 处理 Key 欠费、限流、续写、prompt 别名等工程问题，最终 18/18 跑完。

**为什么**：题目 Compare 要求 matched call budget、跨模型 results table、held-out 变体检验过拟合；变体是题目硬性要求（`a few held-out prompt variants (another animal, another vehicle)`）。

**验证了**：自动门禁 one-shot 8/9、repair 9/9；唯一自动失败是 `animal_deepseek_oneshot`（启动失败、零截图）。成本约 ¥2.208、耗时约 61 分钟。

**证明了**（自动门禁层）：repair 在工程可运行性上不劣于 one-shot（9/9 vs 8/9），唯一失败样本被 repair 救回；但门禁全绿 ≠ 视觉达标（GLM/Qwen 多数能跑但画面差），且存在语义可见性盲点（静止画面仍可能过 G4），所以必须做盲评。

**盲评与最终结果（同一实验的视觉测量层）**：

- **做了什么**：第一轮评分隐藏了 prompt 类别，评分者误把火烈鸟独轮车、鹈鹕滑板全当"鹈鹕骑自行车"评 → 结论作废；重建分类盲评包（按类别分目录、类别可见、model/condition 隐藏），重新评分后并表。
- **为什么**：H2（踩踏—腿—车轮协调）的定义依赖类别——滑板没踏板、独轮车只有一个轮。隐藏类别会直接破坏评分效度。**盲必须精准：藏 model/condition，露任务类别**——这是本项目最重要的方法学教训。
- **最终结果**：success **3/18**，H1/H2 均值均 **1.82/5**；模型差异远大于条件差异——DeepSeek 3/6（H2 3.40），GLM/Qwen 各 0/6（H2 1.17）；one-shot 2/9（H2 1.88）vs repair 1/9（H2 1.78）→ **repair 只提升工程可运行性，未提升视觉 H2**。3 个成功样本全部来自 DeepSeek。

**这一步整体证明了**：自动门禁层 repair 略优，但人工视觉层只有 3/18 成功、repair 反而略低——**工程可运行性不等于视觉完成度，模型差异远大于条件差异，自动评分不能替代人工盲评**。

---

## Step 4 — Feedback Lab：怎样的 feedback 能画得更好（pilot + 大实验）

**为什么做**：Step 2 留下开放问题“怎样的 feedback 能画出更好的 HTML”；Step 3 已验证整套系统可工作、且门禁全绿但视觉差。于是**控制变量**——固定 main prompt（鹈鹕骑车）+ DeepSeek + 每 cell 3 次调用，只变 feedback 策略，专门回答这个问题。

**怎么做**：
- 先做 9-cell 探索性 pilot（3 arm × 3 prompt，`baseline_diag` / `visual_repair` / `visual_rank`，DeepSeek only、27 calls、¥2.06）。自动 `visualScore` 三 arm 全 100、盲评 H1/H2 全 3.00，无区分度；第一轮“rank 最好”因类别信息缺失作废撤回。见 `step4/pilot/BLIND_CONCLUSION.md`。
- 再做 48-cell 大实验（`step4/lab/`）：6 arm（oneshot / error / diag / visual_card / manifest / hybrid，信息量递增梯度）× 8 独立重复，144 calls、约 ¥13.8、约 100 分钟；隐藏 arm 的人工盲评 47 样本有效；三条破局路径——扩大盲评、失败恢复、视觉启发式对齐。完整 trace 落盘。

**发现了什么**（详见 `step4/lab/CONCLUSION.md`）：
- **视觉质量整体低**：H1 1.83 / H2 1.72，success **1/47**；最优 arm `manifest` 仅 2.25/2.00、1/8 success（唯一），给更多视觉信息的 `visual_card` / `hybrid` 反而 H1 最低（1.63）——**塞更多信息不等于画得更像**。
- **失败恢复率**：结构化反馈（diag/manifest/visual_card）37.5% vs 简单反馈（oneshot/error/hybrid）12.5%，3 倍差距；但 `visual_card` 恢复率高却 H1 最低——**“救活”与“画好”是两件事**。
- **视觉代理对齐失败**：5 个像素启发式与人工分相关性全部 |r|<0.26（无一到 0.4），像素统计当不了视觉代理；旧 `visualScore` 除 diag 外全 100、饱和。
- **结论**：feedback 能把“跑不起来”修成“跑得起来”，修不了“画得不像”。根因不是信息量，而是模型缺 3D 空间推理——证据是穿模、锥形喙、轮轴用了 x/y/z 三种不统一的轴（见 `step4/lab/GEOMETRY_ANALYSIS.md`）。

**边界**：每 arm 8 样本、单模型单 prompt、单人评分、H3=N/A，arm 差异不显著，只作方向性证据。

---

## Step 5 — 约束式 3D 几何实验（盲评已完成）

基于 Step 4 观察到的穿模、锥形喙、轮轴错乱三大共性问题，把干预点从事后反馈前移到生成时（成因分析详见 `step4/lab/GEOMETRY_ANALYSIS.md`）：

1. **约束式生成（最有效）**：定义命名锚点（NECK_TIP、WHEEL_AXIS_Z…）让部件派生，脖子用 `TubeGeometry` 沿曲线、喙用 `LatheGeometry` 替代 `ConeGeometry`，轮子/曲柄/腿共用一组运动学常量；把自检清单写进生成 prompt——这正是 Step 4 中唯一出 success 的 `manifest` arm 思路。
2. **harness 加几何断言**替代失效的像素启发式：用 `Box3` 检测穿模、检查轮轴一致性、验证 Δx≈R·Δθ 无滑动滚动、喙朝向夹角。
3. **反馈定位到部件函数、给具体数字、多视角截图**（正/侧/顶），而非“头好像穿模”的语义描述。

**最终结果**（详见 `step5/CONCLUSION.md`）：三臂各 8 样本，A 对照 geo 0.88/4、H1 1.88、H2 1.25、success 0/8；B 生成约束 geo 3.25/4、H1 2.25、H2 2.13、success 1/8；C 几何反馈 geo 3.38/4、H1 2.25、H2 2.00、success 2/8。G6 喙与 G9 脖颈锚点从 0/8 提升到 8/8，H2 与 success 同向改善，但置换检验均不显著（B−A 的 H2 p=0.113、C−A p=0.395），只作方向性证据。

**关键边界**：geo 与 H2 全样本相关仅 0.39、B/C 内部仅 0.22，G8 与 H2 甚至 -0.05；C r3 四条断言全过却因背向镜头、喙不可见被评 1/1——下一层瓶颈是相机/构图。同一批 Step4 manifest artifact 在 Step4 盲评 H1/H2 为 2.25/2.00，Step5 重评为 1.88/1.25（H2 -0.75），存在评分批次漂移，故 Step5 结论只在同一盲评批次内部比较。

**定位**：不改 Step 3/4 已交付数据；约束式几何仍是程序化 three.js 代码，符合题目“procedural geometry / no external models”约束。盲评与解盲产物在 `step5/out/blind_pack/` 和 `step5/out/blind_results.md`。

---

## Step 6 — 最佳 harness 搜索：专家知识注入的 12 臂实验（盲评已完成）

目标：把 three.js 专家技巧提炼成 5 个可检验契约（K1 工程骨架、K2 坐标层级、K3 几何拓扑、K4 运动学、K5 相机构图），搜索能让 LLM 稳定画好的最佳 harness，供 Step 7 跨模型/跨 prompt 泛化。固定 main + DeepSeek + 每 cell 3 calls + 8 新鲜重复；**修复轮统一 Step5 C 精确几何反馈，只变生成轮注入**；12 臂 = E0 基线 + S1–S5 单模块 + F 全量 + F1–F5 留一；96 cell / 288 calls，0 失败；102 份盲评（含 6 暗插重复锚点，全部逐字一致）。

**最终结果**（详见 `step6/CONCLUSION.md`）：E0 基线 H1 1.88/H2 1.50/success 0/8；**S3（只注入 K3 几何拓扑）H1 2.00/H2 2.13/success 3/8**，按冻结判据（success 最高 → H2 → 方差）裁定为赢家；**F 全量注入反而最差**，H1 1.13/H2 1.25/success 0/8，比无注入基线还低（H1 −0.75，置换 p=0.10）。按注入模块数分组 H2 单调递减：0 模块 1.50 → 1 模块 1.93 → 4 模块 1.68 → 5 模块 1.25。留一边际贡献几乎全负（去掉 K2/K3/K5 全量 H2 反升 0.63/0.75/0.50），只有 K1 骨架略正（+0.12）。

**三个核心发现**：① **"全量专家契约"被证伪**——灌越多专家技巧核心任务越被稀释，与 Step4 `visual_card`/`hybrid` 失败一致；② 模块间互相抢 prompt 预算而非叠加最优，K3 几何拓扑是最有希望的单模块方向；③ **自动代理彻底饱和**（12 臂 geo5 全挤在 3.38–4.00、G10 率≈1，因修复轮几何反馈已把每臂救到全过），geo5–H2 相关仅 0.277、G10–H2 仅 0.067，再度证明自动代理不能当优化目标。

**边界与下一步**：S3−E0 的 H2 差 +0.625 但置换 p=0.4583，**不显著**；8 样本单人评分、12 臂多重比较，只作方向性证据；S3 的 H2 标准差 1.64 为全臂最大，尚不稳定。Step 6 的产出是"排除了全量约束这条路、定位 K3 为最有希望方向"，不是"找到已确认的最佳配置"。先做确认实验（S3 vs E0 各 12 新鲜重复，单方向假设），再做 Step 7 跨模型/跨 prompt 泛化边界检验。产物在 `step6/`：`README.md`、`CONCLUSION.md`、`out/step6_results.md`、`out/blind_results.md`。

---

## Step 7 — 高分模板视觉契约实验（盲评已完成）

**实验**：把 Step 6 高分样本的四条视觉共性（侧前 3/4 视角喙可见、主体大居中、头部眼睛、腿踩踏板）写成极简视觉契约 V，三臂 E0/V/K3 各 10 个新鲜样本、每 cell 3 calls，修复轮统一几何反馈。**最终结果**（详见 `step7/CONCLUSION.md`）：**V 未达到冻结判据**——相对最好对照 E0，Δsuccess=−1、ΔH2=+0.40，不满足"多 ≥2 success 且 H2 ≥ +0.5"，无明确赢家。E0 H1/H2 1.70/1.70、success 2/10；V 1.50/2.10、success 1/10；K3 1.60/1.60、success 0/10；置换检验 p 全 >0.52。V 产出全场唯一满分（4/5，截图完全命中四条契约）但 H2 标准差 1.66 全臂最高——**满分配方，不是稳定配方**。锚点一致性 0/3 逐字一致（H2 r=0.50），弱于 Step 6 的 6/6，属真实评分漂移；自动代理三臂 geo 3.5–3.8、G10 全过无方差。产物在 `step7/`：`README.md`、`CONCLUSION.md`、`prompts/V_visual.txt`、`out/step7_results.md`、`out/blind_results.md`。

**Step 8 必要性判断**：对照 A1 原文要求，Step 3 已全部完成（one-shot vs repair、matched budget、held-out 变体、自动+盲评、跨模型结果表），Step 4–7 已是远超最低标准的额外研究。四轮否定性证据链（反馈话术无效→几何约束不显著→全量知识证伪→极简视觉契约不稳定）表明**瓶颈不在 harness 约束层**，再加一个 arm 无边际价值。不需要 Step 8；应转向 poster / 6 页报告 / git 仓库三件交付物。若要追加实验，最有价值的是换评分者或扩到 20+ 样本解决"评分噪声与效应同量级"。

---

## 全局结论：九个要点

1. **Harness 是贡献，画面是测试用例。** 完整的可复现评测链（隔离浏览器、错误捕获、相位截图、相机重放、门禁、盲评）比任何单张好看的截图更有价值。

2. **自动门禁 ≠ 视觉质量。** G1–G5 全过的 artifact 可能主体不可辨、被遮挡、四帧静止。人工盲评不可省。

3. **模型差异 >> 条件差异。** DeepSeek（H2 3.40）远胜 GLM/Qwen（1.17）；one-shot 与 repair 在 H2 上几乎无差别（1.88 vs 1.78）。

4. **Repair / feedback 提升可执行性，不提升视觉完成度。** diag 反馈能修“跑不起来”，修不了“画得不对”；Step 4 大实验进一步确认结构化反馈的失败恢复率是简单反馈的 3 倍，但视觉 H2 无提升。

5. **盲评设计决定评分效度。** 必须隐藏 model/condition，但必须让评分者知道任务类别；否则 rubric 定义与任务错配，产生系统性偏差（第一轮的教训）。

6. **自动视觉代理不可用。** 门禁 G1–G5 只测可运行性，像素启发式与人工分相关性全部 <0.26；视觉质量只能靠人工盲评。

7. **小样本 + 单人 = 方向性证据。** 18 cell / 48 cell、单人评分、H3=N/A，所有结论都不作强统计推广。

8. **约束不是越多越好。** Step 6 的 12 臂实验显示全量专家契约 H2 1.25 反而低于基线 1.50，单模块 K3 几何拓扑最好（H2 2.13/success 3/8）；模块间抢 prompt 预算，留一边际贡献几乎全负。

9. **瓶颈不在 harness 约束层。** Step 4–7 四轮实验依次排除"调反馈话术""约束几何写法""堆专家知识""从高分反推极简视觉契约"，均未能稳定提升视觉质量（Step 7 的 V 是满分配方但 10 个里 8 个仍是 1–2 分）。H1 与 H2 是两个独立维度；自动代理三次失效；评分噪声与效应同量级。结论：A1 要求已达标，研究应收尾交付而非再搜 harness。

---

## 接下来要做什么

### 优先级 A：把当前结果交付出去（必做）

1. **初始化 git 仓库 + 顶层 README**：写明环境、模型版本（DeepSeek / GLM / Qwen 具体模型名）、复现命令、step1–7 索引。A1 明确要求 GitHub 可复现代码（另有 reproducibility +1 bonus）。
2. **做 poster**（12/17 17:00 due，10 分）：一页讲清 question / baseline / main result / one limitation，配 `Speaker.md` 口播稿。
3. **写 6 页 report**（12/25 23:59 due，45 分）：按“研究问题 → 方法（harness / matched budget / 盲评）→ 结果 → 失败分类 → 局限 → 结论 → contribution statement + generative-AI use statement”组织。主结果用 Step 3（matched budget 下 repair 只救回 1 个失败样本；门禁 17/18 全绿但盲评仅 3/18），把 Step 4–7 讲成一步步排除反馈/约束方案的失败分析——课程明确说"一个干净的 success 加几个解释清楚的 failure 就是好项目"。
4. **报告里主动说清三点**：① rendered evidence 因跨 LLM 不兼容而操作化为文本诊断（Step 2 证据）；② H3=N/A，controls 用 G4 自动检查替代；③ 每次成功的成本（`results_table.csv` 已有 `costCNY`/`timeSec`）。

### 优先级 B：可选加强（需额外时间，非必需）

5. **确认性重评**：Step 7 锚点 0/3 逐字一致、H2 r=0.50，评分噪声与 0.4–0.5 的效应同量级；换评分者或扩到 20+ 样本比再加一个 arm 更有价值。
6. **补 H3 交互证据**：若要评控件，需生成拖拽前/中/后、缩放前后序列图或视频，否则继续 N/A（A1 说 automated checks where possible，G4 已覆盖）。

### 不建议做的事

- 不把 pilot 并入正式实验结果；
- 不回退到隐藏类别的盲评包（会破坏 H2 效度）；
- 不为“让结果好看”改 H1/H2 分数或事后改门禁阈值；
- 不在单人评分下声称跨评分者一致性。

---

## 目录索引（Step 1–7）

| 目录 | 内容 |
|---|---|
| `a1-mini-demo/` | 最小闭环 demo、runner.mjs（harness 核心） |
| `step1/` | 冻结 prompt、rubric、冒烟测试 |
| `step2/` | rendered evidence 修正、repair loop 验证 |
| `step3/` | 18-cell 正式实验、trials、分类盲评包、results_table、final_results、SUMMARY |
| `step4/` | Step 4 Feedback Lab：`pilot/` 9-cell pilot + `lab/` 48-cell 大实验；`lab/GEOMETRY_ANALYSIS.md` 为成因分析 |
| `step5/` | Step 5 约束式几何实验：三臂 24 cell / 48 新调用；自动断言、24 样本盲评与 `CONCLUSION.md` |
| `step6/` | Step 6 最佳 harness 搜索：5 个专家知识契约、12 臂 96 cell / 288 calls、102 份盲评（含 6 锚点）；`CONCLUSION.md`、`out/blind_results.md` |
| `step7/` | Step 7 高分模板视觉契约：三臂 30 cell / 90 calls、33 份盲评（含 3 锚点）；`CONCLUSION.md`、`prompts/V_visual.txt`、`out/blind_results.md` |
| `RESULT.md` | 合并研究成果（英文在前、中文在后）：研究问题、七步脉络、结果一览、九条结论、范围与下一步 |
| `README.md` | 顶层双语说明（英文在前、中文在后）：环境、密钥、复现命令、核心结果、交付物索引 |
| `.gitignore` / `step1/.env.example` | 排除密钥与依赖二进制；`.env.example` 为不含真实密钥的配置模板 |
| `PROJECT_SUMMARY.md` | 本文件 |

> 注：作废的第一轮评分产物 `_obsolete_archive/` 与冗余运行日志已在交付整理时清理；有效结果全部保留在各 step 的 `out/` 与 `trials/`。
