Step 4 Feedback Lab — 人工盲评包

本包固定任务：鹈鹕骑自行车（题目冻结 prompt）。
共 47 个样本，来自 6 种 feedback 策略，但 arm 与重复编号均已隐藏。

评分方法：打开 rubric_sheets.csv，按 global_order 顺序进入 folder 查看 5 张截图，
  填 H1_reviewer1（视觉可辨识度：鹈鹕和自行车是否可辨、构图是否干净，1–5）、
  H2_reviewer1（协调性：腿随踏板、车轮转动、身体协调，1–5）。
  H3 留空（静态截图无法评交互，按 N/A 处理）。
  不要打开 SECRET_mapping.json（会暴露 arm，破坏盲评）。

参考标准：1=完全不符合/看不出主体；3=基本可辨但有明显问题；5=清晰可辨且协调自然。
