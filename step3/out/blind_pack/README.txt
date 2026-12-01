A1 正式实验盲评包（按 prompt 类别分类）

重要：本轮重新评分。原因：上一轮评分时未说明样本包含题目要求的 held-out 变体，
评分者误以为全部是“鹈鹕骑自行车”。本版按类别分文件夹，评分时请先看类别。

目录结构：
  01_main_pelican_bicycle/     — 鹈鹕骑自行车（题目冻结 prompt，6 个样本）
  02_animal_flamingo_unicycle/ — 火烈鸟骑独轮车（held-out 换动物，6 个样本）
  03_vehicle_pelican_skateboard/ — 鹈鹕滑板（held-out 换载具，6 个样本）
每个类别内按 01/02/... 顺序编号；每个样本文件夹内截图按 01_frame_0 / 02_frame_1 / ... 顺序命名。

评分步骤：
1. 打开 rubric_sheets.csv（Excel/WPS 均可）。每行对应一个样本，folder 列给出图片目录。
2. 按 global_order 顺序，进入 folder 指定目录查看截图。
3. 只填 H1_reviewer1 / H2_reviewer1（1–5 分）；H3 留空（静态图不足以评交互）。
4. 不要打开 SECRET_mapping.json —— 它会暴露 model 和 condition，破坏盲评。
   类别（main/animal/vehicle）是任务本身，评分者应当知道，不算破盲。

各类别评分要点：
  main — 鹈鹕骑自行车（题目冻结 prompt）：H1: 鹈鹕与自行车都可辨；H2: 腿随踏板、车轮转动、身体协调
  animal — 火烈鸟骑独轮车（held-out 换动物）：H1: 火烈鸟与独轮车都可辨；H2: 腿随踏板、单轮转动、身体协调
  vehicle — 鹈鹕滑板（held-out 换载具）：H1: 鹈鹕与滑板都可辨；H2: 本类别无踏板/蹬踏，改看腿 drives 板、轮子转动、身体协调

无截图样本：animal 类别中有一个文件夹只有 NO_SCREENSHOTS.txt，该行评分留空。
