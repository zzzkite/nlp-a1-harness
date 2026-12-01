# Step 4 · Feedback Lab（大实验）

> 这是 Step 4 的主体实验：在 Step 3 已验证整套系统可工作的基础上，**控制变量**，专门回答 Step 2 留下的开放问题——**究竟怎样的 feedback 能让模型画出更好的 HTML？**

## 与 pilot（同级 `../pilot/`）的关系

同级 `../pilot/` 是探索性 pilot（3 arm × 3 prompt = 9 cell），结论是三 arm 视觉无差异、自动视觉代理饱和。本目录是其放大与重构版：

- **固定** prompt 为 `main`（鹈鹕骑自行车，题目冻结 prompt，SHA 与 `step1/prompt.txt` 一致）与 `deepseek-chat`（唯一模型）；
- **只变** feedback 策略（自变量）；
- **扩大** 每策略到 8 个独立重复 → 48 cell、144 次模型调用；
- **同时** 跑三条破局路径：扩大盲评、对齐视觉代理、失败恢复分析。

## 目录

- `THINKING_PLAN.md` — 研究假设、arm 设计、三条路径、成功标准、边界
- `CONCLUSION.md` — **解盲后最终结论**：盲评 arm 对比、三条路径成败、开放问题的回答
- `GEOMETRY_ANALYSIS.md` — 穿模/锥形喙/轮轴错乱的成因分析与三层解决方案
- `SCORING_GUIDE.md` — 人工评分指引
- `protocol.json` — 运行脚本自动生成的冻结协议（prompt/模板 SHA-256）
- `prompts/` — 6 种反馈模板（冻结）
- `scripts/run_lab.mjs` — 主实验脚本（生成 + 反馈循环 + harness）
- `scripts/collect_lab.mjs` — 自动结果汇总（含失败恢复率）
- `scripts/image_metrics.mjs` — 截图图像启发式（用于对齐视觉代理）
- `scripts/make_blind_pack.mjs` — 盲评包（隐藏 arm，main 单类别）
- `merge_blind.mjs` — 盲评合并与 arm 对比
- `trials/` — 完整 trace（HTML 版本 / 反馈 prompt / harness 报告 / 截图 / meta / summary）
- `out/` — 协议、自动汇总、盲评包、合并结果

## 运行

```bash
# 冒烟（每 arm 1 重复 = 6 cell）
node scripts/run_lab.mjs --reps=1

# 全量（每 arm 8 重复 = 48 cell）
node scripts/run_lab.mjs --reps=8
node scripts/collect_lab.mjs
node scripts/image_metrics.mjs
node scripts/make_blind_pack.mjs
# 用户人工评分 out/blind_pack/rubric_sheets.csv
node merge_blind.mjs
```

密钥从 `../../step1/.env` 读取，不写入任何交付文件。
