# Recall Stats Component Specification

## Purpose and scope

Increment 27 在现有 `/stats` 中启用 Recall 筛选，为当前规范匿名会话提供独立的
0–450 私密统计。它覆盖 Daily、Practice 与 Pack Recall 的完成局，不创建公开 Profile，
不改变现有 Draw 0–100 Stats，也不把积分换算成百分比后混入 All Draw。

Increment 31 在不改变积分口径的前提下，加入当前 Recall scope 的可选 1–7 天周活跃目标。
它是私密配置与现有周事实的投影，不是 Recall Streak、积分或奖励输入。

## Authoritative source

- `recall_runs` 提供 owner、mode、date、rules version、status、total points、Recall Rank、
  Streak、created/completed timestamps。
- 基础 Stats reader 只读取完成态 `recall_runs` 的最小聚合字段；它不把 run 级趋势伪装成逐轮反作弊校验。独立私密深度分析才读取 `recall_rounds` 并执行严格三轮重算，合同见 `recall-deep-analysis.spec.md`。
- 服务器数据库是唯一统计来源；客户端不能提交 total、Rank、Streak、日期或完成状态。
- 读取必须是纯查询，不调用完成态修复、Growth、Pack 计分、Sticker/Trophy 或任何权益服务。

## Eligibility and bucketing

- 只统计属于当前规范 owner、`status=completed`、具有合法完成时间、`rules_version=recall-v1`
  且 `total_points` 为整数 0–450 的 run；基础 Stats 不读取三轮答案或重新计算积分和。
- 深度分析另行要求恰好三轮、完整服务器字段、可解析来源、逐轮重算、积分和与 Rank 一致；
  因而基础 Stats run 数与可严格分析 run 数可能不同，界面通过 `excludedRuns` 明确说明差异。
- Daily、Practice 与 Pack Recall 都进入 Recall 总视图；活动 run 永不进入。
- Daily 使用其合法 UTC `dateKey`；Practice 与 Pack 使用服务器 `completedAt` 对应的 UTC 日。
- Daily Recall Current / Longest Streak 只从完成的 Daily Recall 日期重新计算；Practice 与
  Pack 不增加或中断 Streak。
- 私密历史 Stats 保留已完成 run 的原始版本化积分。Pack 内容后来升级不会重写历史积分；
  未知或损坏规则版本不与当前 0–450 口径混排。

## Response and scale contract

`GET /api/v1/stats/me?mode=recall` 返回与通用 Stats 页面兼容、但带明确
`recall-points` / `max=450` 量纲的 dashboard：

- Overview：Runs、Best `/450`、All-time Average `/450`、Best Recall Rank、Current Recall
  Streak、Longest Recall Streak。
- Periods：Today、7 Days、30 Days、All Time 的平均积分、完成局数和与前序等长窗口的
  积分变化。
- Recent 30 Days：每天最高积分、平均积分和完成局数；无结果日返回空点。
- Current Week：七个 UTC 日期、活跃日和 Daily Recall 完成状态。
- Weekly Goal：当前 Recall scope 的可空目标、已完成活跃日、UTC 周界限和达标状态；
  同一天多局只算一天，进度不落库。
- Modes：Recall count 等于所有符合条件的 Daily、Practice、Pack 完成 run 数。

响应不得包含 run/session/account ID、国家、旗码、模板、区域颜色、Accuracy、Memory、
response time、模型摘要、Growth、概率、保底、Archive Key、Pack grant、Sticker/Trophy
内部记录。Stats 是私密聚合，但仍坚持最小字段原则。

## UI contract

- Recall tab 可用并显示完成局数；它与 All Draw、Daily、Practice、Packs、Archive 并列。
- Hero 和 Overview 使用 `Recall points`、`Runs` 与 `/450` 文案；不出现 Drawn、百分号、
  Draw Grade 或 85% Sticker 指标。
