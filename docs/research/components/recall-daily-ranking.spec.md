# Recall Daily Ranking Component Specification

## Purpose and scope

Increment 27 新增独立的 Daily Recall Today / Last 7 Days 排行。它只比较服务器完成的
Daily Recall 0–450 积分，默认私密；公开昵称可与 Draw 排行共用，但公开 Recall 成绩必须
获得单独、持续且可撤销的 opt-in。Draw 的 `ranking_visible` 永远不能自动公开 Recall。

## Routes and source surfaces

- `/rankings/recall/`：`noindex, nofollow` 页面壳、模式/周期导航与排行组件。
- `GET /api/v1/rankings/recall?period=today|7-days`：私密排行响应。
- `PATCH /api/v1/rankings/recall/profile`：单独加入或退出 Recall 公开榜。
- `recall_runs / recall_rounds`：服务器成绩、完整性与来源验证。
- `anonymous_sessions.public_display_name`：可复用的 Vexle 公开昵称。
- `anonymous_sessions.recall_ranking_visible`：独立 Recall 可见性选择。

## Spoiler and privacy contract

- 解锁条件是当前规范会话完成当天有效 Daily Recall；只完成 Daily Draw 不足以解锁。
- 锁定时 API 最多返回 period/window、`locked=true` 和有效 `participantCount`；必须返回
  `entries=[]`，且 puzzle/answers、public names、points、Recall Rank、Streak、private/public
  position 全部为空或不出现。
- 解锁后也不需要输出三面国家或旗码。排行公开字段白名单仅包含：board position、public
  display name、points、average points、completed days、Recall Rank、Recall Streak、
  `isViewer`，以及可选的服务器验证 equipped Sticker。
- 永不返回匿名 session、account、run/round ID、结构、区域颜色、Accuracy、Memory、
  response time、exact completion time、模型摘要、Growth 或权益字段。
- 未 opt-in 的访客仍获得只对其 HttpOnly 规范会话可见的 private position；其昵称和成绩
  不进入公开 entries。

## Eligibility

一个 Daily Recall run 只有同时满足以下条件才进入有效池：

- `mode=daily`、`status=completed`、`rules_version=recall-v1`，具有合法 UTC `dateKey` 与
  `completedAt`。
- 完成时间落在其声明的 UTC 日期窗口内；跨日完成不进入该日榜。
- 恰好三轮完成，积分字段完整，三轮积分之和等于 0–450 `totalPoints`，Recall Rank 可由
  规则重新得到。
- 每轮 flag-model version / canonical SHA-256 来源合法且对应存储旗帜；半对、未知或损坏
  来源 fail closed。
- Practice、Pack、活动、活动中、重复、损坏和被删除的 run 不进入。
- 数据库的 Daily 唯一约束继续保证每个规范 owner 每个日期最多一个候选 run。

公开与私密名次使用同一有效池；opt-in 只控制公开行，不改变 participant count 或本人私密名次。

## Ranking rules

Today 排序：

1. total points descending；
2. valid completed time ascending；
3. internal stable session key，永不输出。

Last 7 Days 排序：

1. seven-day total points descending；
2. completed Daily Recall days descending；
3. average points descending；
4. last valid completed time ascending；
5. internal stable session key，永不输出。

- 公开响应最多 50 行，`publicEntryCount` 仍返回全部 opt-in 有效参与者数量。
- Recall Streak 从合法 Daily Recall 日期连续性重新计算，Practice/Pack 不参与。
- Today 的 Recall Rank 使用当天总分；七日行的 Recall Rank 必须明确来自平均积分或使用
  独立 `averageRank` 名称，不能冒充榜单 position。

## Independent public consent

- Vexle 可以复用一个 NFKC 规范化、3–20 字符、大小写无关唯一的 public display name；
  OAuth/恢复身份、真实姓名、邮箱永不作为默认显示名。
- `ranking_visible` 只控制 Draw board；`recall_ranking_visible` 只控制 Recall board。
- 加入 Recall 公开榜要求当前规范会话完成当天有效 Daily Recall，并提交
  `visible=true` 的明确选择。
- `visible=false` 是隐私撤回，任何时候都必须可执行，不要求先完成当天 Recall；响应成功后
  所有 Recall 公开行立即消失，但私密成绩、Stats、Streak 和 Draw visibility 保持不变。
- 公开昵称唯一索引必须覆盖 Draw 或 Recall 任一 visibility 为 true 的档案，避免 Recall-only
  用户绕过唯一性。
- 更改共享 public display name 时，如果另一榜也处于可见状态，UI 必须明确说明两榜都会
  使用新名称；visibility checkbox 仍分别保存。
