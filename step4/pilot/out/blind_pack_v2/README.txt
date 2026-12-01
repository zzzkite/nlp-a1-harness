Step 5 盲评包 v2（按 prompt 类别分类）

重要：本轮重新评分。上一轮评分时未说明样本包含题目要求的 held-out 变体，
评分者误以为全部是“鹈鹕骑自行车”。本版按类别分文件夹，评分时请先看类别。

目录：
  01_main_pelican_bicycle/       — 鹈鹕骑自行车（3 个样本）
  02_animal_flamingo_unicycle/   — 火烈鸟骑独轮车（3 个样本）
  03_vehicle_pelican_skateboard/ — 鹈鹕滑板（3 个样本）

评分：打开 rubric_sheets.csv，按 global_order 顺序进入 folder 查看截图，
      填 H1_reviewer1 / H2_reviewer1（1–5），H3 留空。
      不要打开 SECRET_mapping.json（暴露 model 与 arm）。
  main — 鹈鹕骑自行车（题目冻结 prompt）：H1: 鹈鹕与自行车都可辨；H2: 腿随踏板、车轮转动、身体协调
  animal — 火烈鸟骑独轮车（held-out 换动物）：H1: 火烈鸟与独轮车都可辨；H2: 腿随踏板、单轮转动、身体协调
  vehicle — 鹈鹕滑板（held-out 换载具）：H1: 鹈鹕与滑板都可辨；H2: 无踏板/蹬踏，改看腿 drives 板、轮子转动、身体协调
