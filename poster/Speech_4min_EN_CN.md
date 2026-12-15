# 4-Minute Oral Presentation Script (Short Version)
## From one sentence to an interactive 3D world: a procedural pelican on a bicycle and a hand-built harness

> Track A1 · CUHK-SZ NLP Final Project
> 380 English words ≈ 3 min 05 s at 125 wpm; with natural pauses, about 3.5 minutes.
> Bracketed timestamps are pacing guides, not to be read aloud.

---

### 1. Opening (0:00–0:16)

**EN:** Hello, everyone. My task is to ask an LLM to construct a pelican, a bicycle, and an environment with procedural 3D geometry. Here is the fixed prompt. It must return one runnable HTML file.

**中文：** 大家好。我的任务是让 LLM 用程序化 3D 几何体构建一只鹈鹕、一辆自行车和一个环境。这是固定的 prompt。它必须返回一个可运行的 HTML 文件。

---

### 2. Motivation (0:16–0:58)

**EN:** The pelican is merely a test case; the harness is the research contribution. Under the same model-call budget, we explore whether a repair loop that can see executable feedback performs better than one-shot generation. In this experiment, we also examine three main points under separate criteria:

1. Can it start?
2. Can it render a recognizable scene?
3. Is the motion coordinated?

We compare one-shot with the repair loop and measure the results through automated gates and a short blind review. Here are some pictures from our experiments.

**中文：** 鹈鹕只是一个测试用例，harness 才是研究的贡献。在相同的模型调用预算下，我们探究一个能看到可执行反馈的修复循环是否比一次性生成表现更好。本实验还从三个独立标准考察三个主要问题：

1. 能不能启动？
2. 能不能渲染出可辨认的场景？
3. 动作是否协调？

我们对比 one-shot 与 repair loop，并通过自动门禁和简短的盲评来衡量结果。
这里有一些实验的截图。

---

### 3. Method (0:58–1:32)

**EN:** To compare fairly, we froze everything before seeing any score: the prompt, word for word, and the rubric. Each cell gets three calls: one-shot samples three times and keeps the best; repair gets one generation plus two rounds of feedback. **G1 to G5 are automatic gates**, mainly checking whether the scene runs; **H1 and H2 are blind human ratings**, mainly checking whether it looks right and whether the motion is coordinated.

**中文：** 为了公平比较，我们在看到任何分数前冻结了一切：prompt 逐字保存，rubric 提前定死。每个 cell 三次调用：one-shot 采样三次取最好，repair 是一次生成加两轮反馈。
G1-G5是自动门禁，主要是检查能否运行，H1-H2是人工盲审，主要检查视觉像不像和协调性。

---

### 4. Main result (1:32–2:05)

**EN:** Given feedback, repair does fix the errors that one-shot generation makes, but we found this only helps it pass the automatic gates. There is still a large gap between running and drawing correctly. And under the same harness, DeepSeek shows clearly stronger spatial ability.

**中文：** 
在获得反馈的前提下，repair确实能修复好一次生成时的错误，但我们发现这只能让他通过自动门禁，能跑和画的对之间差距很大。且在同一套harness下，Deepseek看起来空间能力更强。

---

### 5. Follow-ups (2:05–2:35)

**EN:** We ran more follow-up experiments to find what kind of harness constraints could improve how well the model draws. More feedback, geometry constraints, expert knowledge, and so on: almost all of them failed. This led us to one inference: **the LLM itself lacks sufficient 3D reasoning ability, and the harness can hardly make up for it.**

**中文：** 
我们做了更多的补充实验，想探寻如何的harness约束才能提升模型画得像，而不仅局限于能跑，更多反馈，几何约束，专业知识等几乎全部失败，这里我们得到推论：LLM本身缺少足够的3D推理能力，harness很难弥补。

---

### 6. Takeaway (2:35–3:02)

**EN:** To sum up: **repair and the harness bring reliability** — they help the task get completed and delivered — **but they cannot bring the ability to draw well.** Our contribution is not a pelican, but a reproducible, model-agnostic harness and a set of fairness rules that tell you what a generated 3D scene is really worth. Thank you.

**中文：** 
总结下来，repair和harness带来的是可靠性，任务能够完成和交付，但没法带来画的好的能力。我们的贡献不是更好看的鹈鹕，而是一套可复现、模型无关的 harness 和公平性规则——它能告诉你一个生成的 3D 场景到底值多少。