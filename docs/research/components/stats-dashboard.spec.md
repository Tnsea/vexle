# Stats Dashboard Component Spec

## Purpose

`/stats` 为当前规范匿名会话提供完整但隐私优先的成绩面板。页面不进入搜索索引，
不要求账号，也不把会话标识、run ID、国旗答案或绘画放入分享资产。Draw 使用
0–100 百分比分数；Recall 使用独立的 0–450 积分；Classic Build 使用独立的
1–6 尝试、0–100 best score 与 solve-rate 视图，三种量纲不得混算。

## Source files

- `src/app/stats/page.tsx`：页面元数据和服务端入口。
- `src/components/StatsDashboard.tsx`：加载、模式切换、周期、趋势、周进度与近期记录。
- `src/components/LongTermStatsTrends.tsx`：三 family 共用的十二月、滚动与同比只读投影。
- `src/components/TrainingGoalPanel.tsx`：Draw、Recall、Build 共用的私密周活跃天数目标。
- `src/components/StatsShareCenter.tsx`：匿名摘要分享与 PNG 预览、下载。
- `src/lib/stats-dashboard.ts`：聚合类型、显示规则与客户端请求。
- `src/lib/long-term-stats-trends.ts`：无数据库依赖、可重建的 `long-term-trends-v1` 纯投影。
- `src/lib/training-goals.ts`：目标范围校验、UTC 周界限和进度投影。
- `src/lib/stats-share-card.ts`：1080×1350 Canvas 卡片渲染。
- `src/app/api/v1/stats/me/route.ts`：稳定查询参数和错误响应。
- `src/app/api/v1/stats/goals/route.ts`：当前规范 owner 的目标读取、保存和删除。
- `docs/research/components/training-goals.spec.md`：目标数据、合并、导出、删除和零权益合同。
- `docs/research/components/recall-stats.spec.md`：Recall 0–450 数据与显示合同。
- `docs/research/components/build-stats.spec.md`：Classic Build 尝试、胜率、历史与分享合同。
- `docs/research/components/long-term-stats-trends.spec.md`：长期趋势窗口、量纲、隐私、响应式与容量合同。

## Data contract

`GET /api/v1/stats/me?mode=all|daily|practice|recall|build|packs|archive` 返回当前规范会话的
私密聚合。非法 `mode` 返回 `400 INVALID_STATS_MODE`。

### Draw-family modes

`all`、`daily`、`practice`、`packs` 与 `archive` 只聚合 0–100 Draw 结果：

- `all` 在界面标为 `All Draw`，不把 Recall 的 0–450 积分归一化或混入。
- `overview`：可空 Grade、Drawn、Best、Current / Longest Daily Streak 和
  `scoreAtLeast85Count`。
- `periods`：Today、7 Days、30 Days、All Time 的平均百分比、次数和前序窗口变化。
- `recent30Days`：连续 30 个 UTC 日期；无结果日仍存在，分数字段为 `null`。
- `currentWeek`：周一至周日状态、已过去日数和完成日数。
- `recentActivity`：按 UTC 日期倒序的活跃日聚合。
- Streak 永远按 Daily Draw 结果计算，不随 Practice、Pack 或 Archive 筛选变化。
- 空会话的 Grade 为 `null`，界面显示 `—`，不能显示 F。

### Recall mode

`recall` 只聚合完成的 Daily、Practice 与 Pack Recall，并使用显式 0–450 量纲。完整
合同见 `recall-stats.spec.md`。响应和组件必须能区分 `draw-percent` 与
`recall-points`，不能根据当前最大值猜测量纲。

`modes` 返回 All Draw、Daily、Practice、Recall、Packs 与 Archive 的数量和可用状态。
Recall 数量来自完成的 Recall run；它不增加 `all` 的 Draw 结果数。

### Build mode

`build` 只聚合经过 run/attempt 严格重算的完成态 `classic-build-v1`。完整合同见
`build-stats.spec.md`：

- URL/API 使用 `buildMode=all|daily|practice|packs`，默认 All；该参数只在 Build 合法。
- 响应为 `kind="build"`，同时声明 attempts `1..6`、score `0..100` 和规则版本，不能
  按观测最大值或 `%` 字符串猜测量纲。
