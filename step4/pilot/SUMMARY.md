# Step 4 总结：Harness 视觉诊断 pilot（重新评分 v2）

> 盲评已用 v2 分类包重新完成，完整前后对比见 `BLIND_CONCLUSION.md`；合并数据见 `out/blind_results.csv` / `out/blind_results.md`。第一轮评分因不知道样本含 held-out 变体而作废，已移入 `_obsolete_archive/`。

## 1. 一句话结论

Step 4 pilot 全流程跑通：9/9 cell、27 次模型调用、成本约 **¥2.0607**、耗时约 **16.5 分钟**。自动 `visualScore` 三个 arm 全部封顶 100/100，无区分度。基于 v2 重新评分的 H1/H2 盲评结论：

> **三个 arm 的 H1/H2 均值完全相同（都是 3.00），无法证明任何 arm 优于其他 arm。** success 为 `visual_repair` 2/3、`baseline_diag` 1/3、`visual_rank` 1/3——在每 arm 仅 3 样本下只是方向性观察。第一轮“visual_rank 最好、visual_repair 最差”的结论是**类别信息缺失造成的评分偏差**，已撤回。

稳固结论有两点：一是自动视觉代理（全 100）与人工 H2（3.00）完全脱钩，自动分数不能替代盲评；二是**盲评必须让评分者知道任务类别**——当 rubric 的 H2 定义依赖类别时隐藏类别会破坏评分效度。

> 注：Step 4 是探索性 pilot，不改正式实验结果。

## 2. Pilot 设置

- 模型：DeepSeek only；
- prompts：`main`、`animal`、`vehicle`；
- arms：
  - `baseline_diag`：1 次生成 + 2 次 Step 3 风格 diag 修复；
  - `visual_repair`：1 次生成 + 2 次 visual diagnostic card 修复；
  - `visual_rank`：3 次独立生成 + 确定性视觉排序；
- 每个 arm 每 prompt 都是 3 次调用，预算匹配；
- 总计：9 cells，27 calls；
- 没有额外 LLM judge 调用；
- 输入 prompt 哈希已写入 `out/protocol.json`，与 Step 3 冻结 prompt 一致。

## 3. 自动结果

| arm | cells | 自动门禁全过 | visualScore 均值 | calls | 成本 CNY | 时间秒 |
|---|---:|---:|---:|---:|---:|---:|
| baseline_diag | 3 | 3/3 | 100.00 | 9 | 0.6536 | 280.2 |
| visual_rank | 3 | 3/3 | 100.00 | 9 | 0.8301 | 443.3 |
| visual_repair | 3 | 3/3 | 100.00 | 9 | 0.5770 | 267.9 |

所有最终选中样本的：

- gates = 5/5；
- distinctFrames = 4；
- frameDiffMean = 1；
- cameraMoved = true；
- visualScore = 100。

这说明当前 DeepSeek 在这些 prompt 下已经能稳定满足 harness 的工程与动画代理指标；但这些指标**不检查主体是否真是鹈鹕/火烈鸟/滑板，也不检查构图美感和语义正确性**。

## 4. 成功标准逐项评估

| 计划中的成功标准 | 结果 |
|---|---|
| 9/9 cell 有 harness report，全流程稳定 | **达成** |
| visual_repair 或 visual_rank 的视觉代理均值高于 baseline | **未达成**，三者都是 100 |
| 至少产生一个直接可观察的改进案例 | **达成**，vehicle repair 从 1/5 恢复到 5/5；animal ranker 选到通过样本 |
| 成本和调用数记录完整 | **达成** |
| 局限与失败案例如实写入总结 | **达成** |

## 5. 非盲定性审计（历史记录，仅供参考）

> 本节是解盲前的非盲观察，保留作过程记录。其关于 visual_repair 构图更好的判断，在第一轮盲评中曾被否定，而第一轮盲评本身又因类别信息缺失而作废。因此本节不作为任何结论依据——有效结论只来自 v2 重新评分（见 `BLIND_CONCLUSION.md`）。

> 重要：本节是解盲前的非盲观察。盲评完成后证明其中关于 visual_repair 更优的判断是错的。保留于此是为了说明“harness 设计者不能自己验收自己的改进”。正确结论见 `BLIND_CONCLUSION.md`。

我对每个 arm 的选中样本 `frame_0.png` 做了非盲人工审计，仅作方向性观察：

### main

- `baseline_diag`：主体偏小，画面顶部有被裁切的物体，视觉焦点不够干净。
- `visual_repair`：鹈鹕和自行车更大、更居中，构图最清楚；腿部/踏板区域仍略混乱，但整体可读性最好。
- `visual_rank`：正面视角，鹈鹕较像但车身较窄，整体可用。

