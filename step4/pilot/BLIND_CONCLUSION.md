# Step 4 盲评结论：前后对比分析（基于重新评分 v2）

> 评分版本：v2 分类盲评包（`out/blind_pack_v2/`）。第一轮评分因不知道样本含题目要求的 held-out 变体（火烈鸟独轮车、鹈鹕滑板），误把全部样本当“鹈鹕骑自行车”评，结论已作废并移入 `_obsolete_archive/`。
> 合并产物：`merge_blind.mjs` → `out/blind_results.csv` / `out/blind_results.md`。
> 9 个 artifact，全部 DeepSeek / 3 prompts × 3 arms，H1/H2 各 1–5 分，H3 留空按 N/A。
> success 判定：自动门禁全过 + H1 ≥ 3 + H2 ≥ 3。

## 0. 一句话结论

**重新评分推翻了第一轮的核心结论。** 在按正确类别评分后，三个 arm 的 H1/H2 均值完全相同（都是 3.00），success 为 `visual_repair` 2/3、`baseline_diag` 1/3、`visual_rank` 1/3。第一轮的“visual_rank 最好、visual_repair 最差、诊断式反馈不如纯筛选”是**类别信息缺失造成的评分偏差**，不是 harness 改进的真实效果。本轮唯一稳固的结论是：**自动 `visualScore=100` 仍与人工 H2=3.00 脱钩，自动代理不能替代盲评。**

## 1. 核心数据表（v2 重新评分）

| arm | n | H1 均值 | H2 均值 | success | 自动 visualScore | 成本 CNY |
|---|---:|---:|---:|---:|---:|---:|
| `baseline_diag`（Step 3 风格） | 3 | 3.00 | 3.00 | 1/3 | 100 | 0.6536 |
| `visual_repair`（视觉诊断修复） | 3 | 3.00 | 3.00 | **2/3** | 100 | 0.5770 |
| `visual_rank`（3 采样 + 确定性筛选） | 3 | 3.00 | 3.00 | 1/3 | 100 | 0.8301 |
| 总体 | 9 | 3.00 | 3.00 | 4/9 | 100 | 2.0607 |

> prompt 构成：A1 原文要求 `a few held-out prompt variants (another animal, another vehicle)`。`main`=pelican riding a bicycle（题目冻结 prompt，唯一狭义 A1 任务），`animal`=flamingo riding a unicycle（火烈鸟独轮车），`vehicle`=pelican riding a skateboard（鹈鹕滑板）。

按 prompt：

| prompt | 具体内容 | n | H1 均值 | H2 均值 | success |
|---|---|---:|---:|---:|---:|
| `main` | 鹈鹕骑自行车（题目冻结 prompt） | 3 | 3.33 | 3.67 | 2/3 |
| `animal` | 火烈鸟骑独轮车（held-out 换动物） | 3 | 3.00 | 3.33 | 2/3 |
| `vehicle` | 鹈鹕滑板（held-out 换载具） | 3 | 2.67 | 2.00 | 0/3 |

逐样本（解盲后）：

| order | category | arm | blind_id | H1 | H2 | success |
|---:|---|---|---|---:|---:|---|
| 1 | main | visual_repair | D05824D | 3 | 4 | ✅ |
| 2 | main | baseline_diag | D327FCA | 3 | 2 | ❌ |
| 3 | main | visual_rank | D3DF4EF | 4 | 5 | ✅ |
| 4 | animal | visual_repair | D92FE13 | 3 | 3 | ✅ |
| 5 | animal | baseline_diag | D445339 | 4 | 5 | ✅ |
| 6 | animal | visual_rank | DECED9C | 2 | 2 | ❌ |
| 7 | vehicle | baseline_diag | D28D098 | 2 | 2 | ❌ |
| 8 | vehicle | visual_repair | DDB2AE0 | 3 | 2 | ❌ |
| 9 | vehicle | visual_rank | D210571 | 3 | 2 | ❌ |

## 2. 第一轮结论为什么错了

第一轮评分时，9 个样本混在一起、不告诉评分者类别，评分者以为全部是“鹈鹕骑自行车”。结果：

- 火烈鸟独轮车、鹈鹕滑板被迫按“鹈鹕 + 自行车 + 踩踏”的标准打分 → 系统性低分；
- 恰好不同 arm 的样本在类别间分布不均 → arm 均值被类别构成污染；
- 于是产生了“visual_repair 最差（0/3）、visual_rank 最好（2/3）”的**虚假信号**。

