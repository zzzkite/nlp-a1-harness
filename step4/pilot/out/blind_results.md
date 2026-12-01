# Step 4 盲评合并结果（解盲后）

共 9 个 artifact，全部为 DeepSeek 生成，自动门禁 9/9 通过。
success 判定：G1–G5 全过 + H1 ≥ 3 + H2 ≥ 3；H3 空缺按 N/A 处理，不参与判定。

## 逐 artifact 结果

| blind_id | prompt | arm | H1 | H2 | H3 | success | trial |
|---|---|---|---:|---:|---|---|---|
| D05824D | main | visual_repair | 3 | 4 | N/A | ✅ | main_deepseek_visual_repair |
| D327FCA | main | baseline_diag | 3 | 2 | N/A | ❌ | main_deepseek_baseline_diag |
| D3DF4EF | main | visual_rank | 4 | 5 | N/A | ✅ | main_deepseek_visual_rank |
| D92FE13 | animal | visual_repair | 3 | 3 | N/A | ✅ | animal_deepseek_visual_repair |
| D445339 | animal | baseline_diag | 4 | 5 | N/A | ✅ | animal_deepseek_baseline_diag |
| DECED9C | animal | visual_rank | 2 | 2 | N/A | ❌ | animal_deepseek_visual_rank |
| D28D098 | vehicle | baseline_diag | 2 | 2 | N/A | ❌ | vehicle_deepseek_baseline_diag |
| DDB2AE0 | vehicle | visual_repair | 3 | 2 | N/A | ❌ | vehicle_deepseek_visual_repair |
| D210571 | vehicle | visual_rank | 3 | 2 | N/A | ❌ | vehicle_deepseek_visual_rank |

## 按 arm 汇总

| arm | n | H1 均值 | H2 均值 | success |
|---|---:|---:|---:|---:|
| visual_repair | 3 | 3.00 | 3.00 | 2/3 |
| baseline_diag | 3 | 3.00 | 3.00 | 1/3 |
| visual_rank | 3 | 3.00 | 3.00 | 1/3 |
| **总体** | 9 | **3.00** | **3.00** | **4/9** |

## 按 prompt 汇总

| prompt | n | H1 均值 | H2 均值 | success |
|---|---:|---:|---:|---:|
| main | 3 | 3.33 | 3.67 | 2/3 |
| animal | 3 | 3.00 | 3.33 | 2/3 |
| vehicle | 3 | 2.67 | 2.00 | 0/3 |
| **总体** | 9 | **3.00** | **3.00** | **4/9** |

