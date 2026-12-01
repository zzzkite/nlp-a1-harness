# Step 4 Feedback Lab — 人工评分指引（需要你来做）

大实验已自动跑完（48/48 cell、144 次调用、零 API 失败）。**唯一剩下只能由你人工完成的是视觉盲评**——这是课题要求、也是自动指标无法替代的一环。

## 1. 打开评分表

```
F:\University\Postgraduate2\NLP\Final Project\step4\lab\out\blind_pack\rubric_sheets.csv
```

用 Excel 打开（UTF-8 BOM，中文表头正常）。共 **47 行**样本，每行一个 artifact。

## 2. 评分方法

评分表列：`global_order, blind_id, folder, screenshots, H1_reviewer1, H2_reviewer1, H3_reviewer1, notes`

- 按 `global_order` 顺序，进入 `blind_pack/<folder>` 文件夹查看截图（每个样本 5 张：4 个相位帧 + 1 张相机拖拽后画面）。
- 填两列分数（1–5 整数）：
  - **H1 视觉可辨识度**：鹈鹕和自行车是否可辨、主体是否清晰、构图是否干净、背景是否抢主体。
  - **H2 协调性**：腿随踏板、车轮转动、身体运动是否协调一致。
  - **H3 留空**（静态截图无法评交互，按 N/A 处理，不参与判定）。
- `notes` 可写简短理由（可选）。

参考尺度：1=完全看不出主体/严重错误；3=基本可辨但有明显问题；5=清晰可辨且协调自然。

## 3. 盲评纪律（重要）

- **不要打开 `SECRET_mapping.json`**——它暴露了每个样本属于哪个 feedback arm，看了就破坏盲评。
- 47 个样本来自 6 种反馈策略，**顺序已打乱、arm 已隐藏**，按表顺序评即可。
- 打分期间不要重跑 `make_blind_pack.mjs`（脚本有防覆盖保护，检测到已填分会拒绝执行）。

## 4. 评完后告诉我

填完保存后回我一句"评完了"，我会运行 `merge_blind.mjs` 生成最终对比：

- 6 个 arm 的 H1/H2 均值与 success 率对比 → 回答"哪种 feedback 更有效"；
- 5 个视觉启发式与人工 H1/H2 的相关系数 → 找出能当自动视觉代理的候选（路径 C）；
- 失败恢复率的 arm 差异（路径 B）。

## 5. 已知的一个无截图样本

`diag` arm 的 `main_deepseek_diag_r3` 三轮修复后仍有 `Invalid left-hand side in assignment` 错误、0 截图、门禁 1/5。按 rubric 规则它自动判失败、不参与人工均分，因此**不在 47 个盲评样本里**。这是 diag arm 7/8 而非 8/8 的原因，会如实写进结论。
