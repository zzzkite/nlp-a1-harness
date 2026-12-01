# Step 4 pilot 自动汇总

注意：`visualScore` 是 harness 自动视觉代理分数，不是人工 H1/H2，也不能替代盲评。

| arm | cells | 自动门禁全过 | visualScore均值 | distinctFrames均值 | calls | 成本CNY | 时间秒 |
|---|---:|---:|---:|---:|---:|---:|---:|
| baseline_diag | 3 | 3/3 | 100.00 | 4.00 | 9 | 0.6536 | 280.2 |
| visual_rank | 3 | 3/3 | 100.00 | 4.00 | 9 | 0.8301 | 443.3 |
| visual_repair | 3 | 3/3 | 100.00 | 4.00 | 9 | 0.5770 | 267.9 |

## 逐 cell 结果

| trial | prompt | arm | selected | gates | visualScore | distinct | frameDiff | cameraMoved | cost | time |
|---|---|---|---|---:|---:|---:|---:|---|---:|---:|
| animal_deepseek_baseline_diag | animal | baseline_diag | round_3 | 5/5 | 100.00 | 4 | 1 | true | 0.237686 | 115.6 |
| animal_deepseek_visual_rank | animal | visual_rank | sample_2 | 5/5 | 100.00 | 4 | 1 | true | 0.296432 | 160 |
| animal_deepseek_visual_repair | animal | visual_repair | round_3 | 5/5 | 100.00 | 4 | 1 | true | 0.180888 | 76.6 |
| main_deepseek_baseline_diag | main | baseline_diag | round_3 | 5/5 | 100.00 | 4 | 1 | true | 0.235848 | 89.6 |
| main_deepseek_visual_rank | main | visual_rank | sample_1 | 5/5 | 100.00 | 4 | 1 | true | 0.351504 | 189.4 |
| main_deepseek_visual_repair | main | visual_repair | round_3 | 5/5 | 100.00 | 4 | 1 | true | 0.244294 | 87.6 |
| vehicle_deepseek_baseline_diag | vehicle | baseline_diag | round_3 | 5/5 | 100.00 | 4 | 1 | true | 0.180092 | 75 |
| vehicle_deepseek_visual_rank | vehicle | visual_rank | sample_1 | 5/5 | 100.00 | 4 | 1 | true | 0.182152 | 93.9 |
| vehicle_deepseek_visual_repair | vehicle | visual_repair | round_3 | 5/5 | 100.00 | 4 | 1 | true | 0.151802 | 103.7 |
