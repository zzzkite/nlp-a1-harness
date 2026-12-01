# Step 4 — Harness 提示改进 pilot

> 本目录为 `step4/pilot/`；Step 4 大实验在同级 `../lab/`，Step 5 几何实验在 `../../step5/`。

Step 3 已经完成正式实验与最终盲评并表。Step 4 是一个**独立探索性 pilot**，目标不是推翻或修改 Step 3 的正式结果，而是基于文献启发与已观察到的失败模式，测试：

> 在不改变模型和调用预算的前提下，harness 能否通过更好的视觉诊断与候选选择，提高最终 artifact 的可观察质量？

## 目录作用

- `THINKING_PLAN.md`：文献启发、问题定义、改进假设、pilot 设计与成功标准。
- `scripts/`：Step 4 pilot 使用的脚本。
- `prompts/`：Step 4 冻结的 prompt / feedback 模板。
- `trials/`：pilot 生成的候选、反馈和 harness 报告。
- `out/`：pilot 汇总结果、审计表与盲评包。
  - `out/blind_pack_v2/`：**重建的分类盲评包（当前有效，需重新评分）**。
  - `out/blind_pack/`：旧盲评包（第一轮评分，已作废，保留作历史）。
- `SUMMARY.md`：跑完全流程后写的最终总结。
- `BLIND_CONCLUSION.md`：基于第一轮评分的前后对比分析（因为类别理解错误，结论待重新评分后复核）。

## 盲评包 v2（需重新评分）

第一轮评分时未说明样本含题目要求的 held-out 变体（火烈鸟独轮车、鹈鹕滑板），评分者误以为全是“鹈鹕骑自行车”。已重建盲评包 `out/blind_pack_v2/`：

```
out/blind_pack_v2/
├── README.txt / rubric_sheets.csv / manifest.json / SECRET_mapping.json
├── 01_main_pelican_bicycle/       — 鹈鹕骑自行车（3 个：baseline_diag / visual_repair / visual_rank）
├── 02_animal_flamingo_unicycle/   — 火烈鸟骑独轮车（3 个）
└── 03_vehicle_pelican_skateboard/ — 鹈鹕滑板（3 个）
```

评分：打开 `rubric_sheets.csv`，按 `global_order` 进入 `folder` 看截图，填 `H1_reviewer1`/`H2_reviewer1`（1–5），H3 留空。类别可见（任务本身），但不要打开 `SECRET_mapping.json`（会暴露 model 与 arm）。文件夹与截图均按顺序编号命名，CSV 的 `folder`/`screenshots` 列直接对应。

重建命令（评分期间勿重复运行，否则 blind id 变化会导致旧分数错位）：

```bash
node scripts/make_blind_pack_v2.mjs
```

评分完成后合并：

```bash
node merge_blind.mjs
```

脚本会自动优先读 `blind_pack_v2`。

## 重要边界

1. 不修改 `step3/` 的正式结果。
2. Step 4 结果只能称为 **pilot / exploratory evidence**，不能替代正式 A1 结果。
3. 不把人工 H1/H2 分数回填给模型作为反馈；反馈只来自自动渲染诊断。
4. 若使用人工盲评，需重新生成独立盲评包，不能沿用 Step 3 的 blindId 映射。
5. API 密钥从 `../../step1/.env` 读取，不写入任何交付文件。

## 运行方式

见 `THINKING_PLAN.md` 和后续 `SUMMARY.md`。