- Overview 固定展示 Completed、Solved、Solve rate、Average tries、Average best 与
  First-try solves；另保留 legacy/damaged 排除计数。
- 四周期、连续 30 个 UTC 日、本周和七个结果桶均只来自严格验证的完成 run。
- Pack Build 不进入通用 `packs`。后者继续只表示 Pack Draw；Build 内的 `packs` 二级范围
  才表示 Pack Build。
- 签名快照历史由 `/api/v1/stats/build/history` 按 owner 和范围独立分页。

### Weekly active-day goal

每个 dashboard 都返回当前 family/scope 的 `weeklyGoal`。规则版本固定为
`weekly-active-days-v1`：目标是每个 UTC 周一至周日内完成 1–7 个活跃训练日，同一天多局
仍只算一天。`completedActiveDays` 直接复用该 dashboard 已严格筛选的 `currentWeek`，不另存
进度、不要求连续、也不创造新的 Streak。没有配置时 `targetActiveDays=null`，现有本周事实
仍照常返回；Build 的 legacy/damaged run 继续被排除。

### Long-term trend projection

每个 dashboard 必须返回当前 family/scope 的 `longTerm`，规则版本固定为
`long-term-trends-v1`：连续 12 个 UTC 日历月（含当前月）、最近 90 日、此前等长 90 日，
以及当前月截至服务器当前 UTC 日和去年同月同等可比天数。Draw 使用平均/最佳 0–100，
Recall 使用平均/最佳 0–450，Build 使用 solve rate/平均尝试 1–6；没有双方活动时
`change=null`，不得用零伪装缺失历史。

投影只消费各 dashboard 已严格验证并按 scope 筛选的记录，拒绝非法日期、未来日期和越界
量纲。它不持久化第二份事实，不依赖 server/database/reward/share 模块，可从现有结果、Recall
run 与 Build run/attempt 全量重建。响应继续是当前 owner 的私有读取，带
`private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`。

## Structure

```text
StatsDashboard
├── Hero
│   ├── Active mode summary
│   └── StatsShareCenter
├── Family tabs (Draw / Recall / Build)
├── Family-specific scope tabs
├── Overview Stats
├── Period cards
├── LongTermStatsTrends
│   ├── Rolling / year-over-year summary
│   └── Twelve-month chart / exact table
├── 30-day chart
├── TrainingGoalPanel
│   └── Current week progress / exact 1–7 day setting
├── Current week day grid
├── Recent active days
├── RecallDeepAnalysisPanel (Recall only)
└── BuildStatsHistory (Build only)
```

## Scale-aware presentation

- Draw-family 视图显示百分号、Grade 与 85 分参考线。
- Recall 视图显示 `points`、`/450`、Recall Rank 与 Recall Streak；不得显示 Draw Grade、
  百分号或 85 分 Sticker 线。
- Build 视图显示 solve rate、1–6 tries 与 best score `/100`，不得显示 Draw Grade、
  85 分线、Draw/Recall Streak、Recall Rank 或 `/450`。
- Draw-family、Recall 与 Build 可复用布局，但标签、单位、图轴上限、辅助说明和无障碍文本
  必须来自服务端/类型中的量纲判别，而不是散落的字符串判断。
- 切换模式时保留最后成功响应，加载态使用 `aria-busy`；失败时说明正在显示上一份数据。

## Stats Share Center

- 使用 daisyUI Modal、Card、Button 与 Alert，与 Result Share Center 保持相同交互语言。
- 操作顺序为系统分享、复制摘要、下载 PNG；Clipboard 不可用时展示自动选中的只读文本框。
- PNG 在浏览器本地生成，固定 1080×1350，不上传服务器。
- Draw-family 卡片包含 Grade、Drawn、Best、Daily Streak、85 分结果数和 30 日趋势。
- Recall 卡片包含 Runs、Best `/450`、平均积分、Best Recall Rank、Recall Streak 和
  30 日积分趋势；不包含国家、旗码、结构、颜色、Accuracy、response time、账户、
  session/run ID、Growth 或权益状态。
- Build 卡片包含范围、Completed、Wins/Solve rate、Average tries、Average best、
  First-try solves 和聚合 30 日尝试趋势；不包含国家、旗码、结构、区域颜色、逐次反馈、
  精确时间、内部 ID、模型数据或权益状态。
