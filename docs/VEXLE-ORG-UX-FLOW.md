# vexle.org 核心用户体验流程与 Vexle 接入方案

## 1. 文档目的

本文记录 2026-07-17 在浏览器中对 [vexle.org](https://vexle.org/) 完成的真实交互体验，并回答两个产品问题：

1. 当前 [vexle.net](https://vexle.net/) 应如何接入提交后的 Review / Compare 结果窗口。
2. 竞品的“选择旗帜结构 + 按区域调色”体验应如何转化为当前网站可实现、可扩展的结构化模式。

本文是 UX 与产品接入方案，不包含本轮代码实现。竞品页面会持续变化，文中描述以本次浏览器实测为准。

## 2. 调研范围与方法

### 2.1 实际完成的竞品流程

- 打开竞品首页，并观察已完成 Daily Draw 的恢复状态。
- 从 Daily 结果进入 Practice Draw。
- 使用 Fill 工具和颜色调色板完成一次练习绘图。
- 点击 `Reveal & compare`，观察 Practice 结果页面。
- 进入 Recall 模式并启动 Practice。
- 经历旗帜短暂闪现、结构选择、区域选择、逐区域填色、`Lock it in` 和 Recall 结果页。
- 检查 How to play、Packs、Party、World map 和 Account 等辅助入口。
- 在当前网站进入 Practice、完成一次填色并提交，观察现有结果呈现方式。

### 2.2 本次实测样本

| 流程 | 实测内容 | 结果 |
|---|---|---|
| 竞品 Daily 恢复 | Denmark 的历史 Daily Draw | 15% match，F，显示当日百分位与分享入口 |
| 竞品 Practice Draw | Romania，整张画布填为蓝色 | 0% match，进入精简版 Practice 结果卡 |
| 竞品 Recall Practice | 选择 `4 stripes across`，填入红/白/蓝/橙 | 识别答案为 Hungary，7% accurate，获得 +7 recall points |
| 当前站点 Practice | France，整张画布填为蓝色 | 33%，结果追加在原绘图区下方 |

## 3. 执行摘要

最重要的结论有三条：

1. **当前网站已经具备结果所需的核心数据和画布渲染能力。** 缺口主要在状态转换与结果信息架构，而不是评分接口。
2. **提交后应将绘图工作区原位替换为结果视图，而不是继续把结果追加到页面下方，也不建议使用弹窗。** 结果是主流程的下一步，不是辅助信息。
3. **区域调色板属于独立的结构化作答模式。** 它需要旗帜模板、区域状态和按区域评分，不应直接混入自由绘制工具栏或结果窗口。

推荐顺序：

1. 先重构自由绘制的 Result View。
2. 再补齐结果后的 Practice、分享和下一题闭环。
3. 最后上线独立的 Build / Recall 结构化模式与区域调色板。

## 4. 竞品整体信息架构

竞品把核心游戏放在一个窄而集中的单列容器中。顶部始终保留品牌、连续天数、世界地图、账户和玩法帮助；主区域通过状态切换展示不同内容，而不是不断向页面下方叠加模块。

```mermaid
flowchart TD
    A["进入 vexle.org"] --> B{"是否已有当日结果"}
    B -->|否| C["Daily Draw 作答"]
    B -->|是| D["直接恢复 Daily 结果"]
    C --> E["Reveal & compare"]
    E --> D
    D --> F["Practice Draw"]
    D --> G["Recall"]
    D --> H["分享 / 挑战 / 统计"]
    A --> I["Party"]
    A --> J["Packs / Event"]
    A --> K["World map / Account"]
```

### 4.1 顶层入口

| 入口 | 作用 | 留存价值 |
|---|---|---|
| Draw | 每日自由绘制和无限练习 | 核心创作循环 |
| Recall | 短时记忆、选结构、区域填色 | 第二玩法和知识反馈 |
| Party | 最多 5 位朋友的私密房间对战 | 社交传播 |
| Packs | 免费包、限时活动、付费合集 | 内容扩展和商业化 |
| World map | 85% 以上成绩填亮国家 | 长期收集目标 |
| Account | 跨设备保存、排名、画廊、好友挑战 | 身份与长期留存 |

## 5. 竞品 Draw 完整流程

### 5.1 进入作答

Daily 未完成时，用户看到：

- `Draw the flag of` + 国家名。
- 一段非常短的任务说明。
- Daily 或 Practice 的状态标记。
- Practice 中额外提供 `skip` 和 `Stuck? Get a shape hint`。
- 大面积空白画布。

竞品没有在画布上方堆叠大量说明，用户进入游戏区域后可以立刻开始作答。

### 5.2 自由绘图工具

工具按“颜色 → 工具 → 尺寸 → 提交”的顺序垂直排列：

- 8 个预设颜色：Red、White、Blue、Sky blue、Yellow、Green、Black、Orange。
- 1 个自定义颜色入口。
- Brush、Fill、Eraser、Rectangle、Circle、Line、Star。
- Undo、Redo、Clear。
- Size 滑杆和当前数值。
- 页面宽度内的全宽主按钮 `Reveal & compare`。

颜色和工具都用强边框表示当前选中状态。画布、调色板和按钮形成一个单一作答区，用户不需要在左右栏之间频繁移动视线。

### 5.3 提交

用户点击 `Reveal & compare` 后，竞品不会在当前画布下面追加一块结果，也不会弹出覆盖页面的 Modal；它会把作答区原位替换成结果卡。

这个转换保留了三个重要连续性：

- 用户仍处在相同的页面位置。
- 结果出现在刚才画布所在的位置。
- 绘图工具消失，不再与结果争夺注意力。

### 5.4 Daily 结果页

本次浏览器恢复到的 Daily 结果包含：

1. 情绪化结果标题，如 `Bold. Wrong, but bold.`。
2. `Yours` 与正确旗帜的并排比较。
3. 一个高辨识度的等级卡和 `15% match`。
4. 与当日其他玩家比较的百分位信息。
5. 引导用户继续完成 Recall 的次级 CTA。
6. `Share result`、`Challenge a friend`、`Share replay video`。
7. 个人最佳成绩说明和 `View full stats`。
8. 下一次 Daily 的倒计时。
9. `Keep drawing in practice mode`。

Daily 结果承担的不只是“显示分数”，还同时完成成就反馈、社交传播、第二玩法导流和次日回访提醒。

### 5.5 Practice 结果页

Practice 结果比 Daily 明显更轻：

1. 结果标题。
2. `Yours` 与正确旗帜并排。
3. 等级与 match 百分比。
4. `Challenge a friend with this flag`。
5. `Draw another flag`。
6. `Back to today's`。

Practice 不展示当日百分位、倒计时和完整统计，避免无限练习把 Daily 的仪式感稀释。

## 6. 竞品 Recall 与区域调色板完整流程

竞品当前将原来的 Build 入口展示为 Recall。它不是自由绘图的工具扩展，而是一条完全不同的作答链路。

### 6.1 Recall 入口

入口页通过 `Three flags. One blink each.` 解释核心规则：

- 每面旗帜只短暂显示一次。
- 旗帜消失后先选择结构，再回忆颜色。
- 共 3 轮，后续闪现更短、旗帜更复杂。
- 轮次倍率为 ×1、×1.5、×2。
- 用户可开始 Daily Recall，也可 `Warm up in practice`。

### 6.2 闪现阶段

开始后页面先显示 `Eyes up.`，随后短暂显示目标旗帜。旗帜消失后立即进入结构选择。

设计价值：

- 把“记忆”变成一个明确事件，而不是只给国家名称。
- 为后续结构和颜色两步作答建立合理上下文。
- 进度条和倒计时制造轻度压力。

### 6.3 结构选择

用户看到 `Which shape?`，并从 6 个视觉预览中选出刚才看到的结构。本次候选包括：

- 2 stripes across
- 4 stripes across
- 5 stripes across
- 3 stripes across
- 3 stripes + triangle
- Hoist band + 2

竞品没有展示全部模板，而是给一个短名单，降低扫描成本并提高选择的游戏感。

### 6.4 区域调色板

选择结构后进入 `From memory`：

- 顶部显示记忆衰减计数。
- Step 1 固定展示已选结构，并提供 `change`。
- Step 2 展示结构预览和 `Paint the parts`。
- 预览中的每个区域都有编号。
- 当前区域有明显黑色描边，并显示如 `Region 1: 1st`。
- 右侧是 8 色调色板。
- 点击颜色后，当前区域立即被填色，并自动前进到下一个区域。
- 用户可回到任一区域重新选色；竞品帮助文案明确说明“先点区域，再点颜色”。
- 未填完时提交按钮禁用，文案为 `Fill every part to submit`。
- 全部区域填完后，按钮变为 `Lock it in`。

自动前进是这套体验最值得借鉴的细节。它把每个区域的操作压缩为一次点击，同时通过轮廓和区域名称持续告诉用户“现在正在改哪里”。

### 6.5 Recall 结果页

提交后结果区同样原位替换作答区。本次结果页包含：

- 反馈标题 `It got away from you.`。
- 正确国家 `It was Hungary`。
- `Your memory` 与正确旗帜并排。
- `+7 recall points`。
- 轮次倍率 ×1。
- `7% accurate`。
- `Another flag` 主按钮。

结果页没有继续暴露结构选择和调色板，确保用户先理解反馈，再开始下一题。

### 6.6 竞品自身的一处体验不一致

本次打开的 `How to play` 仍描述旧版 Build 规则：选择结构、逐区域填色、最多 6 次提交，并通过反馈方块提示“颜色和位置是否正确”。但当前 Recall 实际体验是闪现记忆和一次 `Lock it in`。

这说明竞品在模式改版后没有完全同步帮助内容。当前网站若接入结构化模式，应将模式规则、按钮文案和帮助内容放在同一份配置或组件中，避免出现类似漂移。

## 7. 竞品结果页为什么有效

### 7.1 它是状态替换，不是内容追加

作答完成后，用户的唯一问题是“我画得怎么样”。竞品让结果占据原画布位置，视觉焦点自然迁移。

### 7.2 它把评价拆成四层

| 层级 | 竞品内容 | 用户问题 |
|---|---|---|
| 情绪层 | 结果标题 | 我表现得怎么样？ |
| 证据层 | Yours vs 正确旗帜 | 哪里不一样？ |
| 数值层 | 百分比、等级、准确率 | 差异有多大？ |
| 行动层 | 再画、Recall、分享、挑战 | 接下来做什么？ |

### 7.3 Daily 和 Practice 使用不同结果密度

Daily 结果强调成绩、排名、分享、倒计时与回访；Practice 结果强调快速再来一题。这种差异比统一展示同一套统计更符合用户动机。

## 8. 当前网站现状

### 8.1 已具备的能力

当前网站已经有：

- Daily / Practice 两种模式。
- 服务端评分和匿名结果保存。
- `Yours` 与正确旗帜的双画布渲染。
- 结果分数与文案。
- Today、Best、Streak 数据。
- 页面刷新后恢复已完成 Daily 的能力。
- 16 面旗帜及 horizontal、vertical、disc、nordic、czechia 五类结构化图案数据。

### 8.2 当前结果体验的问题

在本次 Practice 实测中，点击 `Reveal & compare` 后：

- 原画布和整个工具栏仍保留，只是全部禁用。
- 结果被追加在绘图区下方。
- 视口中同时出现“已失效的作答工具”和“结果”。
- 结果自身没有 `Draw another` 或 `Back to today's`；下一题按钮仍留在旧工具栏中。
- 页面没有把焦点或滚动位置明确交给结果标题。

Daily 完成时当前网站会额外展示一块 `Today's result is saved` 区域，并隐藏工作区；Practice 却使用另一套行为。这造成同一个提交动作在两种模式下产生不同的信息架构。

## 9. 推荐的 Review / Compare 接入方式

### 9.1 产品决策

建议将结果设计为 **Game Panel 内的独立视图状态**：

- 不使用 Modal：结果是主任务的下一步，不能被关闭后继续编辑。
- MVP 不新增独立 URL：当前页面、接口和匿名会话已足够，减少路由与恢复复杂度。
- 不在作答区下方追加结果：提交成功后直接替换 `.game-workspace`。

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Drawing: puzzle loaded
    Loading --> LoadError: request failed
    Drawing --> Submitting: Reveal & compare
    Submitting --> Drawing: submission failed / retry
    Submitting --> DailyResult: daily success
    Submitting --> PracticeResult: practice success
    DailyResult --> PracticeLoading: Start practice
    PracticeResult --> PracticeLoading: Draw another
    PracticeResult --> DailyResult: Back to today's
    PracticeLoading --> Drawing: practice loaded
```

### 9.2 推荐结果窗口结构

```text
┌─────────────────────────────────────────────────────┐
│ RESULT / FRANCE                      SERVER SCORED   │
├─────────────────────────────────────────────────────┤
│  “You remembered the structure.”                    │
│                                                     │
│  ┌───────────────┐    ┌───────────────┐             │
│  │ Your drawing  │    │ Correct flag  │             │
│  └───────────────┘    └───────────────┘             │
│                                                     │
│  33% match       Short, useful interpretation       │
│                                                     │
│  Today 33%       Best 64%        Streak 2            │
│                                                     │
│  [ Draw another flag ]   [ Back to today's result ] │
└─────────────────────────────────────────────────────┘
```

### 9.3 Daily 结果内容

P0 必须包含：

- 结果标题和国家名。
- 用户画作与正确旗帜。
- Score 与解释文案。
- Today、Best、Streak。
- `Start practice` 主 CTA。
- 下一次 Daily 的 UTC 时间提示。

P1 可增加：

- 分享结果图。
- 百分位或当天排名。
- 个人最佳提示。
- 分享挑战链接。

### 9.4 Practice 结果内容

- 用户画作与正确旗帜。
- Score 与解释文案。
- `Draw another flag` 主 CTA。
- `Back to today's result` 次 CTA。
- 不强调 Today、Streak 和下一次 Daily 倒计时；可用精简统计或完全隐藏。

### 9.5 交互细节

1. 用户点击 `Reveal & compare` 后按钮进入 `Saving & scoring…`，禁止重复提交。
2. 请求成功后先保存结果数据，再从 Drawing 切换到 Result。
3. Result 的标题使用可聚焦元素，并在视图切换后聚焦或 `scrollIntoView`。
4. 请求失败时保留画布和历史记录，恢复提交按钮，并显示可重试错误。
5. Daily 已完成时刷新页面，应直接恢复 Result View，而不是先闪现绘图区。
6. Practice 下一题加载时，Result View 保持不动，按钮显示加载状态；新题成功后再切回 Drawing。
7. 浏览器后退不应丢失已经提交的 Daily 结果。

## 10. 推荐前端改造范围

### 10.1 组件职责

| 文件/组件 | 推荐变化 |
|---|---|
| `FlagGame.tsx` | 将多个布尔值收敛为明确的 `view` 状态；根据 Daily / Practice 渲染不同结果动作 |
| `ResultPanel.tsx` | 升级为可独立占据 Game Panel 的 `ResultView`，包含标题、比较、评分、统计和后续 CTA |
| `DrawingCanvas.tsx` | 保持绘图职责不变 |
| `DrawingTools.tsx` | 保持作答职责，不再承载提交后的下一步动作 |
| `globals.css` | 结果视图替换工作区；移动端比较图改为单列，CTA 使用全宽布局 |

### 10.2 推荐状态模型

```ts
type GameView =
  | { name: "loading"; mode: "daily" | "practice" }
  | { name: "drawing"; mode: "daily" | "practice" }
  | { name: "submitting"; mode: "daily" | "practice" }
  | { name: "result"; mode: "daily" | "practice"; result: StoredResult }
  | { name: "error"; mode: "daily" | "practice"; message: string };
```

当前 `revealed`、`revealDisabled`、`isDailyComplete`、`isSubmitting` 和 `loadingKind` 之间存在组合状态。使用单一 `GameView` 可以避免“结果已显示但绘图区仍可见”或“按钮状态与页面状态不同步”。

### 10.3 现有接口是否够用

MVP 已够用。当前 `/api/v1/results` 已返回：

- `score`
- `country`
- `flagCode`
- `drawingDataUrl`
- `mode`
- `stats`

正确旗帜可继续通过本地 `renderFlag` 渲染。

P1 若增加竞品式深度结果，可扩展：

```ts
interface ResultInsights {
  percentile?: number;
  personalBest?: boolean;
  nextDailyAt?: string;
  shareId?: string;
}
```

## 11. 区域调色板应如何接入当前网站

### 11.1 不建议的方式

- 不要把“区域选择”作为自由画布中的新工具。
- 不要在 Review / Compare 结果页里要求用户继续为区域选色。
- 不要让自由绘制的像素评分和结构化区域评分共用同一种提交 payload。

原因是自由绘制和结构化构建的心智模型不同：一个是连续像素创作，另一个是离散模板选择。

### 11.2 推荐方式：独立 Build / Recall 模式

在核心结果视图稳定后，为游戏区增加模式切换：

```text
[ Draw ] [ Build ]
```

第一版 Build 可以先不复制竞品的闪现计时，采用更容易理解的流程：

1. 显示国家名。
2. 从 4–6 个候选结构中选一个。
3. 显示编号区域与 8 色调色板。
4. 自动推进到下一区域。
5. 填完后启用 `Review build`。
6. 结果页显示用户结构、正确旗帜、形状是否正确和每个区域反馈。

后续再评估是否增加 Flash Recall、倒计时和轮次倍率。

### 11.3 当前旗帜数据可以直接复用

现有 `flagCatalog` 已经包含可转成区域模板的数据：

| Pattern | Build 区域 |
|---|---|
| `horizontal` | 从上到下的颜色带 |
| `vertical` | 从左到右的颜色带 |
| `disc` | field + dot |
| `nordic` | field + cross |
| `czechia` | top + bottom + triangle |

建议增加结构化模板层，而不是在组件中硬编码 SVG：

```ts
interface BuildTemplate {
  id: string;
  label: string;
  regions: Array<{
    id: string;
    label: string;
  }>;
}

interface BuildDraft {
  templateId: string | null;
  activeRegionId: string | null;
  colorsByRegion: Record<string, string>;
}
```

### 11.4 区域调色板行为规范

- 活动区域必须同时通过描边、编号和文字标识，不能只靠颜色。
- 颜色按钮必须有可访问名称，如 `Red`，并通过 `aria-pressed` 表示当前颜色。
- 点击颜色后自动前进到第一个未填区域。
- 点击已填区域可重新编辑。
- 全部区域完成前提交按钮禁用，并告诉用户剩余数量。
- 更改结构时如果已有颜色，必须明确提示会重置；若结构可安全映射，则保留可复用颜色。
- 键盘用户应能在区域之间移动并选择颜色。
- 小屏幕采用“旗帜预览在上、调色板在下”，避免每次点击跨越屏幕两端。

### 11.5 结构化提交与反馈

建议新增独立接口或在现有结果接口中使用明确的 discriminated union：

```ts
interface BuildSubmission {
  puzzleId: string;
  mode: "build";
  templateId: string;
  colorsByRegion: Record<string, string>;
}

interface BuildFeedback {
  shapeCorrect: boolean;
  regionFeedback: Array<{
    regionId: string;
    status: "correct" | "misplaced" | "absent";
  }>;
  score: number;
}
```

如果产品选择“一次记忆提交”，结果应直接揭晓；如果选择“学习型多次尝试”，则必须在进入模式前明确尝试次数，并保持帮助文案、按钮和反馈规则一致。

## 12. 推荐实施优先级

### P0：结果状态重构

- Result View 原位替换绘图区。
- Daily / Practice 分支结果动作。
- 成功、失败、刷新恢复和焦点管理。
- 移动端结果单列布局。

### P1：结果闭环增强

- 分享结果图。
- 下一次 Daily 时间。
- Practice 的 `Draw another` 与 `Back to today's result`。
- 可选的百分位或个人最佳提示。

### P2：Build / Recall 模式

- 结构候选。
- 区域调色板。
- 自动推进和回改。
- 结构化评分与反馈。
- Build 结果视图。

### P3：长期留存系统

- 世界地图或旗帜册。
- Packs / Event。
- 账户与跨设备保存。
- 好友挑战和多人玩法。

## 13. 验收标准

### 13.1 Result View

- 提交成功后，绘图工具不再占据结果视口。
- 用户无需手动向下滚动即可看到结果标题、两张旗帜和分数。
- Daily 刷新后直接恢复当日结果。
- Practice 可从结果页一键开始下一题。
- 提交失败不会丢失画布。
- 屏幕阅读器会收到提交进度和结果标题。
- 390px 宽度下两张比较图顺序清晰，按钮触控高度至少 44px。

### 13.2 区域调色板

- 当前区域始终清晰可识别。
- 一次选色只修改目标区域。
- 选色后自动前进。
- 未完成区域时不能提交。
- 已填区域可以修改。
- 结构变更不会静默丢失用户输入。
- 结果能分别解释结构正确性和各区域颜色反馈。

## 14. 最终建议

当前网站不需要复制竞品的整套视觉语言，也不应一次性加入 Packs、Party、地图和账户。最值得立即采用的是竞品的状态组织方式：

> 作答时只显示作答；提交后只显示结果；结果页必须给出明确的下一步。

区域调色板很有产品价值，但它应作为第二玩法上线。当前 `flagCatalog` 已经提供了良好的结构化数据基础，因此在 Result View 完成后接入 Build 模式的工程风险可控。

