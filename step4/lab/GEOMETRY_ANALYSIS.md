# Step 5 实验建议 · 3D 生成共性失败分析：穿模、锥形喙与轮轴错乱

> 本文是 Step 4 feedback lab 之后提出的**下一步实验建议**，尚未执行，不改已交付的 Step 4 数据。
> 基于 Step 4 的 48 个 main+DeepSeek artifact 的代码静态统计与截图实证。回答用户的观察：
> "鹈鹕总是穿模（脖子/头），头上总出现锥形物体；自行车运动方向总有问题，蹬车轮子不前后转。"

## 一、证据：这不是个别现象

**1. 锥形物体 = 喙，且几何原型用错。**
- `manifest_r6` 最终代码：`const beakUpperGeo = new THREE.ConeGeometry(0.08, 0.5, 8);`
  鹈鹕的喙被建成**圆锥**，圆锥默认尖端朝 +Y；代码用 `rotation.z=-0.3, rotation.x=0.1` 微调，
  方向几乎竖直——于是在正面视角下就是"头上插着一根锥子"。
- 截图实证：`diag_r1` 的 `camera_replay.png` 正脸看，喙是一根黄锥直接插在脸中央；
  `manifest_r5` 的侧面看，喙是横向橙色锥体，勉强像喙但接地生硬。
- 全 48 样本 `ConeGeometry` 出现 1–5 次不等，几乎都用于喙或装饰草丛，说明这是模型的默认建模 reflex。

**2. 穿模 = 部件用"球体+圆柱"硬堆叠，没有连接拓扑。**
- `manifest_r6`：`body` 是 ellipsoid，`neck` 是 `CylinderGeometry(0.12,0.15,0.5)` 放在 `(0.25,0.3,0)`、
  `rotation.z=-0.4`，`head` 是 r=0.18 的球——颈两端**没有和身体/头的曲面做布尔或衔接**，
  只是把三块几何体摆到大致位置，交点处必然互相插入。
- 这是 LLM 写 three.js 的典型模式：`Group` 里 add 一堆 primitive + 硬编码 position/rotation，
  没有 LOD、没有接缝几何、没有碰撞约束。位置数字是"目测猜的"，换一次采样就漂移。

**3. 轮轴错乱 = 坐标系约定完全不统一。**
全 48 cell 统计最终 HTML 的轮子旋转轴：

| 旋转写法 | 出现次数 | 说明 |
|---|---:|---|
| `frontWheel.rotation.x` | 128 | 绕 X 轴 |
| `rearWheel.rotation.x` | 118 | 绕 X 轴 |
| `frontWheel.rotation.z` | 28 | 绕 Z 轴 |
| `rearWheel.rotation.z` | 22 | 绕 Z 轴 |
| `frontWheel.rotation.y` / `rearWheel.rotation.y` | 8 / 8 | 绕 Y 轴（竖直转，轮子像陀螺） |

正确做法是统一的：车身沿 X 前进 → 轮轴是 Z → 应绕 **Z 轴**旋转，且前后轮、曲柄共享同一速度符号。
但模型在同一个 prompt 下用了三种轴，甚至前后轮用不同的轴（front.x + rear.z）。
`manifest_r6` 的注释自己就写着 `WHEEL_ROTATION: frontWheel.rotation.y += ...`，
而实际代码又写成 `.rotation.y += delta * wheelRotationSpeed`——**连它自己的设计说明与实现都对不上**。
此外轮子朝向由 `tire.rotation.y = Math.PI/2` 单独设置，与滚动轴分离，进一步制造"轮子横着转/倒着转"的观感。

## 二、成因：为什么 LLM 稳定地犯这几类错

**根因一：3D 几何是"符号",不是"视觉"。**
LLM 在 token 空间生成 `new THREE.ConeGeometry(...)`、`.position.set(x,y,z)`，
它从未真正"看到"渲染结果。位置/角度是它从训练语料里学到的**统计上常见的数字**，
不是空间推理的产物。所以它知道"鹈鹕有喙、脖子、轮子"，却不知道这些部件在三维里怎么无缝拼接。

**根因二：分层组合（primitive composition）是模型的默认策略。**
训练语料里 three.js 示例大多是"球体当头、圆柱当身体、锥体当喙"的玩具 demo。
模型把这套 reflect 迁移过来：`Group` + primitive + 硬编码 transform。
这套写法天然产生穿模——因为没有**连接拓扑**（joint、socket、skinning），只有"摆放"。

**根因三：坐标系与运动学缺乏全局一致性约束。**
一个正确自行车场景要求：车身朝向、轮子朝向、滚动轴、曲柄轴、腿部 IK 共享一套坐标系与速度符号。
这需要跨函数、跨数十行的全局规划；而 LLM 逐 token 生成，前面写的 `tire.rotation.y=π/2`
和后面写的 `wheel.rotation.x+=` 之间没有约束传播。**局部合理、全局矛盾**是它的固有失败模式。