重新评分后类别可见，H2 总体均值从 **2.67 → 3.00**，三个 arm 的均值收敛到完全相同。**这说明：盲评要隐藏的是 model 和 condition，而不是任务类别；当 rubric 的 H2 定义依赖类别时，隐藏类别会直接破坏评分效度。** 这是本 pilot 最重要的方法学教训。

## 3. 现在能得出的结论

1. **自动视觉代理仍然失效。** 三个 arm 的 `visualScore` 全部 100、门禁全 5/5、`distinctFrames=4`、`cameraMoved=true`，但人工 H2 只有 3.00/5、success 4/9。自动指标只证明“能跑、有动画、有交互响应”，不预测视觉质量。`THINKING_PLAN.md` 的成功标准 #2（“视觉代理均值高于 baseline”）从设计上就无法用该指标达成。

2. **三个 arm 没有可分辨的视觉差异。** H1/H2 均值都是 3.00，success 差异（2/3 vs 1/3）在每 arm 仅 3 个样本下远不足以支持任何排序结论。`visual_repair` 略高的 success 只是方向性观察，不能说它优于其他 arm。

3. **狭义 A1 任务（main）上，repair 与 rank 都成功，baseline 失败。** main 三个样本：`baseline_diag` H1=3/H2=2 ❌，`visual_repair` H1=3/H2=4 ✅，`visual_rank` H1=4/H2=5 ✅。两者都能达到成功线，但样本量太小，不能区分高下。

4. **vehicle（鹈鹕滑板）仍是弱点。** 3 个样本全部 unsuccess，H2 均值只有 2.00。注意 H2 定义是“踩踏—腿—车轮协调性”，对滑板**没有踏板**这一变体并非完全适配——低分部分来自指标与任务不匹配，不能全归因于生成质量。

5. **视觉诊断的“恢复失败”能力仍有价值，但不等于视觉提升。** `vehicle_deepseek_visual_repair` 第 1 轮门禁 1/5，经 visual diagnostic card 修复后第 2、3 轮 5/5；`animal_deepseek_visual_rank` 的 sample 1 失败、ranker 选中通过的 sample 2。这些是工程层面的恢复案例，不是 H2 提升的证据。

## 4. 与正式实验结果的对比

正式实验（3 模型 × 3 prompt × 2 条件，18 cell，重新评分）：

- 总体 success **3/18**，H2 主指标均值 **1.82**；
- DeepSeek 3/6 success、H2 3.40，GLM / Qwen 各 0/6、H2 1.17；
- 条件：one-shot 2/9、repair 1/9。

Step 4（DeepSeek only，9 cell，重新评分）：

- 总体 success 4/9，H2 3.00；
- 三个 arm 的 H1/H2 都是 3.00。

Step 4 保持独立探索性研究，**不并入正式实验结果**。

## 5. 对原始问题的回答

> harness 能否提升鹈鹕骑自行车的生成效果？

重新评分后的诚实回答：

- **流程层面：能。** harness 能稳定诊断、修复、重排候选，从失败样本中恢复。
- **自动指标层面：看不出提升。** 自动分数全部封顶，无区分度。
- **人工视觉层面：本轮无法证明任何 arm 优于其他 arm。** 三个 arm 的 H1/H2 均值完全相同；第一轮的“筛选优于修复”结论是评分偏差，已撤回。
- **模型层面：DeepSeek 已足够稳定。** 9 个 cell 全部自动通过，工程失败不是主要矛盾。

## 6. 局限

- 每 arm 只有 3 个样本，无统计显著性，任何 arm 排序都不可靠；
- 单人盲评，无跨评分者一致性；
- H3 未评分（静态截图证据不足）；
- `vehicle` 变体的 H2 定义不适配，低分需谨慎解释；
- 只测了 DeepSeek，GLM/Qwen 是否受益未知；
- 第一轮评分偏差提醒：盲评设计必须让评分者知道任务类别，否则 rubric 效度不成立。

## 7. 建议下一步

1. **保持 Step 4 为探索性 pilot，不并入正式实验。**
2. **若要真正比较 arm，扩大样本并重做盲评**：每 arm 至少 8–10 个样本，类别可见、model/arm 隐藏，用同一 rubric 独立评分。
3. **改进自动视觉代理并先与人工 H2 对齐**：加入主体覆盖率、中心度或视觉 judge；在证明相关性之前，不用于优化。
4. **若要扩展模型，优先 GLM/Qwen**：它们自动门禁更容易失败，更能体现 visual diagnostic card 的恢复价值。
5. **盲评包设计固定下来**：类别可见、model/condition 隐藏、截图顺序编号、CSV 对应路径——这是本轮验证出的有效流程，不要回退到隐藏类别的旧做法。
