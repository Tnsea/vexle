# vexle.org 核心用户体验流程与 Vexle 接入方案

- 实施基线：Deployed Increment 67 + Advanced Product Launch（Production 应用版本 `5723c3d` 已部署高级应用路由、密码账户、首页 Daily Top 100 和全部 120 个审核指南；120-guide 国家目录、十个最新 canonical、how-to-draw 元数据合同与 sitemap 已于 2026-07-26 完成线上验证；真实 Supabase 增量迁移、生产凭据闭环、Mexico 授权与剩余基础设施验收待完成）
- 最后更新：2026-07-22
- 状态解释：下文 Increment 的“尚未部署”是增量完成当日的历史记录，不覆盖当前 Production 路由事实；现役部署状态与剩余门禁以 `docs/IMPLEMENTATION-ROADMAP.md` 为准。
- Increment 36 Rematch 权威契约：`docs/research/components/draw-challenge-rematch.spec.md`
- Increment 37 链历史与显式取消唯一权威契约：`docs/research/components/draw-challenge-chain-history.spec.md`
- Increment 38 Live Event Pack 唯一权威契约：`docs/research/components/live-event-pack.spec.md`
- Increment 39 Daily Bounties 唯一权威契约：`docs/research/components/daily-bounties.spec.md`
- Increment 57 Long-Term Stats Trends 唯一权威契约：`docs/research/components/long-term-stats-trends.spec.md`
- Increment 58 Archive Discovery Explorer 唯一权威契约：`docs/research/components/archive-discovery.spec.md`
- Increment 59 Historical Archive Recall 唯一权威契约：`docs/research/components/archive-recall.spec.md`
- Increment 60 Historical Archive Classic Build 唯一权威契约：`docs/research/components/archive-build.spec.md`
- Increment 61 Content Release Draft & Deployment Provenance 唯一权威契约：`docs/research/components/content-release-provenance.spec.md`
- Increment 62 Authenticated Content Draft Review Workbench 唯一权威契约：`docs/research/components/content-operator-workbench.spec.md`
- Increment 63 Reviewed Content Asset Intake 唯一权威契约：`docs/research/components/content-asset-intake.spec.md`
- Increment 64 Controlled Content Activation Orchestration 唯一权威契约：`docs/research/components/content-activation-orchestration.spec.md`
- Increment 65 Vercel Content Deployment Worker 唯一权威契约：`docs/research/components/vercel-content-deployment-worker.spec.md`
- Increment 66 Reviewed Content Asset Registration 唯一权威契约：`docs/research/components/content-asset-registration.spec.md`
- Increment 67 UTC Daily Draw Top 100 唯一权威契约：`docs/research/components/daily-ranking.spec.md`
- Increment 40 Private Growth Hub 唯一权威契约：`docs/research/components/growth-hub.spec.md`
- Increment 41 Friend Invites 唯一权威契约：`docs/research/components/friend-invites.spec.md`
- Increment 42 Private Leagues 唯一权威契约：`docs/research/components/private-leagues.spec.md`
- Increment 43 Party Draw Battle 唯一权威契约：`docs/research/components/party-draw-battle.spec.md`
- Increment 44 Party Recall Battle 唯一权威契约：`docs/research/components/party-recall-battle.spec.md`
- Increment 45 Party Spy 唯一权威契约：`docs/research/components/party-spy.spec.md`
- Increment 46 Party Flag Pools 唯一权威契约：`docs/research/components/party-flag-pools.spec.md`
- Increment 47 Party Recap 唯一权威契约：`docs/research/components/party-recap.spec.md`
- Increment 48 Social Safety 唯一权威契约：`docs/research/components/social-safety.spec.md`
- Increment 49 Sticker / Trophy 独立分享资产唯一权威契约：`docs/research/components/collectible-sharing.spec.md`
- Increment 50 Explicit Public Profile 唯一权威契约：`docs/research/components/public-profile.spec.md`
- Increment 51 Private Activity Inbox 唯一权威契约：`docs/research/components/private-activity-inbox.spec.md`
- Increment 52 Practice Attempt Timeline 唯一权威契约：`docs/research/components/practice-attempt-timeline.spec.md`
- Increment 53 Grade Flagpole Result 唯一权威契约：`docs/research/components/grade-flagpole-result.spec.md`
- Increment 54 Community, Changelog, and Support 唯一权威契约：`docs/research/components/community-changelog-support.spec.md`
- Increment 55 Content Release Registry 唯一权威契约：`docs/research/components/content-release-registry.spec.md`
- Increment 56 OAuth Account Linking 唯一权威契约：`docs/research/components/oauth-account-linking.spec.md`

## 1. 文档目的