### animal（火烈鸟独轮车变体）

- `baseline_diag`：夜晚场景，主体偏小，背景对比低。
- `visual_repair`：主体更大、更居中，火烈鸟和独轮车都更清楚。
- `visual_rank`：网格夜景风格强烈，但主体距离较远，可读性弱于 visual_repair。

### vehicle（鹈鹕滑板变体）

- 三个 arm 都生成了“鹈鹕 + 滑板/滑行装置”，符合变体 prompt；
- 三者都存在不同程度的可读性问题；
- 该变体本身不要求自行车，因此不能按 H2“踩踏—腿部—车轮协调”直接评价。

这部分审计不是盲评，也没有写回评分表，只是帮助解释为什么自动 visualScore 不够。

## 6. 为什么 visualScore 区分度不足

当前 `visualScore` 主要看：

- 门禁是否通过；
- 是否有 draw calls；
- 截图是否非空；
- 四帧是否不同；
- 拖拽后画面是否变化；
- 是否有 console/page error。

这些都是“可运行 + 有动画 + 有交互响应”的证据，但不看：

- 主体是否真的像鹈鹕；
- 自行车/独轮车/滑板结构是否正确；
- 腿是否踩在踏板上；
- 背景是否抢主体；
- 相机构图是否舒服；
- 是否有严重穿模或比例失真。

所以 DeepSeek 一旦稳定生成“能跑、四帧不同、拖拽有效”的画面，分数就全部封顶。

这也再次证明：**自动门禁不能替代 H1/H2 人工盲评。**

## 7. 这轮 pilot 对原始问题回答了什么？

原问题：

> harness 能否提升鹈鹕骑自行车的生成效果？

盲评后的 Step 4 回答是：

- **流程层面：能。** harness 可以稳定诊断、修复、重排候选，并能从失败样本中恢复。
- **自动指标层面：看不出提升。** 三个 arm 的自动分数全部封顶，无区分度；不能作为优化目标。
- **人工视觉层面：无法证明任何 arm 优于其他 arm。** 三个 arm 的 H1/H2 均值都是 3.00；第一轮“筛选优于修复”的结论是评分偏差，已撤回。
- **模型层面：DeepSeek 已经足够稳定。** 至少在本轮 9 个 DeepSeek cell 中，工程失败已经不是主要矛盾。

完整对比与解释见 `BLIND_CONCLUSION.md`。

## 8. 下一步建议

1. **扩大样本再比较 arm。**  
   当前每 arm 只有 3 个样本，均值完全相同，无法排序。若要真正比较，每 arm 至少 8–10 个样本、类别可见、model/arm 隐藏，用同一 rubric 独立评分。

2. **固定盲评包设计。**  
   类别可见、model/condition 隐藏、截图顺序编号、CSV 对应路径——这是本轮验证出的有效流程，不要回退到隐藏类别的旧做法（会破坏 H2 评分效度）。

3. **改进自动视觉代理，并先与人工指标对齐。**  
   下一版 visualScore 应加入主体覆盖率、画面中心度或视觉 judge；在证明与 H1/H2 相关之前，不用于优化。

4. **若要扩展模型，优先 GLM/Qwen。**  
   它们自动门禁更容易失败，更能体现 visual diagnostic card 的恢复价值。

5. **不要把本 pilot 合并进正式实验。**  
   Step 4 是探索性研究；Step 3 仍是正式结果。

## 9. 交付文件

- `README.md`：Step 4 边界与目录说明；
- `THINKING_PLAN.md`：文献启发与研究计划；
- `BLIND_CONCLUSION.md`：盲评前后对比与最终结论；
- `merge_blind.mjs`：盲评合并脚本；
- `prompts/visual_feedback.txt`：冻结的视觉诊断反馈模板；
- `scripts/run_pilot.mjs`：全流程 pilot 脚本；
- `scripts/visual.mjs`：visualScore 与 visual diagnostic card；
- `scripts/collect_pilot.mjs`：结果汇总；
- `scripts/make_blind_pack.mjs`：盲评包生成；
- `out/protocol.json`：冻结协议与哈希；
- `out/results.csv` / `out/results.md`：自动汇总；
- `out/blind_results.csv` / `out/blind_results.md`：盲评合并结果；
- `out/pilot_progress.jsonl`：运行日志；
- `out/blind_pack/`：9 个选中 artifact 的盲评包；
- `trials/`：所有生成、反馈、HTML 与 harness 报告。
