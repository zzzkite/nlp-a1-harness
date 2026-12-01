# A1 最终结果表

评分模式：单人盲评。判定规则：success = G1–G5 全过 且 评分者 H1≥3、H2≥3（单人盲评，无跨评分者一致性证据）。H3 不参与 success。
主指标：H2（踩踏—腿部—车轮协调性）评分均值。H3：N/A: static screenshots insufficient for interaction scoring，作为辅助指标缺失。

| prompt | model | condition | gates | H1均 | H2均(主) | H3均 | 分歧 | success |
|---|---|---|---|---|---|---|---|---|
| animal | deepseek/deepseek-chat | oneshot | 1/5 | - | - | - | - | false |
| animal | deepseek/deepseek-chat | repair | 5/5 | 2 | 3 | - | - | false |
| animal | glm/glm-4.7-flash | oneshot | 5/5 | 1 | 1 | - | - | false |
| animal | glm/glm-4.7-flash | repair | 5/5 | 2 | 1 | - | - | false |
| animal | qwen/qwen3-coder-flash | oneshot | 5/5 | 1 | 1 | - | - | false |
| animal | qwen/qwen3-coder-flash | repair | 5/5 | 1 | 1 | - | - | false |
| main | deepseek/deepseek-chat | oneshot | 5/5 | 4 | 5 | - | - | **true** |
| main | deepseek/deepseek-chat | repair | 5/5 | 2 | 3 | - | - | false |
| main | glm/glm-4.7-flash | oneshot | 5/5 | 3 | 2 | - | - | false |
| main | glm/glm-4.7-flash | repair | 5/5 | 1 | 1 | - | - | false |
| main | qwen/qwen3-coder-flash | oneshot | 5/5 | 1 | 1 | - | - | false |
| main | qwen/qwen3-coder-flash | repair | 5/5 | 1 | 2 | - | - | false |
| vehicle | deepseek/deepseek-chat | oneshot | 5/5 | 4 | 3 | - | - | **true** |
| vehicle | deepseek/deepseek-chat | repair | 5/5 | 3 | 3 | - | - | **true** |
| vehicle | glm/glm-4.7-flash | oneshot | 5/5 | 1 | 1 | - | - | false |
| vehicle | glm/glm-4.7-flash | repair | 5/5 | 2 | 1 | - | - | false |
| vehicle | qwen/qwen3-coder-flash | oneshot | 5/5 | 1 | 1 | - | - | false |
| vehicle | qwen/qwen3-coder-flash | repair | 5/5 | 1 | 1 | - | - | false |

## 按模型与条件汇总
| 模型 | 条件 | success | H2均(主) | H1均 | H3均 |
|---|---|---|---|---|---|
| deepseek/deepseek-chat | oneshot | 2/3 | 4 | 4 | - |
| deepseek/deepseek-chat | repair | 1/3 | 3 | 2.33 | - |
| glm/glm-4.7-flash | oneshot | 0/3 | 1.33 | 1.67 | - |
| glm/glm-4.7-flash | repair | 0/3 | 1 | 1.67 | - |
| qwen/qwen3-coder-flash | oneshot | 0/3 | 1 | 1 | - |
| qwen/qwen3-coder-flash | repair | 0/3 | 1.33 | 1 | - |

## 按条件汇总
| 条件 | success | H2均(主) | H1均 | H3均 |
|---|---|---|---|---|
| oneshot | 2/9 | 1.88 | 2 | - |
| repair | 1/9 | 1.78 | 1.67 | - |

## 按模型汇总
| 模型 | success | H2均(主) | H1均 | H3均 |
|---|---|---|---|---|
| deepseek/deepseek-chat | 3/6 | 3.40 | 3 | - |
| glm/glm-4.7-flash | 0/6 | 1.17 | 1.67 | - |
| qwen/qwen3-coder-flash | 0/6 | 1.17 | 1 | - |

**需仲裁 artifact**：不适用（单人评分）
**总体**：3/18 success；H2 主指标均值 1.82；H1 均值 1.82。

## 无截图样本
- C1A68D3（animal_deepseek_oneshot）：artifact 启动失败、无截图，无法视觉评分；按 rubric 判 success=false，不计入 H1/H2/H3 均值。

## 局限声明

- 单人盲评：满足题目 “short blinded rubric for visual criteria” 的最低要求，但缺少跨评分者一致性证据，不能声称双人互证。
- H3=N/A：静态截图不足以可靠判断拖拽、旋转、缩放的流畅度；本结果不把 H3 纳入 success，也不对交互质量作强结论。
- 自动门禁偏工程检查：G1–G5 主要验证启动、console、WebGL 活动、控件响应和源码合规，不检测语义可见性、遮挡或主体是否真的可辨。
- G4 只依赖相机/画面变化；静止画面（distinctFrames=1）仍可能通过，因此 H2 人工评分是必要补充。
- 样本量小（18 cells，3 prompts × 3 models × 2 conditions），结论应理解为方向性观察，不作强统计推广。