本文记录 2026-07-17 在浏览器中对 [vexle.org](https://vexle.org/) 完成的真实交互体验，并回答两个产品问题：

1. 当前 [vexle.net](https://vexle.net/) 应如何接入提交后的 Review / Compare 结果窗口。
2. 竞品的“选择旗帜结构 + 按区域调色”体验应如何转化为当前网站可实现、可扩展的结构化模式。

本文保留竞品 UX 调研基线，并同步记录后续本地实现与验收状态；这些本地证据不等于 staging 或生产上线证据。竞品页面会持续变化，竞品描述以本次浏览器实测为准。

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
    D --> L["Daily Bounties：三目标、显式领取、UTC-reset 临时 Pack"]
    D --> M["Growth Hub：进度、保底、Archive Keys、候选与可用 Pack"]
    K --> N["Account：创建个人 Friend Invite / 查看共同 Challenge"]
    N --> O["接收方打开私密链接并明确接受"]
    O --> D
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
| Packs | 竞品包含开放包、限时活动与主题合集；本产品采用开放、活动和游玩成长解锁 | 内容扩展与长期成长 |
| Daily Bounties | 完成 Daily 后进入三目标金票 board，达标后逐张领取，3/3 再显式选择 UTC-reset 临时 Pack | 把当日核心循环自然延长为短期再玩目标 |
| Growth | 集中查看有效游玩、Growth 步数、概率、保底、Archive Keys、待选候选与永久/临时 Pack access | 解释免费游玩如何持续扩大可玩内容 |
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
- Daily 结果后的私密 `Daily Bounties · n/3` 入口、`/bounties/` 三目标 board、低分最佳成绩恢复、65 分显式 claim、3/3 后显式 UTC-reset 临时 Growth Pack 选择。
- 89 面完整游戏模型旗帜、当前 `flag-model-v3` / `flag-scene-v2` 及冻结为 `flag-template-set-v1` 的 19 个共享模板；Build、Recall、SVG 预览、正确旗帜与服务端评分读取同一几何数据源。Increment 21 的 12 面进入 `World Symbols`，Increment 22 的 8 面进入 `Bands & Stars`，Increment 24 的 `cn/us/za/tr/pk/ma/dz/kr` 进入 `Curves & Constellations`，Increment 25 的 `pt/hr/np` 进入第五个 Open Pack `Heraldry & Shapes`；Daily v1 固定旗池与既有 Pack 成员/位置均未改写，历史 `flag-model-v2` 86 面和 v1 78 面仍可精确解析。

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
- 状态感知的 `Daily Bounties · n/3` 私密入口。点击只导航到 `/bounties/`；不自动开始目标、提交作品、领取 ticket、执行 Growth 决策或创建 Pack grant。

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

### 9.6 Daily Draw → Daily Recall 状态交接

完成的私密 Daily 结果应根据服务器状态提供一条明确、但不自动开始的 Recall 路径：

```mermaid
stateDiagram-v2
    DailyResult --> RecallIntro: Continue / available
    DailyResult --> RecallRecovery: Resume / active
    RecallIntro --> RecallRun: user presses Start Daily Recall
    RecallRecovery --> RecallRun: server restores canonical active run
    RecallRun --> DailyResult: return to Draw
    RecallRun --> RecallComplete: third valid round completes
    RecallComplete --> DailyResult: no stale Resume action
```

- 服务器基于规范 owner 与 UTC `dateKey` 返回 `locked | available | active | completed`；客户端时钟、昨日 run 或 localStorage run ID 不参与授权。
- `available` 显示 `Continue to Daily Recall`，`active` 显示 `Resume Daily Recall`；`locked` / `completed`、Practice、Pack、Archive 和公开分享都不显示。
- 点击只切换到既有 Recall surface 并移动焦点。Continue 后仍停在 intro，必须由用户再次按 `Start Daily Recall`；Resume 只调用已有服务器恢复流程。
- 读取、点击、切换模式与返回 Draw 不创建或修复 run，不改变 Growth、概率、保底、Key、claims、Pack/Sticker/Trophy、排行或分享。只有合法完成 Recall 才沿用现有奖励规则。

### 9.7 私密异步同旗 Draw Challenge

Challenge 接入结果页，但不把结果页改成实时房间或公共战报：

```mermaid
stateDiagram-v2
    CreatorResult --> InviteModal: Challenge a friend
    InviteModal --> InviteReady: Create private invite
    InviteReady --> OpenInvite: friend opens private URL
    OpenInvite --> Accepted: Accept & draw
    Accepted --> DailyPath: current Daily remains authoritative
    Accepted --> FrozenDraw: Practice / post-reset independent draw
    DailyPath --> Waiting: bind saved or newly saved Daily
    FrozenDraw --> Waiting: atomic challenge result + entry
    Waiting --> Compare: both entries complete
    Compare --> [*]: copy summary / system share / play again
```

1. `Challenge a friend` 只出现在完成的私密 Daily/Practice 结果，且位于 Share Center 后。打开原生 daisyUI Modal 是只读动作；用户明确点击 `Create private invite` 才创建七天链接，同一次重试复用稳定 `requestId`。
2. 成功态说明“对手提交前，你的作品和分数保持隐藏”，提供系统分享、复制、手动复制和 `Open challenge status`；关闭后焦点回到触发按钮。
3. `/challenge/[token]/` document GET 只返回完全 cookie-invariant 的 Next.js 16 loading shell，不解析 viewer，也不预载任何 Challenge 状态、题目、参与者、作品、分数或 reference。hydration 后由 `ChallengeExperience` 在客户端调用 JSON API，才得到当前 viewer 投影；链接预览不会占座。接收方明确按 `Accept & draw` 后，第一位非 creator 的规范 owner 获得唯一席位；creator、自我合并身份和第三位访客不能成为对手。
4. 当前 UTC Daily 在接受前不显示国家、模型、正确答案、发起人作品或分数。已有 matching Daily 只在 `Use my saved Daily result` 后绑定；未完成时进入现有唯一 Daily，不创建第二次 attempt。
5. UTC reset 发生在 Daily 保存前时，画布保留，用户需明确 `Submit as challenge only`。Practice，或 source Daily 已越过 UTC 日界且无可绑定历史 Daily 时，使用冻结的独立 Draw，并以 `mode="challenge"` 原子保存 result + entry。
6. 双方完成后，页面将焦点移动到比较标题，只向参与者显示 `You`、`Friend`、`Correct reference` 和唯一的文本结论。高整数分获胜，同分即平局，不依赖颜色、完成时间或 Grade 破平。
7. 比较可复制文本摘要或调用系统分享同一个私密 URL；不创建公开对手作品页。主要恢复动作回到今日 Vexle 或开始新 Practice，不在本增量提供 rematch、好友图谱或通知。

### 9.8 Participant-only Rematch / Challenge Back

Increment 36 在上述 completed participant Compare 上增加线性再战；9.7 的“本增量不提供 rematch”保留为 Increment 34 的历史边界：

```mermaid
stateDiagram-v2
    ParentCompare --> RematchDialog: participant chooses Start a rematch / Challenge back
    RematchDialog --> ParentCompare: close / Esc / backdrop / cancel
    RematchDialog --> ChildCreated: explicit create with requestId
    ChildCreated --> CreatorDraw: creator may draw immediately
    ChildCreated --> OpponentPreview: intended opponent opens URL
    OpponentPreview --> OpponentDraw: Accept rematch & draw
    CreatorDraw --> Waiting: creator submits fresh entry
    OpponentDraw --> Waiting: opponent submits fresh entry
    Waiting --> ChildCompare: both fresh entries complete
    ChildCompare --> NextRematch: explicit create from this child only
```

1. 入口只出现在已完成 Compare，且只对父局原两位 canonical participant 可见。父局 creator 显示 `Start a rematch`，另一位显示 `Challenge back`；guest、outsider、open、accepted、claimed、expired、cancelled、unavailable、ResultPanel、Replay、Gallery 与公开页面均不显示。
2. 原生 daisyUI dialog 的打开、关闭、Esc、遮罩和取消都不写数据。明确确认才以严格 `{ "requestId": "UUID" }` 调用 `POST /api/v1/challenges/:token/rematches`。
3. child 沿用父局冻结的 flag/model/hash/scoring/Grade 和同两位参与者。create 时只建立 creator 空 `mode="challenge"` entry；固定 intended opponent 明确 accept 后才原子创建/恢复自己的空 entry，双方最终各提交一份 fresh result。父局 `sourceResultId` 只作为整条链的删除锚点，不绑定 child entry，也不复用作品、分数或提交。child 使用新的七天高熵 capability，存储只含 digest，URL 不含 owner/parent/result/flag/score/date/role/nickname。
4. 创建 child 的参与者可立即开始完整 FlagGame；固定 intended opponent 只读打开后必须明确 `Accept rematch & draw`。任一方可先提交，双完成前各自只看到自己的 saved/waiting 状态，不得到对方画作、score、Grade 或 correct reference。
5. 双完成后沿用 `You / Friend / Correct`、整数高分获胜、同分平局的参与者 Compare。每个 completed child 再提供下一轮入口；下一轮只能从该 child Compare 明确创建，不能从祖先分叉。
6. 每个父局最多一个未取消 child；父局锁保证双方并发、不同 requestId 竞态与重试返回同一 child。completed parent 仍返回既有 child；跨父局复用 requestId 冲突。expired unfinished child 只可由后续明确 create 原子标记 `expired_replaced` 并替代，GET/刷新/等待不得自动执行。
7. create/open/close/accept/wait/refresh/compare/copy/share/cancel/expiry/replacement 均零权益。每份合法独立 fresh entry 只可按既有 Practice-family 共享上限、timeline/server-time 校验与 entry ID 幂等请求至多一步 Growth；无商业 multiplier、boost 或 invite credit。
8. 分享只传播当前 child 私密 URL/摘要，不创建公开 recap。JSON/HTML 继续 private/no-store、Cookie Vary 分层、no-referrer、cookie-invariant shell、noindex、无 canonical/sitemap/analytics；outsider 只得到通用关闭态且不建立会话。
9. 即使父链根来源是仍有效的 Daily，Rematch 也不读取、绑定或消费 Daily result/attempt；双方都保存独立 `mode="challenge"` result，并从普通 Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 与公开结果分享排除。
10. 服务端 create 必须重新验证 parent completed、caller canonical participant、frozen model 可执行与 publication/compliance gate；客户端不能选择 parent ID、opponent、flag、result、model 或 scoring provenance。
11. child 使用独立私密 URL；create 或 expired replacement 不改变 parent URL/token、entries、comparison 或 share text，父局历史比较仍可原样恢复。

## 10. 推荐前端改造范围

### 10.1 组件职责

| 文件/组件 | 推荐变化 |
|---|---|
| `FlagGame.tsx` | 将多个布尔值收敛为明确的 `view` 状态；根据 Daily / Practice / Bounty 渲染不同结果动作，并让 Bounty 使用冻结 target provenance 与独立提交分支 |
| `ResultPanel.tsx` | 升级为可独立占据 Game Panel 的 `ResultView`，包含标题、比较、评分、统计、私密 Daily Recall/Bounty 状态交接和后续 CTA；Bounty 结果只提供重试、返回 board 与合资格显式 claim |
| `PracticeAttemptTimeline.tsx` | 只在完成的私密 Practice Result 内展示全部尝试的筛选/稳定分页时间线；按需加载保存作品、参考与评分，支持旧比较复看和同旗再练，所有读取零权益 |
| `ChallengeCenter.tsx` | 管理结果页创建 Modal、稳定 requestId、复制/系统分享/手动回退和状态入口；不负责接受或绘画 |
| `ChallengeExperience.tsx` | document hydration 后在客户端获取判别式邀请状态，管理根邀请显式 accept、Daily bind/独立 Draw，以及 Rematch 双角色入口、dialog、create-only creator entry、explicit-accept opponent entry、双方 fresh Draw、等待与参与者 Compare；HTML shell 不预载 viewer data，也不把隐藏数据预载到 DOM |
| `RecallMode.tsx` | 接受显式焦点交接；available 保持 intro 未开始，active 使用既有 owner 恢复，并把最新 Daily 状态回报父级 |
| `DrawingCanvas.tsx` | 保持绘图职责不变 |
| `DrawingTools.tsx` | 保持作答职责，不再承载提交后的下一步动作 |
| `DailyBountyBoard.tsx` | 加载服务器权威 today 投影，管理 locked/active/3-of-3/rewarded 状态；从绘画结果返回时重新 GET，而不拼接乐观 best/claim 状态 |
| `BountyTargetCard.tsx` / `BountyProgressTicket.tsx` | 展示三张冻结 target、每目标最佳分、65 分门槛、claimable/claimed 状态和 `+1/+1/+3` ticket 进度 |
| `BountyPackChoice.tsx` | 只在 3/3 后展示服务器 allowlist，显式提交 reward；呈现 UTC reset 临时访问或 `all_owned` 终态 |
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

MVP 与 Daily 结果洞察已够用。当前 `/api/v1/results` 已返回：

- `score`
- `country`
- `flagCode`
- `drawingDataUrl`
- `mode`
- `stats`
- `grade` 与 `gradeConfigVersion`
- `dailyInsights`（仅已完成 Daily）
- `dailyRecallHandoff`（仅私密 Daily 响应；`locked | available | active | completed`）

正确旗帜可继续通过本地 `renderFlag` 渲染。

本地 Increment 04 已落地的 Daily 洞察结构为：

```ts
interface DailyResultInsights {
  percentile: number | null;
  comparisonCount: number;
  isPersonalBest: boolean;
  personalBest: number;
  nextDailyAt: string;
  calculatedAt: string;
}
```

分享链接由独立的 `/api/v1/shares` 创建，不混入结果提交响应；这样刷新恢复结果不会产生新的分享令牌。

Daily Bounties 使用独立私密契约：

- `GET /api/v1/bounties/today` 返回 Daily prerequisite、冻结三目标、每目标 `bestScore` / claim 状态、3-ticket 进度、reward/pack allowlist、`serverNow` 与 `nextDailyAt`。
- `POST /api/v1/results` 的 `mode="bounty"` 分支只保存严格来源校验后的独立尝试；0–64 分保留私密 best，65–100 分返回可领取状态，但绝不自动 claim。
- `POST /api/v1/bounties/:dateKey/claim` 通过 `claim_target | claim_reward` 判别式 body 执行原子显式动作；返回 board 时客户端重新 GET today 权威投影，避免旧快照把已保存分数显示成 `Not attempted`。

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

本地状态：已完成。

- Result View 原位替换绘图区。
- Daily / Practice 分支结果动作。
- 成功、失败、刷新恢复和焦点管理。
- 移动端结果单列布局。

### P1：结果闭环增强

本地状态：分享、下一次 Daily 服务器倒计时、Practice 结果动作、百分位、个人最佳、访客完整统计页、匿名 Stats 分享卡、隐私优先的 Draw Daily Ranking，以及 Replay 的版本化时间线、本地播放器、1080×1920 本地视频编码、Daily 防剧透和静态卡回退均已完成；独立 Daily / Practice / Pack Recall 已完成三轮服务器流程及 30 天签名、UTC 重置前字段级净化的 Recall Share Center。Increment 27 进一步完成独立 Recall 0–450 Stats、本地聚合分享和 Today / 7 Days Daily Recall Ranking；Recall 榜与 Draw 榜共享合法 Display Name，但使用独立 opt-in，完成前锁定且可随时退出。Increment 28 已在同一 Recall Stats 范围接入私密五项概览、逐轮/逐旗/逐 Pack/运行历史分析、签名快照分页与严格损坏排除，并保持纯读、无奖励。Increment 29 已完成独立 Build Stats、All/Daily/Practice/Packs、四周期、连续 30 日、本周、七档尝试分布、严格重算的私密历史和本地聚合分享；Increment 30 以版本化单次数据库 RPC 加固 Build runs/attempts 的 MVCC 快照一致性。Classic Build 已完成 Daily / Practice / Pack 最多六次服务器反馈、刷新恢复、前五次防答案泄露与最终揭晓。Draw、Recall、Build 共用 `growth-v2`，可执行 CSPRNG 判定、12 步保底、6 步新手 Pack、5 次 Archive Key、最多三候选领取和永久访问授权。Packs 已具备搜索、Open/Growth 分区、服务端授权消费、三玩法、85 分 Sticker、全册 Trophy、Pack 分享和移动端布局。Archive 已具备历史 Daily 选择、原子 Key 消费、幂等恢复、独立结果、Stats、分享和移动端布局。World Map、私密 Gallery 稳定分页/缩略图、Sticker 装备与 Trophy 收藏架已经接入规范会话；Increment 32 又在 Gallery 本地接入 Visible/Hidden、逐项 Hide/Restore 与 1–24 张选择 ZIP，Increment 49 再为每枚 Sticker 与当前版本 Trophy 加入系统分享、复制/手动回退和 1080×1350 本地 PNG。可选恢复档案已完成匿名摘要、恢复码只展示一次与轮换、非破坏式冲突预览、原子确认、跨浏览器规范会话、无指纹设备列表、单设备撤销、导出和全档案删除；Increment 56 又完成 feature-flagged Google/Apple 私密身份绑定、PKCE/state 回调、显式比较/合并、冲突 fail-closed 和退出，真实提供商及 staging 配置仍待完成。Increment 34 的私密异步同旗 Draw Challenge、Increment 35 的 Replay 单实例 handoff/通用视频 CTA、Increment 36 的 participant-only 线性 Rematch、Increment 43 的 2–6 人 Party Draw Battle 与 Increment 44 的同步一次性 Party Recall Battle 均已完成本地验收、尚未部署。Increment 45 Party Spy 已完成四会话 briefing→四 turns→vote→result；Increment 46 Party Flag Pools 已完成 Host/参与者、桌面/移动验收；Increment 47 Party Recap 已完成全量回归、生产构建、SEO 与私密→公开→撤回双端浏览器闭环；Increment 48 Social Safety 已完成 Friend/League Report/Block、对称 Friend 隐藏、League 匿名化、Account unblock 与桌面/移动浏览器闭环。好友搜索/通知、运营审核/申诉、公开搜索/feed、Gallery 私有对象存储缩略图、生产风控、真实 Supabase 与预聚合继续保留为明确缺口。

Increment 58 更新 Archive 发现层：首屏保持 30 条有界响应，但支持全历史月份与状态筛选、精确日期搜索、仅当前会话已揭晓国家搜索、三条版本化精选日期、session/filter/source-revision 绑定游标、接近列表末尾自动续载和可见手动回退。Increment 59/60 已继续完成 Historical Recall / Build 的本地闭环；真实 Supabase、容量、并发与部署仍待完成。

Increment 59/60 把一次永久 Archive unlock 扩展为完整历史学习日：Draw、Recall 与 Build 各自有明确 Start/Resume/Review 状态且不二次消费 Key。Recall 复用确定性三轮并进入 Archive Recall Stats/analysis；Build 复用六次反馈并进入 Archive Build Stats/history。两者都不推进当前竞赛或 Growth，Historical Build 以 `archive_no_growth` 终态显式记录零权益。

Increment 50 更新上述缺口：链接直达、明确 consent、可轮换/下线且不可索引的 aggregate Public Profile 已完成本地封板；仍未实现的是公开搜索/feed、好友通知、运营审核/申诉、真实 Supabase 与生产部署。

Increment 31 已在 Draw、Recall、Build Stats 的当前 family/scope 下加入私密每周活跃天数目标，并将目标配置纳入规范 owner、`account-merge-v2`、`account-export-v2` 与删除生命周期；配置和达成都不进入分享、排行或任何权益系统。本增量仍只在本地，staging migration 与真实浏览器响应式门禁尚未完成。

Increment 32 已为私密 Gallery 增加 Visible/Hidden 页签、逐项隐藏/恢复、revision 绑定游标和 1–24 张原始 PNG 的即时 ZIP；隐藏只改变 Gallery 展示，既有单结果分享继续保留。该增量同样只在本地，真实 Supabase migration、ZIP 容量/权限和桌面/移动浏览器门禁尚未完成。

Increment 33 已在本地为完成的 Daily Draw 结果接入状态感知 Recall 交接：available 显示 Continue，active 显示 Resume，completed 不残留动作；点击只切换 surface 和焦点，不创建 run、不自动启动 timed flash，也不触发任何权益。本地专项 5/5、全量 303/303、typecheck、生产 build、diff、私密缓存头、1280×720/390×844 真实浏览器与最终 SEO 基线比对均已通过；该增量仍未部署，真实 Supabase staging 与既有发布门禁不因此解除。

Increment 34 已完成本地验收：Daily/Practice Result CTA、七天私密链接、显式 accept、当前 Daily 无剧透/唯一 attempt、saved Daily bind、UTC reset challenge-only、精确冻结 model/hash 的独立 `mode="challenge"` Draw、服务器栅格化正确参考、参与者 Compare 与零商业化边界已纳入同一流程。七天 TTL 只关闭未完成邀请；已完成比较不因 TTL 消失，但恢复仍要求冻结修订可解析并通过当前 publication/compliance gate。客户端有效时间线还必须满足服务器 accept→result 时长门槛。请求体硬上限、无效写入不建 cookie、规范 session 锁内配额、Memory 串行 mutation 与 owner/request single-flight 已纳入后端约束。专项 27/27、全量 328/328、typecheck/build/diff 与双端真实浏览器/SEO 验收通过；尚未部署，真实 Supabase staging 仍是发布阻断项。

Increment 36 已在本地接入 completed participant Compare → explicit `Start a rematch` / `Challenge back` → 双方各自 fresh Challenge Draw → 双完成 Compare 的线性循环。实现沿用同 frozen provenance 与同两位 canonical participant，create 时只建立 creator 空 entry，固定对手明确接受后才建立自己的空 entry；父局锁、唯一未取消 child、completed parent 稳定返回、explicit expired replacement、entry 级 capped Growth 与 Challenge 私密/SEO 边界均纳入契约。

Increment 37 又为同一参与者链接入客户端 `Match history` 和显式取消：Round/Attempt 保留 cancelled/expired replacement，completed 才显示双方整数分与胜负，未完成只显示不剧透进度；服务端授权的相对 `Open round` URL 是唯一跨轮次入口。合资格参与者可明确 Cancel/Decline/End，取消只改变当前未完成 challenge 的终态，不删除作品、完成轮次或权益。专用最小 history 投影禁止读取 PNG/timeline/完整结果，根链硬限 64 条且第 65 条在 rematch 事务内原子拒绝。全量 365/365、typecheck、production build、桌面/390px 浏览器、本地 HTTP/SEO 和安全复核均通过；真实 Supabase `202607180004`–`202607180010_draw_challenge_chain_history.sql` staging、并发/容量验证与部署仍待完成。

Increment 38 的 Live Event Pack 与 Increment 39 的 Daily Bounties 都已完成本地验收、尚未部署。Bounty 已覆盖 Daily 私密入口、全局冻结三目标、低分重试/最佳分恢复、65 分显式 ticket claim、`+1/+1/+3` Growth、3/3 后显式 UTC-reset 临时 Pack，以及返回 board 后重新读取服务端权威状态；仍受 `202607180004`–`202607180011` 真实 Supabase staging、并发/多实例 UTC、生产 smoke 与部署审批门禁约束。

Increment 43 已完成 `party-draw-v1` 的本地实现与验收：公开 `/party/` 可创建房间或用八位短码加入，私有 invite 支持 Host 加最多五位朋友；Ready、同旗 90 秒 Draw、服务器权威 score/分差伤害/Health 淘汰、Host advance、最多十轮和终局排序均完整。5 秒 heartbeat、有序 SSE、15/45 秒重连窗口、viewer 私有草稿与 HMAC submit nonce 保证刷新/断线恢复且锁轮前不泄露作品或分数；Party 不进入通用结果、Stats、排行、Gallery、Map、Replay 或分享，只有完成比赛且至少一次有效提交者各计一次现有 Growth 来源。专项 18/18、全量 456/456、typecheck、production build、diff 与 1280×900/390×844 真浏览器均通过；真实 Supabase `202607190001`、双连接/跨实例/1,000 房负载、生产 secret、HTTP/SEO smoke 和部署仍待完成。

Increment 44 已在同一 Party 房间接入 `party-recall-v1`：Host 可在 lobby 切换 Draw / Recall，并为 Recall 选择 Easy 3.5s、Medium 2.5s 或 Hard 1.5s；有效配置变化会清空所有 Ready。开始后先进入 900ms Eyes up，再在服务器统一窗口展示一次正确旗帜，消失后自动进入现有 90 秒自由绘画；刷新或重连不会重放。Party Recall 继续使用 0–100 绘图评分、分差伤害、Health/Points、最多十轮、Growth 一次性和房间隐私，不混入单人 0–450 Recall Stats。专项 21/21、全量 461/461、typecheck、production build、diff 和 1280×900/390×844 prepare→flash→draw 真浏览器均通过；两端闪现/绘图 DOM 互斥、document root 零横向溢出，移动操作 ≥44px，console warning/error 为 0。真实 Supabase `202607190001`→`202607190002`、双连接/跨实例/1,000 房负载、生产 secret、HTTP/SEO smoke 和部署仍待完成。

Increment 45 已在同一房间状态机接入 `party-spy-v1`：Host 选择 Spy 后容量固定为四人，四名 connected/active/Ready 玩家开始四轮；每轮一名 Spy，只收到布局与颜色数量粗提示，三名 operative 只在 briefing 窗口看到完整参考。四名玩家按稳定 join order 轮换四个 2×2 区域，各有 45 秒；提交 PNG 由服务端再次裁剪，超时/离开变为空白。四区完成后进入 30 秒私密投票，至少两名 operative 投中才抓获 Spy；Spy 使用 Points、逃脱数、正确票和 join order 排名，不使用 Health 伤害。专项、全量、typecheck、production build（37 个静态页面）和 diff 已通过；四独立会话真浏览器已完成 briefing→四 turns→vote→result，验证 1/3 角色、唯一 nonce、结果前 ballot 私密、四票结果和 390×844 Lobby/briefing/voting/result 零横向溢出、至少 44px 可点击目标、零 console warning/error。真实 Supabase `001`→`003`、双连接/跨实例/1,000 房负载、生产 secret、HTTP/SEO smoke 和部署仍待完成。

Increment 46 为同一 Party lobby 加入 `party-pool-v1`。Host 可选 Classics（16）、Whole World（89）、本人永久且未撤销的 Growth Pack，或当前精确版本 Live Event；非 Host 只看到已选 title/count，任何受邀玩家都可参与，但不会继承 Host entitlement。房间保存不可变 flag code snapshot 与 SHA-256 digest，语义变化清空全部 Ready，相同 poolId 重试为 no-op；开始/推进只读 snapshot，因此 Event 到期或 Host 后续失去访问不会中断既有房间。专项、Party 全套、全量、typecheck、production build（37 个静态页面）与 diff 已通过；1280×900 Host 与 390×844 participant 真浏览器验证 Whole World pressed、安全 89-flag 摘要、零横向溢出、至少 44px 控件和零 console warning/error。真实 Supabase `001`→`004`、权限/到期竞态、多实例/负载、production smoke 和部署仍待完成。

Increment 47 把 completed Party 从单张终局卡扩展为参与者私密的全回合 Recap：Draw/Recall 展示真实提交、缺交、score/damage，Spy 展示四区 composite 与 aggregate outcome，不展示个人 ballot。公开分享需要每位 roster 玩家赛后明确同意；全员同意后 Host 才能发布或轮换独立 capability，任一玩家撤回或 Host 撤销都会即时关闭。公开页 noindex/no-canonical/no-analytics，提供系统分享、复制/手动回退和 1080×1350 本地 PNG，所有动作零权益。`202607190005`、API/UI/Memory/Supabase adapter/Privacy/Terms、全量 491/491、typecheck、37 静态页 production build、diff 与 SEO 回归通过；1280×900/390×844 真浏览器完成私密→同意→公开→复制/下载→撤回，零横向溢出、控件至少 44px、撤回前零 console warning/error。真实 Supabase `001`→`005`、并发/容量/跨实例/部署仍待完成。

Increment 48 为已连接恢复档案补齐 `social-safety-v1`：Friend 与共享 League 中的合资格对象显示 `Report` / `Block`，服务端只接受当前 viewer 的 HMAC subject capability。举报固定五类原因、可选 500 Unicode 字符说明、24 小时去重与 20/day 配额，不自动制裁或公开；任一方向 block 对称隐藏 Friend 并阻断 accept，League 的 2/25 成员、2 个有效 Daily 结果与排名事实保留，但双方互见名称变为 `Blocked member` 且有限资料关闭。Account Safety 支持明确 unblock；merge/export/delete 与零权益边界完整接入。`202607190006`、API/UI/Memory/Supabase adapter/Privacy/Terms、全量 499/499、typecheck、37 静态页 production build 与 diff 通过；1280×900/390×844 真浏览器完成 Friend/League report→block→Safety unblock，解除后身份无需刷新恢复，根节点无横向溢出、移动弹窗在视口内、操作至少 44px、console warning/error 为 0；首页 SEO 基线保持不变。真实 Supabase `001`→`006`、双连接竞态、运营处置与部署仍待完成。

Increment 49 为私密 Gallery Collection 补齐 `collectible-share-v1`：每枚已获得 Sticker 和每个当前版本 Trophy 都有独立 Share 入口。Sticker 卡显示精确旗帜；Trophy 卡显示 Pack、真实全册数量与最多 12 面旗帜的稳定拼图。系统分享在浏览器支持时附带 PNG `File`，否则分享文本；复制失败提供手动选择，下载仅使用临时 object URL。整个流程不上传、不建公开 URL/Profile/feed、不记 view/analytics，也不调用 Growth、Pack、Archive、equip 或其他权益 mutation。收藏 GET 与装备成功响应均为 `private, no-store`、Cookie Vary 与 no-referrer。专项、全量、typecheck、37 静态页生产构建和 diff 通过；1280×720 与真实 390×844 同源生产 iframe 验证 11 个真实服务器收藏入口、44px 操作、零横向溢出、弹窗完整、两类 PNG 均为 1080×1350 且 console warning/error 为 0。验收中发现的 `.sticker-shelf .card-body` 嵌套级联压缩已改为 direct-child selector 并复检；首页 SEO 基线保持不变。本增量无新 migration，真实 production smoke 与部署仍待完成。

- 分享结果图。
- 下一次 Daily 时间。
- Practice 的 `Draw another` 与 `Back to today's result`。
- 可选的百分位或个人最佳提示。

### P2：Build / Recall 模式

本地状态：Daily / Practice / Pack / Archive Recall 的结构候选、区域调色板、自动推进、回改、三轮服务器窗口、结构化评分、刷新恢复、单轮结果、450 分总结、Daily Recall Streak、Sticker、有效游玩成长及独立 Recall Share Center 已完成；分享支持系统分享、复制文本、复制签名链接、1080×1350 PNG 和手动回退，并在 Daily UTC 重置前只返回轮次积分、倍率、总分、Rank 与 Streak。Recall Stats 现以 `mode=recall` 和 `recallMode=all|daily|practice|packs|archive` 提供独立 `/450` 量尺、四周期、30 日、本周、Rank 分布、Daily Streak，以及私密五项概览、逐轮/逐旗/保存版本 Pack/运行历史深度分析；Today / 7 Days Recall 榜会对完整三轮、计分、来源、响应窗口与 publication gate 重新验证，完成前只显示参与人数。Daily / Practice / Pack / Archive Classic Build 已迁移到六次服务器 run/attempt；独立 Build Stats 使用 `mode=build` 与 `buildMode=all|daily|practice|packs|archive`，提供四周期、30 个 UTC 日、本周、七档尝试桶、签名快照私密历史和聚合 Share Center。Archive Recall/Build 都要求永久历史 unlock；Build 终态固定 `archive_no_growth`，不推进当前竞赛、训练目标或权益。幸运权益可真实生成候选、领取授权并在 Pack 详情消费。冻结的 `flag-template-set-v1` 19 个共享模板和 89 面 `flag-model-v3` / `flag-scene-v2` 完整游戏模型已接入 Build、Recall、SVG、Draw 与 `spatial-colour-v4`，三玩法保存 canonical SHA-256 与 Pack 内容版本；86 面 `flag-model-v2` 与 78 面 `flag-model-v1` 历史来源仍可精确解析。Portugal 已使用官方 manifest 资产，Croatia 已使用官方构造派生 scene，Nepal Schedule 1 `validMask` 已贯通显示、交互、评分、Replay 与分享。冻结目录只剩 Mexico，因 SEGOB 授权程序未完成而从公开目录 fail closed。

- 已完成：19 个共享结构模板和编号 SVG 区域；Recall 每轮从中提供正确结构加 5 个确定性干扰项。
- 已完成：8 色区域调色板、自动推进和任意区域回改。
- 已完成：Practice 三轮 2.6 / 2.1 / 1.7 秒闪现与 ×1 / ×1.5 / ×2 评分。
- 已完成：结构化单轮反馈、正确旗帜揭晓和 450 分总结。
- 已完成：Daily Draw 解锁、服务器计时、持久化、Streak、统一成长判定与真实权益授权。
- 已完成：Classic Build 6 次反馈、原子尝试提交、恢复、提前胜利与第六次揭晓。
- 已完成：Pack 授权消费、Pack Draw/Recall/Build、Sticker/Trophy 和 Pack 结果分享。
- 已完成：Recall 无剧透签名链接、公开页、系统/复制/下载回退和 1080×1350 三轮分享卡；所有分享动作保持零权益副作用。
- 已完成：Recall 0–450 Stats、All/Daily/Practice/Packs/Archive 子模式、本地 1080×1350 聚合分享，以及独立 Today / 7 Days 排行、完成前锁定、单独公开同意和随时退出；Archive Recall 不进入 Daily 排行或 Streak。
- 已完成：Recall 私密深度分析的五项概览、逐轮/逐旗/逐 Pack/运行历史、严格三轮重算、损坏排除、签名快照分页、桌面 Table / 移动 List 与无奖励纯读边界。
- 已完成：Build Stats 的 All/Daily/Practice/Packs/Archive、四周期、30 日、本周、七档尝试分布、严格模型/Pack/Archive 日期与来源重算、legacy/损坏排除、签名快照历史和本地 1080×1350 聚合分享；Archive scope 只读显示 active-day context，不提供训练目标写控件。
- 已完成：Draw/Recall/Build 当前范围的私密每周活跃天数目标；目标 1–7 天、UTC 周一至周日、同日去重，进度从 `currentWeek` 事实派生，配置跨周保留且不改变 Streak。
- 已完成：`account-merge-v2`、`account-export-v2` 与删除覆盖 Build 历史和目标配置；合并以规范 owner 为边界且同 family/scope 目标配置 destination wins。查看/分享 Stats、查看排行、切换公开状态与目标操作均保持零权益副作用。
- 待完成：长期同比、生产预聚合与风控，以及取得授权后接入 Mexico。

### P3：长期留存系统

- 已完成：247 实体 World Map、89 面可玩状态、具备 Visible/Hidden、逐项隐藏/恢复与选择 ZIP 的私密 Gallery、Sticker 装备、Trophy 收藏架、逐枚 Sticker/逐 Pack Trophy 的独立本地分享卡，以及明确同意、可轮换/下线的 aggregate Public Profile；仍缺公开搜索/feed 与生产部署。
- Packs 已完成首批 Open/Growth 内容；Increment 38 的 Event/Coming/Past 生命周期已本地落地，后续具体活动内容仍待运营发布流配置。
- Daily Bounties 已完成本地三目标、显式 claim 与 UTC-reset 临时 Pack 循环；真实数据库 staging 与生产部署仍待完成。
- 已完成：可选恢复档案、跨浏览器预览合并、恢复码轮换、无指纹设备列表、单设备撤销、导出、全档案删除，以及 feature-flagged Google/Apple OAuth 私密绑定/比较/退出；待完成真实提供商凭据、回调域、Supabase staging 与生产部署。
- 异步同旗 Draw Challenge、原参与者线性 Rematch、Private Leagues、Party Draw Battle、Party Recall Battle、四会话 Party Spy、Host/参与者 Party Flag Pools 与同意式 Party Recap 均已完成本地验收；Party Recap 全量自动化、生产构建、SEO、1280×900/390×844 私密→公开→撤回闭环通过。整体尚未部署，真实 Supabase/并发/负载仍是 Party 发布门禁；好友通知、公开发现与公开观战仍待后续阶段。

## 13. 验收标准

### 13.1 Result View

- 提交成功后，绘图工具不再占据结果视口。
- 用户无需手动向下滚动即可看到结果标题、两张旗帜和分数。
- Daily 刷新后直接恢复当日结果。
- Practice 可从结果页一键开始下一题。
- Daily 完成且 Recall available 时显示 `Continue to Daily Recall`；active 时显示 `Resume Daily Recall`；completed 时不显示旧动作。
- Continue 后焦点进入 Recall intro，但不会自动激活 `Start Daily Recall`；Resume 只恢复当前规范 owner 的 active run，外来 run 提示无效。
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

### 13.3 Recall Stats 与独立排行

- Draw `All` 保持 0–100，Recall 始终显示明确的 0–450 points；切换筛选不得混用 Grade、Sticker 阈值或分母。
- Recall Stats 支持 All、Daily、Practice、Packs，并展示 Today / 7 Days / 30 Days / All Time、连续 30 日、本周、Rank 分布与 Daily Recall Streak。
- 聚合分享只读取 Stats 投影并在本地生成；系统分享不可用时仍能复制或下载，且不包含答案、精确响应时间、内部 ID 或权益字段。
- Today / 7 Days Recall 榜只接纳完整且重算一致的 Daily Recall；访客未完成当天有效 run 时，公开行、成绩与私密名次保持锁定。
- Draw 与 Recall 使用独立公开设置。Draw 默认公开、允许随时 opt-out，空名称使用非识别性的 `Player NNN`；Recall 默认不公开，加入要求有效 Daily Recall 与合法 Display Name。退出任一榜都不影响另一榜或私密历史。
- 1280×720 桌面与 390×844 移动端必须无根节点横向溢出，页签、周期、分享、加入/退出按钮可操作且主要触控高度至少 44px。
- `/stats/` 与 `/rankings/recall/` 保持 `noindex, nofollow`；首页 title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 不因本功能发生变化。
- Increment 27 本地验证已完成：`npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过，全量测试 222/222，生产构建 30 个静态页面。1280×720 与 390×844 的 Recall Stats 空态/子模式/分享 Dialog、Recall Ranking 锁定态/隐私设置均无根节点横向溢出或控制台 warning/error，移动主要操作为 44–54px、排行昵称输入框为 46px；首页 SEO 标签维持基线，个性化 Stats/排行保持 `noindex` 且不进入 sitemap。真实 Supabase staging 迁移与合并/删除语义仍是发布前阻断项，本轮未部署。

### 13.4 Recall 私密深度分析

- 在现有 Recall Stats 下方继续使用同一个 All / Daily / Practice / Packs 范围，不创建带 run ID 的新页面或可复制详情 URL。
- 首层先回答五个问题：分析了多少局、平均 Accuracy、平均 Memory、平均 response、首次 Shape 选择正确率；损坏或不可验证记录以排除数量说明。
- 第二层使用四个页签：By round、By flag、By Pack、Run history。桌面用可横向滚动表格，390px 移动端改为单列 List；历史 run 使用原生 `details` + daisyUI Collapse 展开三轮。
- 历史列表先展示模式、UTC 完成时间、总分 `/450`、Recall Rank 与 Daily Streak；展开后才展示逐轮国家、难度、points、Accuracy、Memory、精确 response time 与 Shape，避免首屏信息过载。
- 数据只返回当前规范 owner。游标签名并绑定 owner、范围、页大小、固定快照与源摘要；Load more 不把内部 ID 写入 pathname、analytics 或公开分享。
- 深度分析执行独立严格三轮重算，但不复用公开排行的 750ms–5min eligibility：fast/slow 且内部一致的完成局仍是私人历史；legacy、未知来源、缺轮和损坏记录 fail closed。旧 Pack 不重新要求当前 access，并按保存的 content version 分桶。
- API 不返回模板候选、选择模板、区域颜色、模型 hash、内部 run/session/account ID、Growth、概率、保底或收藏账本；国家和精确 response time 仅留在 `private, no-store` 的私密分析，不进入 Recall Stats 分享或公开榜。
- 查看、切换页签、展开历史和加载更多均为纯读，不补跑 Growth/Pack/Archive，不增加步数、概率、Archive Key、Pack access、Sticker 或 Trophy。
- 空态、错误重试、键盘 Tab/Enter/Space、屏幕阅读器 tab/tabpanel/collapse 关系、44px 触控和 390px 无横向溢出属于发布门禁；`/stats/` 继续 `noindex, nofollow`，首页 SEO 基线不变。
- Increment 28 本地验证已完成：`npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过，全量测试 234/234、专项 12/12、生产构建 30 个静态页面。1280×720 与 390×844 真实浏览器覆盖空态、一局真实 Practice 三轮、四页签、历史展开、Enter/Space/方向键/Home/End、桌面 Table 和移动 List；修复 daisyUI Stats/List 默认列流后根节点无横向溢出，页签高度 46px 且 ARIA 面板关联完整，控制台无 warning/error。接口成功/错误响应均保持私密不缓存，旧游标会因来源数据变化失效，越界时间戳 fail closed；重试/刷新/分页使用可聚焦的 `aria-disabled` 加载态并由组件回归锁定焦点契约。首页 SEO 与 favicon 保持基线，`/stats/` 继续 `noindex, nofollow` 且不在 sitemap。真实 Supabase staging 的迁移、keyset/index、事务内建索引写锁、RLS、并发、合并/删除和长历史容量仍是发布前门禁，本轮未部署。

### 13.5 Classic Build Stats 与私密历史

- Build 结果以 `View Build stats` 进入 `/stats/?mode=build&buildMode=all|daily|practice|packs|archive`。Stats 首层为 Draw / Recall / Build family，Build 内层为 All / Daily / Practice / Packs / Archive；两级页签在桌面和 390px 窄屏都必须保持独立选中态、键盘语义和清晰滚动/堆叠，不让第二层被误认成新的分数量尺。
- `GET /api/v1/stats/me?mode=build&buildMode=...` 固定返回 `kind="build"` 的判别式投影。概览包含 completed runs、wins、win rate、average attempts、average best score、first-try wins、excluded runs 与 legacy runs；时间投影包含 Today、7 Days、30 Days、All Time、连续 30 个 UTC 日和当前 UTC 周；尝试分布固定为 1–6 次解出加 failed 七桶。30 日图使用 solve rate 0–100，不能出现 Draw 的 85 分线、Grade 或 Recall 的 `/450`。
- 资格 loader 只接受当前规范 owner 的终态 run，并从保存的 mode/date/Pack content version、model version/SHA 和 attempts 重建目标与逐次反馈，重算 score、best score、attempt count 和 won/failed。Archive 还必须具有合法历史 date、`archive:<date>:<flag>` puzzle identity、空 Pack 字段和可解析冻结来源；其周期按完成日分桶、history 保留题日。缺失来源证明的旧 run 单列 legacy 并排除，损坏、越界或重算不一致单列 excluded 并排除；内部一致的正常快答/慢答仍保留，不复用 Growth 资格过滤。
- 历史必须能解析 v3 及可验证的 v2/v1 模型。Pack 不重新要求当前 owner access，但保存的 key/version/position/flag 必须命中已注册冻结 manifest；未知、未保留或错位内容 fail closed，不能借当前 Pack 冒充历史。
- `GET /api/v1/stats/build/history?mode=all|daily|practice|packs|archive&limit=1..24&cursor=...` 默认 8 条、最多 24 条，按完成时间和稳定键倒序。HMAC 游标签名绑定 owner、范围、page size、不可变快照和源数据哈希；owner/filter/payload/signature 篡改、分页口径变化或快照来源变化都必须拒绝。客户端只收到国家/旗帜、模式、Archive 题日或 Pack 版本、胜负、尝试数、分数、完成时间和反馈计数，不收到原始模板/颜色、内部 ID、模型 hash 或权益字段。
- Share Center 只从聚合响应生成文案和 1080×1350 PNG，按能力提供 System Share、Copy summary、下载与 Clipboard 手动回退；不创建公开链接、不上传图片、不包含单局答案。查看、筛选、分页和分享均不写 Growth、Pack、Archive、Collection、Sticker、Trophy，不增加步数、概率、保底或 Archive Key。
- 账户合并、JSON 导出和全档案删除必须覆盖规范 owner 的 Build run/attempt；旧 owner 不得通过历史 API 继续读取已合并或已删除数据。`/stats/` 继续 `noindex, nofollow`，不新增 canonical/sitemap URL，首页 SEO 内容布局与 favicon 必须保持既有基线。
- Increment 29 专项测试 23/23、全量测试 260/260、typecheck、生产构建与 diff 检查通过；Increment 30 将 Build 专项扩展到 28/28、全量扩展到 265/265（HTTP 集成 2/2），并以 `get_build_stats_snapshot_v1` 单次只读 RPC 消除 runs/attempts 分块请求造成的混合 MVCC 快照。函数固定 `search_path`、字段白名单和 owner/`snapshotAt` 边界，仅授权 `service_role`；adapter 对版本、快照、响应形状与 attempt 归属 fail closed。严格重算、integrity counters、HMAC sourceHash 和 API/页面/SEO 投影均未改变。两轮增量均尚未部署。
- 发布前必须在 Supabase staging 执行 `202607180004_build_stats.sql` 与 `202607180005_build_stats_snapshot_rpc.sql` 的迁移/回滚，测量普通 `CREATE INDEX` 锁等待与写入影响，检查部分索引 `(session_id, completed_at desc, id desc)` 的 `EXPLAIN (ANALYZE, BUFFERS)` 命中、仅 service-role 执行、同毫秒排序、并发完成/合并/删除、冻结 Pack manifest 和签名快照。当前每页严格源哈希仍需全量传输/读取/重算所选历史并聚合单个 JSONB，需用容量/并发样本建立响应大小、内存、`statement_timeout` 与端到端 P95 gate，并补齐 1280×720、390×844、长文本、多页 Load more、分享回退、44px 触控、横向溢出与首页 SEO 回归。
- Build Stats 与既有可配置训练目标不再列为功能缺口；Archive scope 明确不允许设置目标，只显示只读 active-day context。剩余方向是真实 Supabase/生产预聚合证据、部署与 Mexico 授权。

### 13.6 私密每周活跃天数目标

#### 入口与交互流程

1. 用户进入 `/stats/`，先选择 Draw、Recall 或 Build family，再选择该 family 的 scope。
2. 无配置时，目标卡显示该范围的本周活跃天数与 1–7 天选择器；保存成功后在原位进入进度态，不跳转、不弹出商业化或领取窗口。
3. 已配置时，卡片展示 `completed / target`、进度条和剩余天数；达成后切换为完成文案，但继续保留编辑与移除能力。编辑失败保留原配置，删除成功回到无目标态，错误均需提供可重试反馈。
4. family/scope 切换后只展示对应目标。Draw 支持 All、Daily、Practice、Packs、Archive；Recall 与 Build 支持 All、Daily、Practice、Packs。切回原范围时必须恢复其独立配置。

#### 计数与文案语义

- 规则版本固定为 `weekly-active-days-v1`。一周按 UTC 周一 00:00 到下周一 00:00；同一 UTC 日在同一 family/scope 内完成一次或多次合法游玩都只计一个活跃日。
- 目标只描述“本周活跃几天”，不使用“连续”“streak”“任务”“奖励”或“领取”等文案。目标配置跨周保留，周界线只令派生进度回到新窗口；不运行目标重置任务。
- 进度直接读取当前 Stats 响应的 `currentWeek.completedDays`，不信任客户端计数，也不另建可漂移的进度账本。Build legacy/damaged run 继续由既有严格统计排除，不能计入活跃日。
- 无目标、0 天、进行中、恰好达成和超过目标五种状态均需可读；超过目标时进度视觉封顶但保留真实已完成天数。目标不能改变 Draw 0–100、Recall 0–450 或 Build 尝试量尺。

#### 隐私、分享与权益边界

- `GET/DELETE` 通过 family/scope 查询当前配置，`PUT` 通过严格 JSON 提交 family、scope 与 target；三种方法都只从 HttpOnly 会话解析规范 owner，响应固定 `private, no-store` 与 `Vary: Cookie`。写/删校验完整 origin（scheme、host、port），请求不得携带任意 owner ID。
- 设置、编辑、删除、查看或达成目标都不会产生 Growth 步数、概率、保底、Archive Key、Pack access、Sticker、Trophy、排行榜资格或任何商业化权益。目标和完成状态不得进入 Draw/Recall/Build 分享文案、PNG、视频、签名链接、公开页或公开排行。
- Account 摘要可显示私密目标数量；`account-merge-v2` 以 family/scope 为冲突键并执行 destination wins，来源无冲突配置继承。`account-export-v2` 只输出白名单化配置；匿名删除和全档案删除清除目标，合并后旧 owner 失去读取权。

#### 可用性与发布门禁

- 选择器、保存、编辑和删除必须可用键盘操作并有明确 label、忙碌态、成功/错误状态；移动主操作触控目标至少 44px。删除是可恢复配置操作，不得误删游玩历史。
- 1280×720 与 390×844 真实浏览器必须覆盖三 family、全部合法 scope、保存/刷新/编辑/删除/达成、慢网与错误重试；检查无根节点横向溢出、无截断或页签错位、焦点不丢失、读屏顺序正确且控制台无 warning/error。
- Increment 31 目前只在本地，尚未部署。发布前必须在真实 Supabase staging 重放/回滚 `202607180006_stats_training_goals.sql`，验证表约束、RLS、仅 service-role RPC、旧名兼容包装、`account-merge-v2` 锁序/幂等/目标优先、`account-export-v2`、并发设置/删除/合并及级联删除；并与未发布的 `004/005` 一起验证迁移顺序和回滚。
- 首页 SEO title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与内容布局不得变化；`/stats/` 继续 `noindex, nofollow` 且不进入 sitemap。全量测试、typecheck、build、diff、staging 和真实浏览器门禁全部通过前，不能将本增量描述为已上线。

### 13.7 私密 Gallery 隐藏/恢复与选择 ZIP

#### 入口与完整交互流程

1. 用户从 Header 或 Account 进入 `/gallery/`；页面默认打开 `Visible`，并同时显示 Visible/Hidden 的私密数量。两个视图沿用模式、国家、Pack、分数与日期筛选，但切换视图会清空旧筛选结果、选择与 Dialog 状态并建立新快照。
2. 用户可在卡片或原图 Dialog 点击 `Hide`。成功后该项进入 Hidden，当前列表从新的 revision 重新加载；隐藏最新版不会让同一 Practice 旗帜或 `(Pack, flag)` 的旧作品重新出现。
3. 用户打开 `Hidden` 后可查看隐藏时间说明、原图和既有 `Share result`，也可点击 `Restore` 返回 Visible。Hide/Restore 是幂等展示操作，不等同于删除结果、画作、Stats 或分享链接。
4. 每张已加载卡片提供具名复选框；用户可选择已加载项、清空选择，并在 1–24 张范围内点击 `Export selected`。成功时浏览器下载 `vexle-gallery-YYYY-MM-DD.zip`；失败时保留页面并提供错误反馈，不产生部分文件。
5. ZIP 内先写 `manifest.json`，再按用户选择顺序写入服务器命名的原始 PNG。manifest 显示国家、模式、分数/等级、日期/Pack、创建时间和 hidden 状态，但不暴露内部 owner、session、account 或 result ID；导出不创建可复制或长期有效的服务器下载链接。

#### 可见性、分页与账户语义

- 数据库先按 Daily/Archive 权威日期、Practice 旗帜、Pack `(pack, flag)` 选出最新版，再应用 Visible/Hidden；新完成的同槽位作品默认可见并取代旧隐藏版本。Hidden 不是历史版本浏览器，也不会用旧画作填补 Visible 空位。
- Gallery cursor v2 绑定 canonical owner、visibility、筛选、page size、固定 `snapshotAt`、稳定行边界和 owner 的单调 revision。结果新增/删除/迁移或 Hide/Restore 会推进 revision；继续使用旧 cursor 必须收到 `409 STALE_GALLERY_CURSOR` 并刷新，不能把前后状态混成一页。
- `gallery_hidden_at` 保存在原结果行。恢复档案合并时它随结果迁入目标 owner；`account-export-v2` 保留该私密状态；匿名删除和全档案删除随结果级联清除。合并或删除后旧 owner、旧游标和其他会话不得继续读取。

#### 权限、大小、分享与权益边界

- Hide/Restore 只接受严格 `{hidden:boolean}`；ZIP 只接受 1–24 个互不重复的正安全整数。两个写入口都执行 scheme + host + port 完整同源检查，其他 owner 与未知项目统一 404；成功和错误响应固定 `private, no-store` 与 `Vary: Cookie`。
- 数据库必须在返回 base64 前验证完整选择属于 canonical owner，并计算解码字节；每张 PNG 最大 3 MiB，PNG 加 manifest 的未压缩总量最大 48 MiB。任一缺失、越权或超限都整包失败，不能先把其他合法画作返回 Node 或浏览器。
- 既有单结果 `Share result` 继续完整保留，仍由用户主动创建 30 天签名链接并遵守 Daily 防剧透；隐藏既不自动分享，也不撤销已创建链接。批量 ZIP 始终是私密下载，不是批量公开分享。
- 产品保持零商业化。浏览、筛选、隐藏、恢复、选择、ZIP 下载和单结果分享都不会增加有效游玩、Growth 步数、幸运概率、12 步保底、Archive Key、Pack access、Sticker、Trophy、排行资格或其他权益。

#### 响应式、SEO 与发布门禁

- 本地 Gallery/账户/SQL/ZIP/响应式专项 41/41、全量 297/297、构建产物 HTTP 集成 2/2、typecheck、生产 build 与 diff 检查已通过；构建保持 30 个静态页面。最终 HTML 快照确认首页 SEO 基线未变，Gallery 继续 noindex 且不进 sitemap。这些结果不包含真实 PostgreSQL 或真实浏览器像素/控制台证据。
- 1280×720 与 390×844 真实浏览器必须覆盖两个视图、空态、筛选、Load more、隐藏/恢复、旧游标刷新、1/24 项选择、导出成功/失败、Dialog、键盘、读屏、焦点恢复、慢网与长文案；主要触控目标至少 44px，页面根节点横向溢出为 0，控制台无 warning/error。
- `/gallery/` 继续 `noindex, nofollow` 且不进入 sitemap；首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 和 SEO 内容布局不得变化。
- Increment 32 当前只在本地，尚未部署。发布前必须在真实 Supabase staging 重放/回滚 `202607180007_gallery_visibility_export.sql`，验证 trigger/revision、owner 锁、visible-only 旧 RPC 包装、v2 page/set/export RPC 的仅 service-role 权限、RLS、字节门槛、并发提交/隐藏/恢复/合并/删除、账户导出/删除和旧 cursor 409；并与未发布的 `004/005/006` 联合验证顺序、回滚与滚动发布。48 MiB 二进制变成 base64 理论上约 64 MiB 字符数据，另有 JSON/对象副本、ZIP 与 HTTP 缓冲，必须实测数据库/Node 峰值、超时和 API P95。
- Gallery 专项/API/账户/零权益回归、全量测试、typecheck、生产 build、diff、真实 staging 和真实浏览器证据全部通过前，不能将本增量描述为已上线。

### 13.8 Daily Draw → Daily Recall 状态交接

- 同一规范 owner/UTC 日：完成 Draw 且无 run 显示 Continue；active run 显示 Resume；completed run 不显示动作。新提交和刷新恢复必须同态。
- 未完成 Daily、Practice、Pack、Archive、Gallery、Stats、Ranking 和公开 Draw/Recall share 不显示或泄露 handoff。
- 点击 Continue 只切换 Recall surface 并移动焦点，intro 中的 `Start Daily Recall` 保持未激活；点击 Resume 只使用服务器 canonical-owner 恢复，localStorage 中外来 run ID 无效。
- 返回 Draw 保留结果；Recall 报告 completed 后旧 Resume 消失；UTC 换日后昨日 run 不影响今天。
- 读取、点击、切换与返回均不得改变 Growth、概率、保底、Archive Key、claims、Pack access、Sticker、Trophy、ranking consent、share 或 collection。
- 私密成功及代表性错误响应必须使用 `Cache-Control: private, no-store` 与 `Vary: Cookie`。handoff 不进入 URL、metadata、analytics、Replay、Gallery ZIP、Stats、Ranking 或公开分享。
- 1280×720 与 390×844 已验证焦点进入 Recall、Start 保持未激活、按钮至少 44px、动作纵向排列、根节点零横向溢出和控制台零 warning/error；首页 SEO 内容布局不变，且未新增可索引 URL 或 sitemap 项。
- Increment 33 本地验收已完成：专项 5/5、全量 303/303、typecheck、生产 build、diff、移动静态合同、真实浏览器和最终 SEO 快照均通过；它仍未部署，真实 Supabase staging 与整体发布门禁继续有效。

### 13.9 私密异步同旗 Draw Challenge

#### 创建与邀请

- `Challenge a friend` 只在完成的私密 Daily/Practice 结果出现，DOM 顺序在 Share Center 后；Pack、Archive、Challenge result 与公开结果不显示。
- Modal 打开零写入；明确创建才发送稳定 UUID `requestId`。重复点击/网络重试返回同一七天 URL，URL/复制文本不含 owner、result、flag、score、date 或 nickname。
- 系统分享不可用或失败时保留 copy 与手动选择回退；普通创建/复制/分享状态用 live status，错误用 alert，关闭后焦点回到 CTA。

#### 无剧透、作答与比较

- GET、预览 bot 与 refresh 不占座；accept 必须由用户明确触发。canonical self 拒绝，同一 opponent 恢复，其他 owner 看到 claimed，且所有非参与者状态都不含作品或分数。
- 当前 Daily open/accepted 在允许的动作出现前不返回或渲染 country、flag/model、reference、creator score/Grade/drawing/timeline。已有 Daily 明确 bind，未完成 Daily 走唯一 attempt；reset 前不能提交第二个 Daily。
- reset 发生时保留 Canvas，并由用户明确 challenge-only；独立提交必须是 `mode="challenge"`、冻结模型、服务端评分、UUID 幂等和 result/entry/completion 原子事务。
- Compare 只有 creator/opponent 可见，顺序为 `You / Friend / Correct reference`；胜负只比较整数分，同分平局。响应/DOM 不含内部 owner、result ID、token digest、timeline、asset hash 或对方 Growth。

#### 权益、账户、SEO 与响应式

- create/open/accept/bind/wait/compare/copy/system-share/cancel/expiry 前后 Growth、概率、保底、Archive Key、claim/grant、Pack/Sticker/Trophy、Ranking consent、Stats/Map/Gallery 均不变。只有合法独立完成可在共享日上限内请求至多 1 步，saved Daily bind 不重复奖励。
- merge 后 creator/opponent 归一时 Challenge self-void；export 不含 bearer secret/digest；删除任一 owner/source 使邀请与 comparison 失效，不公开遗留画作。
- Challenge JSON API 的所有 success/error 均为 `Cache-Control: private, no-store`、在既有 `Vary` 上追加 `Cookie`，并发送 `Referrer-Policy: no-referrer`。
- `/challenge/[token]/` HTML document 是完全 cookie-invariant 的 loading shell：不解析 viewer、不返回 Challenge 状态/题目/参与者/作品/分数/reference，所有 viewer data 都由 hydration 后的客户端 JSON API 获取。HTML 使用 private/no-store、no-referrer、noindex/nofollow/nocache、无 canonical、不在 sitemap；`Vary` 保留 Next.js 16 固有 RSC/router 协商成员且不追加 `Cookie`，并在路由数据加载前排除 analytics。
- 390×844 下邀请、错误、作答和三张比较图单列；长文案可换行、主要操作 ≥44px、Dialog/软键盘不遮挡 CTA，`scrollWidth === clientWidth`。1280×720 下两方比较和 reference 可在首个可达视口内阅读；状态变化移动焦点或明确 announce。
- 自由绘制 Canvas 保留现有 pointer-input 限制，不虚假宣称键盘可绘制；接受、状态、提交恢复、比较、复制和导航必须可由键盘和读屏完成。

#### HTTP shell / API 验收矩阵

- 对 create/open/accept/entries/result 的成功以及 400/403/404/409/413/429/500 等实际错误分支逐一断言 JSON 响应为 private/no-store + `Vary: Cookie` + no-referrer，原有 `Vary` 成员不得被覆盖。
- 用无 cookie、creator cookie、opponent cookie 与 outsider cookie 请求同一 token document；HTML body 必须相同且只包含 loading shell，不包含 viewer role/state、country/puzzle、作品、分数、Grade、reference、内部 ID 或错误投影，也不因 document GET 创建/刷新 viewer session。
- HTML header 必须为 private/no-store + no-referrer/noindex，且无 canonical；`Vary` 保留 Next 16 的 `RSC`、`Next-Router-State-Tree`、`Next-Router-Prefetch`、`Next-Router-Segment-Prefetch` 等框架成员与平台传输成员，不包含 `Cookie`。
- hydration 后分别验证 creator/opponent/outsider 只通过 Challenge JSON API 获得各自白名单投影，并由客户端渲染正确 DOM；HTML source 始终不包含该 viewer data。

#### 最终验证与发布门禁

- Increment 34 当前为本地验收通过、尚未部署。Challenge/HTTP 专项 27/27、全量 328/328、typecheck、生产 build 与 diff 通过；1280×720/390×844 全流程无 console/page error/analytics request、无横向溢出，三幅比较图 5:3，触控控件 ≥44px。首页 title/description/canonical/robots/唯一 H1/JSON-LD/favicon 保持不变，Challenge noindex/no canonical/no-referrer 与 document/API 分层 `Vary` 通过。
- 真实 Supabase staging 必须按顺序验证 `004`–`008` 的迁移/回滚、权限、accept/submit 竞态、原子 result+entry、Growth 幂等、self-merge、export/delete 和滚动兼容；既有 Gallery ZIP 容量门禁仍然有效。所有门禁通过前不得发布。

### 13.10 Replay → 私密 Challenge Handoff

- 入口只属于完成、私密、未隐藏且有持久结果的 Daily/Practice；Pack、Archive、Challenge-mode、隐藏结果与公开 share 页面不显示。
- 时间线播放前显示常驻 `Challenge a friend with this flag`，播放完成后同一动作进入答案/分数 end card；旧结果无时间线时静态 fallback 仍保留入口。
- 点击 `Challenge from this replay` 必须先关闭 Replay，再在下一动画帧打开结果页唯一的 Challenge 创建器。页面不能挂载第二个创建器，也不能让两个 Modal 同时 open。
- 打开和关闭创建器不写数据；用户明确 `Create private invite` 后才 POST。结果入口与 Replay 入口共享 requestId、失败重试、ready invite 和 URL；已创建后从任一入口重开均恢复同一链接。
- Daily/Practice 导出视频结尾只显示通用产品邀请，不写 bearer token、私密 URL、二维码、result/session/user ID；Pack/Archive 保持通用下一题文案。
- 390px 下未完成 end card 使用 `display:none`，避免空白卡把 handoff 推远；完成后再显示单列 end card。Replay CTA、Challenge 创建/分享/关闭均至少 44px，dialog 和 document 不横向溢出。
- 观看、seek、导出、打开、创建、复制和分享邀请均为零权益；只有现有合法独立 Challenge completion 才可沿用共享上限内至多一步的规则。
- 本地专项 23/23、全量 336/336、typecheck、production build、diff、1280×720/390×844 真机浏览器和首页 SEO 回归通过；本增量无新 migration，但整体仍受真实 Supabase `004`–`008` staging 与生产发布门禁约束，尚未上线。

### 13.11 Participant-only Rematch / Challenge Back

#### 入口与显式动作

- 仅 completed Compare 的原两位 canonical participant 显示入口，且角色文案分别为 `Start a rematch` / `Challenge back`；所有其他状态、viewer、ResultPanel、Replay、Gallery 与公开 surface 不显示。
- dialog 使用原生语义与 daisyUI 组件，具备可访问名称、初始焦点、Esc/遮罩/关闭和触发器焦点恢复。open/close/cancel 不产生 API 写入；明确确认才提交严格 UUID requestId。

#### Child、作答与比较

- child 必须是同 frozen flag/model/hash/algorithm/Grade 与同两位 participant；create 时只建立 creator 空 `mode="challenge"` entry，intended opponent 明确 accept 时才原子创建/恢复自己的空 entry，双方各提交一份 fresh result；不得绑定父局 result 或复制父局作品/分数。
- creator 创建后可立即画；intended opponent 只可明确 accept 自己的席位，第三人不能占位。任一方可先提交；首次稳定 submissionRequestId 后 entry immutable，双完成前不返回对手画作/score/Grade/reference。
- 双完成后显示参与者私密 You/Friend/Correct、整数高分胜、同分平；completed child 的下一轮入口只创建其直接 child。

#### 并发、过期、权益与隐私

- 每个父局最多一个未取消 child；双方并发、不同 requestId 和重试返回同一个 child，跨父局 requestId 冲突，completed parent 返回既有 child。expired unfinished child 仅在明确 create 时原子替代，GET/刷新/等待零 mutation。
- create/open/close/accept/wait/refresh/compare/copy/share/cancel/expiry/replacement 前后 Growth、概率、保底、Key、claim/grant、Pack/Sticker/Trophy、Stats/Ranking/Map/Gallery 均不变。每份合法独立 fresh entry 仅可按现有 capped Practice-family 规则请求至多一步；无商业倍率、boost、邀请或分享奖励。
- API/document 必须延续 private/no-store、`Vary: Cookie` 分层、no-referrer、cookie-invariant shell、noindex/no canonical/no sitemap/no analytics；outsider 只见通用关闭态且不创建会话。merge self-void、根来源/owner 删除使链失效，export 不含 bearer/digest/对手数据。

#### 响应式与发布门禁

- 390px 下 dialog、draw、waiting、分享与三图 Compare 单列，长 URL/文案可换行，主要触控目标 ≥44px，根节点无横向溢出；1280px 下两方与 reference 均可达。所有非 Canvas 动作必须支持键盘和读屏。
- Increment 36 本地验收已通过：专项 33/33、HTTP 4/4、迁移契约 12/12、全量 346/346、typecheck、production build 与 diff 通过；仓库无 `lint` script。1280×720 流程覆盖双角色入口、显式 create/copy、fresh draw、waiting、固定对手 accept/submit、Compare、下一轮与既有 child 恢复；390×844 关键按钮 44–48px、画布/三图/dialog 单列、根节点零横向溢出，console warning/error 为 0。
- 本地 Challenge HTML 验证 private/no-store、no-referrer、noindex、无 canonical、无 Set-Cookie 且 cookie-invariant；首页生产 HTML 保持既有 title/description、`index, follow`、`https://vexle.net` canonical、唯一 H1、1 个实际 JSON-LD script 与 `/seo/favicon.svg`，sitemap 与 SEO 内容结构未被本增量改动。真实 Supabase staging 仍须联合重放/回滚 `004`–`009`，核验函数编译、RLS/RPC ACL、父局锁、唯一 child、双连接并发 create、expired replacement、两角色 submit、Growth idempotency、merge/export/delete 和滚动兼容；所有生产门禁与部署审批完成前保持未上线。

### 13.12 Participant-only Match History / Explicit Cancellation

#### 用户体验流程

- participant 从当前 Challenge 页面直接看到 `Match history`，无需回到结果页或保存多条链接。Original challenge 为 Round 1；每次 completed child 推进下一 Round；cancelled/expired replacement 保留在同一 Round 并递增 Attempt，当前项标记 `Current`。
- Completed 只显示角色定向的 You/Friend 整数分与 Win/Loss/Tie；Waiting、In progress、Expired、Ended 只显示粗粒度安全进度。历史项的 `Open round` 至少 44px，并且 URL 只来自服务端 participant-authorized projection。
- 未完成且未过期时显示与角色/状态匹配的 `Cancel challenge`、`Decline rematch` 或 `End this rematch`。确认 dialog 明确说明历史和已保存作品会保留；Keep match、关闭、遮罩和 Escape 都零写入，只有 `End match` 才 POST。成功后当前卡与历史项共同变为 Ended。

#### 数据、隐私与容量

- History/cancel 均要求现有会话；outsider、缺失会话、坏链、删除态和 self-merge 返回统一 not-found，不因读取创建 cookie。所有 JSON success/error 保持 private/no-store、`Vary: Cookie`、no-referrer。
- 数据库与 Memory 共用最小 history record 白名单，不读取 PNG/base64、drawing timeline、reference、score breakdown、Grade、Growth 或完整 result。只有完整 participant、谱系、来源、lifecycle 和冻结 `sourceResultId` 关联验证通过后才可重建 sibling capability。
- 根链硬限 64 条，rematch create 先解析 requestId 幂等，再在锁内拒绝第 65 条。取消使用 UUID requestId 幂等并保持原始取消元数据；不回滚 entry/result/Growth，也不开放商业倍率、邀请奖励或分享奖励。

#### 本地验收与发布边界

- 本地全量 365/365、typecheck、production build 和 diff 检查通过；1280 桌面与 390×844 浏览器无横向溢出，主要操作 ≥44px，console warning/error 为 0。自动化容器无法向原生 dialog 派发 Escape，相关零写入行为由 native-dialog 组件测试覆盖。
- Challenge 继续是 cookie-invariant client shell、noindex/no canonical/no sitemap/no analytics；server HTML 不含 history/sibling token。首页与 SEO 布局相关文件哈希未变化。
- Increment 37 尚未部署，也没有真实 Supabase/PostgreSQL 证据。发布前必须按序验证 `004`–`010` 的迁移/回滚、RLS/RPC ACL、查询计划、64/65 容量、双连接 create/cancel/accept/submit 竞态、merge/export/delete、滚动兼容与既有 Gallery ZIP 容量门禁，并完成生产审批。

### 13.13 Server-authoritative Live Event Pack

#### 发现与完整交互流程

1. 用户进入首页时，在既有介绍下看到一个 `h2` Event spotlight。存在 live Event 时显示名称、Pack、旗帜数量、UTC 结束时间、服务器锚定倒计时和 `Open live Event`；没有 live Event 时只预告最近的 Coming Soon，并提供 `Preview Event`。
2. 用户进入 `/packs/` 时按 `Live Events / Open Packs / Coming Soon / Growth Collection` 浏览。一个 Event Pack 在任一时刻只出现于一个区块；搜索可匹配 Event 标题/teaser、Pack 与国家文案，但不会生成新的 canonical URL。
3. `/events/` 同时组织 Live、Coming Soon 与 Past。用户打开 `/events/[slug]/` 后，Upcoming 只能预览、Live 才显示进入 Pack 的明确动作、Ended 作为历史说明并返回 Growth Collection；页面不会因为浏览而创建个人权益。
4. 用户从 live Event 进入普通 Pack 详情并选择 Draw、Recall 或 Build。结果仍是原 `mode="pack"`、原 score/Sticker/Trophy/Gallery/Stats/Share 语义，不创建 Event 专用 result、进度账本或分享奖励。

#### 生命周期、访问与结束边界

- phase 只由服务器 UTC 决定：`startsAt` 前为 upcoming，`[startsAt, endsAt)` 为 live，精确 `endsAt` 起为 ended。浏览器倒计时以 API 的 `serverNow` 加单调 `performance.now()` 显示；设备时间、时区、localStorage、URL 或 badge 均不能授权访问。
- 访问优先级固定为 Open Pack、既有永久 grant、当前 live Event overlay、locked。Event overlay 是全局派生状态，不写个人 `access_grants`、claim、session Event row 或 entitlement audit；结束后 Pack 回到普通 Growth Collection，合法取得的永久 grant 不被撤销。
- Draw 没有服务器 run 宽限：Canvas 即使在 live 内打开，只要无永久 grant 且在精确 `endsAt` 或之后提交，就必须在 result、Growth 与 Pack progress 写入前得到 `403 EVENT_ENDED`。
- Recall/Build 只对 live 内服务器创建的 run 提供 30 分钟宽限。可信 `created_at`、Pack key 与冻结 content version 是唯一开始证明；每次 round/attempt mutation 与 completion 都先检查永久访问或宽限。`endsAt + 30 minutes` 起返回 `409 EVENT_RUN_EXPIRED`，保留已经保存的私密进度但不发 Growth/Pack progress；日后取得普通永久 grant 可恢复同一冻结 run。

#### 公开接口、SEO、权益与发布边界

- `GET /api/v1/events` 与 `GET /api/v1/events/active` 是公开、cookie-invariant 的只读投影，只返回 Event/Pack 白名单和 `serverNow`；它们不读取或创建会话，不发送 `Set-Cookie`/`Vary: Cookie`，并使用 `Cache-Control: no-store` 避免跨边界陈旧状态。
- `/events/` 和每个稳定 Event slug 都具备唯一 metadata、canonical、Open Graph URL、单个 `h1`、可见 UTC 日期/内容和 breadcrumb JSON-LD，并进入 sitemap；Past 页面继续可索引。Event API、私密 Pack progress、倒计时参数与筛选 URL 不进 sitemap。首页 spotlight 使用 `h2`，不得改变原 title、description、canonical、robots、唯一 `h1`、既有 JSON-LD 图与 favicon。
- Event 发现、倒计时、打开、关闭、结束、历史、分享和临时开放全部零商业化、零个人权益写入，不改变 Growth 概率、12 步保底、Archive Key、claim/grant、Sticker、Trophy、Ranking 或 Challenge。只有真正完成的普通 Pack 游玩继续按既有 capped Practice-family 规则请求至多一步并执行原解锁 roll；没有 Event bonus、boost、invite credit、购买或分享奖励。
- 1280px 与 390×844 验收必须覆盖 loading/live/upcoming/ended/网络失败/倒计时换相、Packs 四区块、Event 目录/详情、三玩法入口、键盘、读屏、主要操作 ≥44px、根节点零横向溢出和 console 零 warning/error。
- Increment 38 已完成本地验收，尚未部署：Event 专项 12/12、Event + Build + Recall + Pack 32/32、Event UI 6/6、全量 384/384 通过；typecheck、production build 与 diff 检查通过，构建生成 34 个静态页面。生产 Chromium 在 1280×900 与 390×844 下无根节点横向溢出，主要 Event 操作 ≥44px，console warning/error 为 0；公开 Event HTTP 与首页 SEO 基线通过。它没有新增 migration，但整体发布仍受真实 Supabase/PostgreSQL `004`–`010` 顺序重放/回滚、权限/并发/账户生命周期、Gallery ZIP 容量和多实例 UTC 边界门禁约束。仓库无 lint script，因此不声称 lint 已验证。

### 13.14 Daily Bounties：Daily 后的三目标金票循环

#### 完整用户体验流程

1. 用户在 Daily Draw 结果可见后看到私密加载的 `Daily Bounties · 0/3`。点击只进入 `/bounties/`，不会自动开局、提交、领取或产生权益；未完成当前 UTC Daily 时，页面只显示锁定说明、reset 和返回 Daily 的动作。
2. 当前 Daily 完成后，页面显示由服务器冻结的三个同日目标。用户可以任意顺序打开未领取目标，并继续使用已有 Colour、Brush、Fill、Eraser、Rect、Circle、Line、Star、Undo、Redo、Clear 和 stroke-size 控件。
3. `Save & score Bounty attempt` 先做服务器 UTC、owner 与 flag/model/hash provenance 校验，再显示 Your drawing / Correct flag / Visual match 和完整 score breakdown。0–64 显示已保存、无 ticket/无 Growth 与 `Try again`；65–100 显示显式 `Claim ticket`，绝不自动领取。
4. Claim 成功后返回 `1/3`、`2/3` 或 `3/3`，并把焦点/文本状态交还相关卡片。每个目标必须使用独立 result；目标可在领取前重试，领取后停止新提交。返回看板总会重新读取服务器投影，避免结果已保存但卡片仍显示 `Not attempted`。
5. 第三张 ticket 完成后，页面才展示独立 Pack reward action。用户选择一个未永久拥有的 Growth Pack，可玩到下一次 UTC reset；若所有 Growth Pack 均已永久拥有，则显式完成 server-verified all-owned 终态且不创建冗余 grant。
6. 精确 UTC reset 后旧尝试、claim 和 reward 全部停止；新日 board 重新从 `0/3` 开始。永久 Pack 权益、历史私密账户事实和 Event 公共历史不被缩短或删除。

#### 权益、隐私和状态边界

- Bounty 使用独立 `daily-bounty-v1` board/result/claim/reward/grant，不复用 Event overlay。Pack access 优先级为 Open、永久、Event、有效 Bounty、locked；Event 浏览不能创建 Bounty 事实，Bounty 完成也不能改变 Event phase。
- 三张 ticket 的原子奖励为 `+1/+1/+3` Growth steps；每个 claim 恰好一次 eligible-play/Archive 增量和一次既有 Growth 判定。结果提交、低分、重试、浏览、返回、刷新、Replay、分享、邀请或购买形态输入都为零权益动作。
- Bounty result 不进入 Stats、Ranking、Streak、percentile、Map、Gallery、Replay、分享、Challenge、Pack progress、Sticker 或 Trophy。它只进入规范 owner 的私密 merge/export/delete 生命周期，导出不含 raw owner、request ID、随机材料或可关联的 Bounty source key。
- 页面保持零商业化：没有价格、广告、订阅、付费墙、虚拟货币、boost、商业倍率、分享门槛或邀请兑换；临时 Pack 是纯游玩完成奖励。

#### 响应式、SEO 与本地证据

- 1280×900 下三目标并排；390×844 下目标、结果和动作单列。真实生产构建浏览器验证 root overflow 为 0，目标/结果主要按钮 ≥44px，console warning/error 为 0，并覆盖 locked、Daily 解锁、active、47% below-threshold、retry 和返回后即时显示 `Best today 47%`。
- `/bounties` 的 server HTML 对有无 Cookie 字节一致，只渲染通用 loading shell；页面具备独立 title、description、canonical、Open Graph URL、唯一 `h1`、breadcrumb JSON-LD 和单一 sitemap 项，不把目标、进度、结果或 Pack choice 写进 SSR/RSC。
- Increment 39 本地测试 413/413、typecheck、production build、focused 回归和 diff 检查通过，尚未部署。真实 Supabase/PostgreSQL 仍须顺序验证 `004`–`011` migration/rollback、RLS/RPC ACL、claim/reward/merge/delete/permanent-grant 并发、多实例 UTC board、账户生命周期和生产 smoke；仓库无 lint script，因此不声称 lint 已验证。

### 13.15 Private Growth Hub：独立成长与免费权益总览

#### 完整用户体验流程

1. 用户从 Header、Footer 或任一结果级 Growth 卡片进入 `/growth/`；进入页面只是导航，不创建 session-owned play、roll、claim、grant、Archive Key、Sticker 或 Trophy。
2. 静态首屏先解释 valid play、共享 Practice-family 日上限、12 步保底和每五次有效游玩获得 Archive Key，并在私密请求期间显示具名 loading，而不是空白页面。
3. 加载成功后以四项 Stats 展示 verified plays、total Growth、next Pack chance 和 Practice today；Progress 同时显示 `growthStepsSinceUnlock / 12` 与剩余步数，避免只靠颜色表达。
4. Archive Keys、pending Pack choices 和 available Packs 分区独立呈现。无候选、无授权时展示明确空态；服务失败保留解释内容并提供不小于 44px 的 `Try again`。
5. 每个待选 claim 只显示服务器保存的最多三个候选。用户明确选择后才提交严格 `packKey`，成功后重新读取权威状态；失败保留其他候选，不在客户端重算概率、顺序或 ownership。
6. 可用 Pack 区分永久 starter milestone、永久 valid-play unlock 与到下一 UTC reset 的临时 Daily Bounty access；临时项显示服务器返回的精确 UTC 到期时间，不能由设备时钟延长。

#### 隐私、SEO、响应式与证据

- `/growth/` 的文档壳对任意 Cookie 字节一致，固定一个通用 `h1`、独立 title/description/canonical 和 `noindex, nofollow`，不进入 sitemap，也不把 progress、candidate、grant、owner/result/claim ID 写入 SSR/RSC、metadata、analytics 参数或外链。
- Growth read/claim API 的成功和错误都使用 `private, no-store`、`Vary: Cookie`、`no-referrer`。claim 要求现有 canonical session、完整同源、UUID claim、512-byte body 和只含 `packKey` 的严格 JSON；读取、刷新、展开、打开 Pack 和失败重试均为零权益动作。
- 自动化 focused 14/14、全量 420/420、typecheck、production build 与 HTTP/SEO 验证通过，构建生成 36 个静态页面。1280×900 浏览器初验通过；390×844 初验发现 Stats 隐式横向列流并已改为显式 row flow，编译 CSS/响应式合同通过。
- 修复后的 390×844 生产构建浏览器复检已完成：document/main/Stats 无横向溢出，desktop 四列/mobile 单行投影正确，主要控件至少 44px，console/page error 和 analytics 请求为 0；HTTP 200、唯一 H1、robots/canonical 合同保持正确。Increment 40 已完成本地验收，但真实 Supabase/staging 与部署仍待完成，不能称为已上线。

### 13.16 Friend Invites：个人连接与共同 Challenge 摘要

#### 完整用户体验流程

1. 未连接恢复档案的 Account 只解释前置条件；它不会为匿名浏览自动创建可长期传播的个人身份链接。用户创建或连接恢复档案后，`Friends and shared play` 才读取私密状态。
2. 第一次点击 `Create personal invite` 才执行写入，生成一个 30 天 capability URL。重复 create 恢复同一 active URL；`Replace link` 明确撤销旧 URL 后生成新 URL。复制失败会聚焦并全选只读输入，系统分享取消不影响链接状态。
3. 接收方打开 `/invite/:token` 时只看到通用 H1、可选的已公开 Ranking 名称、到期时间、零权益说明和 `Accept Friend Invite`。document/public preview 不创建 cookie、关系、Challenge、通知或奖励；用户也可直接选择 `Play without accepting`。
4. 只有明确接受 POST 可以为新访客创建匿名 HttpOnly session 并建立关系。自邀请稳定拒绝，同一无序 pair 的重试或再次接受只恢复原关系。成功后提供 `Play today's Draw` 和 `View Account activity`，不替用户自动开始任何计时玩法。
5. 接受关系并不等于同旗挑战。任一方仍需完成 Daily/Practice Draw，再从结果页明确创建既有 Challenge capability；只有双方完成且未取消的 source/rematch 才增加 Account 内的 shared Challenge 与 distinct UTC shared day 聚合。
6. Account 的连接列表只显示 Friend/已公开名称、邀请角色、接受日期、共同 Challenge/day；不展示对方邮箱、OAuth 名称、内部 ID、token、作品、分数、Grade 或恢复信息。

#### 隐私、权益、SEO 与本地证据

- personal invite 使用独立 32-byte HMAC 派生 capability，数据库只存分域 SHA-256 digest；每个 canonical owner 只有一个 active link。创建/轮换要求恢复档案、同源严格 JSON、UUID requestId 和 512-byte 上限；accept 为 256-byte 上限。
- 创建、轮换、打开、接受、复制、分享、列表和刷新全部不写 Growth、roll、12 步保底、Archive Key、claim、grant、Pack、Sticker、Trophy、Ranking 或 Gallery。合法 Challenge completion 仍只沿用它自己的 capped Practice-family 规则，关系层不再追加一步。
- `/invite/:token` 为 force-dynamic、`noindex, nofollow, noarchive, nosnippet`、no-referrer、无 canonical、无 sitemap、无 analytics；公开 JSON 为 cookie-invariant `no-store` 且不发送 Cookie Vary。Account/API 个性化状态均为 private/no-store、Cookie Vary、no-referrer。
- `202607180012_friend_invites.sql` 覆盖 RLS/service-role-only RPC、pair 唯一、合并折叠/自关系清理、导出最小化和删除级联。专项 12/12、全量 430/430、typecheck、production build（36 个静态页面）与 diff 通过；390px 单列 Stats/连接行/按钮由响应式合同锁定。
- 真实浏览器已用两个独立会话完成 owner 创建链接、recipient 预览/明确接受、owner aggregate 0→1、Replace link 与旧链接关闭；390×844 preview/accepted 无横向溢出，主要控件至少 44px，console/page error 为 0。邀请文档 HTTP 200、唯一 H1、noindex、无 canonical/analytics、private/no-store 与 no-referrer 均通过。真实 Supabase `004`–`012`、密钥、SQL/RLS/RPC、双连接竞态、生产 HTTP/SEO smoke 与部署仍未完成。

### 13.17 Private Leagues：小组 Daily 排行与有限成员资料

#### 完整用户体验流程

1. Account 的 `Private Leagues` 首先显示两个明确前置条件：连接恢复档案，以及设置并公开一个已审核的 Ranking 名称。页面读取不会自动创建 League、邀请码、关系、会话或权益；缺少任一条件时只提供去 Account/Ranking 完成设置的动作。
2. 满足条件后，用户输入 3–40 字符 League 名并选择 `Anyone can join` 或 `Owner approves requests`。点击 `Create League` 才执行写入；成功后进入 League 详情，并显示最多 25 名有效成员、待审批人数、Today 完成数和可轮换邀请码。
3. Owner 可复制邀请码、复制完整链接或调用系统分享。复制失败使用只读输入回退；分享取消不改变 League。`Replace invite` 经确认后生成新 capability，旧 URL 立即失效，但现有成员、排行、快照和策略不变。
4. 接收方打开 `/league/:token` 时先看到通用 H1、League 名、Owner 的已公开名称、open/approval、当前人数/25 和“打开页面不改变任何内容”。匿名 preview 不创建 Cookie；`Play without joining` 始终可用。只有连接恢复档案并拥有公开名称的用户明确点击 `Join`/`Request to join` 后才提交。
5. open League 成功后直接成为 active；approval League 进入 pending。Owner 在 `Join requests` 逐项批准或拒绝，25 名 active 或 25 个 pending 的边界由服务器事务原子判定。Owner 不能移除自己，只能关闭 League；普通 active 成员可经确认退出。
6. 详情默认显示 Today，可切换 Last 7 Days。Today 按当日有效 Daily Draw 排序；7 Days 按总分、完成天数、平均分和稳定顺序排序。尚未完成的 active 成员仍显示为 incomplete，不把 Practice、Pack、Archive、Challenge、Recall、Build、Bounty 或旧算法结果混入。
7. 点击成员只打开有限公开资料 dialog：公开昵称、World Map、Sticker、Trophy 和聚合 Stats。它不显示作品、邮箱、OAuth 姓名、恢复信息、内部 ID、能力链接或私人结果。退出、移除或关闭后使用退出时的有界 Daily 快照维持历史榜，不把离开者重新标成 active。
8. Owner 关闭 League 后，旧邀请码停止加入，成员不再产生新排名事实；页面仍可按授权查看关闭状态和历史快照。关闭、退出、拒绝或移除不会删除玩家自己的 Draw 结果，也不会回滚已由合法游玩产生的权益。

#### 隐私、权益、SEO、响应式与证据

- capability 为 32-byte 随机材料经独立 HMAC 派生的 43 字符 code，数据库只存分域 SHA-256 digest。所有管理 mutation 要求 existing canonical session、完整同源、严格 JSON、UUID requestId 和有界 body；成功/错误均 private/no-store、Cookie Vary、no-referrer，能力响应另带 X-Robots noindex。
- `/league/:token` 为 force-dynamic、`noindex, nofollow, noarchive, nosnippet`、no-referrer、无 canonical、无 sitemap、无 analytics。public preview Cookie-invariant 且不发送身份字段；加入不会为匿名访问者自动创建长期 session。
- League 创建、打开、加入、审批、拒绝、移除、退出、关闭、轮换、排行、资料、复制和分享全部不写 Growth、概率、12 步保底、Archive Key、Pack grant、Sticker、Trophy、Gallery 或 Challenge；League 人数与活跃度也不参与权益概率。
- 桌面使用 Summary Cards、Today/7 Days Tabs、Ranking Table 和 roster；移动端切换为单列 List，操作与 dialog 保持屏内。独立桌面 owner/member 会话完成 approval request/approve 和 Today/7 Days 双人排名；1280×900 owner 与 390×844 member 又完成 open invite/join。最终浏览器确认 Table→List、labelled panels、双人结果、零横向溢出、全部交互控件至少 44px、零 console/page error；初验发现的 40px 邀请动作和 policy Select 已修复。
- `202607180013_private_leagues.sql` 覆盖容量、审批、digest-only token、退出快照、幂等、审计、RLS/service-role-only、merge/export/delete。专项 12/12、全量 440/440、typecheck、production build（36 个静态页面）、diff 与 Route Handler 隐私回归通过；capability document 的 HTTP 200、唯一 H1、noindex、无 canonical/analytics、private/no-store 与 no-referrer 也通过。真实 Supabase `004`–`013`、SQL 编译/回滚、25/26 并发、生产 HTTP/SEO smoke 与部署尚未完成。

### 13.18 Party Recap：私密回顾、逐人同意与可撤销分享

#### 完整用户体验流程

1. Party 到达 completed 后仍先显示终局名次与 Growth 说明；每位原参与者看到 `Review full recap`。点击才读取私密 Recap，不会自动发布、复制、分享、下载或写入奖励。
2. Recap 顶部显示 mode、冻结 Flag Pool、完成时间与前三名；完整 standings 在移动端使用 List、桌面使用 Table。`Round by round` 以 Collapse 展开：Draw/Recall 展示每位玩家真实作品或缺交、score、damage；Spy 展示四区 composite、Spy outcome、命中总数与区域贡献者，不显示个人 ballot。
3. `Artwork consent` 默认显示本人未同意与聚合 `0/n`。点击 `Allow public recap` 后，确认 dialog 明确说明 Party display name 和提交作品会对任何得到链接的人可见，最长不超过房间保留期；取消 dialog 零写入，确认才发送同源 UUID mutation。
4. 私密页只显示本人 consent 与 `n/n`，Host 不能看到谁尚未同意。其他参与者分别同意后，Host 才出现 `Publish public recap`；没有自动 publish-on-complete 或自动 copy。
5. Host 确认发布后获得独立 `/party/recap/:token`。`Replace public link` 会立即废弃旧链接并创建新链接；`Revoke public link` 立即关闭当前链接，但不删除参与者的私密 Recap。
6. 公开访问者无需加入房间或创建会话即可查看相同安全 standings 与完整 round highlights。页面提供 `Share recap`、`Copy link & text`、`Download recap card`；Web Share/Clipboard 失败时保留手动复制文本，PNG 在浏览器本地渲染为 1080×1350。
7. 任一参与者可在私密 Recap 选择 `Withdraw my consent`。确认后当前公开链接立即返回通用 unavailable，私密参与者回顾继续可用；重新同意不会自动重新发布。
8. 到达源 Party retention、玩家删除、来源/模型校验失败、缺失任一当前同意或 Host 撤销时，公开读统一 fail closed，不返回部分作品或解释具体失效原因。

#### 隐私、权益、SEO、响应式与证据

- Recap capability 使用 32-byte secret-derived HMAC，数据库只保存分域 SHA-256 digest、request/revision 与 expiry。公开 API/HTML 为 no-store/no-referrer/noindex、Cookie-invariant，不设置 session Cookie、不发 heartbeat/view count，也不进入 sitemap、canonical 或 analytics。
- 私密投影不暴露其他玩家 consent 明细；公开白名单不含 session/player/result ID、token/digest、request ID、drawing timeline、个人 Spy ballot、Growth/Pack entitlement。删除和 withdraw 会撤销 active publication。
- 读取、展开、同意、撤回、发布、轮换、撤销、复制、系统分享和下载全部不写 Growth、概率、保底、Archive Key、Pack access、Sticker、Trophy、Gallery、Stats 或 Ranking。
- 三模式投影、同意/缺失同意、发布重试、轮换、撤销、过期、outsider、公开字段白名单、API 私密/公开头、RLS/service-role-only migration contract 与 daisyUI 响应式结构均有回归覆盖；全量 491/491、typecheck、37 静态页 production build、diff 和 SEO 回归通过。1280×900/390×844 真浏览器已完成私密→全员同意→公开→复制/1080×1350 下载→撤回，所有 Party/Recap 页面零横向溢出、可点击控件至少 44px；撤回前 console warning/error 为 0，撤回后仅公开 API 预期 404。真实 Supabase 双连接竞态、最大 10×6 payload/RSS/P95 与跨实例读取属于 staging 门禁。

### 13.19 Social Safety：已知对象举报、屏蔽与解除屏蔽

#### 完整用户体验流程

1. 未连接恢复档案时，Account 的 Safety 只说明前置条件，不创建长期身份、subject key、block 或 report。连接后，只有接受的 Friend 和当前可见 Private League 成员旁显示 `Report` / `Block`；没有全站用户搜索或按昵称举报入口。
2. 点击 `Report` 打开原生 dialog。用户选择名称滥用、冒充、骚扰、Spam 或 Other，可补充最多 500 个 Unicode 字符的纯文本上下文；取消不写入，`Send report` 成功后只显示私密 receipt 状态，不自动 block、处罚、通知或公开标记。
3. 点击 `Block` 打开明确后果 dialog。确认后，既有 Friend 行从双方 Account 投影立即消失，当前或未来 Friend Invite accept 被事务性拒绝；底层连接、已完成 Challenge、League membership、排名或作品事实不被删除。
4. 在共享 League 中，屏蔽前后的成员总数、Today/7 Days 排名和有效 Daily 事实保持稳定。双方互见名称统一改为 `Blocked member`，资料入口关闭且不再收到可操作 subject key；Owner 仍可使用既有 opaque member 管理动作。
5. Account `Safety` List 显示创建 block 时保存的公开名称快照与时间。点击 `Unblock` 并确认后，若底层 Friend/League 关系仍存在，身份与操作入口在当前页面即时恢复；unblock 不自动创建新关系或恢复已被其他产品删除的事实。
6. merge、export 与 delete 继续作用于规范恢复档案：合并去 self 并折叠 duplicate block/report window；导出只含本人最小摘要；删除清理任一方向 block、本人发出/收到的 report 和相关 mutation receipts。

#### 隐私、权益、SEO、响应式与证据

- `safetySubjectKey` 是 viewer-scoped、不可跨用户使用的 43 字符 HMAC capability，只能解析当前 Friend/League 对象或 viewer 自己的 active block。它不进入 URL、公开文档、metadata、analytics、日志、导出或错误响应。
- block/report mutation 使用严格同源 JSON、UUID payload-bound request、512/1,024-byte 上限；block 最多 100 条 active，report 同语义 24 小时去重且每 UTC 日最多 20 条新记录。成功和错误均 private/no-store、Cookie Vary、no-referrer；GET 失败不创建 session。
- report/block/unblock/read/retry 全部不写 Growth、roll、保底、Archive Key、Pack access、Bounty、Sticker、Trophy、Ranking、Gallery、Challenge、League membership、Party 或 share；Safety 也不作为权益条件或公开 reputation。
- 自动化覆盖 eligibility、foreign/stale key、Friend 双向隐藏、accept/block race contract、League 匿名化/资料 fail closed、quota/dedupe、merge/export/delete、API 头与 UI 状态。全量 499/499、typecheck、production build（37 个静态页面）和 diff 通过。
- 1280×900 真浏览器完成 Friend 与 League report/block/unblock；390×844 下 document root `clientWidth=scrollWidth=375`，Report/Block 与弹窗主按钮为 44px，report modal 344×516、block modal 344×285 且完整落在 390×844 视口内，console warning/error 为 0。首页仍保持原 title/description/canonical/robots、唯一 H1、一个 JSON-LD、`/seo/favicon.svg`，且没有 Safety/Report/Block 控件进入正文。真实 Supabase migration/RLS/RPC/双连接与 moderation operations 仍属于发布门禁。

### 13.20 Explicit Public Profile：明确发布、最小聚合与可撤销链接

#### 完整用户体验流程

1. 未连接恢复档案时，Account 的 `Public Profile` 只说明需要先建立稳定恢复档案；页面读取不会自动创建长期身份、公开名称、Profile key、排行 consent 或权益。
2. 连接后，用户输入独立 Display Name，并勾选“任何得到链接的人都可查看聚合 Profile”的明确同意。`Publish profile` 只有在名称合法且 consent 已选时可用；它不会自动加入 Draw/Recall 排行，也不会公开 Gallery、作品或关系。
3. 发布成功后，Account 显示当前完整 URL、复制、系统分享、打开公开页面、更新名称、轮换链接和下线。名称更新不改变 key 或排行设置；复制/分享失败时提供完整可手动选择的 URL。
4. 公开页面展示 Display Name、经重新验证的 Draw/Recall 聚合、Sticker/Trophy 与 World Map 数字。它明确列出未公开的作品、日期、Gallery、关系、Party、账户和权益字段，并提供回到游戏的动作。
5. 已连接的另一位恢复档案用户会看到 `Report`，选择固定原因和可选纯文本说明后明确提交；Profile 页面不提供 Block。匿名访问者只看到连接恢复档案后才能举报的说明，owner 只看到返回 Account 管理的提示。
6. 用户确认 `Rotate link` 后，旧 URL 立即统一显示 closed，新 URL 保留相同 Display Name 与聚合事实。轮换不改变 Gallery、排行、Friend、League、收藏或权益。
7. 用户确认 `Unpublish` 后，当前 URL 立即关闭；私密数据、名称、排行与收藏保留。再次勾选 consent 并 `Republish profile` 会恢复当前轮换后的 key，不自动恢复任何已单独关闭的排行 consent。
8. 账户合并保留目标档案的 publication 决策，导出只包含最小发布摘要，完整账户删除同时关闭并清理 publication、receipt 与 report eligibility。没有公开搜索、feed、关注、评论、view count 或昵称枚举入口。

#### 隐私、权益、SEO、响应式与证据

- 公开聚合只读取专用最小 Draw rows，并对算法、模型 publication、Daily date、Pack membership/content version、Archive 归属与 Recall 三轮结果完整重算；损坏、过期、旧内容或竞态中的 publication fail closed。公开 API 不返回 drawing、session、owner、result、日期、关系或权益字段。
- owner/report mutation 使用 existing canonical recovery session、完整同源、严格 JSON、UUID 幂等与有界 body。公开读取 no-store/no-referrer 且不建会话；私密 owner/viewer/report 响应为 private/no-store、Cookie Vary、no-referrer。Profile 举报沿用 Social Safety 配额/去重，但没有自动处罚或 Profile block。
- 发布、更新名称、轮换、下线、重新发布、复制、系统分享、打开、举报和跨排行/Friend/League 链接全部不写 Growth、概率、保底、Archive Key、Pack access、Bounty、Sticker、Trophy、Gallery、Stats 或 Ranking consent。
- `/profile/:profileKey` force-dynamic、`noindex, nofollow, nocache`、无 canonical/sitemap/analytics；页面只有一个 H1。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与正文布局保持 Increment 49 基线。
- `202607190007_public_profiles.sql`、Memory/Supabase adapter、四类 API、Account/Public UI、跨表面链接、账户生命周期和 Privacy/Terms 已实现。最终 525/525 全量测试、typecheck 与 production build 通过；1440×1000 和 390×844 真浏览器完成 publish/report/rotate/unpublish/republish，根节点零横向溢出、可见控件至少 44px、console error 为 0。真实 Supabase 编译/RLS/RPC/并发、多实例失效、生产 secret、smoke 与部署仍属于独立门禁。

### 13.21 Private Activity Inbox：从权威社交事实派生的有界站内提醒

#### 完整用户体验流程

1. 未连接恢复档案时，Account 的 `Activity` 卡显示前置说明和建立恢复档案入口。初次读取不创建 session、cookie、read receipt、Friend、Challenge、League 或任何奖励。
2. 连接后，Account 在 Friend 与 Private League 管理之前加载最近 30 日、最多 100 条事件，按发生时间倒序展示 unread count、类别、标题、正文、时间、`Unread/Read` 文本状态与明确 `Open`。列表没有无限滚动、后台轮询或浏览器通知授权提示。
3. Friend inviter 在对方明确接受后看到 `Friend invite accepted`；acceptor 不收到自己的冗余动作。若双方当前存在 block，Friend 身份事件与现有 Friend 投影一致地被过滤；没有公开名称时只显示 `A Vexle player`。
4. Challenge creator 在对方明确接受后看到接受事件；双方完成合法 fresh entry 后，两位参与者看到 Compare ready；原参与者明确创建 Rematch 后，固定 intended opponent 看到 Rematch ready。所有 `Open` 都返回同一条经服务器重建并验证的私密 capability，不输出 token、source/result/session ID、作品或分数。
5. League Owner 看到 approval request、open/approved join 与 member leave；受影响成员看到 approved、rejected、removed 与 League closed。文案只使用保存的审核名称快照与 League 名，不包含 invite code、成员 ID、待审批总数、恢复身份或成绩。
6. 点击未读 `Open` 时，客户端先提交 `mark-one`。成功后再导航；失败则保留当前行、显示错误并允许重试，不把用户带到一个仍显示未读的目标。已读项可以直接打开。
7. `Mark all read` 只标记当前最新 100 条/30 日投影；再次执行保持幂等。`Refresh` 重新读取权威源与 receipt，不创建新事件。用户可通过文本状态确认结果，颜色不是唯一信号。
8. 账户合并把 source receipt 迁往目标规范 owner 并折叠重复；导出只包含当前投影的 category/kind/title/occurredAt/readAt；full deletion 清除 read/mutation receipt。源删除、expiry、block 或资格变化可让事件自然消失，不需要写第二份事件账本。

#### 隐私、权益、SEO、响应式与证据

- event key 是 `private-activity-v1`、event kind、权威 source identity 与 transition time 派生的 43 字符 HMAC。服务端只在当前 viewer 的合法 30 日投影中反解提交值；foreign、stale、expired、blocked、malformed 或 no-longer-eligible key 统一失败且不能创建 receipt。
- `GET /api/v1/activity` 与 `POST /api/v1/activity/read` 都使用 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`。POST 要求完整同源、严格 JSON、1,024-byte 硬上限和 UUID payload-bound request；错误不区分 foreign event 是否真实存在。
- loading、prerequisite、empty、error、unread/read、Refresh、Mark all read 和逐项 Open 均有显式 UI；320px 文本与 action 可换行且不产生 document/internal 横向滚动，交互目标至少 44px，不自动打开 dialog、抢焦点或播放声音。
- 查看、刷新、计数、标记、打开、重试、导出和合并全部不改变 Growth、概率、12 步保底、Archive Key、Pack access、Bounty、Sticker、Trophy、Ranking、Gallery、Friend、Challenge、League、Party 或分享。Unread 数量、阅读速度、打开率、邀请量和通知量永不作为权益输入。
- 这是站内私密 Inbox，不是完整通知平台：首版不包含 email/SMS、OS/browser push、service worker、WebSocket/SSE、后台 polling、通知偏好、消息、评论、reaction、公开 feed、view count、marketing 或 analytics。
- `202607190008_private_activity.sql`、Memory/Supabase adapter、service、两个 Route Handler、Account UI、账户生命周期与 Privacy/Terms 已实现。最终证据为 Private Activity/Account 专项 9/9、跨社交面 82/82、全量 531/531、typecheck、production build（37 个静态页面）与 diff 通过。1440×1000/390×844 真实生产浏览器覆盖全新无档案前置、空态、真实 Friend 未读、Refresh、逐项先读后打开、Mark all、断连错误保留与恢复；根节点/Activity 内部无横向溢出，操作高 44px，正常流程 console warning/error 为 0。production HTTP/SEO 证明匿名 Activity GET 不创建 session、私密头完整、Account noindex、私密路由不进 sitemap，首页 SEO 与正文入口未改变。真实 Supabase 编译/RLS/RPC、read/merge 竞态、跨实例、生产 secret、staging smoke 与部署继续作为独立发布门禁。

### 13.22 Practice Attempt Timeline：结果页内的完整私密学习历史

#### 完整用户体验流程

1. 用户完成任意 Practice Draw 后先看到既有比较、分数、Grade、评分分项与后续 CTA；同一 Result View 下方同步出现私密学习时间线，不跳转新页面，也不影响 Daily、Gallery、Stats 或公开分享的内容结构。
2. 首屏按服务器 `createdAt + resultId` 倒序显示 8 条。每行先呈现 UTC 时间、国家、`Replay ready`/静态状态、分数、Grade 与当前结果文本；`Load more attempts · n/total` 使用同一快照继续，不因同时产生的新结果而重复或跳项。
3. `Flag` 下拉只列当前 owner 历史中存在的旗帜。切换筛选重新建立对应快照，空态、加载态和失败重试均保留明确反馈；筛选、翻页和刷新都不写结果或权益。
4. 用户明确展开一行后，客户端才读取该 owner 的完整旧结果，显示保存作品、保存来源仍可解析时的精确参考、版本化评分分项，以及 `Open comparison` / `Practice this flag`。列表本身不预载 PNG/base64 或原始 Replay 时间线。
5. `Open comparison` 在原 Result View 内恢复那次保存结果，并继续提供它已有的 Replay、Share 与 Challenge；页面提示复看没有改变分数或奖励。它不会重算历史分数，也不会把旧结果复制成新结果。
6. `Practice this flag` 获取同一国家的新未评分 Practice puzzle 并回到 Drawing；只有用户随后明确 Reveal 才生成下一条尝试。普通 `Draw another flag` 继续使用现有随机下一题逻辑。
7. 匿名用户看到当前设备规范会话的全部 Practice 尝试；连接恢复档案后按 canonical owner 读取合并后的跨设备并集。删除数据继续删除底层 results，时间线没有第二套待同步或待删除事实。

#### 隐私、权益、SEO、响应式与证据

- `GET /api/v1/practice/attempts` 与 detail route 都是 private/no-store、Cookie Vary、no-referrer；游标签名绑定 owner、country、page size、snapshot 与最后 tuple。foreign、篡改、格式错误、过期来源或无法解析的冻结模型 fail closed，不泄露记录是否属于他人。
- 阅读、筛选、翻页、展开、复看、Replay、Share/Challenge 入口显示和同旗入口都不增加 Growth step、概率、保底、Archive Key、Pack access、Bounty、Sticker、Trophy、Ranking consent 或公开可见性。只有新的、合法提交的 Practice 结果继续沿用既有有效游玩规则。
- 1280×720 真浏览器完成 9 次结果、8/9→9/9、Latvia 筛选、详情展开、旧比较复看与同旗再练。390×844 初验发现 compact timeline 内部 4px 溢出，修复后 document/timeline 为 375/375 与 346/346；Select、Open comparison、Practice this flag 均为 44px，保存作品/参考单列，正常流程 console warning/error 为 0。
- 专项 8/8、兼容回归 64/64、全量 539/539、typecheck 与 37 静态页 production build 通过。新 API 不进入 sitemap、不新增公开页面；首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 和正文布局保持不变。真实 `202607190009`、索引/RPC/ACL、并发 keyset、merge/delete、长历史 P95、生产 secret、staging smoke 与部署仍是发布门禁。

### 13.23 Grade Flagpole Result：首次揭晓动效与历史 Grade 冻结

#### 完整用户体验流程

1. 用户点击 `Reveal & compare` 后，服务器完成既有绘图评分，并在同一个 result 写入该次 `grade_label` 与 `grade_config_version`。浏览器不能提交、选择或修改 Grade。
2. 只有新接受且非去重的 result 进入 `fresh` 状态：可见分数从 0 平滑计到服务器最终值，Grade 旗从旗杆底部升到保存位置；分数、Grade 与版本文字始终可读，不等待动画完成才能操作结果页。
3. 90 分以上只使用略长、轻微回弹的旗帜落定。没有彩带、音效、震动、全屏 Modal、倒计时或操作锁；85 Sticker 与 95 S Tier 仍由既有服务端规则决定，动画本身不授予任何权益。
4. 刷新页面、恢复完成的 Daily、打开 Archive/Pack/Bounty 保存结果或从 Practice Timeline 复看旧结果时，状态为 `restored`，立即显示最终分数、保存 Grade 与 `Saved grade`，不重播计分或升旗。
5. 系统启用减少动态效果时，首次结果也立即显示终态。辅助技术只收到一次 `Visual match n percent, Grade X` 最终句子；逐帧数字和装饰旗杆不进入 accessibility tree。
6. Grade Badge、fresh/restored Status、版本来源与后续 CTA 均在原 Result View 内，不新增页面、路由或分享入口。Share、Gallery、Stats、Challenge 与 Practice Timeline 改为读取保存 Grade，不用当前表重写历史。

#### 持久化、权益、SEO、响应式与证据

- `grade-table-v1` 是服务端注册表；F–S+ bands 全部在服务器定义。`202607190010_grade_result_presentation.sql` 回填现有 results、约束合法 label/version、为旧 Challenge/Bounty RPC 补齐 Grade，并拒绝 v1 不匹配或后续 Grade 修改。
- 新 Grade snapshot RPC 最多读取 24 个 canonical-owner result，浏览器角色无权限。Grade 增量不新增 cookie、公开 token、localStorage、analytics、public route 或第二份奖励账本；账户合并、导出和删除仍跟随 results。
- 1280×720 首次截图发现大号分数与旗杆状态重叠，修复后真实浏览器确认分数/旗杆矩形不相交、score card 288/288、document 零横向溢出、主 CTA 44–46px；fresh 即时读到 16% 并最终到 29%，刷新后 29% 保持静态，browser logs 为空。
- 响应式 CSS 在 720px 以下进一步缩为 96px 旗杆列和 3.4–4rem 分数字号，并由源码合同测试锁定；390px 真浏览器仍是本增量最后一个本地发布门禁，未通过前不声称完整移动验收。
- 首页仍为既有 title、description、`index, follow`、canonical `https://vexle.net`、唯一 H1、一个 JSON-LD 与 `/seo/favicon.svg`；没有 Grade/flagpole 路由进入 sitemap。真实 Supabase migration/trigger/ACL/旧 RPC/并发与部署仍待完成。

### 13.24 Community, Changelog, and Support：可信更新与联系闭环

#### 完整用户体验流程

1. 新访客或尚未读过最新 release 的回访用户在首页 topbar 后看到轻量 `What's new` 提示。提示只说明最新版本、标题和摘要，用户可打开精确 release anchor 或 Dismiss；它不遮挡 Daily workspace，也不自动跳转或开启 Modal。
2. Dismiss 只在本机记录最新公共版本字符串。当前 release 已读时刷新保持隐藏；发布新版本后版本不等，提示可再次出现。Storage 不可用时页面仍可玩，失败不会创建 server session 或阻塞首页。
3. `/changelog/` 按最新到最旧展示每个版本、发布日期、概要，以及 New / Rule / Fixed 分类。规则项明确说明评分、Grade、Growth、分享或隐私边界；历史结果仍由保存版本解释，Changelog 本身不修改任何游戏事实。
4. `/contact/` 先让用户选择 Account/data、Growth/access correction、Bug、Flag correction 或 Feature feedback，并提示应提供的 UTC 日期、模式、重现步骤或权威旗帜来源。页面明确禁止发送 recovery code、私密 invite URL、完整账户导出或其他秘密。
5. 用户可明确点击生成一个 `VXL-*` 本地 reference 并复制；该字符串不含账户、session、result 或作品，也不由 Vexle 保存。正式支持邮箱未配置时只显示“正在验证”，不会生成假 `mailto:`。
6. Discord、YouTube、TikTok、Instagram 与 X 仅在运营配置合法 HTTPS 官方链接后出现；未配置时 Contact 说明只有本站发布的链接才可信。所有外链新窗口打开且不发送 referrer，不附加当前页面、结果、画作或 capability。

#### 权益、隐私、SEO、响应式与证据

- Changelog、Contact、notice、reference、Footer 与社区外链全部是只读信任面，不调用 result、Growth、概率、保底、Archive、Pack、Sticker、Trophy、Ranking、Profile 或账户 mutation，也不引入商业化、推荐码、newsletter、view count 或 analytics event。
- `/changelog/` 与 `/contact/` 各有唯一 title、description、canonical、H1、breadcrumb JSON-LD，并进入 sitemap；首页只增加一次性可见提示，原 title、description、index/follow、canonical、唯一 H1、JSON-LD 与 favicon 保持不变。
- 专项 6/6、Event/Community 聚焦 12/12、全量 550/550、typecheck、39 静态页 production build 与 diff 通过。1280×720 真浏览器确认两页 document/main 为 1265/1265 与 1232/1232、reference/input/actions 44px，notice 操作 44px，Dismiss 后刷新继续隐藏；日志只有开发 info/log，无 warning/error。
- 当前浏览器控制面无法切换到 390px，故真实移动视口仍是发布门禁；正式邮箱/社媒也待运营提供并验证。该增量无新 migration，但 production HTTP/390px smoke 与显式部署仍未完成。

### 13.25 Content Release Registry：六域内容审阅与发布锁

#### 完整运营体验流程

1. Content editor 在仓库中修改 Daily、Event、Pack、Bounty、Flag 或 Grade 的现有权威文件；一次 release 可以包含一个或多个域，但发布摘要永远覆盖六域的完整组合，避免只审 Event 却漏掉其 Pack/Flag 引用。
2. editor 运行 `npm run content:validate`。命令先执行 Flag 授权/模型、Daily 顺序、Pack copy/版本/引用、Event 时间窗、Bounty pool 与 Grade band 校验，再生成稳定 canonical JSON 和 SHA-256。任何非法引用或未记录漂移立即非零退出。
3. editor 创建 Draft audit，使用有界运营标签记录 preparer 与 canonical UTC；同一 preparer 提交 Review 后不能批准自己。reviewer 对照 exact digest 检查可见 copy、版本、UTC 窗口、阈值和 flags，再以不同 actor 推进 Approved。
4. release operator 只能发布 Approved digest。Published record 与四步 audit 均冻结；后续内容变更必须创建新 release。拒绝后同样不可重开，需另建 Draft。
5. 需要回滚时，operator 不修改旧记录，而是创建一个引用更早 Published release 的新 Draft；registry 还会验证前驱已经发布、位于历史之前且 digest 相同，再重新走 Review/Approved/Published。
6. 运营人员可直接打开 `/ops/content/` 查看 release ID、完整摘要、六域版本/计数与审批轨迹。当前页面刻意只读，没有 Edit、Approve、Publish、Rollback、表单、账号登录或写接口；正式 OAuth 和权限模型接入前，审批仍通过 repository review 完成。

#### 权益、隐私、SEO、响应式与证据

- 构建 snapshot、校验、审批 pure functions、浏览审计页和 rollback planning 都不导入 player service，不读写 result、Growth、概率、保底、Pack entitlement、Archive Key、Sticker、Trophy、Ranking、Profile、Account 或数据库，也不引入商业化或分享奖励。
- `/ops/content/` 设置 `noindex, nofollow, nocache`，显式移除 inherited canonical，不进 sitemap，并由 `analyticsPagePath()` 拒绝 `/ops` 与 `/ops/*`；页面没有 session/cookie、本地存储、secret、capability、player identifier 或 mutation control。
- 当前 release 覆盖 Daily 16、Event 3、Pack 12、Bounty eligible 89、Flag model 89、Grade band 8，锁定 `sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184`。聚焦 Content Release/Analytics 9/9、最终全量 557/557、CLI gate、typecheck 与 40 静态页 production build 通过。
- 1280×720 浏览器为 document/main 1265/1232 且零横向溢出；390×844 为 document/main 375/388，main 后代无越界。两视口均为唯一 H1、无 canonical/Analytics/写控件、正确 robots，console warning/error 为 0。首页、公开 SEO copy 与原 39 个静态页面未改变。
- Increment 55 本身只是 Git-backed 发布控制底座；Increment 62 已在独立私有工作台补齐运营者认证、角色与数据库 draft/review/approval，Increment 63 又补齐私有素材上传、安全 preview 与独立 visual/licence review，Increment 64/65 再完成 signed activation、Worker cache/smoke 与 production rollback 的本地编排，Increment 66 已补齐素材注册。真实跨实例 cache/provider、Supabase smoke 与部署仍待验证。

### 13.26 OAuth Account Linking：可选私密登录与显式合并

#### 完整用户体验流程

1. 未配置的 Google/Apple provider 完全不显示，直接访问启动接口也不会创建 session；配置开启时，Account 才显示对应 `Continue with …` 入口。
2. 用户离站前仍处于匿名或恢复档案会话。服务器生成十分钟有效的 `state`、PKCE verifier/challenge 和严格回调地址；provider 返回后只验证所选 provider 的稳定 subject，邮箱、姓名、头像、联系人与 access/refresh token 均丢弃。
3. 回到 `/account/?oauth=review` 后，原生 Dialog 明确区分新建恢复档案、给现有档案加登录方式、已绑定、需要合并或冲突。任何数据移动前先显示来源/目标/合并后统计、冲突数与 destination-authoritative 规则。
4. 用户明确确认后才写入 provider 的 HMAC subject digest。首次连接会显示一次独立恢复码；返回玩家先重新生成并校验合并预览，再以既有 `account-merge-v2` 原子合并。两个已连接档案或同 provider 的不同身份不会被静默替换。
5. Account 只显示 `Google connected` / `Apple connected`，不显示 provider 资料。`Sign out this browser` 尽可能撤销当前非主链接并清除 Account、attempt 与 review cookie；恢复码仍是独立后备。导出只包含 provider 标签，删除档案级联清除 digest。

#### 权益、隐私、SEO、响应式与证据

- 绑定、回调、review、确认、退出、合并和恢复码展示都不调用 Growth、概率、保底、Archive Key、Pack entitlement、Sticker 或 Trophy 写路径；OAuth 不构成奖励、商业化或分享激励。
- `state` 同时绑定匿名 session、provider、attempt、PKCE 与安全 origin；token exchange 有八秒超时和 64KB 响应上限。mutation 要求完整同源并限制 JSON 字节；OAuth API 均为 `private, no-store`、`Vary: Cookie`、`no-referrer`。
- `/account/` 继续唯一 H1、`noindex, nofollow`、无 canonical、无 Analytics 且不进 sitemap。首页 title、description、canonical、robots、H1、JSON-LD、favicon 与正文布局保持原基线。
- OAuth/Account 聚焦 21/21、最终全量 566/566、typecheck、40 静态页 production build 与 API 集成通过。1280×720 与 390×844 真浏览器完成首次 Google 连接、退出后 Google 合并与 Apple 追加；移动合并 Table 只在内部滚动，document 无横向溢出，确认按钮 44px。过程中发现并修复 Public Profile 输入区的移动内溢出。
- 本地 provider 通过受控假 OAuth 服务验证完整跳转，不等于 Google/Apple 生产批准。真实 Supabase migration 编译/回滚、RLS/RPC ACL、双连接 identity/merge 竞态、生产 secret、正式 redirect allowlist、provider 控制台、staging smoke 与部署仍是发布门禁。

## 14. 最终建议

当前网站不需要复制竞品的整套视觉语言。Packs、Archive、恢复档案、World Map、私密 Gallery、Recall 0–450 Stats、逐轮/逐旗/逐 Pack/历史 run 私密分析、独立 Recall Ranking、Classic Build 的四范围统计、严格私密历史与聚合分享，以及 Party Draw/Recall/Spy/Flag Pools/Recap 都已经按独立增量落地；Friend/League 的已知对象滥用边界已由 Social Safety 补齐，Friend/Challenge/Rematch/League 的关键变化又由有界 Private Activity Inbox 汇总，Practice 结果也已补齐完整私密尝试时间线。Activity 与 Practice Timeline 均完成本地浏览器及 HTTP/SEO 验收，仍需真实 Supabase、多实例和部署门禁。最值得持续采用的是竞品的状态组织方式：

> 作答时只显示作答；提交后只显示结果；结果页必须给出明确的下一步。

区域调色板已经作为 Recall 与 Classic Build 的共享引擎接入，已领取 Growth Pack 也已提供可玩的 Draw、Recall 与 Build 内容；Archive Key 已可消费历史 Daily。Draw、Recall、Build 三套 Stats 使用判别式 family 隔离量纲，Build 以保存模型/Pack 版本严格重算历史；Recall 排行以单独 consent 公开。账户合并、导出和删除覆盖新统计来源，旧 owner 不保留读取权。结构引擎现已达到冻结的 `flag-template-set-v1` 19 个模板/89 面完整游戏模型旗帜；当前 5 个 Open Pack 中，`World Symbols` 覆盖 Increment 21 的 12 面，`Bands & Stars` 覆盖 Increment 22 的 8 面，`Curves & Constellations` 覆盖 Increment 24 的 8 面，第五个 `Heraldry & Shapes` 以固定顺序 `pt/hr/np` 覆盖 Increment 25。`flag-scene-v2` path 引擎已覆盖 `M/L/H/V/C/Q/A/Z`、evenodd、stroke 与 stencil；Portugal 读取经审核的官方 manifest path，Croatia 读取官方构造派生 scene，Nepal Schedule 1 `validMask` 已贯通显示、Canvas 指针、Fill/形状、评分、Replay、PNG/视频与分享；同色/重复区仍以临时兼容映射适配 19 模板，不改变历史候选语义。Sticker、Trophy、Archive 与成长访问现在可合并到规范恢复档案。World Map 与私密 Gallery 继续读取同一个规范账户副本；Gallery 的隐藏/恢复和 ZIP 只是私密整理与导出，不改变底层游玩事实。Increment 34 的异步同旗 Draw Challenge 复用同一 Draw/评分来源，并通过 `mode="challenge"` 和参与者投影与普通统计/公开资产隔离；Increment 35 让 Replay 复用同一创建器且不扩张任何 token、API 或权益边界；Increment 36 再以同 frozen provenance、同两位 canonical participant、create-only creator entry 与 explicit-accept opponent entry 补齐线性 Rematch，并已完成本地验收。下一阶段必须先完成 `004`–`010` 的 staging、权限、并发、容量与生产门禁，再只在 Mexico 完成 SEGOB 授权、权威资产和黄金回归后将其加入公开目录；授权前继续 fail closed。产品保持零商业化；分享、邀请、查看统计/排行、Gallery 操作和公开状态切换由用户主动触发，且不产生任何权益，只有每份合法独立 Challenge entry 可按现有 capped Practice-family 规则请求至多一步。

Increment 31 在这个信息架构上补齐了私密、可编辑、跨周保留的活跃天数目标，但没有把 Stats 变成任务中心：目标进度仍来自实际游玩事实，既不进入分享，也不触发权益。当前发布候选必须把 Increment 30 的 `004/005` 门禁与 Increment 31 的 `006`、v2 账户生命周期和三 family 响应式浏览器门禁一起完成；通过前继续保持本地未部署状态。

Increment 32 又补齐了 Gallery 的私密整理与一次性导出，但没有把 Gallery 变成公开 Profile 或批量传播面：分享仍是逐项主动行为，ZIP 仍是 owner-only 下载。发布候选必须把 `007` 的 revision、权限、字节/内存、账户生命周期和 Visible/Hidden 响应式浏览器门禁纳入同一验证链；通过前继续保持本地未部署状态。

Increment 33 把“结果页必须给出明确下一步”落实到 Daily Draw → Daily Recall：服务器状态决定 Continue、Resume 或无动作，页面只完成导航与焦点交接，不代替用户开始计时玩法，也不创造奖励。该交接保持私密、纯读、零权益；本增量的本地浏览器与 SEO 门禁已通过，仍须与现有真实 staging、账户/权限、Gallery ZIP 容量及整体发布门禁一起通过后才能发布。

Increment 34 把同一原则扩展到私密异步 Challenge：结果页只负责明确创建邀请，邀请页只在明确接受后进入同一套 Draw，双方完成后才进入参与者 Compare。当前 Daily 始终保留唯一 attempt 与无剧透，独立结果使用隔离的 `mode="challenge"`；创建、接受、绑定和分享不兑换权益。Increment 35 又把 Replay 观看过程接回同一个创建器，补齐时间线、完成卡、静态 fallback 与通用视频 outro，同时保持零自动创建、零嵌套 Modal、零 token 出口和零权益副作用。两项均完成本地验收但尚未部署，不能视为已发布。

Increment 36 从 participant Compare 继续同一原则：只有原两位参与者明确创建/接受，双方各画一份 fresh Challenge entry，完成后再比较；每个父局只有一个 child，下一轮只能从当前 child 继续，过期替代也只由明确 create 触发。Increment 37 再把整条私密链整理为参与者可见的 Round/Attempt history，并为未完成局加入明确、幂等且不回滚权益的取消。两者都没有把 Challenge 变成好友图谱、通知、Party 或公开 recap，也没有增加商业奖励。当前状态为本地验收通过、尚未部署；仍需以 `004`–`010` 真实 staging 和生产审批为发布依据。

Increment 38 把 Phase 3 的 Event 入口接入同一状态组织原则：公开页面只负责发现、倒计时和历史，服务器 UTC 与 Pack access resolver 才决定是否可玩；Event 只做 `[startsAt, endsAt)` 的全局临时 overlay，不创建个人 grant，也不引入商业化。Increment 39 已进一步把 Daily Bounties 作为独立账户域在本地落地：当前 Daily 只负责解锁，三个目标各由独立服务器评分结果显式 claim，第三张票后再显式选择 UTC-reset 临时 Pack；返回、刷新、分享、邀请和 Event 浏览都不能生成权益。两项均完成本地自动化、生产构建浏览器、HTTP 与 SEO 验收但尚未部署，仍以 `004`–`011` 真实 staging、并发、账户生命周期、多实例 UTC 与生产审批作为发布依据。

Increment 40 把分散在结果页、Packs 与 Bounties 中的成长事实汇总为私密 `/growth/`，但不新增奖励来源、概率规则或第二份账本。当前实现、自动化、build、HTTP/SEO 与修复后的 1280×900/390×844 真实浏览器复检已通过；真实 staging 和部署仍待完成。产品继续以有效游玩换取机会和权益，页面浏览、分享、邀请与任何商业行为都不能兑换奖励或提高概率。

Increment 41 再把“邀请朋友一起玩”从结果级一次性 Challenge link 与商业/推荐逻辑中拆开：恢复档案拥有可轮换个人链接，接收方明确接受后只建立私密连接，Account 才显示共同完成的 Challenge/day 聚合。它不自动创建 Challenge，不提供好友搜索、通知、League 或 Party，也不把邀请人数变成奖励。当前本地实现、专项/全量自动化、typecheck、production build、API/SEO/CSS 合同与双会话桌面/390px 真实浏览器已通过；Supabase staging 与部署仍待完成。

Increment 42 再把小组竞争限制为 Private League：恢复档案与审核昵称是创建/加入前置，邀请只建立 League membership，Owner 管理与 Today/7 Days 排行都读取服务器权威状态。有限成员资料不等于站点级公开 Profile，League 活跃度不兑换奖励；退出/移除/关闭通过有界快照保留历史而不改写玩家结果。当前本地实现、440/440 自动化、typecheck、production build 与 approval/open 桌面/390px 真实浏览器已通过，Supabase staging 与部署仍待完成。

Increment 51 将这些分散的异步社交状态收束为 Account 内的 Private Activity Inbox，但不复制 Friend/Challenge/League 数据，也不建立通知奖励循环。事件只从现有权威 transition 派生，read receipt 只保存最小 fingerprint/readAt；本地自动化、production build、HTTP/SEO 与 1440×1000/390×844 浏览器现已封板，真实 `202607190008`、跨实例和部署仍待完成。完整通知体系后续仍需单独处理 email/push/realtime、通知偏好与运营消息，不能把站内 Inbox 误写成这些能力已上线。

### 13.27 Long-Term Stats Trends：十二月练习走势与公平同比

#### 完整用户体验流程

1. 用户进入私有 `/stats/`，先选择 Draw、Recall 或 Build，再选择该 family 已有的 All/Daily/Practice/Packs/Archive 合法 scope；长期面板始终跟随当前 family/scope，不提供跨量纲混合总分。
2. Performance windows 后出现 `Long view / twelve UTC months`。首行显示最近 90 日的主指标、与此前等长 90 日的差值、12 个月中有活动的月份数；双方历史不完整时显示 `—` 和具体原因，不用零冒充真实比较。
3. 十二根连续月柱从最早月到当前月排列，安静月份仍保留位置。Draw 柱表示平均 0–100 分，Recall 表示平均 0–450 points，Build 表示 solve rate；屏幕阅读器获得每月完成数、活跃天数、主指标与辅助指标的完整文本。
4. Year-over-year 卡只比较当前月截至服务器当前 UTC 日和去年同月相同可比天数。闰日跨年时缩到去年该月真实存在的日期；只有两侧都有验证活动才显示差值。
5. 明细表固定 12 行，给出 Month、Completed、Active days、family 主指标与辅助指标。移动端摘要改为单列，柱图完整缩放，表格只在自己的容器内横向滚动，不拖宽页面。
6. 该面板没有设置、刷新、复制、下载或分享动作。用户继续使用既有 family/scope 页签、周目标和 Stats Share Center；长期趋势不会进入分享文案或 PNG。

#### 数据、隐私、权益、SEO 与证据

- `long-term-trends-v1` 只消费对应 dashboard 已严格验证的结果/run/attempt。未来日期、非法日期、越界分数/积分/尝试与 Build legacy/damaged 数据被排除；Draw/Recall/Build 分别保持 0–100、0–450 和 solve-rate/attempts 量纲。
- 这是无持久聚合表的纯可重建投影；打开、切换、阅读、滚动都不改变 Growth、概率、保底、Archive Key、Pack、Sticker、Trophy、Goal、Ranking、Profile、分享或任何访问权益。
- Stats 响应为 `private, no-store`、`Vary: Cookie`、`no-referrer`；页面继续 `noindex, nofollow`。首页没有新增 section、link、H1 或 metadata 变化。
- 本地聚焦 29/29、API 6/6、全量 575/575、typecheck、content gate、40 静态页 production build 与 diff 通过。1280×720 和真实 390px iframe viewport 覆盖 Draw/Recall/Build；初验发现并修复 daisyUI 隐式 column flow，复验为 summary 单列、document 375/375、table 344/650 内滚、无 warning/error。首页 SEO、JSON-LD 与 favicon 保持基线。
- 本增量未新增 migration，也未部署。真实 Supabase 长历史、账户 merge/delete 重建、查询计划、API payload/P95、闰年/月底生产时钟及 production smoke 仍是发布门禁；物化/缓存只能作为后续可重建优化，不能成为第二事实源。

### 13.28 Archive Discovery Explorer：从固定近 30 天到可查全历史

#### 完整用户体验流程

1. 用户进入私有 `/archive/`，先看到 Archive Key 余额、下一枚 Key 的有效游玩进度，以及三条不泄露国家答案的精选日期。没有 Key 时操作明确显示 `Need a Key`，浏览本身不生成 Key。
2. 查询卡允许输入精确 `YYYY-MM-DD`，或输入本会话已经解锁过的国家；锁定日期的国家不会命中。月份选择覆盖从当前月到 `2020-01`，状态可选全部、open/completed 或 locked。
3. `Apply` 建立新的第一页快照；`Reset` 清除草稿与活动查询，但不修改 URL、历史记录或浏览器存储。空结果以 Alert 解释并允许立即重置。
4. 默认列表按昨日向前降序，每页 30 条。接近末尾时自动加载下一页，同时保留可见的 `Load older dates`；追加页去重，旧请求被 AbortController 取消。unlock 或 result 改变来源修订时，旧游标不会继续混合数据，而是重新从第一页加载。
5. locked 行只显示日期和一枚 Key 成本；unlocked 显示 country 并进入 Play；completed 进入 Review。精选卡与普通列表复用同一 unlock dialog 和同一权威状态。

#### 隐私、权益、响应式与证据

- 查询只保存在当前 React 内存；API、游标、HTML 和搜索源不泄露锁定 country/flag。游标按 session HMAC 签名、绑定 query/page-size/source revision、30 分钟过期；全部 Archive 响应 private/no-store、Cookie Vary、no-referrer、noindex。
- 浏览、筛选、搜索、续载、精选和 Dialog 打开/关闭均为零权益动作；只有既有明确 unlock mutation 消费一枚由有效游玩获得的 Key。没有广告、付费、订阅、邀请或分享换权益。
- 1280×720 下精选为三列、查询为搜索 + 月份 + 状态三列，首屏 30 条；真实流程验证日期搜索、锁定国家 0 结果、June 2026 精确 30 条和 30→90 自动续载。390×844 下精选与查询严格单列，输入/select/按钮/列表动作均为 44px，document/main 零横向溢出，日期搜索仍可提交。
- Archive 聚焦 23/23、API 6/6、全量 582/582、typecheck、content gate、40 静态页 production build 与 diff 通过；两个视口 console warning/error 为 0。首页 SEO metadata、canonical、robots、唯一 H1、JSON-LD、favicon 与正文布局未改变。
- Historical Recall / Build 已分别由 Increment 59/60 完成本地实现；生产汇总表、认证运营 CMS 编辑精选日期和公开 Archive 发现仍不在当前范围。真实 Supabase 大历史、午夜 revision、合并/删除并发、容量/P95 与部署继续作为发布门禁。

### 13.29 Historical Archive Recall：一次解锁后的三轮记忆训练

#### 完整用户体验流程

1. 用户在 Archive 明确解锁某个历史日期后，日期行与详情页显示 `Start Recall`；已有未完成 run 显示
   `Resume Recall`，完成后显示 `Review Recall`。锁定行没有 Recall 链接，直达显示通用未授权错误。
2. 进入 `/archive/[dateKey]/recall/` 时页面只读取状态，不自动创建 run 或开始计时。用户明确 Start 后，
   服务器创建该 owner/date 唯一 run，固定复用该历史 Daily 的三轮确定性旗帜和冻结模型来源。
3. 每轮沿用 prepare → 一次性 flash → 结构选择 → 编号区域调色 → submit → 单轮 compare。刷新恢复现有
   阶段，不重放已经结束的 flash，不从本地状态授权其他 owner 的 run。
4. 三轮完成后展示 `/450` 总分、Rank 与逐轮比较，并提供 Archive Recall Stats/deep analysis、Recall
   Share Center、返回 Archive 和 Historical Draw。历史题已经结束，签名分享立即揭晓答案。
5. 该 run 只进入 Recall All/Archive Stats 与私密 analysis，不进入 Daily Recall Ranking、Streak 或
   当日剧透窗。一个 unlock 永久覆盖 Draw/Recall/Build，Recall 不再消费 Key。

#### 隐私、权益、账户与证据

- 所有 mutation 重验 canonical owner、永久 unlock、历史日期、`mode="archive"`、确定性 puzzle 和冻结来源。
  当前/未来/锁定日期与错误 Pack/mode 组合 fail closed；账户合并保留 destination 同日期 run。
- Recall 完成、复看、Stats、analysis 与分享都不增加 Growth，不改变 Pack、Sticker、Trophy、Key、概率、
  保底或当前排行。账户导出/删除覆盖 run/round，公开分享不含 owner/session/run 或内部颜色存储。
- 页面是 private/no-store、no-referrer、noindex/nofollow、无 canonical/sitemap/analytics。390×844 和
  1280×900 均无 document 横向溢出，启动/锁定操作 ≥44px，console warning/error 为 0。
- Increment 59 本地自动化、typecheck、content gate、40 静态页 production build 与 SEO 基线已通过；
  `202607190012_archive_recall.sql` 真实编译/回滚、RLS/RPC ACL、并发/P95 与部署仍未完成。

### 13.30 Historical Archive Classic Build：零成长的历史结构复习

#### 完整用户体验流程

1. 同一已解锁日期在 Draw 与 Recall 旁显示第三个 Build 动作：没有 run 时为 `Start Build`，有进行中 run
   为 `Resume Build`，完成后为 `Review Build`。移动端三个动作依次全宽堆叠，不产生隐式第四列。
2. 用户进入 `/archive/[dateKey]/build/`，先看到日期、Historical Build 说明与明确的 no rewards Alert。
   GET 只返回授权状态和 saved run 或 `null`；页面不会因 mount、刷新、Back/Forward 或 Stats 导航自动开始。
3. 用户明确点击 `Start Historical Build` 后，服务器创建该 owner/date 唯一 run。结构面板复用 19 个选项；
   选定后，编号 SVG 区域与调色板允许逐区上色，提交由服务器保存并返回不泄露答案的相对反馈。
4. 用户最多提交六次；100% 时提前完成，否则第六次结束。每次反馈和选择刷新后恢复，幂等 retry 不创建
   新 attempt。终态显示本人构建与正确答案比较，并以 `Historical result saved — no Growth` 取代奖励面板。
5. 结果动作固定提供 `View Archive Build Stats`、`Review Draw`、`Review Recall` 和 `Back to Archive`。
   Archive Stats 页签展示完成数、胜率、平均尝试、30 日/本周、十二月趋势和 `Archive · date` 私密历史；
   移动 Table 只在自身容器内滚动。
6. Archive Build 可以使用现有聚合 Stats copy、1080×1350 PNG 与 system share，但没有单局公开 URL，
   不分享国家答案、历史日期、原始结构/颜色、反馈、精确时间、owner/run ID 或权益状态。

#### 权益、隐私、账户、响应式与证据

- 完成固定写入 `growth_steps_awarded=0`、`growth_reason=archive_no_growth` 与处理时间，绝不调用 Growth
  ledger；Start、attempt、complete、review、Stats、history、copy/download/share 均不改变 Ranking、
  Streak、Bounty、Pack、Sticker、Trophy、Archive Key、概率或保底。Archive scope 不提供周目标写操作。
- 创建/恢复/提交均重验永久 unlock、历史日期、canonical owner、唯一 date run、puzzle identity、空 Pack
  字段和冻结 model version/SHA；destination-authoritative merge 删除同日期 source duplicate，仅迁移唯一日期。
- HTML 是 cookie-invariant client shell：private/no-store、no-referrer、noindex/nofollow、无 canonical、
  sitemap 或 analytics，并保留 Next 16 RSC/router `Vary` 且不含 Cookie。hydration 后私密 JSON 才使用
  `Vary: Cookie`；锁定投影不返回 country/flag/run/provenance。
- 1280×900 下三动作等宽、Start 46px；390×844 下操作全宽且 ≥44px，页面/主区无横向溢出，Stats
  650px 表只在 344px wrapper 内滚动。完整移动流程覆盖有效游玩得 Key → unlock → explicit Start →
  perfect Build → no-reward result → Archive Stats；console warning/error 为 0。
- Increment 60 的本地自动化、typecheck、content gate、40 静态页 production build、HTTP/SEO 与 diff
  通过，首页 metadata、唯一 H1、JSON-LD、favicon 与 section 顺序未改变。本增量未部署；
  `202607190013_archive_build.sql` staging 编译/回滚、RLS/RPC ACL、多连接竞态、长历史 P95、production
  OAuth merge 与最终部署审批仍是硬门禁。

### 13.31 Content Release Draft & Deployment Provenance：从内容差异到可验证构建

#### Repository 用户体验流程

1. 内容编辑者修改 Daily、Event、Pack、Bounty、Flag 或 Grade 任一权威 registry 后先运行
   `npm run content:validate`。若 snapshot 已漂移而 release lock 未更新，命令立即失败并指出内容安全摘要，
   不尝试自动批准或发布。
2. 编辑者显式运行 `npm run content:draft -- --id <release-id> --actor <actor> --created-at <UTC>`。
   只有存在 intentional drift 时才向 stdout 输出 `content-release-draft-artifact-v1`，包含 base Published、
   新 digest、完整 Draft lifecycle 与六域摘要；干净 snapshot、重复 ID 和倒退时间都拒绝，命令不写仓库。
3. Reviewer 在 repository review 中核对六域 diff。若涉及本地 Flag path asset，还必须核对 asset/revision、
   normalized SHA、权威 source/publisher/retrieval/source SHA、license SPDX 或证据 URL、notice、reviewer/date；
   manifest 与 local object 不是严格一一对应时无法形成合法 snapshot。
4. 独立 reviewer 完成 Review/Approve，operator 以 append-only Published record 更新 lock；旧 Published 继续
   保留，rollback 仍通过引用历史版本的新 Draft 完成，不允许改写旧记录。
5. CI build signer 先验证 current lock，再以 CI-only Ed25519 私钥创建 envelope。payload 固定包含 release、
   content digest、snapshot schema、environment、source revision、build ID、key ID 与 build UTC；私钥不进入
   artifact、日志或页面。
6. preview、staging 或 production verifier 使用独立配置的公钥和预期 environment/revision/build/key 校验。
   所有值、签名及当前 release/content 必须精确一致；staging envelope 不能用于 production。验证通过只是
   deployment gate，不会自动执行部署。
7. `/ops/content/` 供无生产管理员会话的 reviewer 查看只读 release、六域摘要、Portugal source/license
   evidence、命令和 audit timeline。页面没有编辑、Approve、Publish 或 Rollback 按钮，也不展示签名 envelope。

#### 安全、响应式与证据

- Ops HTML 对 Cookie 完全不变，不创建 session 或 Set-Cookie；HTTP 为 `public, no-store`、no-referrer 与
  X-Robots noindex/nofollow/noarchive/nosnippet。页面无 canonical、sitemap、Analytics、form/input/button、
  player、result、Growth、entitlement、account、environment secret 或 private key。
- 1280×900 下 Draft、Asset evidence、Signed deployment 为三列；390×844 下严格单列。修复 Timeline
  隐式宽度后，两个视口 document/main 与所有主区后代均无横向溢出，唯一 H1，console warning/error 为 0。
- 首页复检继续是 `Vexle – Daily Flag Drawing Game, No Sign Up`、原 description、`https://vexle.net` canonical、
  index/follow、唯一 H1、单个 JSON-LD 与 `/seo/favicon.svg`；正文布局和 sitemap 公共 URL 未因 Ops 变更而改变。
- Content Release 聚焦 16/16（provenance 9/9）、全量 604/604、typecheck、content gate、40 静态页 build、
  HTTP/SEO 与 diff 通过。本增量没有 migration、玩家 mutation、奖励或商业化逻辑，也尚未部署。
- Increment 61 当时仍缺运营认证、角色与数据库 Draft/approval；这些本地能力已由下方 Increment 62 补齐。
  完整 CMS 的 asset upload 已由 Increment 63 补齐，signed schedule/cache evidence/production rollback 本地编排已由 Increment 64/65 补齐，素材注册已由 Increment 66 补齐；仍须真实 provider/cache 集成；生产 Ed25519 key custody/rotation、CI/CD artifact 传递、Supabase/容量/browser smoke 和显式
  部署审批也仍是外部发布门禁。

### 13.32 Authenticated Content Draft Review Workbench：从仓库 Draft 到数据库双人审阅

#### 运营者完整用户体验流程

1. 平台负责人先在可信终端设置 `VEXLE_CONTENT_OPERATOR_SUBJECT`，运行
   `npm run content:operator:provision -- --provider <google|apple> --actor <label> --roles <roles>`。原始 provider
   subject 不进入参数、stdout 或浏览器；只有 service role 能创建、停用或调整 `editor | reviewer | publisher`。
2. 运营者打开 `/ops/content/manage/`。未登录页面只显示已完整配置的 Google/Apple 入口；provider 不可用时
   fail closed。选择入口后以 Authorization Code + PKCE S256 离站，十分钟 signed attempt 绑定 provider、verifier、
   state 与 callback。回调丢弃 token 和 profile，只为已预配置 active 身份建立八小时 digest-only session。
3. Editor 在仓库按 Increment 61 生成 `content-release-draft-artifact-v1`，把 exact JSON 与对应 40/64 位 Git source
   revision 粘贴到工作台。服务端逐字段校验 current Published base、六域摘要、digest、Draft audit、preparer、唯一
   release ID 与 extra key；任何 stale、冒充或非 canonical 内容都不能入库。
4. 导入成功后记录 revision 1 和 append-only `imported` event。只有保存的 preparer/editor 可以 Submit for review；
   每个动作都带 UUID request ID 与 exact expected revision。同请求同含义可安全重试，请求 ID 换义或过期 revision
   返回明确冲突，避免双击、重试或多窗口覆盖审计。
5. 不同 actor 的 reviewer 在 Card 中检查 source revision、artifact/snapshot digest、六域摘要、preparer、时间和完整
   私密 history。Reviewer 可 Approve，或填写归一化 10–500 字理由 Reject；preparer 即使兼有 reviewer role 也看不到
   自批入口。Rejected 不可重开，需回仓库创建新 Draft。
6. Approved Card 明确说明 publication 是后续独立 gate。Publisher role 可以显示，但当前没有 Publish 按钮、API、
   schedule、deploy 或 rollback 控件；审批不会修改 content registry、Published lock、runtime 内容或玩家数据。
7. 运营者使用 same-origin Sign out 撤销服务端 session 并清 Cookie。被停用或改角色后，下一次读取/写入会重新解析
   active/roles，不会信任旧 Cookie 中的权限。

#### 隐私、SEO、响应式与证据

- 运营身份与玩家匿名 session、Account OAuth、恢复码、Growth、结果、排行、Gallery、Profile、Party、分享和分析完全
  隔离。运营表没有玩家 foreign key；API 不返回 subject/session digest、provider token、service key、私钥或
  deployment envelope，错误也不泄露 unknown/disabled/stale 身份差异。
- `/ops/content/manage/` HTML 是 Cookie-invariant client shell，个性化数据只由 hydration 后 private API 返回；
  response 为 private/no-store、`Vary: Cookie`、no-referrer、X-Robots noindex。页面无 canonical、sitemap、Analytics；
  `/ops/content/` 继续保持 public/no-store 只读报告。
- 1280×900 使用分组 Card/List，390×844 为单列、digest 安全换行、操作控件不少于 44px。signed-out 与真实交互式
  Review/Approve 状态均已复验，无 document/main 横向溢出，console warning/error 为 0，且没有 Publish 控件。
- 本地 workbench 聚焦 7/7、全量 611/611、typecheck、content validation、41 静态页 production build、HTTP/
  Cookie-invariant/SEO 与 diff 门禁通过；首页 title、description、canonical、robots、H1、JSON-LD、favicon 与正文
  布局没有变化。本增量不增加玩家 mutation、奖励、概率、权益或商业化逻辑。
- 本增量尚未部署。真实 provider approval、operator provisioning/revocation ceremony、secret rotation、Supabase
  migration compile/rollback、双连接 RLS/RPC ACL、并发 transition、audit retention、proxy-log redaction、production
  HTTP/browser smoke 和显式部署审批仍是发布门禁；素材上传由 Increment 63、调度/Worker/rollback 由 Increment 64/65、素材注册由
  Increment 66 在本地补齐，真实 key custody 仍由外部部署流程覆盖。

### 13.33 Reviewed Content Asset Intake：私有上传、安全预览与独立证据审核

#### 运营者完整用户体验流程

1. 已认证 Editor 打开 `/ops/content/manage/` 的 `Private asset intake`。页面要求选择不超过 1 MiB 的 PNG 或静态 SVG，
   填写两字母 flag code、内部标题、权威 HTTPS source、publisher、UTC retrieval date、licence name，并至少提供 SPDX
   或 licence evidence URL。浏览器不会把 SVG 注入 DOM；选择文件只用于明确提交。
2. 点击 `Upload to private intake` 后，服务端先重验 active operator/editor，再校验 strict JSON、filename、MIME/扩展名、
   canonical base64 与文件 signature。SVG 中的脚本、样式、DOCTYPE/entity、外部资源、href、event handler 等均在 Sharp
   前拒绝；解码后还要求单帧、16–4096 尺寸和不超过 16M pixels。
3. 服务端保存 source 与重新栅格化的 PNG preview，分别记录 SHA-256；浏览器只收到有鉴权的 preview URL，不获得 raw
   bytes、bucket 或 object key。新 Card 为 Draft，展示文件、MIME/尺寸、来源/许可、source/preview digest、uploader、
   revision 与 append-only audit。
4. 原 uploader/editor 点击 `Submit asset for review`，Card 进入 Review。重复请求以 UUID receipt 幂等恢复，request ID
   换义或 stale revision 返回冲突；上传者兼有 reviewer role 也不能自批。
5. 不同 actor 的 Reviewer 查看服务器 PNG preview 与来源/许可，逐项勾选“视觉匹配官方来源”和“许可/复用约束已检查”。
   两项都确认后 `Approve reviewed asset` 才可用；也可填写 10–500 字具体原因 Reject。approved 后仍可因后续证据问题
   reject，rejected 为终态。
6. Approved Card 明确显示“仅完成审核”。它不会写入 Flag manifest、创建 Content Release Draft、解锁 Mexico、改变
   Published lock、激活 runtime、调用部署或生成公开 URL。Increment 64 的 Publisher 调度只接受当前 repository Published
   release 的 CI-signed build，不会把这个单独 approved asset 直接注册或发布。

#### 隐私、响应式、SEO 与证据

- `/api/v1/ops/content/assets` 与 transition/preview 只接受运营会话；成功和错误均 private/no-store、Cookie Vary、
  no-referrer、X-Robots noindex。preview 固定为 inline `image/png`，带 CSP sandbox、nosniff 和 digest ETag；仓库没有
  raw/download route，未登录读取返回统一 401。
- 1280×720 下 Card 使用 preview/evidence 双列；390×844 下字段、摘要与操作单列。真浏览器实测 document/main/Card
  overflow 均为 0，移动 Card 353px、preview 287px，主要控件最小 44px。完整 upload → submit → reviewer checks → approve
  流程通过，批准后仍无 Publish/原文件下载入口，两个页面 console logs 均为空。
- 首页复检维持 `Vexle – Daily Flag Drawing Game, No Sign Up`、原 description、`https://vexle.net/` canonical、
  `index, follow`、唯一 H1、单个 JSON-LD、`/seo/favicon.svg` 与原正文布局；运营私有页面不进入 sitemap。
- 本地素材专项 7/7、内容运营相关 30/30、全量 618/618、typecheck、content validation、41 页 production build、
  private HTTP/preview header 与 diff 门禁通过。本增量不修改玩家 Account/result/Growth/reward/probability/entitlement、
  Ranking、Gallery、Profile、Party、分享、Analytics、merge/export/delete 或商业化逻辑。
- 当前尚未部署。真实 bucket lifecycle、malware/content scanning、rate limit/orphan cleanup、retention/deletion、secret
  rotation、migration compile/rollback、Storage/RLS/RPC ACL、双连接并发、proxy-log redaction、真实 provider 和 production
  smoke 仍是硬门禁；scheduled activation/rollback 与 Worker 由 Increment 64/65、素材注册由 Increment 66 在本地补齐；真实
  key custody 与 Mexico authorization 仍是外部门禁。

### 13.34 Controlled Content Activation：从签名构建到可审计部署结果

#### Publisher 与 Worker 完整用户体验流程

1. CI 对当前 repository Published release 完成构建，使用 CI-only Ed25519 私钥分别生成 Staging 或 Production provenance。
   Envelope 精确绑定 release/digest/schema、environment、Git revision、build ID、key ID 与 build UTC；运营浏览器从不获得私钥。
2. 已认证 Publisher 打开 `/ops/content/manage/` 的 `Controlled activation`。配置状态只显示 Staging/Production/Rollback/
   Worker 是否可用，不显示 origin、public key、secret 或 provider credential。Publisher 选择环境和本地时间，粘贴完整 envelope，
   可填写 10–500 字 note，然后点击 `Schedule signed deployment`。
3. 服务端重验 active Publisher、actor 与 repository approver 分离、Ed25519 signature、current release、build age 和 schedule window。
   Production 还必须找到七日内同 release/digest/schema/revision/build/key 的 succeeded Staging。通过后只创建 scheduled outbox；
   页面不会声称 runtime 已更新。
4. 独立 deployment worker 使用 Bearer secret 轮询指定环境。到 `activateAt` 后，数据库以 `FOR UPDATE SKIP LOCKED` 原子 claim，
   保存十分钟 lease；lease 到期可用新 claim reclaim，旧 claim 不能再 ack。运营 Cookie 不能替代 Worker 权限。
5. Worker 执行外部 provider deployment、按固定顺序失效七个 cache tags，并对精确环境 origin 做 HTTP smoke。只有 provider ID、
   相同 source revision、单调 deployment/cache/smoke UTC、完整 tags、精确 origin 与 `smokeStatus=passed` 全部成立，plan 才进入
   succeeded；否则以安全 code/summary 进入 failed。只有 production success 原子推进 active production pointer。
6. Publisher 可在 Worker claim 前填写原因取消 scheduled plan。Cancelled/Failed 都不能重开，需要新 plan；历史保留每次
   scheduled/claimed/reclaimed/succeeded/failed/cancelled event。
7. 若新 production 出现问题，Publisher 在 `Schedule a safe rollback` 选择更早 succeeded production target、时间和 10–500 字原因。
   系统锁定当前 active、复验目标 signature，创建带 `rollbackOfPlanId`/`targetPlanId` 的新 production plan；旧 plan/release 不改写，
   rollback 仍必须由 Worker deploy/cache/smoke 后才能更新 active pointer。

#### 隐私、响应式、SEO 与证据

- Browser API 使用运营 HttpOnly Cookie、same-origin、private/no-store、Cookie Vary、no-referrer 与 noindex；Worker API 使用独立
  Authorization Bearer、Authorization Vary 和相同缓存/索引限制。浏览器历史移除 raw signature、claim ID、worker request ID、
  subject/session digest、private/public key、secret 与 provider credential。
- Publisher 桌面采用 schedule/rollback 双 Card 与全宽历史，390px 严格单列；select/input/textarea/button 均采用 daisyUI semantic
  components，操作最小 44px，ID/digest 可换行。状态同时用文字与 Badge，不只依赖颜色；按钮文案是 Schedule/Cancel，不是 Publish。
- `202607190016_content_activation_orchestration.sql` 保存 plan/event/receipt/state、单环境 live unique 与 active pointer；所有表启用
  RLS，anon/authenticated 无表或 RPC 权限。Memory adapter 只用于无外部依赖测试，不是生产数据库证明。
- 2026-07-20 已完成本地封板：Activation 6/6、内容运营 36/36、全量 624/624、typecheck、`content:validate`、diff 和 41 页
  production build 通过；最终产物无临时 QA route。真实浏览器完成取消 scheduled plan 的 UI→API 闭环，1280×720 双 Card 与
  390×844 单列均保持 document root 零横向溢出、控件至少 44px、零 console warning/error。匿名 Browser GET 只返回安全的
  `authenticated:false` 投影，Worker 无 Bearer 的合法请求返回 401，私有缓存/Vary/no-referrer/noindex headers 正确；首页
  title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 未改变。本增量不读取或修改玩家 Account/result/Growth/
  reward/probability/entitlement、Ranking、Gallery、Profile、Party、分享、Analytics、merge/export/delete，也没有商业化逻辑。
- 当前尚未部署。真实 migration compile/rollback、RLS/RPC 双连接并发、KMS/HSM/rotation、CI/CD artifact custody、provider/cache
  credentials、真实 staging/production smoke、rollback/incident drill、日志脱敏与显式部署审批仍是硬门禁；素材注册随后由
  Increment 66 在本地补齐，Mexico authorization 仍未接入。

### 13.35 Vercel Content Deployment Worker：把已签名计划安全执行到验证完成

#### Publisher 可观察的完整流程

1. Publisher 继续使用 13.34 的同一个 `Controlled activation` 表单创建 Staging 或具备成功 Staging 前置的 Production plan。
   Increment 65 不增加第二个部署按钮，也不让浏览器接触 Vercel token、GitHub repo ID、claim 或 shell command。
2. 运维在受信服务器运行
   `npm run content:deployment:worker -- --environment staging|production [--loop]`。一个进程只轮询一个明确环境；没有 due plan
   时记录 idle，不访问 Vercel、cache 或 smoke URL。
3. Worker claim 后先搜索与 plan ID、build ID、rules version 和 signed Git SHA 精确绑定的既有 Vercel deployment。已有一条就
   继续，零条才创建，多条立即失败；因此进程崩溃或 create 响应丢失不会自然演变成重复部署。
4. QUEUED/INITIALIZING/BUILDING 期间，Worker 在 claim 剩余时间进入安全窗口前自动续期。续期保留同一 claim，增加 revision 和
   `lease_renewed` 审计；Publisher 历史刷新后可看到新 revision/event，但看不到 claim ID。被替换、过期或已终结的 Worker 不能确认。
5. Vercel 报 READY 后仍要核对 exact project/target/SHA/metadata。通过后一次失效固定七个内容 cache tag，再访问精确环境根地址；
   重定向、非 200、非 HTML、错误 title、响应过大或超时都会在 bounded retry 后以安全 failure code/summary 结束。
6. 只有 provider、cache 和 smoke 全部通过，原 plan 才显示 succeeded；Production 才推进 active pointer。Publisher 无需在页面手动
   点击“确认成功”。失败计划保持终态，修复配置后必须创建新的 plan；rollback 仍走同一 Worker 流程。

#### 状态、隐私与本地证据

- Worker 单行日志只提供 `rulesVersion/environment/phase/planId/providerDeploymentId/code`，便于值班定位；token、Authorization、
  Cookie、claim ID、签名、provider body 和 Supabase 配置不进入日志或浏览器。Vercel API host 固定在代码内，环境配置不能把 bearer
  转发到第三方 origin。
- Smoke 的状态、内容类型、最终 URL、title 与大小各自 fail closed；对外 failure summary 是预定义句子，不回显响应正文、origin、
  header 或秘密。缓存失败不能继续 smoke，provider 终态/证据不一致不能继续缓存。
- 本地 Worker 13/13、Activation + Worker 19/19、全量 637/637、typecheck、content lock、diff 和 41 页 production build 已通过。
  覆盖 idle、Staging/Production、exact SHA、恢复/歧义、轮询/续租、terminal/mismatch、cache、重定向、超大 HTML 与成功/失败 ack。
- 本增量没有新页面或玩家流程，未改首页 title、description、canonical、robots、H1、JSON-LD、favicon、sitemap、正文或响应式 CSS；
  也不读取/修改 Account、结果、分享、成长、权益、概率、奖励或商业化状态。
- 本地 fake runtime 只证明协议，不等于已经发布。真实 Supabase migration/RLS/RPC、双 Worker 竞态、Vercel least-privilege token、
  project/repo/team、Staging alias、cache-tag attachment、quota/rate limit、secret rotation、日志脱敏、Staging canary、Production smoke、
  rollback incident drill 和显式审批仍是上线门禁。

### 13.36 Reviewed Content Asset Registration：从审核来源到可审查仓库差异

#### Editor、Reviewer 与仓库维护者的完整流程

1. Editor 先在 `Private asset intake` 找到已完成独立 visual/licence approval 的 exact source revision。只有 Approved Card 会显示
   `.json` Geometry Candidate 选择器；页面明确要求 300×180、绝对 `M/L/H/V/C/Q/A/Z` segments、显式 layer role、
   scoring role/group、fill/stroke 和既有 compiler budgets。raw SVG、raw `d`、CSS、script、URL 或远程资源不是候选格式。
2. Editor 选择候选文件并点击 `Prepare registration`。服务端重新验证 active editor、strict JSON、asset/flag/revision、完整
   structured geometry 和 runtime scene budget，再从 intake 复制 source URL、publisher、retrieval date、source/preview digest、
   licence 与原 reviewer；浏览器不能手工替换这些证据。成功后生成 Draft、artifact candidate digest 与 append-only audit。
3. Preparer 点击 `Submit registration for review`。请求携带 UUID request ID 与 exact workflow/source revision；重复同义请求恢复首次
   receipt，换义、旧 revision、撤回 source 或已存在 live asset identity 都返回稳定冲突。preparer 即使兼有 Reviewer 角色也不能自批。
4. 不同 actor 的 Reviewer 在 Card 中并排比较 `Approved source preview` 与 `Structured candidate preview`，检查 path count、geometry
   digest、来源 identity 与 audit；明确勾选 geometry/licence 两项后才可 `Approve registration`。Reviewer 也可以填写 10–500 字
   具体原因 Reject；rejected 为终态。审批后的 source 被撤回时，新 preview/bundle/transition 会 fail closed。
5. Approved Card 显示 `Ready` 或 `Conflict/Registered` repository 状态。Ready 时可下载私有
   `content-asset-registration-bundle-v1`，其中完整 asset、独立 manifest row、source identity 和 canonical artifact digest 必须一致。
   下载不是发布，也不改变 Git、Published lock、runtime catalogue、publication gate 或 active deployment。
6. 受信仓库维护者先运行
   `npm run content:asset:apply -- --bundle <file>` 做零写入 dry-run；审查目标路径和 bundle 后显式追加 `--apply`。命令再次校验
   schema、asset/manifest/artifact digest、compiler limits、重复 ID、重复 `(flagCode, revision)` 与同旗递增 revision，然后确定性
   生成 asset module 并更新独立 manifest、module map 与 static import registry。旧 revision/证据永不覆盖。
7. 只有仓库内容实际变化后，`content-snapshot-v2.flags.reviewedAssets` 才漂移。维护者再运行 `npm run content:draft`，随后仍走
   Increment 62 的独立 Draft review、Increment 64 的 signed activation 和 Increment 65 Worker。Registration approval 不能跳过任何
   发布审批；登记也不会自动让 `flagCatalog` 使用该资产。Mexico 继续等待 SEGOB 授权和单独 publication-gate review。

#### 状态、隐私、响应式、SEO 与证据

- 四条 Browser API 只接受隔离的 operator Cookie，mutation 还要求 same-origin；成功/错误均 private/no-store、Cookie Vary、
  no-referrer 与 X-Robots noindex。Preview 是 server-generated、sandboxed/nosniff `image/png`；bundle 仅作为 approved private
  attachment。队列不返回 raw geometry/artifact，所有响应都排除 storage key、原始 bytes、OAuth subject/session、玩家 ID、签名
  私钥、claim 和 provider credential。
- `202607200001_content_asset_registration.sql` 保存 registration/event/receipt，RLS 全开且 anon/authenticated 不获表/RPC 权限；
  service-role commit 锁 operator/session、exact source 和 registration row，复验 actor、角色、revision、immutable evidence 与 event suffix。
  Memory adapter 只证明本地语义，不冒充真实 Postgres 迁移证据。
- 工作台遵循 daisyUI Fieldset/File Input/Card/List/Alert/Badge/Button/Checkbox 语义。最终浏览器实测 1280px 两个 preview 同行，
  390px 按 source → candidate 顺序堆叠；document/main/section `scrollWidth === clientWidth`，长 digest 换行、主控件均 44px，
  console warning/error 为 0。状态同时有文字和 Badge，Card 没有 Publish 控件。
- 私有页面仍为 `noindex, nofollow, nocache`、无 canonical/gtag；匿名 list/preview/bundle 返回 401 且保持 private/no-store、
  Cookie Vary、no-referrer 与 noindex。首页仍为原 title/description、`https://vexle.net` canonical、`index, follow`、唯一 H1、
  单个 JSON-LD 和 `/seo/favicon.svg`，正文内容顺序未改变。
- 本地证据：Registration 8/8、全量 645/645、typecheck、`content:validate`、diff 与 41 页 production build 全通过；四条新 API
  均进入最终路由表。测试在临时 repository fixture 证明 dry-run 零写入、apply 四文件、重复拒绝、同旗更高 revision 保留旧证据，
  以及真实 Content Snapshot digest drift。当前权威内容锁保持
  `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。
- 本增量未部署，不改玩家、分享、成长、概率、保底、权益、奖励或商业化。真实 migration compile/rollback、RLS/RPC ACL、
  双连接竞态、provider/operator secrets、仓库 review、Staging canary、Production smoke、rollback drill、日志脱敏与显式审批仍是上线门禁；
  Mexico authorization 仍是独立外部授权事项。