- Best Recall Rank 是积分等级文案，不得与排行榜的 `#position` 混称为同一个 Rank。
- 30 日图轴固定为 0、225、450 或等价可读刻度，不显示 85 分线；bar 的高度除以 450。
- 周进度清楚区分“本周 Recall 活跃日”和“Daily Recall streak”。
- 共用 `TrainingGoalPanel` 允许精确选择 1–7 天、编辑或移除目标；无目标时仍显示当前周事实，
  已达标时可视进度封顶但可读文本保留真实天数。
- 空态说明完成任意 Daily、Practice 或 Pack Recall 后会出现记录。
- Daily Recall 完成总结提供 `View Recall stats`；Practice/Pack 总结也可进入该视图。

## Recall Stats sharing

- 继续使用本地 daisyUI Share Center：System share、Copy summary、Download 1080×1350 PNG
  和 Clipboard 失败时的 selected-text fallback。
- 文本和 PNG 显示 Runs、Best `/450`、30-day average、Best Recall Rank、Current/Longest
  Recall Streak 与 30 日趋势。
- 分享资产不得包含三面答案或逐轮数据；生成、复制、下载和系统分享都不产生数据库写入。
- 卡片自然尺寸固定 1080×1350；切换筛选或卸载时撤销 Blob URL，重新打开 Modal 回到顶部。

## Privacy, account and deletion

- `/stats` 继续 `noindex, nofollow`、`private, no-store`，不进入 sitemap。
- Stats 不要求公开昵称；Draw 默认公开/opt-out 选择和 Recall 排行 opt-in 均不影响私密聚合。
- 连接恢复档案后，从规范 owner 的去重 Recall 时间线重新计算；合并不能重复 run 或重跑
  Growth 判定。
- Account export 可包含原始 Recall 游戏记录；导出、Stats API 和分享卡都排除内部秘密。
- Account export 以显式字段包含 Recall 目标配置；分享文本与 PNG 不包含目标。
- 删除匿名数据或恢复档案会删除 Recall runs/rounds 和目标配置，并使 Stats 归零。

## Accessibility and responsive acceptance

- Overview、周期、图表和表格都在可读名称中说明 `out of 450`；不能只用视觉位置表达量纲。
- Desktop 和 390×844 均无页面级横向溢出；图表只能在自身 wrapper 内滚动。
- 540px 以下分享操作与近期记录单列，所有主要按钮至少 44px。
- 390px 下目标表单单列显示，select、保存、取消、编辑和移除均可由键盘及屏幕阅读器完成。
- 空态、加载、失败、切换筛选和分享回退可由键盘及屏幕阅读器完成。

## Verification

- 纯逻辑：空态、Daily/Practice/Pack 合并、活动/损坏排除、UTC 分桶、四周期、30 日缺失点、
  Current/Longest Daily Recall Streak、450 满分和 All Draw 隔离。
- Service/API：规范 owner、跨浏览器恢复合并、非法 mode、`private, no-store`、删除级联、
  响应禁止字段及读取前后 Growth/Pack/收藏状态不变。
- Share：文本无 `%`/Grade/85 线，PNG 1080×1350，禁止字段不存在，Blob 释放和 Modal
  scroll reset。
- Browser：完成 Recall 后进入 Stats，验证桌面和 390×844、图轴、单位、空态、键盘、
  页面溢出与控制台。
- Goal：无目标/保存/编辑/移除、跨 scope 旧请求隔离、UTC 跨年周、canonical merge
  目标胜出与来源继承、export/delete，以及全流程零权益副作用。

## Explicit non-goals

- Recall percentile、长期同比和跨玩法归一化综合分。
- 逐轮/逐旗/逐 Pack/历史 run 已由独立私密组件实现，但不改变本基础聚合接口的最小字段与分享净化边界。
- Archive Recall/Build、跨玩法归一化总分。Build 已有独立 `kind="build"`、
  All/Daily/Practice/Packs、尝试/胜率量尺、签名历史和本地聚合分享，不进入 Recall 合同。
- 公开 Stats URL、公开 Profile、服务端图片、分享分析。
- 物化聚合、缓存、生产风控或数据仓库。
- 任何由查看或分享 Stats 产生的成长、概率、保底或访问权益。