- 删除匿名数据或恢复档案会删除名称、两种 visibility 和全部结果。页面必须提供明确退出
  文案，不能把删除全部数据作为唯一退出方式。

## Canonical account and merge behavior

- 所有排行读写先解析规范 owner；同一恢复档案的不同浏览器看到同一个 nickname 和两个
  独立 visibility choice。
- 合并时目标档案的 nickname/visibility 为权威。旧版规则仍可在目标无公开资料时继承来源
  nickname/Draw choice，但来源 Recall consent 一律重置并由用户在合并后重新明确开启；绝不能
  从 Draw visibility 推导 Recall visibility，也不能通过合并扩大 Recall 公开范围。
- Merge preview 明示公开昵称冲突和最终两种 visibility；确认前不改变公开榜。
- Account export 包含 public name 与两个用户选择，但排除内部 session key、完成时间排序键
  和恢复/合并秘密。
- Account/anonymous delete 必须级联清除 Recall public rows；缓存未来存在时也必须失效。

## Component structure

```text
RecallDailyRankingBoard
├── editorial hero + server-authoritative Card
├── Draw Ranking / Recall Ranking navigation
├── Today / Last 7 Days Tabs
├── locked Alert/Card OR unlocked content
│   ├── no-spoiler completion Alert
│   ├── participant/public/private Stats
│   ├── public ranking Table (desktop)
│   ├── public ranking List (mobile)
│   └── Recall public-choice Card
└── privacy and zero-reward footnote
```

- Daily Recall 完成总结提供 `View Recall ranking`；Practice/Pack 明示不进入 Daily Recall 排行。
- 已 opt-in 但尚未完成今天 Recall 的访客仍应能在 locked state 看到并执行 `Leave Recall
  public ranking`。
- Today 使用 `points /450`；Last 7 Days 使用 total points、average `/450` 和 completed days。

## API, security and SEO

- 非法 period 返回稳定 `400 INVALID_RECALL_RANKING_PERIOD`。
- 加入时未完成今天有效 Daily Recall 返回稳定 `409 RECALL_DAILY_REQUIRED`；退出不受此门槛。
- PATCH 使用严格 Zod schema、同源保护、名称规范化/保留词/URL/冒充检查与数据库唯一约束。
- GET/PATCH 响应均为 `private, no-store`；服务器异常使用稳定错误 envelope。
- `/rankings/recall/` 是个性化 `noindex, nofollow` 页面，不加 canonical、不进入 sitemap。
- 新页面和导航不得改变首页 title、description、canonical、robots、唯一 H1、JSON-LD、
  favicon 或可索引正文。
- 查看、加入、退出排行均不改变 Growth、概率、12 步保底、Archive Key、Pack access、
  Sticker/Trophy 获得状态；equipped Sticker 仅为已验证的可选展示字段。

## Responsive and accessibility contract

- Desktop 使用 Table；540px 以下隐藏 Table，并以同一响应数据渲染 List。
- 390×844 下页面 `scrollWidth` 不得超过 viewport；Table 只可在自己的 wrapper 内滚动。
- 周期 tabs、visibility checkbox、save/leave actions 至少 44px；更新和错误使用可读
  `status` / `alert`。
- Table/List 都有明确的 Today 或 Last 7 Days label；Points、Average、Recall Rank 和
  board position 的无障碍名称不能混淆。
- 焦点在周期切换、保存、错误和退出后保持可预测；控制台无 warning/error。

## Verification

- 纯逻辑：锁定零泄露、Today/7 Days 排序与并列、Top 50、Daily-only、跨日/活动/损坏/
  来源错误排除、Streak 重算和禁止字段。
- Consent：Draw 默认公开或 opt-out 都不发布 Recall，Recall-only consent 不改变 Draw；加入、改名、昵称冲突、
  未完成拒绝、未完成时退出、退出后即时消失、删除级联。
- Account：规范 owner 跨浏览器一致、merge preview/commit、目标优先、export 和全档案删除。
- HTTP：非法 period、CSRF、`private, no-store`、稳定错误和读写前后权益快照不变。
- Browser：两个独立访客的同分并列、private/public position、Today/7 Days、desktop Table、
  390px List、locked leave、无横向溢出和控制台零错误。

## Explicit non-goals

- Public Profile URL、OAuth 名称自动发布、好友关系、评论、举报、冻结或申诉。
- Recall percentile、Practice/Pack/Archive Recall 排行、Leagues、Challenge、Party。
- 设备关联、自动化风控、名称变更限流、物化聚合和缓存；生产上线前单独验收。
- 排行分享资产、排行分析或任何“公开即获权益”的机制。