- 周目标、完成比例、是否达标和目标设置不进入任何 Stats 分享文本或 PNG；分享不是目标进度，
  也不能解锁目标或权益。
- 预览使用本地 Blob URL；更换筛选或卸载组件时释放旧 URL。
- 每次打开 Modal 必须将内部滚动位置重置为顶部。
- 系统分享、复制、下载或预览 Stats 不得改变成长步数、概率、保底、Archive Key、
  Pack 访问、Sticker 或 Trophy。

## Canonical account behavior

- 未连接浏览器读取自己的匿名会话；连接恢复档案后读取规范 owner 的合并时间线。
- 合并后 Stats/Streak 必须从去重后的规范结果、Recall run 和 Build run/attempt 重新计算，不能相加客户端
  提交的摘要。
- 合并目标配置按 `(family, scope)` 处理：目标规范 owner 已有设置时目标胜出；否则继承来源
  浏览器设置。合并后进度永远从合并后的规范事实重新派生，不能合并两个计数器。
- 账户导出包含形成聚合的游戏记录及白名单化的目标配置，但 Stats API 和分享资产不输出
  内部会话标识。
- 删除匿名数据或完整恢复档案后，对应 Draw、Recall、Build 聚合/历史及目标配置必须立即
  清空。

## Responsive rules

- 桌面：Hero 双栏，Overview 横排，周期卡四列。
- 720px 以下：Hero 与 Overview 纵向堆叠。
- 540px 以下：分享操作与近期活动改为单列。
- 390px：周期卡保持两列；30 日图允许组件内部横向滚动；Draw/Recall/Build family tab
  与 Build scope tab 保持两个可辨识层级；页面本身不得产生横向溢出。
- 390px：Long-term 三项摘要必须单列；12 个月柱图在容器内完整缩放，650px 明细表仅在自身
  `overflow-x-auto` 容器滚动，不能扩宽 document。
- 目标设置在窄屏为单列；精确天数选择、保存、取消、编辑和移除保持至少 44px 触控高度，
  状态变化通过 `aria-live` 报告且不靠颜色表达达标。
- 所有主要操作触控目标至少 44px；图表同时提供可读表格或文本摘要，不能只依赖颜色。

## Verified states

- 空规范会话：Draw Grade / Best 和 Recall Best / Rank 为 `—`，30 日均缺失，周进度 0。
- 同一会话包含 Daily、Practice、Pack Draw 与 Archive：All Draw 合并 0–100 Draw，四个
  筛选各自只显示对应结果。
- 同一会话包含 Daily、Practice 与 Pack Recall：Recall 只显示完成 run，活动或损坏 run
  不进入聚合，且所有数字保持 0–450 量纲。
- 同一会话包含 Daily、Practice 与 Pack Build：Build 只显示严格重算一致的完成 run；
  legacy 与损坏记录分别计数但不进入 KPI/history，七个分布桶严格覆盖全部有效完成局。
- Draw 默认公开/opt-out 选择或 Recall ranking opt-in 不改变任何私密 Stats 数字。
- Draw、Recall、Build 的长期投影各有 12 个有序 UTC 月；空月保留，闰日同比使用同等可比
  日数，90 日窗口不重叠；切换 scope 后 family/scope 回显与数据源一致。
- Draw、Recall 与 Build 分享预览自然尺寸均为 1080×1350，且不含禁止字段。
- 无目标、1 天目标、7 天目标、已达标和超额事实均使用同一周事实；可视进度封顶 100%，
  可读文本仍报告真实完成天数。切换 family/scope 时旧请求不得覆盖新面板。
- 目标 PUT/DELETE 拒绝跨源请求；非法 family/scope/target 返回稳定 400；所有结果和错误均为
  `private, no-store`、`Vary: Cookie`。
- Desktop 与 390×844 均无页面级横向溢出；Modal 关闭再打开回到顶部；控制台无
  warning/error。

## Deferred behavior

- Archive Recall / Build。
- 跨 Draw/Recall/Build 的归一化综合分。
- 登录账户后的服务端统计卡缓存、物化聚合与生产容量优化。
- Stats 的公开 URL、公开 Profile、分享分析和服务器托管图片。
