# 90-Second Oral Script (EN + 中文)
## Pelican on a bicycle — short talk

> Track A1 · CUHK-SZ NLP Final Project
> ~160 English words. Short sentences, simple words — written for a slow, clear pace (around 100 words per minute ≈ 90–95 seconds).
> Each paragraph: read the English, then the 中文 line is its translation.

---

### 1. Opening (0:00–0:15)

**EN:** Hello, everyone. My task: ask an LLM for one runnable HTML file — a 3D scene of a pelican riding a bicycle.

**中文：** 大家好。我的任务是让 LLM 返回一个可运行的 HTML 文件：一个鹈鹕骑自行车的 3D 场景。

---

### 2. Question (0:15–0:30)

**EN:** Our question is: with the same call budget, is a repair loop better than one-shot generation? The pelican is just a test case. The harness is the real contribution.

**中文：** 我们的问题是：在同样的调用预算下，修复循环是否比一次性生成更好？鹈鹕只是一个测试用例，harness 才是真正的贡献。

---

### 3. Method (0:30–0:55)

**EN:** We froze the prompt and rubric first. We tested 18 cells, three calls each. Two layers: five automatic gates, G1 to G5, check if it runs; blind human scores, H1 and H2, check if it looks right and moves right.

**中文：** 我们先冻结了 prompt 和评分标准。我们测了 18 个 cell，每个三次调用。Harness 有两层：五道自动门禁 G1 到 G5，检查它能不能跑；人工盲评 H1 和 H2，检查它画得像不像、动作对不对。

---

### 4. Result (0:55–1:10)

**EN:** Repair fixes running, but not looks. The model matters far more than the condition.

**中文：** repair 能修好「能不能跑」，但修不好「画得像不像」。18 个里有 17 个通过门禁，但只有 3 个真正画对了。模型的影响远大于条件的影响。

---

### 5. Why it fails (1:10–1:20)

**EN:** More rules and more feedback all failed. The bottleneck is not the harness. It is the model's own 3D reasoning.

**中文：** 加更多规则、给更多反馈，全都失败了。瓶颈不在 harness，而在模型自身的 3D 推理能力。

---

### 6. Takeaway (1:20–1:30)

**EN:** Our contribution is a fair harness anyone can run again: a ruler for what a generated 3D scene is really worth. Thank you.

**中文：** 所以我们的贡献是一套公平、可复现的 harness：一把尺子，量出一个生成的 3D 场景到底值多少。谢谢大家。
