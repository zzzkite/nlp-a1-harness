# Step 4 Feedback Lab — 自动汇总

共 48 个有效 cell，0 个失败。每 cell 3 次调用、固定 main + DeepSeek。

> 注意：`visualScore` 是 harness 自动视觉代理分数，只测"能跑+有动画+有交互"，不测"画得像不像"，不能替代人工 H1/H2。
> `recoveredGates` = 首轮门禁<5 且最终门禁=5；`improvedVisual` = 最终 visualScore 高于首轮。这两项是不受"全绿天花板"限制的恢复信号。

## 按 arm 汇总

| arm | n | 门禁全过 | 首轮失败恢复率 | visualScore 提升率 | finalVisual 均值 | distinct 均值 | calls | 成本CNY | 时间秒 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| diag | 8 | 7/8 | 37.5% | 37.5% | 87.50 | 3.50 | 24 | 2.0231 | 1055.0 |
| error | 8 | 8/8 | 12.5% | 12.5% | 100.00 | 4.00 | 24 | 1.8616 | 897.4 |
| hybrid | 8 | 8/8 | 12.5% | 12.5% | 100.00 | 4.00 | 24 | 2.0861 | 1063.5 |
| manifest | 8 | 8/8 | 37.5% | 37.5% | 100.00 | 4.00 | 24 | 1.8445 | 815.1 |
| oneshot | 8 | 8/8 | 12.5% | 12.5% | 100.00 | 4.00 | 24 | 3.0610 | 1459.6 |
| visual_card | 8 | 8/8 | 37.5% | 37.5% | 100.00 | 4.00 | 24 | 1.9152 | 832.2 |

## 逐 cell 结果

| trial | arm | rep | selected | firstGates | finalGates | firstVis | finalVis | distinct | frameDiff | recovered | improvedVis | cost | time |
|---|---|---:|---|---:|---:|---:|---:|---:|---:|---|---|---:|---:|
| main_deepseek_diag_r1 | diag | 1 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.251106 | 142 |
| main_deepseek_diag_r2 | diag | 2 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.22131 | 145.1 |
| main_deepseek_diag_r3 | diag | 3 | round_3 | 1 | 1 | 0 | 0 | 0 | 0 | - | - | 0.36388 | 212.9 |
| main_deepseek_diag_r4 | diag | 4 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.253312 | 101.5 |
| main_deepseek_diag_r5 | diag | 5 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.223222 | 100.9 |
| main_deepseek_diag_r6 | diag | 6 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.233014 | 124.8 |
| main_deepseek_diag_r7 | diag | 7 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.255104 | 122.9 |
| main_deepseek_diag_r8 | diag | 8 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.222174 | 104.9 |
| main_deepseek_error_r1 | error | 1 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.223862 | 108.3 |
| main_deepseek_error_r2 | error | 2 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.204544 | 103.8 |
| main_deepseek_error_r3 | error | 3 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.260812 | 126.8 |
| main_deepseek_error_r4 | error | 4 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.260384 | 120.7 |
| main_deepseek_error_r5 | error | 5 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.225812 | 102.6 |
| main_deepseek_error_r6 | error | 6 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.23912 | 155.9 |
| main_deepseek_error_r7 | error | 7 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.2537 | 97.4 |
| main_deepseek_error_r8 | error | 8 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.193404 | 81.9 |
| main_deepseek_hybrid_r1 | hybrid | 1 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.277624 | 146.8 |
| main_deepseek_hybrid_r2 | hybrid | 2 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.264142 | 110.7 |
| main_deepseek_hybrid_r3 | hybrid | 3 | repair | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.249616 | 151.6 |
| main_deepseek_hybrid_r4 | hybrid | 4 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.257206 | 120.9 |
| main_deepseek_hybrid_r5 | hybrid | 5 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.222378 | 116.7 |
| main_deepseek_hybrid_r6 | hybrid | 6 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.300574 | 139 |
| main_deepseek_hybrid_r7 | hybrid | 7 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.245104 | 143.8 |
| main_deepseek_hybrid_r8 | hybrid | 8 | repair | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.269418 | 134 |
| main_deepseek_manifest_r1 | manifest | 1 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.247066 | 119.5 |
| main_deepseek_manifest_r2 | manifest | 2 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.20254 | 81 |
| main_deepseek_manifest_r3 | manifest | 3 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.222252 | 103.6 |
| main_deepseek_manifest_r4 | manifest | 4 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.226628 | 90.6 |
| main_deepseek_manifest_r5 | manifest | 5 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.225118 | 115.5 |
| main_deepseek_manifest_r6 | manifest | 6 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.260804 | 119.4 |
| main_deepseek_manifest_r7 | manifest | 7 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.23989 | 89.5 |
| main_deepseek_manifest_r8 | manifest | 8 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.220208 | 96 |
| main_deepseek_oneshot_r1 | oneshot | 1 | sample_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.322704 | 165.4 |
| main_deepseek_oneshot_r2 | oneshot | 2 | sample_1 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.313656 | 165.9 |
| main_deepseek_oneshot_r3 | oneshot | 3 | sample_3 | 3 | 5 | 45 | 100 | 4 | 1 | Y | Y | 0.305424 | 168.2 |
| main_deepseek_oneshot_r4 | oneshot | 4 | sample_1 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 1.001712 | 321.3 |
| main_deepseek_oneshot_r5 | oneshot | 5 | sample_1 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.2812 | 153.4 |
| main_deepseek_oneshot_r6 | oneshot | 6 | sample_1 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.32184 | 170.7 |
| main_deepseek_oneshot_r7 | oneshot | 7 | sample_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.28488 | 172.3 |
| main_deepseek_oneshot_r8 | oneshot | 8 | sample_1 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.2296 | 142.4 |
| main_deepseek_visual_card_r1 | visual_card | 1 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.175964 | 94.1 |
| main_deepseek_visual_card_r2 | visual_card | 2 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.23196 | 104.2 |
| main_deepseek_visual_card_r3 | visual_card | 3 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.250788 | 85 |
| main_deepseek_visual_card_r4 | visual_card | 4 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.272392 | 135.2 |
| main_deepseek_visual_card_r5 | visual_card | 5 | round_3 | 3 | 5 | 45 | 100 | 4 | 1 | Y | Y | 0.202668 | 78.5 |
| main_deepseek_visual_card_r6 | visual_card | 6 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.2745 | 112.4 |
| main_deepseek_visual_card_r7 | visual_card | 7 | round_3 | 5 | 5 | 100 | 100 | 4 | 1 | - | - | 0.257798 | 99.2 |
| main_deepseek_visual_card_r8 | visual_card | 8 | round_3 | 1 | 5 | 0 | 100 | 4 | 1 | Y | Y | 0.249166 | 123.6 |
