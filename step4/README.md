# Step 4 — Feedback Lab（讲述层级）

> 目录整理说明：Step 4 的工程现在统一放在 `step4/`。它包含两块内容，都是"怎样的 feedback 能让模型画出更好的 HTML"这一问题下的探索性实验，不修改 `step1/`–`step3/` 的正式结果。

## 子目录

| 子目录 | 内容 | 规模 |
|---|---|---|
| `pilot/` | Harness 视觉诊断 pilot：3 arm × 3 prompt（main / animal / vehicle），DeepSeek only | 9 cell / 27 calls |
| `lab/` | Feedback Lab 大实验：固定 main prompt + DeepSeek，6 种反馈策略 × 8 重复 | 48 cell / 144 calls |

- pilot 的结论见 `pilot/BLIND_CONCLUSION.md` 与 `pilot/SUMMARY.md`：三个 arm 的 H1/H2 都是 3.00，自动 `visualScore` 全 100，无区分度。
- 大实验的结论见 `lab/CONCLUSION.md`：feedback 能把"跑不起来"修成"跑得起来"，但修不了"画得不像"；`manifest` 是唯一有 success 的 arm。
- 成因分析见 `lab/GEOMETRY_ANALYSIS.md`，它直接引出 Step 5 的约束式几何实验（`../step5/`）。

## 边界

- 两块都属于探索性证据，不并入 `step3/` 的正式实验。
- 盲评必须隐藏 model/arm，但暴露任务类别；H3 记 N/A。
- API 密钥从 `../step1/.env` 读取，不写入任何交付文件。