**根因四：反馈闭环缺少可操作的空间信息。**
- 文本诊断只能说"头好像穿进身体"——模型无法把它翻译成具体是哪个 position 数字错、错多少。
- 图片诊断在 GLM 上 400 拒绝、Qwen 忽略、DeepSeek 虽收图但只做语义层笼统调整（Step 2 已验证）。
- 自动门禁 G1–G5 只查"能启动/有绘制/控件可动"，完全不检查几何正确性——所以这些穿模样本全部 5/5 通过。

**一句话成因**：模型擅长生成"看起来像 three.js 的代码"，但不擅长生成"三维空间里物理自洽的场景"；
它缺的不是信息量，是几何与运动学的**约束**。

## 三、解决方案：分三层，从最有效到最省力

### 层 1 · 改生成范式：从"摆放 primitive"到"约束式几何"（最有效）

给冻结 prompt 之外的**系统层**加一段结构化 scaffold，强制模型按约束写：

1. **提供关节锚点表（anchor points）**：要求先定义 `NECK_BASE`, `NECK_TIP`, `HEAD_CENTER`,
   `BEAK_ROOT`, `WHEEL_AXIS_Z`, `CRANK_AXIS_Z` 等命名坐标，所有部件由锚点派生，不许散落魔法数字。
2. **连接处用几何原语而非硬堆叠**：脖子用 `TubeGeometry` 沿 CatmullRom 曲线从 NECK_BASE 到 NECK_TIP
   （天然与身体/头曲面连续）；喙用拉长的 `SphereGeometry` 或自定义 `LatheGeometry` 旋转体
   替代 `ConeGeometry`，尖端自然朝前（-X/+X），不再是竖直锥。
3. **统一运动学常量**：`const AXIS = 'z'; const WHEEL_R = 0.45; const SPEED = ...;`
   轮子、曲柄、腿部 IK 全部引用同一常量与符号，杜绝 `.x/.y/.z` 漂移。
4. **自检查清单写进生成 prompt**："提交前逐项确认：轮子绕统一轴、前后轮同向、喙朝前进方向、
   颈两端与身体/头相接"——这正是 `manifest` arm 的思路，也是本实验中唯一产出 success 的 arm。

### 层 2 · 改 harness：从"像素统计"到"几何断言"（补上自动视觉代理）

路径 C 已证明像素启发式 |r|<0.26 全部失效。改用在浏览器里读 three.js 场景图做**结构化检测**：

- **穿模检测**：对每个部件取 `Box3.setFromObject`，若 neck 与 head、head 与 beak 的包围盒
  重叠体积超过阈值 → 报 P0 几何错误。
- **轮轴一致性**：遍历轮 mesh 的 `rotation`，确认非零分量在所有轮子上是同一个轴、
  符号一致；错轴直接判 G-geometry 失败。
- **运动学一致性**：取若干帧，比较轮子转角增量 Δθ 与车身位移 Δx，验证 Δx ≈ R·Δθ（无滑动滚动）；
  验证曲柄相位与腿部关节相位锁定。
- **喙朝向**：取 beak 的世界矩阵前向向量，与车身前进向量夹角 > 45° → 报错。

这些断言可以并入 G1–G5 成为 G6–G9，或作为 `diag` feedback 的精确内容——
比"头好像穿模"这种语义反馈可操作得多。注意：这仍是**工程/几何正确性**，
不等于"画得像鹈鹕"，后者仍需 H1 盲评；但它能消灭最刺眼的穿模与轮轴错乱。

### 层 3 · 改反馈：定位到部件、给出可执行指令（本已部分验证）

- 不再全文件重写，而是**定位到具体部件函数**（`createPelican` / `makeWheel`）做局部 patch，
  降低引入新错误的概率。
- 反馈要说"数字"：把 harness 的几何断言结果（`neck-head Box3 重叠 0.08m³`）直接写进 feedback，
  而不是"看起来穿模"。
- 多视角截图替代单一相机：正/侧/顶三视图同时给，模型更容易发现朝向错误（正面视角才暴露锥喙插脸）。

## 四、与现实约束的关系

- 冻结 prompt 不能改（题目要求）——但 **scaffold 作为 harness/系统层注入**，
  或作为 `manifest` 式 feedback 在修复轮注入，不违反 prompt 冻结。
- "no external models / no prerendered animation"——约束式几何是程序化生成的，
  用 `TubeGeometry`/`LatheGeometry` 仍是 three.js 代码，合规。
- 这些改动属于**新的后续实验（Step 5）**，不修改已交付的 Step 4 数据。
