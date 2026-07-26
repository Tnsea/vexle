# Vexle 在线国旗绘画游戏产品需求文档（PRD）

- 文档版本：2.8 Deployed Application + 120 Guide Catalogue — Increment 67（应用版本 `5723c3d` 已部署并线上验证全部 120 个审核指南与 how-to-draw 元数据合同；真实 Supabase 增量迁移、生产凭据闭环、Mexico 授权与剩余基础设施验收仍待完成）
- 日期：2026-07-26
- 产品类型：浏览器在线游戏
- 产品域名：`https://vexle.net/`
- 功能参考：`https://vexle.org/`
- 已确认前提：不做游戏下载平台；当前没有既定成功指标、预算、截止日期或强制技术栈。
- 约束处理：下文指标为建议验收线；预算、上线日期与未来规模化基础设施仍为 TBD。当前后端实现以匿名会话、Next.js Route Handlers 和 Supabase PostgreSQL 适配器为生产基线，自动化测试与无外部依赖的本地开发使用同语义 Memory DB。

> **当前账户方向（2026-07-20）：** 顶部导航只保留 `Play / Flags / Account`。玩家注册时填写一个“用户名或邮箱”登录标识和密码；该标识不验证，不接邮件服务，不发送验证码，也不提供邮件找回。Google、Apple 与恢复码不出现在玩家界面，旧数据结构仅作服务端兼容。

> **高级产品发布边界（2026-07-26）：** Production 应用版本 `5723c3d` 已开放 Daily Draw/Practice、Recall、Build、Packs、Events、Bounties、Growth、Archive、Map、Gallery、Stats、Party、Challenge、社交模块、首页 Daily Top 100、密码账户、120 个直接国家 slug 和全部 120 个审核指南。生产 `/flags`、十个最新 canonical、how-to-draw Title/H1 合同与包含 120 个唯一国家页的 sitemap 已完成 live verification。`NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES=0` 只用于紧急回滚。玩家 Google OAuth、独立 `/rankings/daily/` 文档与 Mexico 继续单独 fail closed。应用路由与内容已部署不等于真实 Supabase 增量迁移、权限、容量、凭据、staging、rollback 和剩余基础设施验收已闭环。

> **历史增量说明：** 下文各 Increment 中的“尚未部署”保留的是该增量完成当日的历史状态，不得覆盖上述当前生产事实。现役发布状态和剩余门禁以 `docs/IMPLEMENTATION-ROADMAP.md` 为唯一入口。

## 1. Executive Summary

### Problem Statement

传统国旗游戏多为选择题或看旗猜国家，用户只需被动识别，难以训练对颜色位置、比例、符号与结构的主动记忆。Vexle 需要提供一个无需安装、打开即玩的在线画旗挑战，让用户通过“从记忆绘制—揭晓—对比评分”在短时间内获得娱乐和地理学习反馈。

### Proposed Solution

Vexle 首版提供每日一题、完整画布工具、揭晓对比、服务端 0–100 评分、匿名保存成绩与无限练习；页面同时具备清晰的 About、Privacy、Terms 和 SEO 内容框架。后续参考 vexle.org，逐步加入拼旗 Build、主题 Packs、限时活动、账户同步、世界地图进度、画廊、排行榜、好友挑战，以及最多 6 人的 Party Draw / Recall Battle。

### Success Criteria

用户未设定业务 KPI，以下为建议验收线，并非已承诺目标：

1. 技术质量：移动端 p75 LCP ≤ 2.5s、INP ≤ 200ms、CLS ≤ 0.1；无 JS 致命错误的会话 ≥ 99.5%。
2. 核心漏斗：进入游戏后完成一次 Reveal 的会话比例 ≥ 60%；Reveal 后进入 Practice 或次日再访比例在上线 4 周内建立基线。
3. 留存建议：D1 回访率 ≥ 20%，连续 3 天完成率 ≥ 8%；若流量不足 1,000 UV，仅记录基线而不做显著性结论。
4. SEO：品牌词 `Vexle` 首页可见正文密度保持 3%–5%，当前实测 3.07%；每个可索引页面都有唯一 title、description、canonical、H1 与结构化数据策略。
5. 可用性：390px、768px、1440px 三个基准宽度下所有核心控件可见且可操作；键盘可完成自由绘制以外的入口、状态、结果与恢复操作，鼠标/触摸可完成 Canvas 绘制。自由绘制的指针输入限制必须明确，不虚假宣称键盘可绘制。

## 2. User Experience & Functionality

### User Personas

| Persona | 核心动机 | 主要场景 | 关键需求 |
|---|---|---|---|
| 轻度每日玩家 | 2–5 分钟获得新鲜挑战 | 通勤、休息时间 | 无登录、立即开始、快速反馈、连续天数 |
| 地理学习者/教师 | 训练国旗和视觉记忆 | 自学、课堂热身 | 清晰答案、练习模式、历史与知识说明 |
| 竞争型玩家 | 比较分数并挑战朋友 | 社交分享、多人房间 | 排行榜、分享卡、好友对战、反作弊 |
| 收集型回访玩家 | 完成国家、活动和主题集合 | 长期回访 | Packs、贴纸册、世界地图、徽章、画廊 |
| 移动端用户 | 单手或触控完成绘画 | 手机浏览器 | 大触控目标、稳定画布、横向导航、低延迟 |

### 产品信息架构

| 层级 | 页面/模块 | 首版 | 后续 |
|---|---|---:|---:|
| 核心游戏 | `/` 每日 Draw、Practice、绘图工具台右侧实时 Daily Top 100、首次玩法引导、常驻三步说明、工具、评分、统计、FAQ | 是 | 持续优化 |
| 信任页 | `/about/`、`/privacy/`、`/terms/` | 是 | 持续更新 |
| 学习内容 | 首版首页含 How to Play 模块；`/flags/`、`/flag-drawing-website/` 与 `/flags/[country]/` 提供绘制入口和国家指南 | 是 | 持续扩充长文指南 |
| 拼旗玩法 | 首页 Build 模式：选模板、给区域上色、6 次反馈 | 是；纳入高级产品发布 | 持续优化 |
| 题包与活动 | `/packs/`、`/events/`、`/events/[slug]/`、`/bounties/`、贴纸册 | 是；纳入高级产品发布，生产数据门禁待完成 | 持续运营 |
| 账户与进度 | `/account/` 提供密码注册/登录、Daily 排行公开身份、My Vexle、社交、浏览器与数据控制；Draw 排行统一在首页 `/#daily-ranking` | 是 | 持续优化 |
| 历史补玩 | `/archive/`、`/archive/[dateKey]/`、`/archive/[dateKey]/recall/`、`/archive/[dateKey]/build/` | 应用路由已部署；Increment 58 已验收全历史发现层，Increment 59/60 已接入一次永久解锁后的唯一 Historical Recall 与 Classic Build 创建/恢复/复看、Archive 私密统计/分析和零成长边界 | 真实 Supabase 数据链、并发/P95 与 live flow 验收待完成 |
| 社交对战 | `/challenge/[token]/` 私密异步同旗 Challenge、Participant-only Rematch/History/Cancel；`/invite/[token]/` 个人好友邀请；`/party/` 最多 6 人 Draw / Recall 房间 | 应用路由已部署；Challenge 链、Party Draw/Recall 与 Friend Invites 已完成本地实现和自动化 | 真实 Supabase、多人并发和完整 live flow 验收待完成 |
| 运营与支持 | 首页 FAQ、`/changelog/`、`/contact/` | 是 | 持续更新 |
| 管理后台 | 国旗、日题、活动、内容、风控、用户支持 | 管理路由已随应用部署；Increment 62–65 已完成认证 Draft review、私有素材 intake、签名 activation/rollback 与 Vercel Worker，Increment 66 再完成 approved intake → 结构化几何 → 独立审核 → repository bundle → 显式登记 → Content Draft drift 的本地闭环。真实凭据/KMS/Supabase、Mexico 授权、Staging canary 和生产运营验证仍待完成 | v2 |

### 核心用户流程

```mermaid
flowchart TD
  A["进入 Vexle 首页"] --> A1{"首次访问？"}
  A1 -->|是| A2["查看可跳过的三步玩法引导"]
  A1 -->|否| B["看到常驻玩法说明与今日国家提示"]
  A2 --> B
  B --> C["选择颜色与绘图工具"]
  C --> D["在 Canvas 绘制国旗"]
  D --> E["Reveal & compare"]
  E --> F["展示用户作品、标准旗与匹配分"]
  F --> G["保存 Today / Best / Streak 与私密 Replay 时间线"]
  G --> H{"下一步"}
  G --> Q{"当前 Daily 已完成？"}
  Q -->|是| R["进入 Daily Bounties 三目标 board"]
  R --> S["每目标独立 Draw 达到 65 分后显式领取"]
  S --> T["3/3 后显式选择至 UTC reset 的临时 Growth Pack"]
  H --> I["Practice another"]
  H --> U["查看私密 Growth 进度、待选择奖励与可用 Packs"]
  H --> J["播放 Replay、本地导出竖屏视频或分享静态结果卡"]
  J --> L
  H --> L["创建私密同旗 Challenge；对手完成后参与者比较"]
  L --> M{"任一参与者明确创建 Rematch？"}
  M -->|是| N["沿用冻结同旗与同两位参与者，创建 child 与 creator 空 entry"]
  N --> O["创建者可先画；指定对手明确接受后创建自己的空 entry 并作答"]
  O --> P["双方提交后再次私密比较"]
  P --> M
  H --> K["次日回访"]
```

### 功能框架与需求

#### 0. How to Play Onboarding（MVP）

- 首次访问自动展示简短玩法对话框，说明产品用途及 Read the country、Draw from memory、Reveal & compare 三步核心循环。
- 引导不得阻塞有经验用户：支持关闭按钮、Esc、点击遮罩和 Skip；关闭后通过本地存储记录，不在后续访问中重复自动弹出。
- 首页首屏与游戏区之间常驻三步玩法模块；提供 `How to play` 按钮，任何时候都可重新打开引导。
- 对话框说明评分关注颜色位置和大色块、Daily 只计一次、Practice 不限次数；高级工具和快捷键留在上下文或 FAQ 中渐进披露。
- 使用原生 `dialog` 语义、焦点管理、键盘关闭、移动端滚动和 `prefers-reduced-motion` 降级。

#### A. Daily Draw（MVP）

- 每个自然日展示一个国家名称；首版克隆按本地日期，正式产品建议统一为 UTC 或可配置时区，确保所有玩家拿到相同题目。
- 画布逻辑尺寸 900×540，响应式显示；支持鼠标、触控笔与触摸。
- 工具：Brush、Fill、Eraser、Rect、Circle、Line、Star、Undo、Redo、Clear、颜色板、自定义颜色、2–60 画笔尺寸。
- 快捷键：B/F/E/R/C/L/S，Ctrl/Cmd+Z 撤销，Ctrl/Cmd+Shift+Z 或 Ctrl+Y 重做；输入框聚焦时不得触发游戏快捷键。
- Reveal 后展示用户画布、标准旗、匹配百分比、Grade、分段反馈、Today/Best/Streak、当天百分位、个人最佳和下一次 Daily 的服务器倒计时。
- 每日题首次揭晓后锁定，Practice 不受限制。
- Daily 已完成时不再展示貌似可编辑的锁定画布；使用明确完成态说明成绩已保存及公平性原因，并将 `Start practice` 设为主要下一步。
- 刷新恢复必须沿用服务器保存的结果和 `dailyInsights`；倒计时目标与计算基线来自服务器，客户端不以设备时间决定 UTC 重置。
- 新结果保存 `drawing-timeline-v1`，结果页可在当前设备按相对时间重建最终有效的 Brush、Fill、Eraser、Shape 与 Clear 操作；Daily 公开分享仍隐藏答案和画作，旧结果或异常设备使用静态结果卡。
- `replay-video-v1` 在支持 `Canvas.captureStream` 与 `MediaRecorder` 的浏览器中本地合成 1080×1920、30fps 的片头、绘画、对比、分数和结尾五段视频；按 WebM VP9、WebM VP8、WebM、MP4 H.264、MP4 顺序探测真实编码能力，不支持、编码失败或用户取消时继续提供 PNG。
- Practice 可立即导出完整 Replay；Daily 在服务器 `nextDailyAt - calculatedAt` 基线耗尽前锁定完整视频，计时只用 `performance.now()` 推进，避免设备时钟决定防剧透状态。视频 Blob、编码帧和下载均不上传服务器。
- 完成的私密 Daily/Practice Replay 在时间线、完成卡与静态回退中提供 `Challenge a friend with this flag`。点击先关闭 Replay，再于下一动画帧打开结果页同一个 Challenge 创建器；打开零写入，只有明确创建才 POST，两个入口共享 requestId、已创建链接与状态。Daily/Practice 导出视频结尾只显示通用 `Challenge a friend at Vexle.net`，不嵌入私密 token、URL、二维码、结果或身份 ID。

#### B. 评分系统（MVP）

- 当前实现由服务器解码 900×540 PNG，使用 `spatial-colour-v4` 的 core 网格与自适应 semantic 层评估位置、官方色邻域、颜色面积、软边界、结构图形和关键徽记，再按版本化权重折算 0–100 分；浏览器传入的分数不会被信任。Canvas、SVG、命中测试、Recall、Build 与评分共用 `flag-scene-v2` 编译模型；结构化 path 支持 `M/L/H/V/C/Q/A/Z`、evenodd、stroke 与 stencil，`validMask` 已进入版本化模型和服务端评分分母。Portugal 使用葡萄牙总统府官方 SVG 经审核后写入 manifest 的本地 path 资产，Croatia 使用官方法律构造派生 scene，Nepal 的 Schedule 1 `validMask` 已贯通显示、交互、评分、Replay 与分享；Mexico 因 SEGOB 授权门禁继续 fail closed。历史结果保留原分数和算法版本且不追溯重算。
- 每个新结果保存 `score-breakdown-v3`、当前 `flag-model-v5` 与 canonical SHA-256；v5 manifest 覆盖本地 100 面目录，历史 `flag-model-v4` 的 90 面、v3 的 89 面、v2 的 86 面与 v1 的 78 面 manifest 继续精确解析。发布门禁仍独立决定某面旗帜能否进入当日题、排行榜与公开分享；刷新恢复显示原始版本，旧结果不追溯改写。
- 评分必须对大色块和布局敏感，对近似色、轻微位置偏移与手绘边缘适度容错；同一输入重复执行必须输出完全相同的分数和明细。
- 反馈分段：90+ 优秀；70–89 接近；40–69 可识别；0–39 鼓励重试。
- v1.1 需建立不少于 100 组人工标注样本，校准复杂旗帜、徽章旗帜和纯色边界的公平性。

#### C. Practice（MVP）

- 点击 Practice another 随机选择与当前不同的国旗。
- 清空画布、结果和状态，重新启用 Reveal。
- 练习分不改写每日完成状态；已计入独立 Practice 次数，后续可在界面展开历史统计。
- 作答态提供 Skip；服务器返回排除当前国旗的新题，且不创建结果、不增加 Practice 次数、不改变 Streak。
- 作答态提供按需结构提示，只显示结构、颜色数量和是否有独立徽章，不显示颜色值、位置或答案图。

#### D. Build（参考 vexle.org，v1.1/v2）

- 用户先从横条、竖条、十字、圆盘、三角、对角线、Canton 等模板中选择结构，再给区域上色。
- 每题最多 6 次提交；反馈指出结构或区域颜色是否正确，不直接泄露答案。
- 首版候选模板至少覆盖参考站观察到的 19 类结构。
- 完成条件、失败状态和再次练习入口必须明确。

#### E. Packs、活动与收藏（参考 vexle.org，v2）

- 支持开放题包、限时活动、通过有效游玩成长解锁的 Growth Packs 和 Coming Soon 状态；所有访问都由服务器根据 Open 状态、个人永久授权或活动 UTC 时间决定，客户端 badge、URL、倒计时和设备时钟都不能放行。
- Pack 列表顺序为 `Live Events`、`Open Packs`、`Coming Soon`、`Growth Collection`。同一 Pack 同时只能出现一次：活动期进入 Live、开始前进入 Coming Soon、结束后回到 Growth Collection。
- 访问优先级固定为 Open Pack、个人永久 grant、Live Event 全局派生 overlay、有效 Bounty grant、locked。Event 临时开放不创建个人 `access_grants`、claim、参与记录或账户权益审计；Bounty 临时 grant 是规范 owner 的私密事实并在下一 UTC reset 失效；通过正常 Growth claim 获得的永久授权不会被 Event 或 Bounty 到期撤销。
- 每个题包显示名称、描述、国旗数量、进度、开放/结束时间和服务器访问权限；Event 页面与倒计时只展示公开内容，不读取或创建个人会话。
- 参考规则：单旗 85% 以上盖章；完成题包获得奖杯；贴纸可展示在个人资料。
- Event 生命周期严格使用服务器 UTC `[startsAt, endsAt)`。无永久授权的 Draw 必须在 `endsAt` 前提交；活动期由服务器创建的 Recall/Build run 可凭可信 `created_at`、Pack key 与冻结内容版本完成到 `endsAt + 30 minutes`，到达该边界后在任何写入前返回 `409 EVENT_RUN_EXPIRED`。后来获得永久 grant 时，同一冻结未完成 run 可按普通 Pack 权限恢复。
- 限时活动必须显示剩余时间、当前题号、总数和服务器时间；结束后保留稳定、只读、可索引历史页面。浏览、倒计时、预览、开始、结束和分享均不改变 Growth、概率、12 步保底、Archive Key、claim、grant、Sticker 或 Trophy；只有真正完成并通过既有校验的 Pack play 才沿用 capped Practice-family 至多 `+1`，不存在 Event bonus、商业倍率、boost、邀请或分享奖励。
- Daily Bounties 在当前 UTC Daily Draw 完成后开放同一张全局冻结的三目标 board。每个目标使用独立 Draw，服务器分数达到 65 才能由用户显式领取；三个 ticket 的 Growth 步数固定为 `+1/+1/+3`，提交本身不发奖励。3/3 后用户再显式选择一个尚未永久拥有的 Growth Pack，获得仅持续到下一 UTC reset 的临时访问；全已拥有时保存 terminal `all_owned` 结果而不伪造 grant。
- `/growth/` 是现有 `growth-v2` 账本的私密独立解释页，展示有效游玩数、总 Growth 步数、下一次永久 Pack 机会、12 步保底距离、当日共享 Practice-family 用量、Archive Key、待选候选，以及永久/临时 Pack access。页面不创建第二份账本，不在客户端计算概率/保底/过期时间；加载、刷新、浏览和打开 Pack 均为零权益动作，只有用户明确选择已保存候选时才执行现有幂等 claim。

#### F. Account、地图、画廊与排行（参考 vexle.org，v2）

- 首发 Account 使用一个“用户名或邮箱”标识加密码；玩家 Google/Apple OAuth 已停用，不是当前上线门禁。
- 跨设备同步 Streak、每日成绩、题包进度、贴纸和画廊。
- 85% 以上的国家在个人世界地图中点亮。
- Draw Daily Ranking 默认公开当前 UTC 日的有效 Top 100 匹配度，允许玩家明确退出；未设置公开昵称时使用不含登录标识的 `Player NNN` 榜内匿名名。Daily Recall Ranking 继续提供 Today / 7 Days 并保持独立主动 consent；两榜可共享自定义 Display Name，但 Draw 默认公开不能自动开启 Recall。
- Recall Today / 7 Days 榜在当前访客完成当天有效 Daily Recall 前保持无剧透锁定；用户可在任何时候退出公开 Recall 榜。
- 画廊默认私密；用户明确操作后才可通过不可猜测链接分享。
- 画廊分为 `Visible` 与 `Hidden` 两个私密视图。用户可逐项隐藏或恢复；隐藏只改变 Gallery 展示，不删除结果、画作、Stats、Map、排行、分享链接或任何权益状态。
- Practice 按旗帜、Pack 按 `(pack, flag)`、Daily/Archive 按权威日期先选出最新结果，再应用可见性筛选；因此隐藏当前最新版不会让旧作品重新冒出。新的合法作品默认可见，并取代同槽位的旧隐藏版本。
- 画廊列表默认每页 12 条，只读取元数据；签名游标绑定规范 owner、可见性、筛选、首屏快照和单调 `galleryRevision`。新增/删除作品、账户迁移或隐藏/恢复后，旧游标必须返回 `409 STALE_GALLERY_CURSOR`，由客户端刷新首屏，不能继续拼接混合状态。
- 卡片只请求同会话 480×288 WebP 缩略图，用户打开作品时才读取原始 PNG；两种图片都禁止公共缓存并再次校验规范会话所有权。
- 用户可在当前私密视图选择 1–24 张作品下载一个即时 ZIP；ZIP 包含按请求顺序命名的原始 PNG 与 `manifest.json`，不得包含内部 session/account/result ID。任一所选项不存在、不属于当前规范 owner 或超过大小门槛时整包失败，不返回部分文件，也不创建持久服务器归档或公开 URL。

#### G. 异步好友 Challenge、个人 Friend Invites 与 Party（v3）

- 完成的私密 Daily 或 Practice Draw 结果在 `Share result` 后提供 `Challenge a friend`；用户明确创建后得到七天有效的高熵私密链接，重试同一 UUID `requestId` 返回同一邀请。
- 同一创建器也可从 Replay 进入：时间线播放前后及旧结果静态回退均可交接，但 Replay 必须先关闭，不能嵌套 Modal，也不能因观看、结束或打开创建器自动生成邀请。
- 邀请在接收方提交前不显示发起人作品、分数、Grade 或正确答案。当前 UTC Daily 还必须隐藏国家和模型；接收方接受后使用唯一 Daily 机会、明确绑定已有 Daily，或在 UTC 重置后明确提交为独立 Challenge。
- 独立作答写入 `mode="challenge"`，结果插入、entry 绑定和完成必须原子化。该模式不进入 Draw Stats、Daily Ranking、百分位、Streak、Gallery、World Map、Pack、Archive 或通用结果分享。
- 只有两个规范 owner 可在双方完成后查看 `You / Friend / Correct reference` 比较；高整数分获胜，同分即平局，不使用完成时间或 Grade 破平。第三个令牌持有人只能看到已被领取/关闭状态。
- 创建、打开、接受、绑定、等待、比较、复制和系统分享都不产生 Growth 或权益。只有一局真正独立且通过有效游玩校验的 Challenge Draw 才可在共享 Practice/Pack/Challenge/Party 日上限内请求至多 1 步 Growth；绑定已有 Daily 不重复奖励。
- Increment 34 不包含 Recall/Build/Pack/Archive Challenge、复赛、好友图谱、通知、公开战报、昵称、League 或实时房间。
- Increment 36 在任一已完成比较中只向原两位参与者提供 `Start a rematch` / `Challenge back`：明确创建后沿用父局冻结的旗帜、模型、摘要、评分和 Grade 版本，并只建立 creator 的空 `mode="challenge"` entry；创建者可立即先画，指定对手必须明确 `Accept rematch & draw` 后才原子创建或恢复自己的空 entry。双方最终各提交一份 fresh result 后才进入下一次私密比较。
- 每个父局最多存在一个未取消 child；并发创建返回同一个 child，已完成父局也始终返回该 child。链条保持线性，下一轮只能从当前 child 的 Compare 明确创建；仅当唯一未完成 child 已由服务器判定过期时，后续明确创建才以 `expired_replaced` 原子取消旧 child 并创建替代，不得由 GET、刷新或等待自动触发。
- 创建、打开/关闭、接受、等待、刷新、比较、复制、分享、取消、过期与替代均为零权益；每份真正独立且合法完成的 fresh entry 仅可按现有 Practice-family 共享日上限、时间线和服务器时钟校验请求至多 1 步 Growth。Rematch 不增加商业倍率、boost 或邀请奖励。
- Increment 36 仍不建设好友图谱、搜索、邀请归因、共享计数、通知/推送/邮件/实时状态、昵称/聊天/举报/Profile/League/Party、公开 recap、旁观/发现/索引，以及 Recall/Build/Pack/Archive Challenge。
- Increment 37 在每个参与者可见的 Challenge 状态下增加客户端加载的 `Match history`：任一 canonical participant 可从当前 capability 查看同一根链的 Original challenge、Rematch、Round/Attempt、状态、角色安全进度，以及已完成局的本人/对方整数分数与胜负；其他局只通过服务端授权后返回的相对 `Open round` URL 打开。outsider、缺失会话、坏链和删除态统一为 not found，读取不创建会话。
- 未完成且未过期的 source/rematch 可由当前合资格参与者明确 `Cancel challenge`、`Decline rematch` 或 `End this rematch`。原生 dialog 的打开、关闭、Esc、遮罩均零写入；只有严格 UUID `requestId` 的同源 POST 才执行行锁原子取消。取消保留已保存 entry、结果、Growth 与已完成比较，不覆盖原取消请求或时间。
- 链根子树最多 64 条记录：Rematch create 在同一行锁事务中先解析 requestId 幂等，再原子拒绝第 65 条。History RPC 使用独立最小白名单记录，只读取谱系、参与者、生命周期、排序和已完成整数分数；不得读取或构造 PNG/base64、drawing timeline、reference、score breakdown、Grade、Growth 或完整 result row。任何 cycle、fork、participant pair、frozen provenance、lifecycle 或 `sourceResultId` 不一致均整链 fail closed。
- Increment 41 为已连接恢复档案提供一个 30 天个人 Friend Invite：创建复用当前有效链接，明确 Replace 立即撤销旧链接；URL 是 32-byte HMAC 派生 capability，数据库只保存分域 SHA-256 digest。公开 `/invite/[token]/` 只显示通用邀请、可选的已公开 Ranking 名称和明确接受按钮，GET 不创建 session、关系、Challenge 或权益。
- 新访客可在不注册的情况下明确接受；只有该 POST 可创建匿名 HttpOnly session。canonical self-accept 稳定拒绝，同一无序关系只保留一条。接受只建立私密连接，不自动创建同旗 Challenge；任何一方仍须先完成 Daily/Practice，再从结果明确创建现有 Challenge link。
- Account 私密展示已接受关系、完成的非取消 Challenge/Rematch 数量和 distinct UTC shared days；不返回对方 session/account/result/Challenge ID、私密昵称、邮箱、OAuth 身份、画作、分数或 token。公开名称仅在对方当前公开于默认公开/可退出的 Draw Ranking 或主动加入的 Recall Ranking 时复用。
- Friend Invite 创建、轮换、打开、接受、复制、系统分享、列表和刷新全部零权益、零概率、零商业化；账号合并折叠重复/自关系，导出仅保留角色/时间/公开名称/聚合，删除级联移除关系而不删除对方数据。好友搜索、通知、公开 Profile、League/Party 直达、聊天和 referral attribution 仍属于后续独立增量。
- Increment 42 在 Account 接入最多 25 名 active（含 Owner）和 25 个 pending 的 Private League。创建/加入要求恢复档案与当前公开审核名称，支持 open/approval；Owner 可审批、拒绝、移除、切换策略、轮换 capability 和关闭，普通成员可明确退出。
- League Today/7 Days 只统计当前可验证 Daily Draw，active 未完成成员仍显示；离开、移除和关闭保存有界退出快照。成员 dialog 只投影公开昵称、Map、Sticker、Trophy 和聚合 Stats，不返回作品、恢复信息、OAuth 姓名、session、owner ID 或 token。
- `/league/[token]/` 的公开 GET 不创建 Cookie 或身份，加入必须显式 POST 且要求 existing recovery profile。League create/join/manage/ranking/profile/copy/share 全部零权益、零概率、零商业化；合并折叠重复 membership，最小导出不含 ID/token，删除 Owner 关闭 League、删除成员执行退出。
- Party 私人房间现已在本地支持 2–6 人 Draw / Recall，以及精确四人的 Spy；三种模式共享 Host 设置、八位短码、高熵邀请、Ready、重连与版本锁定 Flag Pools。Host 可选 Classics、Whole World、本人永久 Growth Pack 或当前 Live Event；所有玩家可使用已冻结 snapshot，选择不转移权益。Draw/Recall 使用 90 秒绘画、服务器评分/分差伤害和最多十轮，Recall 另有 900ms prepare 与 3.5/2.5/1.5 秒一次性同步闪现；Spy 使用四轮均衡角色/区域、四个 45 秒顺序区域、服务端裁剪、30 秒私密投票与 Points。completed 三模式已接入参与者私密全回合 Recap；公开 capability 必须逐人同意后由 Host 明确发布，且可撤回/轮换/撤销。Spy 四会话、Flag Pools 参与者/移动端与 Recap 完整真实浏览器，以及生产级 Supabase/多实例/负载仍属于发布门禁。

#### H. 内容、社区与信任（MVP/v1.1）

- FAQ 解释玩法、工具、每日机制、移动端支持和学习价值。
- About 展示使命、产品方法、编辑/国旗数据标准、更新时间、团队角色和联系渠道。
- Privacy、Terms 必须在所有页面可达，并在账户、分析或公开社交功能上线前更新。
- v1.1 可加入 Discord、YouTube、TikTok、Instagram、X 等社区入口，但必须由运营确认真实账号。

### User Stories 与 Acceptance Criteria

#### US-01 每日绘画

作为轻度玩家，我想看到一个当天国家并立即绘制，以便在几分钟内完成挑战。

- 页面首次可交互后无需登录即可画图。
- 同一日期和时区策略下所有用户得到同一国家。
- 画布在 390/768/1440px 均不横向溢出。
- 触摸滑动在画布内绘图，不触发页面滚动。

#### US-02 使用工具修正作品

作为玩家，我想切换颜色、形状、橡皮与撤销，以便更准确地重建国旗。

- 工具互斥状态在点击后立即可见。
- Undo 至少保存最近 25 个步骤；空历史点击不报错。
- Clear 可被 Undo 恢复。
- 自定义颜色、画笔大小与键盘快捷键均有可访问名称。

#### US-03 揭晓和理解评分

作为玩家，我想把作品与标准答案并排比较，以便理解记忆偏差。

- Reveal 后提交画布并显示用户图、标准旗、服务器整数分与反馈；正常网络下目标响应 ≤1s。
- 每日首次结果按匿名会话写入服务器数据库，刷新后可恢复；重复提交返回原结果，不重复计分。
- 同一画布在同一算法版本下分数一致。
- Daily Reveal 只计一次，Practice 可重复。

#### US-04 建立回访习惯

作为回访玩家，我想看到今日分、最佳分和连续天数，以便跟踪进步。

- Today、Best、Streak 的定义和时区一致。
- 缺失日期会中断连续天数；Practice 不增加 Streak。
- 服务不可用、返回无效数据或请求失败时显示可重试错误，不以伪造本地结果替代服务器状态。

#### US-05 移动端游玩

作为移动用户，我想用手指完成完整一局，以便无需电脑。

- 所有主要按钮触控目标建议 ≥44×44 CSS px。
- 390px 宽度下导航可横向滚动，核心游戏无页面级横向滚动。
- 页面旋转或窗口改变后画布内容不丢失。

#### US-06 了解产品与数据使用

作为谨慎用户，我想在游玩前后访问 About、Privacy、Terms，以便理解产品主体和数据处理。

- 三个页面从全站导航一跳可达，返回游戏一跳可达。
- Privacy 明确列出本地存储、服务器日志、分析、第三方、保留期、权利、儿童与联系渠道。
- 文档显示生效/更新时间和负责人；内容变化进入版本记录。

#### US-07 搜索发现

作为从搜索引擎进入的用户，我想快速确认这是 Vexle 国旗绘画游戏，以便直接开始。

- 首页 title、description、H1 自然地从 `Vexle` 开始。
- 首页正文 `Vexle` 密度 3%–5%，且每次发布自动检测；不得通过隐藏或无意义重复凑密度。
- 每个页面仅一个主题 H1；H2/H3 覆盖主要问题与相关词。
- canonical、sitemap、robots、OG、Twitter 和 JSON-LD 可被抓取。

#### US-08 Build 与 Packs（后续）

作为学习者/收集者，我想通过结构化拼旗和题包获得不同难度与长期目标。

- Build 在 6 次内提供一致、可解释反馈。
- 完成态 Build 进入独立 `kind="build"` Stats；支持 All/Daily/Practice/Packs/Archive、六项概览、
  Today/7 Days/30 Days/All Time、连续 30 日、本周、七个结果桶和签名快照历史。
- Build Stats 对当前及冻结 v1/v2/v3 来源逐次重算；legacy/损坏记录分别计数并排除，
  过快/过慢但内部一致的完成局仍属于私密历史。
- Daily 必须匹配官方日期旗帜；Pack 必须让保存的 key/version/position/flag 精确命中已注册
  冻结 manifest。未知或错位内容 fail closed，当前 Pack 不能代替未登记的历史版本。
- Archive 必须由既有永久 unlock 授权，一个规范 owner/date 只有一个 run；显式 Start 前保持纯读，
  完成写入 `archive_no_growth` 零成长终态并只进入私密 Archive Build Stats/history。
- Build Stats 在设备端生成聚合文案与 1080×1350 PNG，不公开国家、结构、区域颜色、
  逐次反馈、精确时间、内部 ID 或权益状态；查看和分享都不产生权益。
- Packs 显示权限、进度、85% 盖章阈值、结束时间和奖励。
- 未登录用户可试玩免费内容；需要同步的动作前再提示登录。

#### US-09 异步好友 Challenge

作为竞争型玩家，我想邀请朋友画同一面旗并比较结果。

- 只有当前规范 owner 的已完成 Daily/Practice 结果可创建七天邀请；URL 不含 owner、结果、国家、分数、日期或昵称，数据库只保存分域摘要。
- GET 或链接预览不占座；接收方必须明确按下 `Accept & draw`，且发起人、合并后同一规范 owner 或第三位访客不能成为对手。
- 当前 Daily 分支在提交前不泄露国家、答案或发起人数据，并且不得创建第二次 Daily；已有 Daily 只在用户明确操作后绑定。
- 独立提交以 UUID `submissionRequestId` 幂等，第一次完成后不可替换；双方完成后只有参与者可比较作品、整数分、Grade 与胜负。
- 390×844 下接受、作答、错误恢复和三张比较图单列排列，主要操作 ≥44px、无页面级横向溢出；自由绘制 Canvas 仍是已知的指针输入限制，周边状态和结果必须可由键盘与读屏理解。

#### US-10 Recall 统计与排行

作为视觉记忆玩家，我想用 Recall 自己的 0–450 量尺查看进步并自愿参与排行，而不把成绩误当成 Draw 百分比或被默认公开。

- `/stats/?mode=recall&recallMode=all|daily|practice|packs` 只聚合完成态 `recall-v1` run，并显示明确的 `/450` 量尺、四周期、30 日/本周趋势、Rank 分布和 Daily Recall Streak。
- Recall Stats 分享只在本地生成聚合文案与 1080×1350 卡片，不包含逐轮答案、上色、精确响应时间或内部身份字段。
- Today / 7 Days Recall 榜只纳入通过三轮完整性、服务器重算、模型来源、响应窗口与 publication gate 校验的 Daily Recall。
- 未完成当天有效 Daily Recall 时只显示参与人数；公开行、成绩和私密名次保持锁定。
- Display Name 可以与 Draw 榜共享，但 `recallRankingVisible` 默认 false、独立 opt-in，且可随时 unpublish；切换可见性不会改变任何成长或 Pack 权益。
- 桌面与 390×844 移动端必须无页面级横向溢出，模式/周期切换和退出公开榜触控目标不低于 44px；`/stats/` 与 `/rankings/recall/` 必须 `noindex, nofollow`，不得改变首页 SEO 基线。

#### US-11 私密整理与导出 Gallery

作为希望整理自己作品的玩家，我想隐藏不想在默认视图看到的画作、随时恢复，并一次下载所选原图，以便在不删除成绩或公开作品集的前提下管理私人记录。

- `Visible` 与 `Hidden` 页签显示各自最新作品数量；筛选、空态、加载中、失败重试、隐藏和恢复后都保持明确状态。
- 隐藏当前最新版后旧版本不得重新出现；恢复只恢复同一结果。新完成的同槽位作品默认可见，并成为新的 Gallery 最新项。
- 用户一次可选择 1–24 张已加载作品；导出成功下载包含原始 PNG 与白名单 manifest 的 ZIP，失败不产生部分文件。
- 隐藏/恢复、批量选择和 ZIP 下载不改变 Stats、World Map、Ranking、Daily 状态、成长概率、保底或任何内容权益；原有单结果 `Share result` 继续由用户主动触发。
- 390px 宽度下页签、选择工具条、卡片操作与确认对话框不产生页面级横向溢出；主要触控目标不低于 44px，复选框与状态变化具备可访问名称和 live feedback。

#### US-12 Participant-only Rematch / Challenge Back

作为已完成同旗 Challenge 的参与者，我想与同一个对手再画一次同一面冻结旗帜，以便在不公开作品或建立好友关系的情况下继续比较。

- 入口只出现在已完成 Compare，且仅原两位规范 owner 可见；creator 侧文案为 `Start a rematch`，另一位参与者侧为 `Challenge back`。guest、outsider、open、accepted、claimed、expired、cancelled、unavailable、ResultPanel、Replay、Gallery 与公开页面均不得显示。
- 打开原生 daisyUI dialog、关闭、Esc 或点击遮罩均不写入；只有明确确认才以严格 `{ "requestId": "UUID" }` 调用 `POST /api/v1/challenges/:token/rematches`。同一 requestId/父局重试返回同一 child；requestId 跨父局复用返回冲突。
- child 固定 `kind="rematch"`、`parentChallengeId`、`intendedOpponentId`、原两位 canonical participant 与父局 frozen provenance。创建时只建立 creator 的空 `mode="challenge"` entry；固定 intended opponent 明确接受时才原子创建或恢复其空 entry。父局 `sourceResultId` 仅继续作为根删除锚点，不能绑定到 child entry。
- 创建者可立即开始自己的 fresh Draw；指定对手只读打开后必须明确 `Accept rematch & draw` 才创建或恢复其 entry。任一方可先提交，双方完成前只能看到自己的保存/等待状态，不得读取对方作品、分数、Grade 或正确答案。
- 双方提交后沿用参与者私密 `You / Friend / Correct`、整数高分胜、同分平局的 Compare；每个完成 child 再次提供下一轮入口，但下一轮必须从该 child Compare 创建，禁止从祖先分叉。
- 390px 为单列、无根节点横向溢出，主要操作不少于 44px；dialog 有正确名称、焦点进入/恢复、Esc/遮罩关闭和状态播报。

#### US-13 私密 Challenge 链历史与显式取消

作为 Challenge 原参与者，我想从当前私密链接理解整条对局链、打开旧轮次，并在未完成时明确结束本局，以便不依赖公开 Profile、通知或被动过期管理我们之间的连续比赛。

- `Match history` 只在现有 Challenge 客户端确认 participant role 后加载；source/rematch 按 `Round N` 和必要时的 `Attempt N` 排序，当前项有 `Current`，已完成项才显示角色定向分数与 Win/Loss/Tie，未完成项只显示不剧透的粗粒度进度。
- 服务端只有在完整验证同一 canonical participant pair、frozen provenance、parent lifecycle、`sourceResultId`、无 cycle/fork 且总数 ≤64 后，才为其他轮次返回相对 capability URL；任一异常整链返回与 outsider 相同的 not found。
- eligible participant 只有在当前局 unfinished 且未过期时看到取消入口。确认 dialog 关闭、Esc、遮罩均零写入；`POST /api/v1/challenges/:token/cancel` 只接受严格 UUID requestId，同源、行锁、幂等且不删除 entry/result/Growth/完成轮次。
- History 的 Memory/Supabase 数据契约必须使用专用最小字段白名单；64 条链也不得读取或序列化 PNG、drawing timeline、reference、score breakdown、Grade、Growth 或完整 result row。
- 1280 桌面与 390×844 移动端 timeline/dialog 均无 document overflow，所有动作 ≥44px；Challenge 继续 noindex、无 canonical/sitemap/analytics，首页 SEO 内容与 metadata 不变。

### Non-Goals

- 全产品保持零商业化：不接入广告、付费、订阅、购买、付费兑换或分享换权益；保留的分享功能只由用户主动触发，所有扩展权益继续只来自有效游玩、里程碑、服务器概率或 12 步保底。
- MVP 不做原生 iOS/Android 应用、游戏下载器或桌面客户端。
- MVP 不做公开个人主页、聊天、用户上传公开内容和实时多人；所有扩展内容权益继续只由有效游玩、里程碑、服务器概率或 12 步保底产生，活动只能面向所有用户临时开放免费内容。
- MVP 不使用生成式 AI 生成标准国旗或决定最终评分。
- MVP 不保证历史/政治争议地区的权威裁定；国旗数据需有来源和编辑政策。
- 不为达到 3%–5% 密度进行关键词堆砌；自然可读性和页面意图优先。
- Increment 32 不建设公开 Gallery、全选全部历史、批量隐藏/删除、持久 ZIP 资产或公共对象存储 URL；这些能力必须另行评估隐私、保留期、撤销和滥用边界。
- Increment 34 不建设 Recall/Build/Pack/Archive Challenge、Party、League、好友关系、复赛、通知、公开对手作品或邀请/分享奖励；Events、Bounties、CMS、Mexico 发布和生产部署同样不在本增量范围。
- Increment 36 只覆盖原参与者之间的线性 Rematch；不包含商业化、好友图谱/搜索、通知、Party、公开 recap、自动创建/接受/分享、观看/获胜/概率/购买奖励或生产部署。
- Increment 37 不建设公开链历史、整链分享、逐条删除、好友图谱/搜索、通知、Party/League、旁观/公开 recap、Growth 回滚或任何商业化；当前只完成本地验收，未部署。

## 3. AI System Requirements (If Applicable)

### Applicability

MVP 不需要 AI。国旗答案由审核过的结构化数据/Canvas 绘制函数生成，评分为确定性图像比较；这更可复现、成本更低，也更容易解释。

### Tool Requirements

- MVP：Canvas API、确定性评分模块、单元测试样本，不调用外部 AI API。
- 可选探索：复杂徽章识别、绘画语义反馈或反作弊模型；进入研发前必须单独立项和隐私评估。

### Evaluation Strategy

- 评分黄金集：至少 100 张覆盖空白、正确色块、位置偏移、颜色接近、复杂徽章和恶意输入的样本。
- 确定性：同一浏览器输入重复 10 次结果完全一致。
- 排序质量：人工评审认为 A 明显优于 B 的样本对中，算法排序一致率建议 ≥90%。
- 公平性：复杂旗帜不得因细小官方徽章使可识别作品系统性低分；必要时按旗帜定义权重图。
- 若未来引入 AI，需额外定义准确率、延迟、成本、拒绝策略、可解释性和人工复核。

## 4. Technical Specifications

### Architecture Overview

#### MVP

- Web：Next.js 16 App Router、React 19、TypeScript 5.9；原生 CSS 负责品牌视觉，Tailwind CSS / daisyUI 用于 Tabs、Stats、Collapse、Progress、Alert、Modal 等标准交互组件。
- 游戏：客户端 Canvas 900×540 执行绘图、Undo、Flood Fill 和形状操作；服务器验证 PNG 尺寸、格式与大小，并完成权威评分。
- API：Next.js Route Handlers 提供日题、练习题、提交、分享、完整 Stats、健康检查和删除数据接口；使用 Zod 校验写请求及稳定的查询参数白名单。
- 数据：静态、共享的国旗定义与 UTC 日题选择；Supabase Postgres 保存匿名会话、每日/练习成绩、评分分项和 PNG Base64，浏览器不接触数据库密钥。
- 会话：随机 UUID 写入一年期 `HttpOnly`、`SameSite=Lax` cookie；不要求账户，也不把身份或分数放入 cookie。
- 页面：静态渲染首页、About、Privacy、Terms、robots、sitemap；元数据由 Next.js Metadata API 输出。
- 资产：favicon、OG 图和第三方收录徽章本地化，避免运行时跨域失败。

#### v2 目标架构

```mermaid
flowchart LR
  U["Browser / Canvas"] --> W["Next.js Web"]
  W --> API["Game API"]
  API --> DB["PostgreSQL"]
  API --> OBJ["Object Storage"]
  API --> CACHE["Redis / Session"]
  API --> AUTH["Google / Apple OAuth"]
  W <--> WS["Realtime Lobby Gateway"]
  WS --> CACHE
  ADMIN["Admin CMS"] --> API
  API --> OBS["Analytics / Error Monitoring"]
```

### Component Framework

| 前端组件 | 职责 |
|---|---|
| `SiteHeader` | 品牌、Play、About、Privacy、Terms、移动横向导航 |
| `HowToPlay` | 首次访问对话框、常驻三步玩法说明、本地已读状态、可重复打开与无障碍交互 |
| `FlagGame` | Daily/Practice/Bounty API 状态、提交与恢复、错误处理、键盘与画布调度；Bounty 分支绑定冻结 target provenance |
| `DrawingCanvas` | 响应式 Canvas 与 Pointer Events |
| `DrawingTools` | 颜色、工具、Undo/Clear、尺寸 |
| `ResultPanel` | 用户作品、标准答案、分数与版本化分项解释；Daily 提供 Today/Best/Streak/洞察，Bounty 只提供重试、返回 board 与合资格的显式 claim |
| `PracticeAttemptTimeline` | 在已完成的私密 Practice Result 内呈现全部尝试的稳定分页、按旗帜筛选、保存作品/参考/评分详情、旧比较复看与同旗再次练习；全部读取动作零权益 |
| `FaqSection` | 可索引 FAQ 与原生 disclosure |
| `SiteFooter` | 信任/收录徽章与外部链接 |
| `ContentPage` | About、Privacy、Terms 的一致壳层 |
| `RecallMode` | Daily/Practice/Pack 三轮服务器闪现、结构与区域作答、恢复、450 分、Streak、Sticker 和成长判定 |
| `RecallShareCenter` | Recall 完成态的无剧透系统分享、复制、30 天签名链接、1080×1350 本地 PNG 与文本回退 |
| `StatsDashboard` / `RecallStatsPanel` / `BuildStatsPanel` | 以判别式响应隔离 Draw 0–100、Recall 0–450 与 Build 1–6 尝试/0–100 best score；Recall 和 Build 均支持 All/Daily/Practice/Packs/Archive、四周期、30 日与本周 |
| `RecallDeepAnalysisPanel` | 在私密 Recall Stats 内提供逐轮、逐旗、逐 Pack 与签名分页 run 历史；桌面表格、移动列表和可展开三轮详情共用字段白名单 |
| `RecallStatsShareCenter` | 在设备端生成 Recall 聚合文案与 1080×1350 卡片，并提供系统分享、复制、下载与失败回退 |
| `BuildStatsHistory` | 在私密 Build Stats 内提供 owner/filter/source 绑定的签名快照分页历史；桌面表格、移动列表和可展开逐次反馈计数不公开原始结构/颜色或内部 ID |
| `BuildStatsShareCenter` | 在设备端生成 Build 聚合文案与 1080×1350 卡片，提供系统分享、复制、下载与失败回退，不创建公开 Stats URL |
| `DailyRanking` / `RecallRankingBoard` | Draw 在首页公开呈现 UTC Today Top 100、默认公开并支持 opt-out；Recall 独立提供 Today/7 Days、完成前锁定、opt-in/unpublish 和跨榜导航 |
| `BuildMode` | Daily/Practice/Pack 服务器 run、最多 6 次防剧透反馈、恢复、提前胜利、Sticker 与最终揭晓 |
| `GrowthRewardPanel` | 跨 Draw/Recall/Build 成长进度、概率、12 步保底、Archive Key、Pack 候选领取与已授权列表 |
| `PackLibrary` / `PackDetailClient` | Pack 搜索、Live/Open/Coming/Growth 四分区、服务端访问状态与 Event context、最佳分、Sticker Book、Trophy 和三玩法入口 |
| `EventSpotlight` / `EventDirectory` / `EventDetailClient` / `EventCountdown` | 首页活动发现、公开活动目录、稳定详情/历史页和以 `serverNow + performance.now()` 为基线的无障碍倒计时；不读取个人 Pack 进度或创建会话 |
| `DailyBountyBoard` / `BountyTargetCard` / `BountyProgressTicket` / `BountyPackChoice` | Daily 完成门槛、私密三目标 board、最佳分恢复、显式 target claim、3/3 后显式临时 Pack 选择与 UTC reset 倒计时 |
| `PrivateGallery` | 私密 Visible/Hidden 视图、最新作品筛选、revision 绑定游标、同会话缩略图、原图对话框、逐项隐藏/恢复、1–24 张 ZIP 导出、单结果主动分享和收藏架 |
| 后续 `PartyLobby` | 房间、回合、生命值、结果与重连 |

### Data Model

| 实体 | 核心字段 | MVP 存储 | v2 存储 |
|---|---|---|---|
| Flag | code, country, aliases, ratio, renderDefinition, difficulty, sourceVersion | 静态 TS | DB + 版本化 CDN |
| AnonymousSession | id, createdAt, lastSeenAt, publicDisplayName?, rankingVisible, recallRankingVisible, galleryRevision | Supabase Postgres；浏览器仅持有 HttpOnly UUID；Draw `rankingVisible` 默认 true、可随时 opt-out，空昵称使用不含账户标识的榜内匿名名；Recall 仍须独立 opt-in；Gallery revision 只用于失效私密分页游标 | 受管数据库/Redis |
| DailyPuzzle | dateKey, mode, flagCode, startsAt, endsAt | 服务器按 UTC 计算 | 可运营配置/CMS |
| DrawingResult | id, sessionId, puzzleId, dateKey?, mode, packKey?, packPosition?, bountyDateKey?, bountyTargetKey?, flag/model/hash provenance, score, algorithmVersion, scoreBreakdown, drawingPng, galleryHiddenAt?, createdAt | Supabase Postgres；Bounty 冻结来源必须成对完整且从普通 Stats/Gallery/分享等 projector 排除；`galleryHiddenAt` 是可逆私密展示状态 | 对象存储 + DB 元数据 |
| PracticeAttemptPage | canonical owner, country?, snapshotAt, lastCreatedAt, lastResultId, limit | 不另建尝试表；只从既有 `mode="practice"` results 生成 owner/filter/page-size/snapshot 绑定的 HMAC keyset 页 | DB 索引/RPC + 可重建私密投影 |
| UserStats | today, best, streak, playedDaily, practiceCount | 按 Postgres 结果实时计算 | DB 聚合/缓存 |
| DailyResultInsights | percentile, comparisonCount, personalBest, isPersonalBest, nextDailyAt, calculatedAt | 按同日同评分版本结果实时计算 | DB 预聚合/缓存 |
| StatsDashboard | mode, recallMode?, buildMode?, discriminated scale, overview, periods, recent30Days, currentWeek, modes | Draw 从结果、Recall 从完成 run、Build 从严格重算的 run/attempt 实时计算；0–100、0–450 与 1–6 尝试严格隔离 | DB 预聚合/缓存 |
| TrainingGoal | sessionId, family, scope, targetActiveDays, rulesVersion, createdAt, updatedAt | 规范 owner 下的私密配置；进度从 Stats `currentWeek` 事实实时派生，不另存计数 | DB 配置 + 可重建统计投影 |
| DailyRanking / RecallRanking | period, window, entries, privatePosition, publicProfile | Draw 与通过严格完整性校验的 Daily Recall 分别实时计算 | DB 预聚合/缓存 + 账户 Profile |
| RecallRun / Round | mode, packKey?, serverWindows, templates, colors, points, streak | Supabase Postgres | DB + 内容版本 |
| BuildRun / Attempt | mode, packKey?, puzzle, status, attemptIndex, template, colors, feedback | Supabase Postgres | DB + Pack/CMS 题目 |
| PlayProgress | totalSteps, guaranteeSteps, dailyPracticeSteps, archiveKeys | Supabase Postgres | 账户合并账本 |
| GrowthRewardClaim | source, probability, candidates, selectedPack, status | Supabase Postgres | 账户待领取队列 |
| AccessGrant | entitlementKey, source, grantedAt, endsAt, revokedAt | Supabase Postgres；保存永久 Growth 与有效期明确的 Bounty 个人授权，Event overlay 永不落入此表 | 账户权益解析器 |
| Pack | slug, title, description, flags, accessType, contentVersion | 版本化 TypeScript 内容；`accessType` 仅为 open/growth | DB/CMS |
| EventManifest | key, slug, title, packKey, frozenPackContentVersion, startsAt, endsAt, postEventAccess | 不可变 `live-event-v1` TypeScript 公共内容；无 participant/owner/grant 字段 | 后续独立评审的 DB/CMS 发布流 |
| BountyBoard / Target | dateKey, rulesVersion, contentHash, flagCode, modelVersion, canonicalAssetHash, algorithmVersion, threshold | Supabase Postgres；UTC 日级不可变全局三目标 board，浏览器只读取当前规范 owner 的私密投影 | DB + 版本化内容 |
| BountyResult / Claim / Reward | ownerId, dateKey, targetKey, resultId, bestScore, requestId, growthSteps, rewardStatus, selectedPack, endsAt | Supabase Postgres；结果、目标领取与终态奖励分别幂等，合并/导出/删除覆盖 owner 事实 | 账户私密权益账本 |
| PackProgress / Trophy | sessionId, packKey, flagCode, bestScore, stickerEarnedAt, trophyEarnedAt | Supabase Postgres | 账户合并收藏 |
| DrawChallenge | id, tokenHash, creatorId, opponentId?, challengeKind, parentChallengeId?, intendedOpponentId?, sourceResultId?, sourceMode, frozen flag/model/hash/algorithm/Grade rules, rulesVersion, status, cancelReason?, expiresAt | Supabase Postgres；根邀请为 `source`，复赛为 `rematch`；令牌只存分域摘要，每个父局最多一个未取消 child，expired 只由服务器时间投影，显式替代使用 `expired_replaced` | DB + 可审计线性生命周期 |
| DrawChallengeEntry | challengeId, participantId, entryMode, resultId?, submissionRequestId?, completedAt? | Supabase Postgres；每个参与者唯一；Rematch 创建时只写 creator 空 `mode="challenge"` entry，intended opponent 明确接受时才原子创建/恢复其空 entry；双方首次独立提交与各自 result 绑定原子且不可替换 | DB + 账户合并/删除 |
| Lobby | code, ownerId, players, rules, roundState, expiresAt | 无 | Redis + DB 结果 |
| Consent | userId/sessionId, region, purpose, version, timestamp | 必要时本地 | DB/Consent Platform |

### Integration Points

- MVP：内建 Game API 与 Supabase Postgres 持久化；可选隐私友好分析、错误监控和托管。
- v1.1：Search Console、站点分析、分享图生成、反馈/联系邮箱。
- v2：OAuth、数据库、对象存储、排行榜、有效游玩成长权益账本和内容管理。
- v2/v3：WebSocket 实时房间、限流、昵称审核、举报与客服工具。

### 已实现 API（MVP）

- `GET /api/v1/health`：数据库健康检查。
- `GET /api/v1/puzzles/daily`：返回 UTC 日题、是否完成、可恢复结果、统计，以及已完成 Daily 的 `dailyInsights`；首个随机会话跳过必为空的结果读取，回访会话将规范 owner 解析与私密 Daily 投影压在同一网络轮次，规范 owner 不同时才丢弃 raw 投影并重读。幂等 session create/touch 由 Next 保证在响应后完成，后续 mutation 仍会在写入前确保 session。路由不加载评分/Bounty/提交模块，继续 `private, no-store`、按 Cookie 区分，并用聚合 `Server-Timing` 与 `X-Vexle-Daily-Duration` 暴露服务端耗时。
- `GET /api/v1/puzzles/practice?exclude=:flagCode`：返回不同于当前国旗的练习题。
- `GET /api/v1/puzzles/practice/hint?puzzleId=:practicePuzzleId`：返回防剧透结构提示。
- `POST /api/v1/puzzles/practice/skip`：跳过当前练习题，不写入结果与统计。
- `GET /api/v1/practice/attempts?country=:flagCode&limit=1..24&cursor=...`：返回当前规范 owner 的私密 Practice 尝试摘要、可用旗帜筛选与稳定快照分页；列表不返回 PNG、原始 Replay 时间线或内部 owner/session ID。
- `GET /api/v1/practice/attempts/:resultId`：只向结果 owner 返回一个已存在 Practice 结果的完整比较投影，用于复看保存作品、正确参考、评分分项与 Replay；读取不创建或重算结果。
- `POST /api/v1/results`：接收 `puzzleId`、`mode`、`drawingDataUrl`、题目返回的模型版本/摘要，以及 Pack 时的内容版本；服务器拒绝过期内容并使用当前 `spatial-colour-v4` 评分，返回持久化 `scoreBreakdown`，Daily 幂等，并为同日、同算法、同模型来源的 Daily 返回百分位、个人最佳与服务器重置时间。
- `GET /api/v1/stats/me?mode=all|daily|practice|recall|build|packs|archive&recallMode=all|daily|practice|packs|archive&buildMode=all|daily|practice|packs|archive`：Draw 返回 0–100；Recall 返回独立 0–450；Build 返回独立 1–6 次尝试、0–100 best score、完成/胜率、四周期、30 日、本周与七桶分布。两个子筛选只在各自主模式合法且不能组合；All Draw 与 Pack Draw 永不混入 Recall/Build。
- `GET|DELETE /api/v1/stats/goals?family=draw|recall|build&scope=...` 与 `PUT /api/v1/stats/goals`：读取、移除或以严格 JSON `family + scope + targetActiveDays` 设置当前规范 owner 的私密每周活跃天数目标；目标只接受整数 1–7，Draw 支持 All/Daily/Practice/Packs/Archive，Recall 与 Build 支持 All/Daily/Practice/Packs，响应为 `private, no-store` 且写/删执行完整同源校验。
- `GET /api/v1/stats/build/history?mode=all|daily|practice|packs|archive&limit=1..24&cursor=...`：返回规范 owner 的严格验证 Build 历史；Archive 保留历史题日并按服务器完成日进入趋势，默认 8 条，使用绑定 owner、筛选、页大小、快照和源摘要的 HMAC 游标，不返回内部 ID、原始结构/颜色或权益字段。
- `GET /api/v1/build/archive/:dateKey`：纯读取当前规范 owner 已解锁历史日期的安全 puzzle identity 与唯一 Build run 或 `null`；不创建 run、不消费 Key、不补跑奖励，锁定/当前/未来/非法日期 fail closed。
- `GET /api/v1/rankings/daily`（兼容 `?period=today`）：所有访客均可读取当前评分/模型/发布门禁下的 UTC Today 服务器排序和最多 100 行默认公开用户名/匿名名与成绩；完整人数与 `nextDailyAt` 始终返回。玩家可明确退出公开榜。未完成当天 Daily 时仍隐藏当天国家、访客成绩、Grade 和私密名次，完成后才补充这些本人字段。`period=7-days` 与其他周期返回 `400 INVALID_RANKING_PERIOD`。
- `GET /api/v1/rankings/recall?period=today|7-days`：对候选 Daily Recall 重新执行 run/round 完整性、确定性题目、服务器计分、来源、响应时间与 publication gate 校验；当前访客完成前仅返回参与人数，完成后返回公开白名单字段和私密名次。
- `PATCH /api/v1/rankings/recall/profile`：共享现有合法 Display Name，但以独立 `recallRankingVisible` consent 加入 Recall 榜；`visible:false` 可随时退出且不要求重新完成 Daily Recall。
- `GET /api/v1/recall/daily`、`POST /api/v1/recall/runs` 与 run/round 子路由：Daily Draw 解锁、三轮服务器窗口、结构保存、区域提交、450 分、恢复、Recall Streak 与有效游玩成长步数。
- `POST /api/v1/recall/shares`、`GET /api/v1/recall/shares/:token`：仅由 owner 为已完成 Recall 创建 30 天签名链接，并通过字段级净化公开无剧透结果；公开读取不创建会话，分享不改变任何权益。
- `POST /api/v1/build/runs`、`GET /api/v1/build/runs/:runId`、`POST /api/v1/build/runs/:runId/attempts`：Daily/Practice/Pack Classic Build 创建、恢复、最多六次原子反馈和完成后成长/收藏判定。
- `GET /api/v1/growth`、`POST /api/v1/growth/claims/:claimId`：读取统一成长进度、Archive Key、待领取候选和 Pack 授权，并从最多三个服务器候选中领取一个永久权益。
- `GET /api/v1/packs`、`GET /api/v1/packs/:slug`、`GET /api/v1/packs/:slug/draw`：搜索 Pack、读取服务端权限、Event context、Sticker Book/Trophy，并创建授权校验后的 Pack Draw；Pack 列表按 Live/Open/Coming/Growth 返回且不重复 Pack。
- `GET /api/v1/events`：公开返回全部 Live/Upcoming/Past Event 白名单投影和服务器时间；不读取或创建 session，使用 `Cache-Control: no-store`，不发送 `Set-Cookie` 或 `Vary: Cookie`。
- `GET /api/v1/events/active`：公开返回当前 Live Event 与最近 Upcoming Event，供首页 spotlight 使用；任意访客 cookie 不改变响应字段，也不产生个人 grant 或其他写入。
- `GET /api/v1/bounties/today`：返回当前规范 owner 的 Daily 解锁状态、冻结三目标、每目标最佳分/可领取状态、ticket 进度、奖励状态、`serverNow` 与 `nextDailyAt`；所有分支均为私密不缓存。
- `POST /api/v1/results` 的 `mode="bounty"` 分支：严格校验 board/target/puzzle/model/hash/timeline 来源并保存一次独立 Bounty 尝试；低于 65 分仍保留私密 best，但不自动 claim、发 Growth 或创建 grant。
- `POST /api/v1/bounties/:dateKey/claim`：严格 UUID requestId、同源与 bounded JSON；`claim_target` 原子领取当前 target，`claim_reward` 在 3/3 后显式选择合资格 Pack 或保存 `all_owned` 终态。
- `GET /api/v1/archive`、`POST /api/v1/archive/unlocks`、`GET /api/v1/archive/:dateKey`：读取历史 Daily、原子消费 Archive Key，并恢复已解锁的 Archive Draw。
- `GET /api/v1/gallery?visibility=visible|hidden&limit=12&cursor=...`：返回当前规范会话指定可见视图的私密作品元数据、Visible/Hidden 数量、筛选选项和 revision 绑定的固定快照分页信息；不在列表中传输原始 base64 画作。省略 `visibility` 时只返回 visible，旧数据库包装同样保持 visible-only。
- `GET /api/v1/gallery/items/:resultId/thumbnail`、`GET /api/v1/gallery/items/:resultId/drawing`：再次校验规范会话所有权，分别返回按需生成的 480×288 WebP 与原始 PNG，均为 `private, no-store`。
- `PATCH /api/v1/gallery/items/:resultId`：严格接收 `{ "hidden": boolean }`，完整同源校验后为当前规范 owner 幂等隐藏或恢复一项；非法、其他 owner 或不存在的结果统一使用不泄露归属的 404。
- `POST /api/v1/gallery/export`：严格接收 1–24 个互不重复的正安全整数 `resultIds`；完整同源并在数据库完成 owner、完整数量及 PNG 字节门槛校验后，一次性返回 ZIP。每张 PNG 最大 3 MiB，PNG 与 manifest 的未压缩总量最大 48 MiB；任一失败不返回部分归档。
- `POST /api/v1/challenges`：只为当前规范 owner 的已完成 Daily/Practice 结果创建或幂等恢复七天 Challenge；严格接收正整数 `resultId` 与 UUID `requestId`，返回私密邀请投影。
- `POST /api/v1/challenges/:token/rematches`：仅允许已完成父局的原两位参与者严格提交 `{ "requestId": "UUID" }`；在父局锁内创建或恢复唯一未取消 child，沿用 frozen provenance 和 canonical participant，生成七天新 token/digest，并只创建 creator 空 entry。已完成父局返回同一 child；已过期未完成 child 只在后续明确创建时原子替代。
- `GET /api/v1/challenges/:token`：返回按当前规范 owner、challenge kind 与服务器时间判别的 open/accepted/completed/expired/cancelled 投影；Rematch 创建者可立即画，指定对手只读查看并明确接受，outsider 使用通用关闭态且不建立会话。
- `POST /api/v1/challenges/:token/accept`：根邀请由第一个合法非 creator 规范 owner 明确占用；Rematch 只允许固定的 `intendedOpponentId` 执行 `Accept rematch & draw` 并原子创建或恢复其空 entry，其他 owner 不得替代。
- `POST /api/v1/challenges/:token/entries`：根邀请可明确绑定已有 Daily 或提交独立 Challenge；Rematch 的两位参与者都只提交自己的 fresh `mode="challenge"` entry。每份 entry 使用稳定 UUID `submissionRequestId`，首次 result + entry 原子绑定且 immutable；仅双方均完成后父局才进入 completed。
- `GET /api/v1/challenges/:token/result`：只向两个规范参与者返回完成比较；第三方不收到作品、分数、reference、结果 ID 或内部来源字段。
- `PATCH /api/v1/rankings/daily/profile`：可选设置两榜共享的 Display Name，并明确退出或重新加入默认公开的 Draw 榜；不要求先完成 Daily，执行同源保护、规范化、保留词检查和大小写无关唯一约束。
- `GET /api/v1/account/me`、`POST /api/v1/account/recovery`：读取可选恢复档案状态，或为当前匿名浏览器创建只展示一次完整恢复码的档案。
- `POST /api/v1/account/recovery/rotate`、`DELETE /api/v1/account/devices/:deviceId`：精确确认后轮换恢复码并使旧码/待确认预览失效，或逐个撤销非主浏览器；设备响应不包含 session ID 或指纹。
- `POST /api/v1/account/merge-preview`、`POST /api/v1/account/merge-anonymous`：以 `account-merge-v2` 先返回来源/目标/合并后摘要与冲突，再以 10 分钟一次性令牌原子确认；目标 Daily/Archive 和同 family/scope 的目标配置优先，来源无冲突的周目标继承，收藏与游玩权益取并集，已保存随机结果不重跑。
- `POST /api/v1/account/export`、`DELETE /api/v1/account`：以 `account-export-v2` 导出不含内部会话/秘密、但包含白名单化周目标配置的规范 JSON，或永久删除档案、目标配置、规范数据和全部链接浏览器。
- `DELETE /api/v1/data`：级联删除未连接匿名会话；已连接档案必须通过 Account 删除，避免只清一个浏览器却残留规范副本。
- 写/删接口执行同源校验；结果提交限制为每匿名会话 10 分钟 60 次；错误使用稳定 `code` 与可读 `message`。

### 后续 API（v2/v3）

- `POST /api/v1/lobbies`、`POST /api/v1/lobbies/:code/join`
- WebSocket：`lobby.state`、`round.start`、`round.lock`、`round.result`、`player.reconnected`
- 新增写接口必须有幂等策略、鉴权/匿名会话标识、限流和结构验证。

### Security & Privacy

#### MVP 数据处理

- Guest Play 默认不要求账户。玩家可主动创建一个使用单一“用户名或邮箱”标识和密码的账户；标识不验证、不触发邮件，密码只保存随机盐的版本化 scrypt 哈希。玩家 Google/Apple OAuth 路由固定返回 404。
- 提交后的绘画、服务器分数、题目标识、模式和时间按随机匿名会话存入 Supabase Postgres；用途在 Privacy 页面披露。
- 必要 cookie 仅保存随机 UUID，设置 HttpOnly、SameSite=Lax，并在生产环境设置 Secure。
- 用户可从 Privacy 页面删除未连接浏览器数据；已连接用户可从 Account 页面导出并删除档案及全部链接浏览器数据。
- 恢复码完整值只展示一次，服务端只存分域 HMAC 与末四位提示。恢复码持有人可发起合并预览，因此界面必须按密码级秘密提示；10 分钟合并令牌同样只存 HMAC、单次消费、重试幂等。
- 恢复码轮换原子替换 HMAC/提示并清除所有待确认合并令牌。账户设备只显示随机撤销 ID、链接/最后访问时间及 current/primary 状态；不采集设备名、指纹或位置。单设备撤销必须验证当前账户，主数据浏览器只能随全档案删除。
- 历史 OAuth identity 结构只用于兼容旧数据，不得重新渲染玩家控件或开放路由。运营者 OAuth 属于隔离的内容管理身份域，不改变玩家登录方式。
- 合并前只返回聚合预览，不移动数据；确认后才写规范会话链接。冲突规则固定版本化，合并审计不保存恢复码、绘画或 OAuth 信息。
- Draw 与 Recall 公开排行共享经过校验的 Display Name，但分别使用 `rankingVisible` 与 `recallRankingVisible`。Draw 默认公开并允许随时 opt-out，未设置名称时使用不含登录标识的 `Player NNN`；Recall 默认不公开并必须独立 opt-in。退出任一榜都不会删除私密成绩，也不会改变另一榜的可见设置。
- 账户合并以目标档案公开设置为准：目标已有 Display Name 时不继承来源；目标为空时只可继承来源昵称和既有 Draw 可见设置，来源 Recall consent 一律重置，目标 Recall consent 保持原值。导出包含两个公开可见位，删除同时清除两个 consent、Recall run 与排行来源数据。
- 周目标属于私密偏好，不是公开档案字段。`account-merge-v2` 对相同 family/scope 采用目标配置优先，对来源无冲突配置执行继承；`account-export-v2` 只输出 family、scope、targetActiveDays、rulesVersion、createdAt 和 updatedAt，匿名数据删除或全档案删除必须同步删除配置，旧 owner 不得继续读取。
- Gallery 的 `galleryHiddenAt` 随结果行进入规范 owner 合并和 `account-export-v2`，匿名删除或全档案删除随结果级联清除；隐藏不会删除原始画作、撤销既有单结果分享或从 Stats/Map/Ranking 移除事实。Gallery 读取、隐藏、恢复、选择、ZIP 下载与单结果分享都不增加有效游玩、成长步数、概率、保底、Archive Key、Pack access、Sticker 或 Trophy。
- Event definitions、目录、spotlight、倒计时与历史页是 cookie-invariant 公共内容，不进入 account export，也不创建个人 Event row 或 `access_grants`。`GET /api/v1/events` 与 `/active` 只返回 allowlist，统一 `no-store`，不得发送 `Set-Cookie` 或 `Vary: Cookie`；任意访客 cookie 都不能改变 projection。
- Event phase 和 Pack access 只接受服务器注入的 UTC 时间。客户端时间、timezone、localStorage、URL 和 drawing timeline 都不能证明活动期开始；Draw 在 `endsAt` 精确边界前执行写入预检，Recall/Build 的每次 mutation 在写入前验证现有永久权限或可信 live-created run 的 30 分钟 grace。
- Event 保持零商业化：不引入购买、订阅、广告、付费墙、虚拟货币、邀请计数、分享门槛、商业 multiplier 或 boost。活动浏览与派生开放均为零权益写入；合法 Pack 完成只沿用既有 capped Growth 与收藏规则。
- Bounty board/结果/claim/reward 是规范 owner 私有数据。读取和代表性错误固定 `Cache-Control: private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`；写入执行完整同源、严格 JSON、UUID 幂等与服务器 UTC 边界。响应不公开 raw Growth roll、内部 owner/result/source key；Bounty 结果不进入 Stats、Ranking、Streak、Map、Gallery、Replay、分享、Challenge、Pack progress、Sticker 或 Trophy。
- Challenge capability token 至少具备 256 bit 服务端派生熵，URL 不携带身份、结果、旗帜、分数、日期或昵称，数据库只存分域 digest。所有 Challenge JSON API 的 success/error 都必须使用 `Cache-Control: private, no-store`、在既有 `Vary` 上追加 `Cookie`，并发送 `Referrer-Policy: no-referrer`。
- `/challenge/[token]/` document 是完全 cookie-invariant 的 Next.js 16 App Router loading shell：服务端不解析 viewer、不返回 Challenge 状态/题目/参与者/作品/分数/reference，所有 viewer data 都由 hydration 后的客户端从 JSON API 获取。HTML 使用 `private, no-store` 与 `no-referrer`，保留 Next 16 自身的 RSC/router `Vary` 成员而不追加 `Cookie`；同时 `noindex, nofollow, nocache`、无 canonical、无 sitemap，并在读取任何路由数据前排除分析。
- Challenge open/accepted 响应按状态白名单投影，禁止先返回发起人作品、分数、Grade、timeline 或 reference 再用 CSS 隐藏。完成比较只向 creator/opponent 返回，不输出对方内部 result ID、owner、token digest、时间线、模型 hash 或 Growth 状态。
- Rematch 延续同一 HTML/JSON 隐私边界：所有 viewer projection 仅在 hydration 后读取；child URL、作品和比较只对父局原两位 canonical participant 开放。创建、接受、等待、刷新、比较、复制和系统分享不得进入 analytics；主动分享只传播当前 child 的私密 capability URL，不生成公开 recap。
- 账户合并迁移 Challenge owner；若 creator/opponent 或任一 Rematch 链上的两位参与者合并成同一规范 owner，相关链路转为 `void_self_merge` 并排除对应 Challenge Growth 来源。Account export 只包含本人私密状态与本人画作，不含 bearer token/digest 或对手画作；删除根 `sourceResultId` 或任一 owner 会使整条相关链失效，不删除另一参与者无关的普通结果或 Growth。
- Stats、排行读取、本地分享，以及加入/退出公开榜都不得调用 Growth、Pack 计分、Archive 或收藏写接口；这些行为不会增加步数、概率、保底、Key、Sticker、Trophy 或访问权益。
- Build Stats/历史只从规范 `build_runs / build_attempts` 派生；连接恢复档案后按去重后的
  canonical owner 重算，导出可包含底层记录，匿名/档案删除后聚合和历史立即归零。
- Build Stats 本地分享只含聚合完成数、胜率、尝试、best score 与 30 日趋势；国家、旗码、
  结构、颜色、反馈、精确时间、内部 ID、模型摘要和权益字段均不得进入分享资产。
- `/stats/` 与 `/rankings/recall/` 是个性化页面，必须 `noindex, nofollow`；Draw 排行只作为首页绘图工具台右侧的 hydration 后私密投影，旧 `/rankings/daily/` 固定返回 private/no-store 404，不提供独立文档或跳转。对应 API 使用 `private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`，公开排行只返回字段白名单。
- `/gallery/` 同样必须 `noindex, nofollow` 且不进入 sitemap；Gallery JSON、可见性写入、ZIP、缩略图和原图的成功/错误响应均为 `private, no-store` 并按 Cookie 区分。ZIP 只使用服务器生成的安全 ASCII 文件名，manifest 只含产品字段，不含内部身份或结果 ID。
- 服务器可能产生 IP、User-Agent、请求时间和 URL 日志；必须限定用途、访问权限与保留期。
- 分析默认最小化；启用非必要 cookie/持久标识前，根据投放地区实施同意或其他合法基础并完成法律复核。
- 外部徽章已本地化；外链点击不自动向第三方发送绘画或账户数据。

#### Privacy Policy 页面必须包含

1. 数据控制者/运营主体、联系邮箱与生效日期（主体和邮箱当前 TBD）。
2. 收集的数据类别：本地游戏数据、必要日志、可选分析，以及账户/社交数据（仅在对应功能上线后列入）。
3. 每类数据的目的、地区适用的法律基础、是否必需及拒绝后影响。
4. Cookie、服务器存储、SDK 和第三方服务清单。
5. 数据接收方、跨境传输机制、保留期和删除策略。
6. 用户访问、更正、删除、限制/反对、可携带、撤回同意和申诉渠道（依地区适用）。
7. 儿童条款：产品受众定位、年龄策略、家长通知/同意及删除流程；账户或公开社交功能上线前必须专项法律评估。
8. 自动化决策说明：游戏分数仅用于娱乐反馈，不产生法律或重大现实影响。
9. 安全措施、政策更新通知、历史版本和联系渠道。

#### 合规设计原则

- 数据最小化、目的限定、透明、准确、保留期限制和访问控制。
- 若服务面向或已知收集 13 岁以下美国儿童个人信息，必须在收集前完成 COPPA 范围判断、家长通知与可验证同意方案。
- CCPA/CPRA、GDPR、PIPL 等是否适用取决于运营主体、用户地区、规模和处理活动，必须由律师在上线账户、分析或公开社交功能前确认。
- 本文为产品需求，不替代法律意见。

### About、Team 与内容治理

#### About 页面框架

- H1：`About Vexle - Daily Flag Drawing Game`。
- 产品使命：通过主动绘制帮助用户学习国旗结构与地理知识。
- 产品方法：浏览器即玩、短时每日挑战、立即对比、无需账户的 MVP。
- 数据/编辑标准：国旗来源、争议地区处理、更新时间、纠错入口。
- 团队与责任：真实姓名未提供时使用角色说明，不虚构成员、资历或办公地点。
- 联系方式、文档更新时间、Play CTA。

#### 所需团队角色

| 角色 | 主要责任 | MVP 配置建议 |
|---|---|---:|
| Product Owner | 范围、优先级、指标、发布 | 1 |
| Frontend/Game Engineer | Canvas、响应式、Next.js、性能 | 1–2 |
| Backend/Realtime Engineer | MVP API/数据/安全；v2 账户、排行、Packs、Party | 1（MVP）/1–2（v2） |
| Product Designer | 交互、移动端、可访问性 | 0.5–1 |
| Flag Data Editor/Researcher | 国旗来源、别名、争议与版本 | 0.5 |
| QA Engineer | 浏览器、触控、评分黄金集、回归 | 0.5–1 |
| SEO/Content | 关键词、内容集群、内链、Search Console | 0.5 |
| Privacy/Legal Reviewer | 政策、儿童、账户、社交与地区合规 | 按里程碑外部评审 |
| Community/Support | 社区、举报、活动和客服 | v2 起 |

### SEO Layout

#### 关键词架构

- 主关键词：`Vexle`。
- 首页次关键词：`daily flag drawing game`、`flag drawing game`、`draw flag from memory`、`daily flag game`。
- 玩法页：`how to play Vexle`、`Vexle drawing tools`、`Vexle score`。
- 国家页：`draw the flag of [country]`、`[country] flag drawing game`。
- 题包/活动页：`Vexle flag packs`、`Vexle live flag event`、`Vexle daily flag bounties` 等与实际 Vexle 自有内容一致的意图词；不复制竞品 World Cup 名称、素材或 48 旗口径。

#### 首页发布规则

- Title：以 `Vexle` 开头，唯一、简洁、自然；当前为 `Vexle - Daily Flag Drawing Game`。
- Description：以 `Vexle` 开头并说明玩法/利益；当前为 `Vexle is a daily flag drawing game...`。
- H1：`Vexle — the daily flag drawing game.`；仅一个主 H1，直接说明产品品类。
- H2/H3：FAQ、玩法、工具、每日机制等 headings 自然包含 `Vexle` 或相关语义词。
- 主关键词密度公式：正文中 `Vexle` 不区分大小写次数 ÷ 英文词数；目标 3%–5%。当前首页 23/748 = 3.07%。
- QA 阻断：<3% 提示编辑补充真实说明；>5% 阻断发布并要求去重。隐藏文字仅可用于无障碍语义，不得用于批量堆词。
- Google 不使用 meta keywords；不添加该标签。

#### URL、内链和页面模板

- 使用小写、语义化、稳定 URL；一个意图对应一个 canonical。
- 首页链接到 About、Privacy、Terms、How to Play、主要模式和当期活动。
- 国家页反链到对应洲、结构类型、相似旗和练习入口。
- `/events/` 与每个 `/events/[slug]/` 使用稳定、唯一 canonical；Packs/活动页链接到旗帜详情与游戏，过期活动保留可索引总结，不直接删除有价值 URL。筛选和倒计时参数不进入 sitemap。
- `/bounties/` 使用单一稳定 canonical 并进入 sitemap；SSR/RSC 只输出通用玩法说明和 loading shell，目标、进度、结果、claimable ID 与 Pack choice 只在私密客户端 API 响应中出现。
- `/growth/` 使用单一稳定 canonical，但固定 `noindex, nofollow` 且不进入 sitemap；SSR/RSC 对任意 Cookie 字节一致，只输出通用解释与 loading shell，个人进度、candidate、grant、owner/result/claim 标识只允许由私密客户端 API 返回。
- 分页/筛选页若无独立价值，canonical 到主列表或 noindex。

#### Schema 与技术 SEO

| 页面 | JSON-LD | 关键技术项 |
|---|---|---|
| 首页 | WebSite、WebApplication、FAQPage、HowTo | canonical、OG、Twitter、唯一 H1、玩法步骤可见且与 JSON-LD 一致 |
| About | AboutPage/Organization（有真实主体后） | 编辑团队、更新时间、联系 |
| Privacy/Terms | WebPage | no 虚构主体，版本日期 |
| How to Play | HowTo（满足内容规则时） | 步骤可见、图文一致 |
| Pack/Event | CollectionPage/Event（真实事件时） | 状态、开始/结束、更新日期 |
| Daily Bounties | WebPage/BreadcrumbList | 唯一 title/description/canonical/H1；Cookie-invariant shell，不序列化私密 board |
| Growth Hub | 无个性化结构化数据 | 唯一 title/description/canonical/H1；`noindex, nofollow`、Cookie-invariant shell、不进 sitemap |
| Flag detail | Article/WebPage | 来源、编辑/复核、相关内链 |

- `robots.txt` 允许核心页并声明 sitemap；XML sitemap 只含 canonical、可索引、返回 200 的 URL。
- Event index 和每个不可变 Event slug 进入 sitemap。首页有意新增一个 `h2` Event spotlight，但不得改变 title、description、canonical、robots、唯一页面级 `h1`、既有 FAQ/Organization/WebSite/VideoGame JSON-LD 或 favicon；因此 Increment 38 不得被描述为“首页可见内容顺序完全不变”。
- Bounties 只新增 `/bounties/` 一个可索引 sitemap URL；Increment 39 不改变首页 title、description、canonical、robots、唯一 H1、既有 JSON-LD graph、favicon 或首页内容布局。
- Growth Hub 不新增 sitemap URL；Increment 40 只增加 Header/Footer 与结果级显式 Growth 导航，首页 title、description、canonical、robots、唯一 H1、既有 JSON-LD graph、favicon 与 SEO 正文结构不变。
- `lang=en`，国际化后使用独立 URL 与 hreflang。
- 图片有尺寸、alt 和现代格式；Canvas 结果不作为唯一可索引文字内容。
- Core Web Vitals 以真实用户数据为准；第三方脚本延后、最小化。
- 每次发布自动检查 title/description/H1/canonical/robots/schema/404/关键词密度。

### Analytics Event Plan

| 事件 | 关键参数 | 目的 |
|---|---|---|
| `game_view` | mode, puzzle_id, device | 入口与模式使用 |
| `drawing_started` | tool, elapsed_ms | 核心参与 |
| `tool_selected` | tool | 工具可发现性 |
| `reveal_completed` | mode, score_band, elapsed_ms | 主漏斗 |
| `practice_started` | source | Reveal 后行为 |
| `faq_opened` | question_id | 内容需求 |
| `share_created` | channel, mode | v1.1 增长 |
| `pack_opened` / `stamp_earned` | pack_id, flag_code | v2 收集 |
| `lobby_created` / `round_completed` | players, mode | v2/v3 社交 |

- 不在分析事件中发送完整画布、精确 IP、邮箱、OAuth token 或自由文本昵称。
- `/challenge/**` 在任何路由数据加载前完全排除分析，不发送 page view、`game_view`、创建、接受、完成或分享事件，防止 capability token、题目或参与状态进入采集链路。
- 事件命名、保留期、同意策略和供应商在上线前写入数据清单。

### Quality and Testing

- 单元：服务端 PNG 校验、精确/空白得分、日题幂等、streak、Practice、数据删除、过期题拒绝。
- 组件：工具互斥、按钮禁用、FAQ disclosure、导航 active、结果空态/揭晓态。
- API 集成：匿名 cookie、日题提交/去重/恢复、Practice、统计、同源保护和删除全链路。
- Recall Stats：0–450 量尺、All/Daily/Practice/Packs 过滤、无效完成态剔除、四周期、30 日、本周、Rank 分布、Daily Streak、本地分享和零权益副作用。
- Recall 深度分析：严格三轮重算、逐轮/旗/保存版本 Pack 聚合、历史快照分页、owner/filter/source 游标签名、跨会话隔离、损坏计数、fast/slow 私密保留、字段白名单和 Growth/Pack/Archive 零写入。
- Recall Ranking：Today/7 Days 固定排序、三轮严格完整性与重算、完成前锁定、公开字段白名单、独立 opt-in、随时 unpublish、共享昵称唯一性、合并/导出/删除和零权益副作用。
- Build Stats：`mode=build&buildMode=all|daily|practice|packs|archive` 返回 `kind="build"` 判别式响应；逐次严格重算、Archive date/puzzle/null-Pack/provenance 校验、legacy/损坏排除、fast/slow 私密保留、六项核心概览加排除计数、四周期、30 日、本周、七桶分布、owner 合并/导出/删除、签名快照历史、字段白名单、本地聚合分享和零权益副作用。Archive scope 只读显示活跃日，不提供周目标写操作。
- Weekly active-day goals：三 family/合法 scope 矩阵、1–7 边界、UTC 周一至周日、同日去重、跨周配置持久、无目标/进行中/已完成/编辑/移除、规范 owner 隔离、`account-merge-v2` 目标优先、`account-export-v2`、级联删除、私密缓存头、完整同源和分享/权益零副作用。
- Private Gallery：latest-before-visibility 去重、Visible/Hidden 计数、隐藏最新版不回退旧图、新结果默认可见并取代旧隐藏版本、hide/restore 幂等、revision 旧游标 409、owner/筛选/可见性篡改拒绝、跨 owner 统一 404、1/24/25 项及重复 ID、混合 owner 全有或全无、3 MiB/48 MiB 门槛、ZIP 顺序/文件名/manifest 白名单、账户合并/导出/删除和 Growth/概率/权益零副作用。
- Practice Attempt Timeline：只读既有 Practice results、owner/country/page-size/snapshot/last-tuple 绑定游标、同毫秒稳定顺序、跨 owner/篡改/过期来源拒绝、列表最小字段、详情完整比较、旧结果复看、同旗再次练习、筛选/分页/重试、账户 merge/delete 继承和 Growth/概率/保底/收藏/分享零写入。
- Daily Draw → Daily Recall handoff：完成 Daily 后的 available / active / completed 投影、刷新恢复一致、UTC 跨日、外来 localStorage run 拒绝、Practice/Pack/Archive/公开分享隔离、焦点转移、无自动开始，以及读取/点击前后 Growth、claims、grants、collection、ranking 与 share 状态完全不变。
- Async Draw Challenge：owner-only Daily/Practice 创建、确定性 requestId 重试、高熵 token/hash-at-rest、accept 竞态/自邀请、当前 Daily 无剧透与唯一 attempt、明确历史 Daily 绑定、UTC reset 保留画布并独立提交、冻结模型评分、原子 result+entry、submissionRequestId 幂等、胜/负/平局、参与者 compare、第三方关闭态、Challenge mode 全投影排除、账户合并/导出/删除、CSRF/大小/缓存/SEO/analytics 与所有非独立完成动作零权益。
- Participant-only Rematch：仅 completed participant Compare 有入口；角色文案、dialog 零写入、严格 requestId、父局锁与双方并发创建只产出一个 child、跨父局 requestId 冲突、已完成父局稳定返回、线性 next-round、过期 child 仅由明确创建原子替代，以及 GET/刷新不得自动创建或替代。
- Rematch Draw/Compare：同 frozen flag/model/hash/algorithm/Grade、同两位 canonical participant；create 只建立 creator 空 entry，intended opponent 明确接受时才原子创建/恢复其空 entry。随后任一方可先提交自己的 fresh result，首次 submissionRequestId immutable；双方完成前隔离对手画作/分数/Grade/reference，完成后沿用 You/Friend/Correct 与胜负平规则。
- Rematch Growth/隐私：create/open/close/accept/wait/refresh/compare/copy/share/cancel/expiry/replacement 零权益；每份合法独立 entry 至多一个既有 capped Practice-family Growth；无商业 multiplier/boost/invite credit。验证 private/no-store、`Vary: Cookie`、no-referrer、HTML cookie-invariant/noindex/no canonical/no sitemap/no analytics，以及 merge self-void、根删除链失效、本人导出白名单。
- Challenge HTTP 分层：逐一覆盖 JSON API 的 success/error private/no-store + `Vary: Cookie` + no-referrer；同一 token 在无 cookie、creator、opponent、outsider cookie 下返回相同的无 viewer data HTML loading shell，保留 Next 16 RSC `Vary` 且不含 `Cookie`。viewer-specific DOM 只能来自 hydration 后的客户端 API 响应。
- E2E：浏览器完成一局、刷新恢复、Practice 换题、Privacy 删除、控制台零错误。
- 视觉：1440/768/390 与基准截图逐区比较；Recall Stats/Ranking 已覆盖 1280×720 和 390×844 的模式页签、周期切换、空态、深度分析四维切换、真实三轮数据与历史展开、锁定态、公开设置与退出流程。连续 Load more 的长历史浏览器回归留到 staging 容量验收；根节点不得横向溢出且主要触控目标不低于 44px。浏览器扩展浮层不计入差异。
- 性能：Canvas 大色块 Fill、连续 Pointer Move、低端移动设备内存与主线程占用。
- SEO：渲染后 HTML、JSON-LD、sitemap、robots、canonical、关键词密度；个性化 `/stats/` 与 `/rankings/recall/` 必须保持 `noindex, nofollow`，同时确认首页 title、description、canonical、robots、唯一 H1、JSON-LD 和 favicon 未发生回归。
- 安全：依赖审计、CSP、XSS、开放重定向、OAuth state/PKCE、房间码枚举与限流（按版本）。

Increment 27 的实现与本地验收已经写入本基线：`npm run typecheck`、`npm run build`、`npm test` 和 `git diff --check` 通过，全量测试 222/222，生产构建 30 个静态页面。1280×720 / 390×844 的 Stats 空态、Recall 子模式切换、分享 Dialog、排行锁定态和独立隐私设置均无根节点横向溢出或控制台 warning/error；移动主要操作和排行昵称输入框不低于 46px，Stats 主操作最低 44px。首页 SEO 运行时仍为原 title/description、canonical `https://vexle.net`、`index, follow`、唯一 H1、单个 JSON-LD 与既有 favicon；两个个性化页面保持 `noindex, nofollow` 且不进入 sitemap。生产发布前还必须在真实 Supabase staging 验证新增迁移、索引、权限、并发、合并与删除语义。

Increment 28 的本地实现与验收已经写入本基线：私密深度分析在 Recall Stats 下复用 All / Daily / Practice / Packs，提供五项概览、By round / By flag / By Pack / Run history、严格三轮重算、损坏排除、签名快照分页和纯读零权益边界。`npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过，全量测试 234/234、专项 12/12、生产构建 30 个静态页面；成功与错误响应均为私密不缓存，来源历史变化使旧游标失效，越界时间戳被排除而不触发 500，焦点保留由可聚焦的 `aria-disabled` 加载态与组件回归锁定。1280×720 与 390×844 真实浏览器已覆盖空态、一局真实三轮 Practice、四维切换、历史展开、Enter/Space/方向键/Home/End 和桌面 Table / 移动 List；修复 daisyUI 默认列流后无根节点横向溢出，页签为 46px 且均关联同一存在的活动面板，控制台无 warning/error。首页 SEO 与 favicon 维持原基线，`/stats/` 继续 `noindex, nofollow` 且不进入 sitemap；真实 Supabase staging 的迁移、keyset/index、事务内建索引的写锁影响、RLS、并发、合并/删除与长历史容量仍是发布前阻断项。

Increment 29 的本地实现已写入本基线：`/stats/?mode=build&buildMode=all|daily|practice|packs`
使用独立 `kind="build"`，提供六项概览、Today/7 Days/30 Days/All Time、连续 30 个 UTC 日、
当前周和 solved-in-1..6 / failed 七桶分布；每个完成 run/attempt 按保存的 v1/v2/v3 模型与
Pack 内容版本严格重算，legacy 与损坏记录分别计数并排除，Growth 时间窗不影响私密历史。
`/api/v1/stats/build/history` 使用 owner/filter/page-size/snapshot/source 绑定的签名游标，默认
8 条、最大 24 条；桌面 Table 与移动 List 都可展开逐次 score/shape/三态反馈计数。独立 Build
Stats Share Center 在设备端生成聚合文案和 1080×1350 PNG，不创建公开 URL，不公开答案、
内部 ID 或权益字段。专项回归 23/23、全量测试 260/260、typecheck、生产构建和 diff 检查已
通过；全量内 HTTP 集成 2/2。运行时 HTML 证明首页 SEO/favicon 基线不变，`/stats` 仍 noindex
且不在 sitemap；响应式源码契约已通过。实时浏览器本地 URL 被环境安全策略阻止且未绕过，
因此 1280×720 / 390×844 像素级与控制台验收仍待发布门禁。本轮仅为本地实现，未部署；真实
Supabase staging 仍须验证 `202607180004_build_stats.sql` 的迁移/回滚、普通
`CREATE INDEX` 写锁、索引体积与 `EXPLAIN`、RLS、并发完成/合并/删除、分页及大历史 P95。

Increment 30 在不改变上述产品体验、SEO 或分享边界的前提下加固了 Build Stats 数据一致性。
`202607180005_build_stats_snapshot_rpc.sql` 以只授予 `service_role` 的版本化稳定 RPC，在单个
PostgreSQL 语句快照中返回 owner-scoped completed runs 与关联 attempts；Supabase adapter
只执行一次 RPC，并对版本、`snapshotAt`、响应形状与 attempt 归属 fail closed。现有严格
模型/Pack 重算、legacy/excluded、HMAC sourceHash 游标和客户端字段白名单保持不变。该增量
解决单次读取的混合 MVCC 快照，但没有消除每页 O(total) 的全量传输、哈希和重算；单 JSONB
响应大小、数据库/Node 内存、`statement_timeout` 与端到端 P95 仍须在 staging 容量数据验证。

### Increment 31：私密每周活跃天数目标（本地实现）

#### User Story 与体验状态

- 作为希望建立练习节奏的玩家，我可以在当前 Stats family 与 scope 内设置每周活跃 1–7 天的目标，以便看清本周是否按自己的节奏练习；该功能不要求连续天数，也不改变既有 Streak。
- 无目标时面板提供 1–7 天选择与保存；设置后展示目标、已完成天数、剩余天数和进度条；达到目标后展示完成态但仍允许编辑；移除后立即回到无目标态。family/scope 切换只读取对应配置，不把其他量纲或范围的目标误当成当前目标。
- Draw 合法 scope 为 All、Daily、Practice、Packs、Archive；Recall 与 Build 合法 scope 为 All、Daily、Practice、Packs。非法 family/scope、未知字段、小数以及 1–7 外数值必须拒绝，不能静默修正。

#### 计算契约与非目标

- `weekly-active-days-v1` 以 UTC 周一 00:00 至下周一 00:00 为窗口；一个自然日只要存在至少一次通过对应 Stats 严格口径的合法游玩即计 1 天，同一天多次游玩仍只计 1 天。Build 的 legacy 或 damaged run 已被统计层排除，因此不能推进目标。
- 数据库只持久化目标配置，不持久化、递增或重置完成天数。进度始终复用对应 Dashboard 的 `currentWeek.completedDays` 派生；跨周只更换统计窗口，配置继续保留，避免定时重置任务与第二份事实源。
- 该目标不是连续签到、任务、排行榜、挑战或商业化机制。设置、编辑、删除、查看和达成目标均不得增加 Growth 步数、随机概率、保底进度、Archive Key、Pack access、Sticker、Trophy 或其他权益，也不得进入公开排行、分享文案、分享卡或公开链接。

#### 身份、隐私与账户生命周期

- 目标配置绑定当前 HttpOnly 会话解析出的规范 owner；API 和 Stats 投影使用 `Cache-Control: private, no-store` 与 `Vary: Cookie`，客户端不能提交任意 session/account ID。写与删必须通过完整 scheme + host + port 同源检查。
- `account-merge-v2` 的冲突键为 family/scope：目标档案已有配置时目标胜出，来源配置不覆盖；来源无冲突配置继承到目标。预览、确认、幂等重试和合并审计必须使用同一 v2 规则，旧来源在确认后失去读取权。
- `account-export-v2` 只导出白名单化目标配置；未连接匿名数据删除、设备撤销后的 owner 边界和全档案删除遵循既有生命周期，全档案/匿名删除后不能残留目标。规则变化必须新增版本，不能原地改变历史语义。

#### 发布门禁

- Increment 31 当前只在本地实现，未部署。必须在真实 Supabase staging 通过 CLI 重放/回滚 `202607180006_stats_training_goals.sql`，验证约束、RLS、service-role 权限、旧/新 RPC 兼容包装、`account-merge-v2` 锁序与目标优先冲突、`account-export-v2` 白名单，以及并发设置/删除/合并/全档案删除。
- staging 还需连同未发布的 `202607180004_build_stats.sql` 与 `202607180005_build_stats_snapshot_rpc.sql` 验证迁移顺序、原子登记、索引/RPC 权限、查询计划、写锁与回滚；Memory DB 或 mock 测试不能替代真实 PostgreSQL 证据。
- 发布候选必须在 1280×720 与 390×844 真实浏览器覆盖三 family、全部合法 scope、无目标/保存/刷新/编辑/删除/达成/错误重试，确认键盘焦点与读屏文案、主要触控目标不低于 44px、无根节点横向溢出且控制台无 warning/error。
- SEO 门禁保持既有首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 和内容布局不变；`/stats/` 继续 `noindex, nofollow` 且不进入 sitemap。通过 staging、浏览器、全量测试、typecheck、build 与 diff 检查前，不得把 Increment 31 描述为已上线。

### Increment 32：私密 Gallery 隐藏/恢复与选择导出（本地实现）

#### User Story 与体验状态

- Gallery 以 `Visible` / `Hidden` 页签组织同一规范 owner 的私密最新作品；每个页签显示独立数量、筛选结果与空态。卡片和原图 Dialog 都可逐项 Hide/Restore，操作成功后从新的 revision 快照重新加载。
- 卡片提供明确复选框；用户可选择当前已加载视图中的 1–24 张作品、选择已加载项、清空选择，并下载一次性 ZIP。切换可见视图或重新筛选时清空选择，避免把不可见旧状态误带入下一次导出。
- 既有 `View` 与 `Share result` 保留。隐藏不等于删除、取消分享或撤销成绩；Hidden 中的作品也仍由 owner 控制并可恢复、查看、分享或导出。

#### 可见性、分页与导出契约

- `gallery_hidden_at` 只记录 Gallery 展示状态。数据库先按既有槽位规则选最新版，再应用 visible/hidden 条件；隐藏最新版不能暴露旧图，新结果默认 `gallery_hidden_at = null` 并成为新的可见最新版。
- Gallery cursor v2 绑定规范 owner、visibility、标准化筛选、page size、`snapshotAt`、稳定 `(createdAt,id)` 边界与单调 owner revision。结果新增/删除/迁移或 hide/restore 后，旧 cursor 返回 `409 STALE_GALLERY_CURSOR`，客户端必须开启新快照。
- ZIP 规则版本为 `gallery-export-v1`。选择必须包含 1–24 个互不重复、正且为 JavaScript safe integer 的结果 ID；服务器按请求顺序生成 ASCII PNG 名称和 `manifest.json`。manifest 只含文件名、国家/旗码、模式、分数/等级、可空日期/Pack 标题、创建时间和 hidden 布尔值，不含内部 owner、session、account 或 result ID。
- 数据库在返回 base64 前验证当前 canonical owner、完整数量、每项解码 PNG 不超过 3 MiB、选择总量不超过 48 MiB；Node 将 manifest 计入同一 48 MiB 未压缩总门槛。任一项目未知、跨 owner 或超限时整包失败；不生成部分 ZIP、不持久化归档、不创建公开下载 URL。

#### 隐私、账户与权益边界

- `PATCH /api/v1/gallery/items/:resultId` 与 `POST /api/v1/gallery/export` 执行完整同源检查；严格 JSON 以外的额外字段、重复 ID 和越界数量 fail closed。所有 Gallery 成功与错误响应固定为 `private, no-store` 与 `Vary: Cookie`；其他 owner 与不存在项目统一 404，避免归属探测。
- 隐藏状态随 `results` 行参加规范账户合并和 `account-export-v2`；匿名删除与全档案删除随结果级联清除。合并或删除会推进 revision，使旧 owner/旧 cursor 不能继续读取。隐藏/恢复不改变底层 result，因此 Stats、Map、Ranking、Streak 与已有分享语义保持不变。
- 产品继续零商业化。浏览、筛选、隐藏、恢复、选择、下载 ZIP 或单结果分享均不计有效游玩，不增加或降低 Growth 步数、幸运概率、12 步保底、Archive Key、Pack access、Sticker、Trophy 或其他权益；既有分享仍只由用户主动触发。

#### 发布门禁

- 当前本地证据为 Gallery/账户/SQL/ZIP/响应式专项 41/41、全量 297/297（其中构建产物 HTTP 集成 2/2）、`npm run typecheck`、生产 `npm run build` 与 `git diff --check` 全部通过；构建保持 30 个静态页面。最终构建 HTML 已确认首页既有 title/description/canonical、`index, follow`、唯一 H1、单个 JSON-LD 与 favicon 保持不变，`/gallery/` 为唯一 H1、`noindex, nofollow` 且不在 sitemap。响应式专项只能证明源码断点与 SSR 合同，不能替代以下真实浏览器门禁。
- Increment 32 当前只在本地实现，尚未部署。发布前必须在真实 Supabase staging 正向重放与回滚 `202607180007_gallery_visibility_export.sql`，验证列/约束/trigger、owner 锁、revision 单调性、visible-only 旧 RPC 包装、v2 page/set/export RPC 的 `service_role`-only 权限、RLS、字节门槛、并发提交/隐藏/恢复/合并/删除以及旧游标 409。
- 48 MiB 二进制转为 base64 理论上约 64 MiB 字符数据，尚未计 JSONB/JSON、客户端副本、manifest、ZIP 输出和 HTTP 缓冲；staging 必须记录数据库 decode/内存/超时、RPC payload、Node RSS 峰值、生成耗时、网络传输、`statement_timeout` 与 API P95。超标时降低同步上限或改用受控流式/异步私有导出，不能直接放宽门槛。
- staging 需按真实顺序与尚未发布的 `004/005/006` 联合执行，检查 migration history、函数签名、权限 catalog、回滚和滚动发布兼容；Memory DB、静态 SQL 检查和 Node ZIP 单测不能替代真实 PostgreSQL/Supabase 证据。
- 1280×720 与 390×844 真实浏览器必须覆盖 Visible/Hidden、筛选、分页、隐藏/恢复、跨 revision 刷新、1 与 24 项选择、ZIP 下载/失败、键盘/读屏/焦点、44px 触控、长文案、慢网和错误重试；页面根节点横向溢出为 0，控制台无 warning/error。
- 首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 和 SEO 内容布局不得改变；`/gallery/` 继续 `noindex, nofollow` 且不进入 sitemap。专项/API/账户/零权益回归、全量测试、typecheck、生产 build、diff、staging 与真实浏览器证据全部通过前，不得描述为已上线。

### Increment 33：Daily Draw → Daily Recall 状态交接（本地实现）

#### User Story 与状态投影

- 完成当天 Daily Draw 后，结果页直接给出明确的 Recall 下一步：尚无 run 时显示 `Continue to Daily Recall`，已有未完成 run 时显示 `Resume Daily Recall`；Recall 已完成或 Daily 尚未完成时不显示交接动作。
- 权威状态由服务器基于当前规范 owner、服务器 UTC `dateKey`、当天 Daily Draw result 和当天 Daily Recall run 纯读取：`locked`、`available`、`active`、`completed`。昨日 run、客户端时钟和 localStorage 中过期或其他 owner 的 run ID 都不能改变投影。
- 新提交与刷新恢复的 Daily 结果必须返回同一投影；Practice、Pack、Archive、Gallery、Stats、Ranking 和公开 Draw/Recall share 不返回也不渲染该私密状态。

#### 交互与无自动开始边界

- 点击 Continue/Resume 只在原页面切换到既有 Recall surface，并把键盘焦点移动到可编程聚焦的 Recall 入口；返回 Draw 后已保存结果保持不变。
- `available` 不创建 run，也不自动开始首轮闪现；用户仍须在 Recall intro 明确按下 `Start Daily Recall`。`active` 只触发现有服务器 owner 恢复流程，客户端 run 提示不能授权访问。
- Recall surface 报告最新服务器状态后，结果页交接投影同步更新；完成态不得残留过期的 Resume 操作。

#### 隐私、账户与权益边界

- 投影是现有 Daily Draw/Recall 事实的派生视图，不新增表、迁移、账户合并规则、导出字段或删除规则。规范 owner 合并、删除或 UTC 换日会在下一次服务器读取自然反映。
- 私密 Daily/Recall 响应的成功与代表性错误均须为 `Cache-Control: private, no-store` 和 `Vary: Cookie`。handoff 状态不进入 URL、metadata、analytics、Replay、Gallery ZIP、Stats 卡、Ranking 行或任何公开分享投影。
- 加载结果、读取状态、点击 Continue/Resume、切换模式和返回 Draw 都是纯读/本地导航：不得创建或修复 Recall run，不得触发 Growth、概率、保底、Archive Key、claims、Pack access、Sticker、Trophy、排行 consent 或分享。只有真正完成且合法的 Daily Recall run 继续使用既有 `growth-v2`。

#### 发布门禁

- Increment 33 当前只在本地工作区实现，尚未部署；它不新增数据库迁移，真实 Supabase staging 与生产发布仍未验收。
- 本地专项 5/5、全量测试 303/303、`npm run typecheck`、生产 `npm run build` 与 `git diff --check` 均已通过，生产构建保持 30 个静态页面。回归覆盖 fresh Daily completion → Continue、active run → Resume、completed → 无动作、UTC 日隔离、Practice/Pack/Archive 隔离、纯读零权益与私密缓存头。
- 1280×720 与 390×844 真实浏览器已验证 Continue/Resume/完成后隐藏、焦点进入 Recall surface 但不自动激活 Start、返回 Draw 保留结果、窄屏动作纵向排列、触控高度至少 44px、根节点零横向溢出且控制台零 warning/error。
- 最终生产预览与上一版基线逐项比对后，首页 title、description、canonical、robots、唯一 H1、单个 JSON-LD、favicon 与 SEO 内容布局均未变化，也未新增可索引 URL 或 sitemap 项。上述证据只代表本地验收，不代表已上线。

### Increment 34：私密异步同旗 Draw Challenge（本地验收通过，尚未部署）

#### User Story 与完整流程

- 已完成的私密 Daily/Practice 结果在 Share Center 之后显示 `Challenge a friend`。打开 Modal 不写数据；明确点击 `Create private invite` 才以稳定 UUID `requestId` 创建或恢复七天邀请，并提供系统分享、复制、手动复制和状态入口。
- 接收方打开 `/challenge/[token]/` 只看到安全邀请状态。GET/预览不占座；明确 `Accept & draw` 后才由第一个非 creator 的规范 owner 获得唯一席位。creator、自我合并身份和第三位访客都不能读取对战内容。
- 当前 UTC Daily 在接受前隐藏国家、flag/model、reference 与 creator 成绩；已有匹配 Daily 只在 `Use my saved Daily result` 后绑定，未完成时复用唯一 Daily 流。若 UTC reset 发生在保存前，画布保留并要求明确 `Submit as challenge only`。
- Practice、source Daily 已越过 UTC 日界且没有可绑定历史 Daily 的接受者进入冻结的独立 Draw。独立结果保存为 `mode="challenge"`，使用现有 900×540 Canvas、完整工具、时间线验证和服务端评分，不复制缩水画板。
- 双方完成后只向参与者展示 `You / Friend / Correct reference`、整数分、Grade 和 `win/loss/tie`；分数相同即平局，不按时间或 Grade 破平。比较后可复制文本摘要或通过系统分享同一个私密 URL，不创建公开对手作品页。

#### 数据、公平与权益边界

- `draw-challenge-v1` 冻结 source flag、`flagModelVersion`、canonical hash、评分和 Grade 版本。令牌至少 256 bit 熵，URL 不含身份、结果、旗帜、分数、日期或昵称，数据库只存分域 digest。
- 接受后的 Canvas 必须解析创建时冻结的精确 model/hash，无法解析时 fail closed；Compare 的正确参考由服务器按同一冻结修订栅格化，只向参与者返回 PNG data URL，不暴露内部模型/hash。七天 TTL 只终止未完成的 `open/accepted` 邀请；已完成比较不因邀请 TTL 消失，但恢复时仍要求冻结修订可解析且通过当前 publication/compliance gate。
- Accept、Daily bind 和独立 submit 都是 canonical-owner/UUID 幂等操作；第一份完成 entry 不可替换。独立 result 插入、entry 绑定和 Challenge completion 是单一原子事务，失败或输掉竞态不能留下孤立 result、Gallery/Stats 行或 Growth source。
- 创建与独立结果配额在数据库事务内先锁定规范 session 再计数；Memory 实现序列化等价写入，应用层按规范 owner 对相同 create/submit 做 single-flight，避免并发重试先重复评分或绕过配额。
- `mode="challenge"` 明确排除 Draw Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 和通用 result share。创建、打开、接受、绑定、等待、比较、复制、系统分享、取消或过期均为零权益写入。
- 只有一份真正独立、完成并同时通过客户端时间线与服务器 accept→result 至少 750ms 校验的 Challenge Draw，可使用 `sourceType="challenge"` 请求至多 1 步 Practice-family Growth，并受共享日上限和 immutable entry 幂等键限制。绑定 Daily 沿用其原有 Growth，不产生第二次奖励。

#### 隐私、账户、SEO 与非目标

- 所有 Challenge JSON API success/error 使用 `Cache-Control: private, no-store`、`Vary: Cookie` 和 `Referrer-Policy: no-referrer`；写入执行完整同源校验。open/accepted API 投影不得序列化 creator 作品、分数、Grade、timeline 或 reference。
- JSON body 使用可处理 chunked request 的流式硬字节上限与严格 UTF-8/JSON 解析；create/entries 在无既有 cookie 时直接返回私密错误而不创建匿名会话，合法 accept 只有在只读预览确认席位可占用后才建立会话。
- `/challenge/[token]/` HTML 只返回 cookie-invariant loading shell，保留 Next 16 固有 RSC `Vary` 且不追加 `Cookie`；shell 不解析 viewer、不服务任何 viewer data，客户端 hydration 后才调用 Challenge JSON API。页面在加载路由数据前排除 analytics，使用 `private, no-store`、`no-referrer`、`noindex, nofollow, nocache`，无 canonical、无 sitemap；token 不进入 metadata、日志事件参数、outbound referrer 或额外公开分享载荷，唯一例外是用户主动复制/系统分享的私密 capability URL 本身。
- Account merge 迁移创建/加入关系；合并成自对战时置为 `void_self_merge` 并排除 Challenge Growth。Account export 包含私密状态与本人画作但不含 bearer secret/digest；删除 source 或任一 owner 会使相关邀请/比较失效，不把对方普通结果变成公共孤儿。
- 本增量不包含 Recall/Build/Pack/Archive Challenge、Party、League、friend graph、rematch、通知、公开 recap、昵称或邀请奖励，也不包含 Events、Bounties、CMS、Mexico 发布或生产部署。

#### 最终验证与发布门禁

- 2026-07-18 本地验收完成：Challenge/HTTP 专项 27/27，全量 328/328，`npm run typecheck`、`npm run build` 与 `git diff --check` 通过。生产构建后的真实 Chromium 在 1280×720 与 390×844 完成 Practice 创建→接受→真实指针绘制→提交→双方比较→第三方关闭态；三幅作品均保持 5:3，触控按钮 ≥44px，`scrollWidth === clientWidth`，console/page error/analytics request 均为 0。无 cookie 预览和第三方 GET 不建会话，无 cookie 非法 entry 返回 403 后仍无 cookie。
- 首页验收前后保持相同 title、description、`https://vexle.net` canonical、`index, follow`、唯一 H1、1 份 JSON-LD 与 `/seo/favicon.svg`；Challenge document 为 noindex/no canonical/no-referrer、private/no-store，RSC `Vary` 不含 Cookie，viewer JSON API 的 `Vary` 含 Cookie。该结论仅覆盖本地 Memory 与生产构建；尚未部署，也未在真实 Supabase/PostgreSQL 执行迁移。
- 发布前必须在真实 Supabase staging 按顺序联合重放/回滚 `202607180004`–`202607180008_draw_challenges.sql`，核验 migration history、RLS、service-role-only RPC、token hash-at-rest、accept/submit 并发、原子 result+entry、合并 self-void、导出/删除、Growth 幂等与旧应用滚动兼容。
- 真实浏览器必须覆盖创建/重试/复制、active Daily 无剧透、接受、saved Daily bind、reset 后独立提交、Practice 独立作答、等待/完成/claimed/expired/error、参与者 compare、第三方关闭态、键盘/读屏、至少 44px 触控、390px 单列、零根节点横向溢出和零 console warning/error。
- HTTP/SEO 发布门禁必须分别验证两层契约：Challenge JSON API 每个 success/error 都是 private/no-store + `Vary: Cookie` + no-referrer；同一 token 的无 cookie、creator、opponent 与 outsider document 响应保持同一不含 viewer data 的 loading shell，HTML 是 private/no-store + Next 16 RSC `Vary`（无 `Cookie`）+ no-referrer/noindex/no canonical，viewer projection 只在客户端 API 请求后出现。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 和内容布局必须不变，Challenge 不在 sitemap/analytics。上述门禁和既有 `004`–`007` staging 阻断项全部通过前，不得描述为已上线。

### Increment 35：Replay → Private Challenge Handoff（本地验收通过，尚未部署）

#### 用户流程与状态契约

- 已完成、私密、未隐藏且有持久结果 ID 的 Daily/Practice Replay 显示 `Challenge a friend with this flag`；Pack、Archive、Challenge-mode、隐藏结果与公开投影不接收 callback，也不显示入口。
- 有时间线时播放完成前显示常驻 handoff，完成后动作移动到答案/分数 end card；无时间线时静态 PNG fallback 保留相同动作。390px 下未完成 end card 完全折叠，不保留空白占位。
- `ResultPanel` 只挂载一个 `ChallengeCenter`，并通过 `ChallengeCenterHandle.open()` 同时服务结果页与 Replay。Replay 点击先 `closeDialog()`，下一动画帧才打开 Challenge；因此任意时刻最多一个 dialog 为 open，关闭 Challenge 后焦点回到规范结果页 trigger。
- 打开、关闭、播放、拖动、导出、取消和进入创建器全部为零 Challenge 写入。只有现有 `Create private invite` 明确确认才执行 `POST /api/v1/challenges`；重试与两个入口共享同一 UUID requestId、ready invite 和 URL。
- 导出视频保持 `replay-video-v1` 编码/文件契约不变，仅按 mode 选择结尾文案：Daily/Practice 为通用 Challenge 邀请，Pack/Archive 保持 `Draw the next one`。视频帧不得包含 `/challenge/`、bearer token、result/user/session ID、二维码或私密 metadata。

#### 权益、安全与非目标

- 观看 Replay、打开/关闭创建器、创建/复制/系统分享邀请均不改变 Growth、概率、12 步保底、Archive Key、Pack access、Sticker、Trophy 或其他权益；既有 Challenge 只有合法独立完成才可能在共享日上限内请求至多一步的规则不变。
- 本增量没有新 API、请求字段、cookie、localStorage、数据库表、索引、RPC 或 migration；Challenge 的 same-origin、bounded JSON、canonical owner、TTL、private/no-store、`Vary: Cookie`、no-referrer、noindex 与 token hash-at-rest 契约全部复用。
- 非目标包括 rematch、好友图谱、通知、League、Party、公开 recap、公开对手作品、自动创建/自动弹窗、观看或分享奖励、Recall/Build/Pack/Archive Challenge、视频上传和服务端渲染。

#### 本地验证与发布门禁

- Replay/Challenge/视频专项 23/23、全量 336/336、typecheck 与生产 build 通过；生产构建仍生成 30 个静态页面。自动化覆盖时间线/静态 fallback、Pack/Archive 排除、单实例 ref、同步防重复创建、完成态 CTA 条件挂载、关闭后下一帧打开、通用视频 outro 与私密标识排除。
- 真实浏览器完成 1280×720 Practice 指针绘制→Reveal→Replay 播放到完成卡→Challenge handoff→取消→结果入口明确创建→Replay 再开复用同一 URL。Replay 关闭后 Challenge 才打开，始终只有一个 open dialog，焦点进入 Challenge 并在关闭后回到规范 trigger。
- 390×844 下 Replay CTA 为 44px，隐藏 end card 为 `display:none`，对话框 `clientWidth/scrollWidth` 均为 344px；Challenge 主要按钮均为 44px，页面根 `scrollWidth <= clientWidth`。浏览器 console warning/error 与 analytics resource 均为 0。
- 首页保持既有 title、description、`https://vexle.net` canonical、`index, follow`、唯一 H1、1 份 JSON-LD 与 `/seo/favicon.svg`；本增量不新增 URL、metadata、canonical 或 sitemap 项，也不改变 SEO 内容顺序。
- 本地证据不等于已上线。Increment 35 无新数据库工作，但整体发布仍受真实 Supabase staging 联合验证 `202607180004`–`202607180008_draw_challenges.sql`、权限/并发/容量/账户生命周期、最终生产回归与部署审批阻断。

### Increment 36：Participant-only Draw Challenge Rematch（本地验收通过，尚未部署）

#### 用户流程与状态契约

- 任一 completed Challenge 的原两位参与者在 Compare 内看到角色化入口：父局 creator 为 `Start a rematch`，父局 opponent 为 `Challenge back`。点击先打开原生 daisyUI dialog；关闭、Esc、遮罩、取消均不写数据，明确确认后才创建或恢复 child。
- child 沿用父局冻结的 flag、`flagModelVersion`、canonical hash、评分算法和 Grade rules，并固定为同两位 canonical participant；它不复用任何父局画作或分数。创建时只建立 creator 空 `mode="challenge"` entry，intended opponent 明确接受时才原子创建/恢复自己的空 entry；双方最终各提交一份 fresh result。
- 创建 child 的参与者可立即开始自己的完整 FlagGame。另一位是固定 intended opponent，只读打开后必须明确 `Accept rematch & draw` 才创建或恢复自己的 entry；双方均可先提交，未双完成前各自只能看到自己的保存/等待状态。
- Rematch 即使源旗来自仍有效的 Daily，也绝不读取、绑定或消费任何 Daily result/attempt；双方都保存独立 `mode="challenge"` result，且继续排除 Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 与通用公开结果分享。
- 两份 fresh entry 均完成后才显示参与者私密 Compare：`You / Friend / Correct`、整数高分获胜、同分平局，不按完成时间或 Grade 破平。完成 child 再次提供下一轮入口，下一轮只能从该 child Compare 创建。
- 任一方等待时提供当前 child URL 的系统分享、复制、手动复制与 `Refresh status`；完成分享只发送文本摘要和同一私密 URL，不产生公开对手作品页或 recap。

#### 数据、并发与链条约束

- `POST /api/v1/challenges/:token/rematches` 严格只接收 `{ "requestId": "UUID" }`。child 写入 `kind="rematch"`、`parentChallengeId`、`intendedOpponentId` 和 `draw-challenge-rematch-v1` rules；父局 `sourceResultId` 只继续作为整条链的删除锚点，绝不附着到 child entry，也不进入客户端投影。
- create 前必须重新确认 parent 为 completed、当前 canonical owner 是其参与者，并且 frozen model 仍可执行且通过当前 publication/compliance gate；任何一项不满足均 fail closed，客户端不能选择 parent ID、对手、旗帜、result 或 model。
- child 使用独立 capability URL；创建或替代 child 不修改 parent URL/token、entries、comparison 或 share text，父局保持可恢复的历史比较。
- 每个父局最多一个未取消 child。事务必须锁父局；两位参与者并发、不同 requestId 竞态和同一请求重试都返回第一份 child。requestId 在不同父局复用时冲突；已完成父局再次创建仍返回同一个 child，禁止从祖先创建平行分支。
- 七天新 token 具备高熵且数据库只存 digest。唯一未完成 child 若已由服务器时间判定过期，只有后续明确 create 才能在同一事务内把旧 child 标记为 `expired_replaced` 并创建替代；GET、刷新、等待、打开 Compare 均不得修复或替代。
- Supabase 迁移为 `202607180009_draw_challenge_rematches.sql`；Memory 与 Supabase 必须保持相同的父局锁、唯一 child、canonical owner、accept、submit、expiry replacement、merge、export 与 delete 语义。

#### Growth、隐私与非目标

- create、dialog open/close、accept、wait、refresh、compare、copy、share、cancel、expiry 与 replacement 均不产生 Growth、概率、保底、Archive Key、Pack access、Sticker、Trophy 或其他权益。每份真正独立、合法且首次完成的 entry 可在现有 Practice-family 共享日上限、timeline 与服务器时钟校验下请求至多 1 步 Growth，并以 entry ID 幂等。
- Rematch 不引入付费、广告、商业 multiplier、boost、invite credit 或分享奖励。主动分享仅传播当前 child 的私密 URL；不得创建公开 recap、spectator 或 discovery surface。
- Challenge JSON success/error 继续是 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`；HTML 是 cookie-invariant loading shell、private/no-store、no-referrer、noindex/no canonical/no sitemap/no analytics。outsider 只见通用关闭态，不得创建会话或读取国家。
- 账户合并导致两位参与者归一时整条链 self-void 并撤销相关 Growth；删除根来源或任一 owner 使相关链失效。导出只包含本人状态与画作，不含 bearer secret/digest 或对手数据。
- 本增量不包含好友图谱/搜索/邀请归因/共享计数、通知/推送/邮件/实时、昵称/聊天/举报/Profile/League/Party、公开 recap/旁观/发现/索引、Recall/Build/Pack/Archive Challenge、自动 create/accept/share，或观看/胜利/概率/购买奖励。

#### 本地验收证据与发布门禁

- Rematch service/UI/静态 DB 专项 33/33、完整 HTTP API 4/4、迁移契约 12/12、全量 346/346 通过；`npm run typecheck`、生产 `npm run build` 与 `git diff --check` 通过。仓库未定义 `lint` script，因此不伪造 lint 通过结论。
- 1280×720 真实浏览器完成 parent opponent `Challenge back`、dialog 首焦点/关闭焦点回归、显式创建、私密链接复制、creator fresh draw、waiting、固定对手明确 accept/submit、刷新进入新 Compare、child creator `Start a rematch`，并再次从 parent 恢复同一 child URL；打开 dialog 本身未出现 ready child，明确 create 后才显示新建成功。
- 390×844 下画布宽 321px、关键绘图按钮高 46–48px、下一轮 CTA 高 44px、三张 Compare figure 各 331px；根节点 `scrollWidth === clientWidth`，dialog 单列且无横向溢出，浏览器 console warning/error 为 0。Challenge HTML 本地响应为 `private, no-store`、no-referrer、noindex/nofollow/noarchive/nosnippet、无 canonical、无 Set-Cookie，且无 Cookie/参与者 Cookie HTML 完全相同。生产 HTML 回归确认首页 title/description、`index, follow`、`https://vexle.net` canonical、唯一 H1、1 个实际 JSON-LD script 与 `/seo/favicon.svg` 保持完整；本增量未改 sitemap 或 SEO 内容结构。
- 本地验收不等于上线。发布前仍须在真实 Supabase staging 联合重放/回滚 `202607180004`–`202607180009_draw_challenge_rematches.sql`，核验函数编译、RLS/RPC ACL、父局锁、每父局唯一未取消 child、双连接并发创建、expired replacement、两角色提交、Growth 幂等、合并/导出/删除与滚动兼容；随后完成生产 HTTP/SEO 回归和部署审批。

### Increment 37：Participant-only Challenge Chain History & Explicit Cancellation（本地验收通过，尚未部署）

#### 用户流程与安全投影

- 每个 participant-visible Challenge 状态下方加入客户端加载的 `Match history`。timeline 从 source challenge 开始，按 `Round N`、必要时的 `Attempt N`、创建时间和稳定记录顺序展示 Original challenge / Rematch、Current、Waiting / In progress / Completed / Expired / Ended、角色安全进度、日期，以及仅 completed 时的本人/对方整数分与 Win/Loss/Tie。
- participant 可从任一合法 token 查看同根链，并通过服务端返回的 participant-authorized 相对 `Open round` URL 打开其他轮次。客户端不从 ID、parent 或 digest 猜 token；outsider、缺失会话、无效 token、坏链、owner deleted/self-merge 均返回相同 not-found envelope，读取不建立会话。
- 逻辑 Round/Attempt 保留失败尝试：completed parent 的下一 child 是下一 round；cancelled/expired child 的 replacement 仍属于同一 round 并递增 attempt。cycle、impossible parent、多个 completed/active child、canonical participant pair、frozen provenance、lifecycle 或 `sourceResultId` 不一致时整条链 fail closed，不返回部分历史或 sibling URL。
- 未完成且未过期时，eligible participant 看到 `Cancel challenge`、`Decline rematch` 或 `End this rematch`。原生 dialog 明确说明保留已保存画作与完成轮次；打开、关闭、Esc、遮罩均零 mutation，成功后当前 view 和 history 在客户端刷新为 Ended，焦点回到触发器。

#### API、持久化与 64 条原子上限

- `GET /api/v1/challenges/:token/history` 与 `POST /api/v1/challenges/:token/cancel` 都要求现有 raw session；history 为纯读，cancel 继续 same-origin、bounded strict JSON 且只接受 `{ "requestId": "UUID" }`。所有 success/error 沿用 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`。
- cancel 在数据库中解析 digest、锁 challenge、canonicalize viewer、校验 participant/lifecycle/request ID 后一次性写入 `status=cancelled`、`cancel_reason=participant_cancelled`、时间与 request ID。同 challenge 同 request 重试返回 `deduplicated: true`；不同 request 对既有 participant cancellation 只返回稳定终态且不覆盖原值；同一 request ID 跨 challenge 冲突。completed、expired、system-cancelled 与其他 terminal state 不可取消。
- 迁移 `202607180010_draw_challenge_chain_history.sql` 增加 participant cancellation 约束、唯一 request ID 索引、受限 history RPC 与链容量保护。Memory 和 Supabase 均使用专用 `DrawChallengeHistoryRecord` 白名单，只包含谱系/冻结来源/lifecycle/participant/entry linkage、排序、token 重建所需元数据和 completed integer score；不得读取、构造或序列化 PNG/base64、drawing timeline、reference、score breakdown、Grade、Growth 或完整 result row。
- 根子树最多 64 条。Rematch create 在同一父局锁事务中先处理既有 requestId 幂等，再统计同根链并原子拒绝第 65 条；历史遍历同样硬限 64。取消不删除 entry/result、已完成 compare、Growth、parent 或 sibling，也不新增或撤销权益。

#### 隐私、响应式与本地证据

- 其他轮次 capability 只在完整 chain/participant 验证后重建为相对 URL，并且只出现在私密 no-store JSON；不得进入日志、analytics、server HTML、结构化数据、account export 或 sitemap。participant cancellation 只向参与者投影安全原因 `participant`，不输出原始数据库原因或取消 request ID。
- `/challenge/**` 继续是 cookie-invariant loading shell、noindex/nofollow/nocache、无 canonical/sitemap/analytics；Increment 37 不改变首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 或 SEO 内容布局。
- 本地全量测试 365/365、`npm run typecheck`、production `npm run build` 与文档/代码 diff 检查通过。1280 桌面与 390×844 浏览器覆盖 history timeline、旧轮次打开、取消确认/终态、焦点、≥44px 控件和零横向溢出；最终 SEO 文件哈希与增量前一致。仓库没有 `lint` script，因此不声称 lint 已验证。
- 上述仅代表本地验收，Increment 37 未部署，也未在真实 PostgreSQL/Supabase 执行。发布前必须在真实 Supabase staging 按序重放/回滚 `202607180004`–`202607180010_draw_challenge_chain_history.sql`，验证函数编译、RLS/RPC ACL、最小 history 查询计划与负载、64/65 边界、双连接 rematch/cancel/accept/submit 竞态、requestId 幂等、merge/export/delete、旧实例兼容与既有 Gallery ZIP 容量门禁，再完成生产浏览器/HTTP/SEO 回归和部署审批。

### Increment 38：Server-authoritative Live Event Pack（本地验收通过，尚未部署）

#### 用户流程与访问状态

- `live-event-v1` 以不可变 TypeScript manifest 定义稳定 key/slug、自有活动文案、既有非 starter Growth Pack、冻结 Pack 内容版本、`startsAt`、`endsAt` 与 `postEventAccess="growth"`。未知 Pack、版本漂移、无效区间、重复或重叠 Event 必须 fail closed。
- 首页在既有介绍后客户端加载 Event spotlight；`/events/` 展示 Live、Coming Soon 与 Past，`/events/[slug]/` 是稳定详情/历史 URL。Pack 目录按 Live Events、Open Packs、Coming Soon、Growth Collection 排序，同一 Pack 同时只投影一次，搜索同时匹配 Event 与 Pack 内容。
- 生命周期仅由服务器 UTC 决定：`upcoming` 位于 `startsAt` 前，`live` 是 `[startsAt, endsAt)`，`ended` 从 `endsAt` 开始。客户端以 API `serverNow` 和 `performance.now()` 推进显示倒计时，倒计时、设备时钟和 URL 都不是访问凭证。

#### End boundary、30-minute grace 与零商业化

- Pack access 的唯一服务器优先级为 Open、现有永久 grant、Live Event 全局派生 overlay、locked。Event 不创建或撤销个人 `access_grants`、claim、session-owned Event row 或 entitlement audit；活动期间通过普通有效游玩领取的永久 grant 在活动结束后继续有效。
- 无永久授权时，Pack Draw 必须在 `endsAt` 前提交；在活动期由服务器创建的 Recall/Build run 可凭可信 `created_at`、Pack key 与冻结内容版本完成到 `endsAt + 30 minutes`。每次 mutation 和 completion 都在写入前预检；过期返回 `409 EVENT_RUN_EXPIRED`，保留已保存私密尝试但不新增 Growth 或 Pack progress。后来获得永久 grant 可恢复同一冻结 run。
- Event 浏览、预览、倒计时、开始、结束和分享全部为零权益动作。只有真正完成且通过既有完整性校验的 Pack play 可沿用 Practice-family 共享日上限内至多一步 Growth、现有概率判定和 Sticker/Trophy 规则；不存在 Event bonus、购买、广告、付费墙、虚拟货币、分享要求、邀请奖励、商业倍率或 boost。

#### 公开 API、SEO、响应式与发布门禁

- `GET /api/v1/events` 与 `/api/v1/events/active` 仅返回公共 allowlist 和 `serverNow`，不读取或创建 session，使用 `Cache-Control: no-store`，不发送 `Set-Cookie` 或 `Vary: Cookie`。Event 页面本身不自动请求私密 Pack progress；用户明确进入 Pack 后才沿用既有个人会话边界。
- `/events/` 与每个不可变 slug 具有唯一 title、description、canonical、Open Graph URL、一个 `h1`、可见日期和 breadcrumb JSON-LD，并进入 sitemap。首页 spotlight 有意新增可见 `h2` 内容，但保持既有 title、description、canonical、robots、唯一 `h1`、JSON-LD graph 与 favicon；最终 SEO 回归必须按这一差异验收。
- 本地验收已完成：Event 专项 12/12、Event + Build + Recall + Pack 32/32、Event UI 6/6、全量 384/384 通过；typecheck、production build 与 diff 检查通过，构建生成 34 个静态页面。生产 Chromium 在 1280×900 与 390×844 下验证首页、Event 目录/详情和 Packs 均无根节点横向溢出，主要操作 ≥44px，console warning/error 为 0；公开 Event HTTP no-store、cookie-invariant、无 Set-Cookie/无 Cookie Vary；首页 SEO 基线保持一致。仓库无 lint script，因此不声称 lint 已验证。本增量无数据库 migration、未部署，也不替代现有 `202607180004`–`202607180010` 的真实 Supabase staging、权限、并发、容量、账户生命周期与生产审批门禁。
- Increment 39 已按独立账户域在本地落地；下节记录完成范围与仍未通过的发布门禁。

### Increment 39：Daily Bounties（本地验收通过，尚未部署）

#### 完整用户流程

- `/bounties/` 首先验证规范 owner 是否已完成当前 UTC Daily Draw；未完成时只显示锁定说明、`0/3`、重置时间和返回 Daily 的动作。Daily 结果页会在结果可见后加载私密金票进度，但浏览、刷新和打开入口都不会自动创建玩法或权益。
- 解锁后，同一冻结 UTC board 向所有用户显示相同的三个目标。玩家可任选未领取目标，使用完整 Draw 工具提交任意次数；每次都由服务器按冻结 flag/model/hash 和 `spatial-colour-v4` 评分。0–64 只保存私密尝试并允许重试，65–100 才出现显式 `Claim ticket`。
- 每个目标必须由独立结果领取，同一结果不能跨目标复用。三个原子领取依次产生 `+1/+1/+3` Growth steps、每目标一次 eligible-play/Archive 增量和一次既有 Growth 判定；结果提交本身不发 Growth。达到 `3/3` 后还需单独选择一个未永久拥有的 Growth Pack，临时开放到下一次 UTC reset；全已拥有时保存经服务器验证的终态但不创建冗余 grant。
- 返回看板会重新读取服务器权威投影，不拼接旧客户端快照；真实浏览器已验证 47% 结果返回后立即显示 `Best today 47% / Try for 65 or higher`，无需手动 reload。

#### 原子性、隐私与零商业化

- `daily-bounty-v1`、`GET /api/v1/bounties/today`、Bounty 结果分支和 `POST /api/v1/bounties/:dateKey/claim` 使用独立 board/result/claim/reward/access 语义。迁移 `202607180011_daily_bounties.sql` 提供 service-role-only 原子 RPC、RLS/ACL、账户 merge/export/delete 与请求/语义幂等；精确 `endsAt` 起所有旧 board 写入 fail closed，没有 Event run grace。
- Pack access 优先级为 Open、永久 grant、Live Event overlay、有效 Bounty grant、locked。Event 仍是全局派生状态；Bounty 是规范 owner 私密事实，两者不能互相伪造完成、claim 或授权。
- Bounty 结果明确排除 Stats、Ranking、Streak、percentile、Map、Gallery、Replay、分享、Challenge、Pack progress、Sticker 和 Trophy，只进入 owner 的私密账户生命周期。导出移除 raw owner、request ID、随机材料和 Bounty 派生 source key；删除级联清除私密结果、claim、reward 和 grant。
- 产品不增加价格、广告、订阅、付费墙、购买、商业倍率、分享门槛或邀请兑换；临时 Pack 只来自完成三张独立金票后的显式游玩奖励。

#### 本地证据、SEO 与发布边界

- 全量测试 413/413 通过；最终 Bounty focused 回归、`npm run typecheck`、production `npm run build` 与 `git diff --check` 通过。仓库没有 lint script，因此不声称 lint 已验证。
- 生产构建浏览器覆盖 locked → Daily completion → active board → target Draw → 47% below-threshold result → 返回权威看板；1280×900 与 390×844 下根节点无横向溢出、主要目标/结果动作至少 44px，console warning/error 为 0。
- `/bounties` 构建 HTML 对有无 Cookie 字节一致，只包含通用 loading shell；title、description、canonical、Open Graph URL、`index, follow`、唯一 `h1`、breadcrumb JSON-LD 与 sitemap 单一入口通过。首页既有 title、description、canonical、robots、唯一 `h1` 与 JSON-LD graph 保持不变；本增量仅有意新增 Bounty 页面和 sitemap 项。
- Increment 39 仍未部署，也没有真实 PostgreSQL/Supabase 证据。发布前必须按序重放/回滚 `202607180004`–`202607180011`，验证 SQL 编译、RLS/RPC ACL、双连接 claim/reward/merge/delete/permanent-grant 竞态、账户生命周期、两应用实例共享 board/UTC 边界、既有 Gallery/Challenge/Event 回归、生产浏览器/HTTP/SEO smoke 和单独部署审批。

### Increment 40：Private Growth Hub（完整本地验收通过，尚未部署）

- 新增 `/growth/` 与 Header/Footer 入口，复用既有 `GrowthRewardPanel`、`growth-v2` 与 `GET /api/v1/growth`，集中展示 verified plays、Growth steps、下一次 Pack chance、12 步保底、Practice-family 当日用量、Archive Keys、pending claims 和可用 Pack。结果级 Growth 卡片继续保留，并提供进入独立总览的明确链接。
- 永久 `progress_milestone` / `play_unlock` 与临时 `bounty` grant 使用不同文案；Bounty access 展示服务器返回的精确 UTC 到期时间。空候选、空 access、loading、error/retry 都是显式状态，不暴露 raw roll、session/account/result/claim ID 或内部 source key。
- `GET /api/v1/growth` 与 `POST /api/v1/growth/claims/:claimId` 的所有成功/代表性错误统一 `private, no-store`、`Vary: Cookie`、`no-referrer`。claim 写入要求现有 canonical session、严格同源、UUID claim、仅含 `packKey` 的严格 JSON 和 512-byte 上限；重试沿用既有幂等 grant。页面读取、刷新、导航和打开 Pack 均不写 Growth、概率、保底、Key、claim、grant 或收藏。
- 自动化证据为 Growth focused 14/14 与全量 420/420；`npm run typecheck` 和 production build 通过，构建生成 36 个静态页面。构建 HTML 对有无任意 Cookie 字节一致，只有通用 H1/loading shell，`noindex, nofollow`、canonical 与不进 sitemap 均通过；Growth JSON/claim HTTP 私密头和同源/大小/严格 JSON 边界通过。
- 1280×900 初验与修复后的 390×844 生产构建浏览器复检均通过。移动初验发现的 daisyUI `.stats` 隐式 column flow 已改为 `grid-auto-flow: row`；复检确认 desktop 四列/mobile 单行投影、document/main/Stats 均无横向溢出，主要控件至少 44px，console/page error 与 analytics 请求为 0。页面 HTTP 200、唯一通用 H1、`noindex, nofollow` 与 canonical 合同保持正确。以上完成本地验收；真实 Supabase staging 与生产部署仍是独立发布门禁。

### Increment 41：Friend Invites and Shared Play（完整本地验收通过，staging/部署待完成）

- 新增恢复档案专属个人邀请管理、`/invite/[token]/` 明确接受页、Account 共同 Challenge 摘要，以及 `friend-invite-v1` 服务/API/Memory/Supabase 同语义实现。个人邀请与结果级 Challenge capability 保持分离：接受关系不会自动创建、接受或提交 Challenge。
- `202607180012_friend_invites.sql` 增加 digest-only 30 天链接、每 owner 单一 active、无序 pair 唯一关系、service-role-only RPC、completed/non-cancelled Challenge UTC 聚合、合并去重、自关系清理和删除级联。生产还需独立配置至少 32 字符的 `VEXLE_FRIEND_INVITE_SECRET`。
- 私密 Account read/create/rotate 和 accept mutation 统一 `private, no-store`、Cookie Vary、no-referrer；公开 preview 为 cookie-invariant `no-store` 且不创建 cookie。`/invite` document 强制 dynamic、noindex/nofollow/noarchive/nosnippet、无 canonical、无 analytics、无 sitemap；现有首页及可索引页面 SEO 内容没有改动。
- 专项 12/12、全量 430/430、typecheck、production build（36 个静态页面）与 diff 检查通过。两个独立浏览器会话完成 owner 创建个人链接、recipient 预览并明确接受、owner 摘要从 0 更新为 1、Replace link 与旧链接关闭；390×844 preview/accepted 均无 document/card 横向溢出，主要控件至少 44px，console/page error 为 0。邀请页 HTTP 200、唯一 H1、无 canonical/analytics，并保持 `noindex`、private/no-store 与 no-referrer 边界。
- 尚未部署。发布前必须在真实 Supabase/PostgreSQL 按序验证 `004`–`012` 的迁移/回滚、SQL 编译、RLS/RPC ACL、双连接 create/rotate/accept/pair/merge/delete 竞态、密钥轮换策略、容量/查询计划、Cookie-invariant HTML、生产 HTTP/SEO smoke 和独立部署审批。

### Increment 42：Private Leagues（完整本地验收通过，staging/部署待完成）

- Account 新增 Private League Center。创建和加入都要求已连接恢复档案并拥有当前已审核的公开 Ranking 名称；已有成员即使之后退出全局公开榜，仍可访问自己的 League，但不能用缺失/失效名称创建或加入新 League。
- 每个 League 采用 `private-league-v1`，最多 25 名 active 成员（含 Owner）和 25 个 pending 请求，支持 open/approval 策略。Owner 可审批、拒绝、移除、轮换 43 字符邀请码、切换策略和关闭；普通成员可退出。所有 mutation 使用现有会话、同源、严格 JSON、UUID requestId 与原子幂等回执。
- Today/Last 7 Days 只统计当前算法、已发布模型和有效 Daily Draw；active 未完成成员仍进入 roster，离开/移除/关闭时保存有界 Daily 快照。成员资料只展示公开昵称、World Map、Sticker、Trophy 与聚合 Stats 的有限字段，不展示作品、邮箱、OAuth 身份、恢复信息、session、owner ID 或 capability。
- `/league/[token]/` 及公开 preview 为 force-dynamic、noindex/nofollow/noarchive、no-referrer、无 canonical/sitemap/analytics；preview Cookie 不变且不建会话，加入必须显式 POST。Account 与所有 mutation success/error 使用 private/no-store、Cookie Vary、no-referrer；capability 响应另带 X-Robots-Tag。
- `202607180013_private_leagues.sql` 增加 League、成员、Daily 退出快照、幂等回执和审计表，数据库只存分域 SHA-256 digest；RPC 仅 service role 可执行，RLS 不向浏览器开放，并覆盖 canonical merge、最小 export 和删除/关闭生命周期。生产需配置至少 32 字符的 `VEXLE_LEAGUE_SECRET`。
- League 专项 12/12、全量 440/440、`npm run typecheck`、production build（36 个静态页面）、`git diff --check` 与 Route Handler 隐私/同源/Cookie 回归通过。独立桌面 owner/member 会话完成 approval create→request→approve→Today/7 Days 双人排名；1280×900 owner 与 390×844 member 又完成 open invite→join。真实浏览器确认移动 Table→List、两个排行页签、labelled panel、双人成绩、无横向溢出和零 console/page error；检查中发现的 40px 邀请动作和 policy Select 已修至全部交互控件至少 44px。邀请页 HTTP 200、唯一 H1、无 canonical/analytics，并保持 `noindex`、private/no-store 与 no-referrer。真实 Supabase `004`–`013`、SQL 编译/回滚、RLS/RPC ACL、25/26 active/pending 并发、合并/删除/快照、生产 HTTP/SEO smoke 与部署仍待完成。

### Increment 43：Party Draw Battle（本地验收通过，尚未部署）

- `/party/` 提供公开可索引的 Create Room 与 Join by Code；显式创建/加入才建立普通匿名会话。私有 `/party/[token]` 只渲染通用、无 Cookie 差异的 noindex shell，预览仅返回 Host 名、人数/容量和可用状态，不泄露 lobby/player/session/digest。
- 一个 Host 加最多五位朋友使用 `party-draw-v1` 和冻结 `party-classics-v1`。所有 2–6 位 active 玩家必须明确确认作品提示并 Ready；每轮共同绘制同一服务器旗帜 90 秒，最多十轮，服务端以冻结 model/hash 和 `spatial-colour-v4` 评分。最高分获得 1 Point，其余按分差扣 100 Health；并列最高各得 1 Point且不受伤，唯一存活者优先成为最终胜者。
- 房间完整覆盖 lobby、round-active、round-result、completed、closed。Host 独占 start/advance/close；参与者可 leave。5 秒 heartbeat、15/45 秒 connected/reconnecting/disconnected、私有可替换 draft、viewer HMAC submission nonce、有序 SSE 和权威状态 refetch 支持刷新/断线恢复，GET/SSE 不产生比赛或权益副作用。
- 锁轮前任何对手作品/分数均隐藏；锁轮后显示真实缩略图、score、damage、Health/Points，缺交明确为 0 且不伪造作品。完成态只提供房间内 podium/standings，不创建 Party recap、公开分享、Stats、排行、Gallery、Map、Replay、Sticker/Trophy 或通用 result。
- Party 保持零商业化：分享/复制邀请、Ready、重连、提交、结果和获胜都没有 bonus、货币、推荐积分或更高概率。只有比赛 completed 且至少一次有效服务器评分提交的合规参与者，各获得一次幂等 `sourceType="party"` Growth 来源，继续受现有 cap/CSPRNG/12 步保底约束。
- Memory 与 Supabase adapter、`202607190001_party_draw_battle.sql`、严格 HTTP/API、SSE、account merge/export/delete 和 30 日私有数据边界均已实现。生产需单独配置至少 32 字符的 `VEXLE_PARTY_SECRET`；数据库只存分域 SHA-256 digest，浏览器角色无表/RPC 权限。
- 本地证据：Party 专项 18/18、全量 456/456、`npm run typecheck`、production `npm run build` 和 `git diff --check` 全部通过。1280×900 与 390×844 真浏览器覆盖入口、lobby、Ready/start、active canvas/橡皮擦、提交/超时、结果和最终榜；无根/main 横向溢出，桌面 Table/移动 List 正常切换，可见控件 ≥44px，console warning/error 为 0。
- SEO 边界：`/party` 公开、唯一 H1、进入 sitemap；`/party/[token]` noindex/nofollow/noarchive/nosnippet、无 canonical/analytics/sitemap。现有首页 title/description/canonical/robots/唯一 H1/JSON-LD 与 SEO 内容顺序没有因 Party 改动。
- 尚未部署。发布前仍需真实 Supabase migration/rollback、双连接 capacity/receipt/round-lock/merge/delete 并发、多实例 SSE 顺序与恢复、Redis/队列决策、1,000 房压力、生产 secret、生产 HTTP/SEO smoke 和显式部署审批。

### Increment 44：Party Recall Battle（本地验收通过，尚未部署）

- `/party/` 的创建页和房间 lobby 现可在 Draw / Recall 之间选择；Recall 提供 Easy、Medium、Hard，分别对应 3.5、2.5、1.5 秒的一次性同步闪现。Host 只可在 lobby 阶段修改模式与难度；语义配置变化会原子清空所有 Ready，重复同一配置不会误清。
- 每轮由服务器写入 900ms prepare、同步 `flashStartsAt` / `flashEndsAt` 和随后 90 秒 drawing window。prepare 只显示国家与 Eyes up；flash 只向仍合资格的 active 玩家投影冻结旗帜；drawing 开启后正确旗帜从渲染 DOM 移除，刷新或重连不会重放。
- Party Recall 复用 Party Draw 的 2–6 人、100 Health、0 Points、最多十轮、0–100 `spatial-colour-v4` 评分、分差伤害、淘汰、终局排序与单次 Party Growth。它不复用单人 `recall-v1` 的结构/区域/速度倍率，也不产生 0–450 Recall points、Rank、Streak、Stats 或 Ranking。
- API 已扩展严格 create/configure 合同、mode/difficulty invite preview、viewer-filtered `flashTarget` 和 pre-start draft/submit 拒绝；Memory 与 Supabase adapter 同语义。`202607190002_party_recall_battle.sql` 增加 matched mode/rules/difficulty、flash 时间约束、Host-only configure、Ready 原子重置、事件/回执、start/advance 时间线和 service-role-only 权限，并保持既有 Draw digest 兼容。
- UI 完整覆盖 lobby 设置、Ready 重置通知、preparing、memorizing、drawing、locked/waiting；闪现时不挂载绘图 Canvas，绘图时不挂载参考旗，焦点只在阶段切换时进入状态标题。桌面和移动继续复用现有 scoreboard、画布、橡皮擦、结果与终局视图。
- 本地证据：Recall/Party 专项 21/21、全量 461/461、`npm run typecheck`、production `npm run build` 和 scoped `git diff --check` 通过。1280×900 与 390×844 真浏览器均完成 prepare→flash→draw；闪现阶段 reference=1/drawing=0，绘图阶段 reference=0/drawing=1，document root 无横向溢出，移动按钮/输入不低于 44px，console warning/error 为 0。
- SEO 边界保持 Increment 43：仅扩展既有 `/party` 可见产品文案与私有房间客户端状态，没有新增可索引 capability URL，也没有改动首页 title、description、canonical、robots、唯一 H1、JSON-LD 或内容布局。
- 尚未部署。发布前必须在真实 PostgreSQL/Supabase 按序执行并回滚 `202607190001`、`202607190002`，验证函数实际编译、约束/ACL、双连接 configure/start/advance 竞态、多实例同步闪现/SSE、1,000 房负载、生产 `VEXLE_PARTY_SECRET`、生产 HTTP/SEO smoke 与显式部署审批。

### Increment 45：Party Spy（完整本地验收通过，尚未部署）

- `/party/` 与 Host lobby 现可选择 Spy。模式固定四席、四轮和 `party-spy-v1`；选择时若已有五名 active 玩家则原子拒绝且不驱逐，开始要求正好四名 connected/active/Ready 玩家。每轮的 Spy 身份与四个区域/turn 由服务器冻结，四轮后每人恰好担任一次 Spy 并画遍四个区域。
- 每轮先经过 900ms prepare 和 3.5 秒 briefing。Operative 在窗口内只看无国家名的完整参考；Spy 只看粗粒度布局/颜色数量提示。共享 player/event/state 不含其他角色、flag/model/hash、其他 draft 或 ballot，刷新不会重放 briefing。
- 四个 2×2 区域依稳定 join order 各开放 45 秒。只有当前玩家获得 nonce、draft 与提交权；既有绘图工具在客户端限制活动区域，服务器保存前再次生成只有该区域不透明的 900×540 PNG。早交不改变下一 turn 服务器时间，漏交/离开/断线产生空白区域。
- 四区完成后进入 30 秒私密投票；玩家必须明确锁定一张非自己的票。至少两名 operative 投中 Spy 才算抓获；抓获时三名 operative 各得 1 Point，否则 Spy 得 1 Point。终局按 Points、Spy escapes、correct operative votes 和稳定 join order 排序，不使用 Health/伤害。
- Party Growth 仍只允许完成/提前完成且至少有一块有效服务器裁剪区域的玩家请求一次既有来源；身份、投票、胜负、Points、邀请与查看结果不增加步数、概率、保底或权益。Spy 结果不会自动进入 Stats、Ranking、Gallery、Map、Replay 或公开分享。
- `202607190003_party_spy.sql`、Memory/Supabase adapter、vote Route Handler、账户 merge/export/delete、leave/disconnect/close 已实现。专项 33/33、全量 473/473、typecheck、production build（37 个静态页面）与 scoped diff 已通过；SQL 只有静态合同证据，尚未在真实 Supabase 编译。
- 1280×900 公共 Party、390×844 Spy create/Host 私有房间和四独立会话 briefing→四 turns→vote→result 真实浏览器检查通过：一个 H1、三模式、角色 1/3、四区唯一授权、结果前 ballot 私密、四票结果，移动 Lobby/briefing/voting/result 零横向溢出、可点击目标至少 44px、console warning/error 为 0；私有 token 仍 `noindex, nofollow, nocache` 且无 canonical。
- 尚未部署。发布前还必须完成真实 Supabase `001`→`003` 编译/回滚、RLS/RPC ACL、双连接 configure/start/turn/submit/vote 竞态、跨实例时间/SSE、1,000 房负载、生产 secret、HTTP/SEO smoke 与显式部署审批。

### Increment 46：Party Flag Pools（完整本地验收通过，尚未部署）

- Party lobby 新增 Host-only Flag pool 选择：Classics 16 面、Whole World 89 面、Host 永久且未撤销的 Growth Pack，以及当前精确版本 Live Event。非 Host 只获得所选 title/count 安全摘要；任何受邀玩家都可参与，选择、查看、开始或完成均不转移 Host entitlement，也不新增奖励。
- 房间保存 `party-pool-v1` 不可变 snapshot、SHA-256 digest、类型/key/version/title 与唯一 flag codes。语义变化原子清空全部 Ready；相同 `poolId` 重试为幂等 no-op。round start/advance 只从 snapshot 取题，所以后续 Event 到期或 Host 权限撤销不改写已配置房间；切换到其他受限池时重新执行当前 eligibility。
- `202607190004_party_flag_pools.sql` 增加 pool schema/约束、round membership trigger、create/mutate RPC、永久 Growth transaction recheck、旧 Classics digest 兼容和隐私安全 export。Memory/Supabase adapter、API、Host UI 与 invite preview 保持同一合同，participant configure 会在 entitlement 解析前拒绝。
- 本地证据包含 Flag Pools/Party 专项、Party 全套、全量回归、`npm run typecheck`、production build（37 个静态页面）与 `git diff --check`。1280×900 Host 和 390×844 participant 已验证 Whole World `aria-pressed=true`、参与者 `89 frozen flags` 安全摘要、零横向溢出、至少 44px 控件与零 console warning/error；浏览器发现的移动邀请返回按钮 40px 问题已修为 44px。
- 本增量只修改私有 Party room/invite 投影，没有改动首页或公开 `/party` 的 SEO 内容布局。尚未部署；真实 Supabase `001`→`004` SQL 编译/回滚、RLS/RPC ACL、双连接 entitlement/configure/start/advance、Event 到期/永久授权撤销、跨实例/1,000 房负载、production smoke 与审批仍是发布门禁。

### Increment 47：Party Recap & Consent-based Sharing（完整本地验收通过，尚未部署）

- 每个 completed Draw/Recall/Spy room 为原 roster 参与者提供 `Review full recap`，按服务器冻结事实展示完整 standings、所有 result rounds、真实作品/缺交、score/damage；Spy 仅展示四区 composite、caught/escaped 与 operative 命中总数，不展示个人 ballot。
- 公开默认关闭。Ready、提交和参赛都不构成公开同意；每位参与者需以同源严格 mutation 单独 consent，私密页面只显示 `n/n` 和本人状态。任一 withdraw 会事务性关闭当前 publication。
- 只有 completion-roster Host 可在全员同意后 publish/rotate/revoke。公开 token 是 32-byte secret-derived HMAC capability，数据库只存分域 SHA-256 digest；有效期不超过发布后 30 天与源房间保留期的较早者，公开读取每次重验来源、roster、删除态和全部同意。
- `/party/recap/[token]` 使用通用 Cookie-invariant、force-dynamic、noindex/no-canonical/no-sitemap/no-analytics shell。公开页提供完整安全战报、系统分享、复制/手动回退和浏览器本地 1080×1350 PNG；任何查看、同意、发布或分享动作都不写 Growth、概率、保底、Pack、Sticker 或 Trophy。
- `202607190005_party_recap.sql`、Memory/Supabase adapter、四个 Route Handler、私密/公开 UI、Privacy/Terms 与专项测试已接通。三模式专项、Party 全套、全量 491/491、typecheck、production build（37 个静态页面）、diff 与 SEO 回归通过；1280×900/390×844 真浏览器完成私密 Recap、逐人同意、Host 发布、公开访问、复制、1080×1350 下载和撤回关闭，零横向溢出且控件至少 44px。真实 Supabase `001`→`005` 编译/并发/ACL/payload/跨实例/部署仍待完成；本地验收完成不等于已上线。

### Increment 48：Social Safety（完整本地验收通过，尚未部署）

- 只有已连接恢复档案的用户，才能对既有 Friend 或共享 Private League 中实际遇到的人执行 `Report` / `Block`；服务端只下发 viewer-scoped HMAC `safetySubjectKey`，不提供任意昵称、邮箱、账户 ID 或 token 查询。
- 举报原因固定为名称滥用、冒充、骚扰、Spam 或 Other；可选纯文本说明最多 500 个 Unicode 字符。24 小时同语义去重、每日最多 20 条新举报、UUID payload-bound 幂等与 `received` 状态均由服务端执行；举报不会自动处罚、通知、公开标记或产生权益。
- 任一方向的 active block 都形成对称 Friend 可见性屏障，并在 Friend accept 的同一事务锁中拒绝当前或未来邀请。League 人数、有效 Daily 分数、排名与历史事实保持不变，但双方互见名称统一变为 `Blocked member`，有限公开资料 fail closed。
- Account 新增私密 `Safety` 区域，可查看名称快照与屏蔽时间并明确解除屏蔽。block/report 已纳入 `account-merge-v2`、最小化 `account-export-v2` 与全档案删除；导出不含 subject key、规范 ID、说明、回执或他人举报。
- `202607190006_social_safety.sql`、Memory/Supabase adapter、Friend/League 投影、三个 Route Handler、Account UI、Privacy/Terms 与专项测试已接通。全量 499/499、typecheck、production build（37 个静态页面）与 diff 通过；1280×900/390×844 真浏览器完成 Friend 与 League 举报/屏蔽/Safety 解除屏蔽，验证 League 事实稳定、身份即时匿名化/恢复、零横向溢出、关键控件至少 44px、弹窗完整落在移动视口内且 console warning/error 为 0。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与正文结构未被本增量改动。
- 本地通过不等于上线。真实 Supabase `001`→`006` 编译/回滚、RLS/RPC ACL、双连接 accept/block 与 merge/delete 竞态、moderation operation、staging smoke 和生产部署仍是独立发布门禁。

### Increment 49：Sticker / Trophy 独立分享资产（完整本地验收通过，尚未部署）

- 私密 Gallery 的每枚已获得 Sticker 与当前内容版本 Trophy 均新增独立 `Share` 入口。Sticker 卡显示精确 Pack/国家/旗帜，Trophy 卡显示 Pack、全册数量与最多 12 面旗帜的稳定拼图；两者都输出 1080×1350 PNG 和可复制的最小文本摘要。
- Share Center 支持系统分享；浏览器允许时附带 PNG `File`，否则回退到纯文本分享。复制失败会显示可手动选择的文本，本地下载只创建临时 object URL，完成后撤销，不上传图片、不创建公开 capability URL，也不要求公开 Profile。
- 收藏事实继续由 `GET /api/v1/collectibles` 和规范会话所有权决定。Trophy 投影只新增当前 Pack 的公开 slug 与 flag count；分享组件不接受客户端伪造的 owner、score、内部 ID、entitlement 或历史未验证内容，不新增 endpoint、表、RPC、migration、分析事件或权益写入。
- 收藏 GET 与装备成功响应统一为 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`。Privacy/Terms 已说明图片仅在用户设备生成；分享、复制、预览和下载都不改变 Growth 概率、保底、Pack access、Archive Key、Sticker 或 Trophy。
- 专项测试、全量回归、typecheck、production build（37 个静态页面）与 diff 已通过。1280×720 和真实 390×844 同源生产 iframe 验证 11 个 Sticker/Trophy 入口、44px 控件、零横向溢出、弹窗落在视口内以及两种卡片自然尺寸均为 1080×1350；控制台无 warning/error。浏览器验收发现并修复 `.sticker-shelf .card-body` 级联压缩嵌套分享弹窗的问题，现改为 direct-child 作用域。首页 title、description、canonical、robots、唯一 H1、JSON-LD 与正文结构保持不变。
- 本地通过不等于上线。本增量没有新的数据库迁移，但仍受既有真实 Supabase `001`→`006`、生产浏览器/HTTP smoke 与部署审批门禁约束；公开 Profile、收藏 feed、公开链接、索引、撤回与审核属于后续独立契约。

### Increment 50：Explicit Public Profile（完整本地验收通过，尚未部署）

- Account 新增独立 `Public Profile` consent。只有已连接恢复档案并提交 3–20 个规范可见字符的 Display Name，用户才能明确发布稳定的 22 字符高熵链接；它不自动打开 Draw/Recall 排行 consent，也不会因排行、Friend、League、Party、Gallery 或分享状态而自动发布。
- 公开投影只包含经当前模型、算法、日期和 Pack 内容版本重新验证的 Draw/Recall 聚合、World Map 点亮数、当前 Sticker 与当前版本 Trophy。作品、时间线、逐局日期、Gallery、Friends、Leagues、Party、恢复信息、内部 owner/session/result ID、Growth、概率、保底和权益全部不进入公开响应；损坏或旧版本事实 fail closed。
- 用户可更新 Display Name、复制/系统分享、轮换链接、下线和重新发布。轮换后旧 URL 立即关闭；下线后当前 URL 统一显示关闭态；重新发布沿用当前轮换后的 key。公开 Profile 不提供站内搜索、feed、收藏公开页、评论、关注、view count 或 OAuth 资料同步。
- 已连接的其他恢复档案可对公开 Profile 提交私密举报，但没有 Profile 级 Block 按钮；举报不会自动制裁、通知、公开标记或产生奖励。公开 Profile URL 已接入 Draw/Recall 排行、Friend connection 与 active Private League 成员投影，并继续受 Social Safety 屏蔽与可见性规则约束。
- `202607190007_public_profiles.sql`、Memory/Supabase adapter、owner/public/viewer/report API、Account/Public UI、账户 merge/export/delete、Privacy/Terms 与专项测试已接通。公开文档与 JSON 均 no-store/no-referrer；页面 force-dynamic、`noindex, nofollow, nocache`、无 canonical/sitemap/analytics，公开读取不建立会话。
- 最终本地证据：`npm run typecheck`、生产构建（37 个静态页面、动态 `/profile/[profileKey]`）和 525/525 全量测试通过。真实浏览器完成发布、跨用户 Report、轮换、旧链接关闭、下线、重新发布；1440×1000 与 390×844 均无根节点横向溢出，Profile/Account 可见控件至少 44px，控制台 error 为 0。公开页有且仅有一个 H1、无 canonical/analytics，robots 为 `noindex, nofollow, nocache`。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与正文布局保持 Increment 49 基线。
- 本地通过不等于上线。发布前仍需在真实 PostgreSQL/Supabase 顺序执行并回滚 `202607190001`→`202607190007`，验证 SQL 编译、RLS/RPC ACL、publish/rotate/unpublish/report 与 merge/delete 双连接竞态、生产 `VEXLE_PUBLIC_PROFILE_SECRET`、多实例缓存/旧链接关闭、production HTTP/SEO smoke 和显式部署审批。

### Increment 51：Private Activity Inbox（完整本地验收通过，尚未部署）

- Account 在 Friend 与 Private League 管理之前新增私密 `Activity` 卡。只有已连接恢复档案的规范 owner 可以读取或标记；匿名访问返回恢复档案前置状态且不创建 session、cookie、关系或事件。
- Inbox 不复制第二套社交账本，而是在读取时从现有 Friend、Draw Challenge/Rematch 与 Private League 权威时间戳派生最多 100 条、最近 30 日事件。首版覆盖 Friend 接受，Challenge 接受/完成、Rematch 创建，以及 League 申请、加入、批准、拒绝、移除、退出和关闭；当前不保留取消者的 Challenge cancellation 不制造无法证明的提醒。
- 每条事件使用不可解码的 43 字符 HMAC key。`mark-one` 只能解析当前 viewer 仍合资格的事件；foreign、blocked、expired、stale、malformed 或已被隐私过滤的 key 统一 fail closed。`mark-all` 只作用于当前有界投影，两个动作都要求同源、严格 JSON、UUID payload-bound 幂等且最大 1,024 bytes。
- 新持久化状态只包含规范 owner、分域 source-fact fingerprint、`readAt` 与 mutation receipt，不保存显示名称、League 名称、Challenge token、成绩、画作或消息。merge 折叠重复读取状态；export 只包含当前 30 日投影的 category/kind/title/occurredAt/readAt；full deletion 清除 read/receipt。
- `GET /api/v1/activity` 与 `POST /api/v1/activity/read` 均为 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`。UI 完成 loading、prerequisite、empty、error、unread/read、Refresh、Mark all read 与逐项 Open；打开未读项必须先成功标记再导航，失败保留原项并允许重试。
- 列表、刷新、标记、打开、导出和合并全部零权益、零概率、零保底、零商业化；不会创建 Growth、Archive Key、Pack access、Bounty、Sticker、Trophy、Ranking consent、Friend、Challenge、League、Party 或 share。首版不提供邮件、SMS、OS/browser push、service worker、WebSocket/SSE、后台轮询、通知偏好、消息、公开 feed 或通知分析。
- `202607190008_private_activity.sql`、Memory/Supabase adapter、service、两个 Route Handler、Account UI、Privacy/Terms、merge/export/delete 与专项测试已经接通。最终证据为 Private Activity/Account 专项 9/9、跨 Account/Friend/Challenge/League/Safety/Activity 82/82、全量 531/531、typecheck、production build（37 个静态页面）和 `git diff --check` 通过。1440×1000/390×844 生产浏览器完成无档案前置态、空态、真实 Friend 未读、Refresh、mark-one→`#friends`、Mark all、受控断连错误与恢复；桌面/移动根节点和 Activity 卡零横向溢出，全部 Activity 操作 44px，正常流程 console warning/error 为 0。最终 HTTP 确认 Account noindex、Activity 匿名 GET 不建 session 且私密头完整、私密路由不进 sitemap；首页 title/description/canonical/robots/H1/JSON-LD/favicon 与正文入口保持不变。
- 本地实现不等于上线。真实 PostgreSQL/Supabase 必须顺序执行/回滚至 `202607190008`，验证函数编译、RLS/RPC ACL、read/merge 双连接竞态、跨实例一致性和生产 `VEXLE_ACTIVITY_SECRET`，再完成 staging smoke 与显式生产部署。邮件/推送供应商选择是后续外部通知增量，不阻塞站内 Inbox 的产品语义，但仍属于完整通知体系缺口。

### Increment 52：Practice Attempt Timeline（完整本地验收通过，尚未部署）

- 每次完成 Practice Draw 后，Result View 内出现 `Every Practice attempt, kept in order.` 私密学习时间线。首屏默认 8 条、最大页大小 24，按 `created_at DESC, id DESC` 稳定排序；用户可按已经出现过的旗帜筛选并继续加载，当前打开的结果有文本标记。
- 折叠行先显示 UTC 时间、国家、Replay 可用状态、分数与 Grade；展开后按需加载保存作品、保存来源可解析时的精确参考、评分分项、`Open comparison` 与 `Practice this flag`。复看旧结果恢复既有 ResultPanel、Replay、Share 与 Challenge，但不新建结果；同旗练习只创建新的未评分 Practice puzzle。
- 列表直接复用既有 `results`，不复制第二套尝试事实。`202607190009_practice_attempt_timeline.sql` 只增加 Practice owner/time partial index 和 service-role-only `get_practice_attempt_page_v1`；签名游标绑定 canonical owner、country、page size、snapshot 和最后 `(createdAt,id)`，账户合并后读取规范 owner 的并集，删除沿用 results 生命周期。
- 两个 GET API 均为 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`。列表只返回最小摘要与 `drawingTimelineAvailable`，不传输 PNG/base64 或原始 timeline；详情再次验证 owner，foreign/malformed/missing 统一 fail closed。读取、筛选、展开、复看、Replay 与同旗入口不会改变 Growth、概率、保底、Archive Key、Pack access、Bounty、Sticker、Trophy、排行、Gallery 或分享。
- 最终证据：Practice timeline 专项 8/8、兼容回归 64/64、全量 539/539、typecheck 与生产 build（37 个静态页面）通过。真实生产浏览器在 1280×720 完成九次结果、8/9→9/9 分页、Latvia 筛选、详情展开、旧比较复看与同旗再练；390×844 完成结果/详情单列、筛选与 44px 操作。初验发现时间线内部 4px 溢出，已把 compact timeline 的 0.25rem margin 纳入卡片宽度并复测为 346/346；两端 document 零横向溢出，正常流程 console warning/error 为 0。
- HTTP/SEO 复验确认 list 200、detail 404 与校验错误都保持私密头；新 API 不进 sitemap，也没有新增公开页面。首页继续返回既有 title、description、`index, follow`、canonical `https://vexle.net`、唯一 H1、JSON-LD 与 favicon，SEO 内容布局未由本增量改变。真实 Supabase 仍须顺序执行/回滚至 `202607190009`，验证函数、索引计划、RLS/RPC ACL、同毫秒/并发分页、merge/delete、生产 secret、长历史 P95、staging smoke 与部署。

### Increment 53：Grade Flagpole Result（本地实现与桌面验收通过，尚未部署）

- `grade-table-v1` 现在是服务端版本注册表，继续固定 F–S+：98 S+、95 S、90 A+、85 A、70 B、55 C、40 D、其余 F。普通 Draw result 新增不可变 `grade_label` 与 `grade_config_version`，现有结果在 migration 中回填，之后读取保存快照而不是按当前表重算历史。
- `202607190010_grade_result_presentation.sql` 增加回填、合法值约束、旧 RPC 兼容 insert trigger、Grade 快照不可变 trigger，以及 canonical-owner bounded Grade snapshot RPC。Memory/Supabase adapter、Daily/Practice/Pack/Archive/Bounty/Challenge、Share、Gallery、导出与 Practice Timeline 均读取同一保存 Grade。
- 新 `GradeFlagpole` 在首次非去重 Reveal 中把可见分数从 0 计到服务器分数并升起 Grade 旗；90 分以上只有轻微额外回弹，不使用彩带、声音、震动、弹窗或跳转锁。刷新、Daily 恢复、Archive/Pack/Bounty 恢复与 Practice 旧结果复看直接显示保存终态，不重播动效。
- 可访问性只向辅助技术播报一次最终 `Visual match + Grade`；动画数字和旗杆视觉从 accessibility tree 隐藏，`prefers-reduced-motion` 立即显示终态。Grade 使用 daisyUI Badge，fresh/restored 状态使用 daisyUI Status；结果主操作保持 44–46px。
- 首次 1280×720 生产截图发现大号分数侵入旗杆状态，已缩窄网格/旗杆并限制卡内字号；复拍后分数与旗杆边界不相交，score card `clientWidth=scrollWidth=288`，document 无横向溢出，刷新前 `fresh` 计分、刷新后 `restored` 静态 29% 均通过，浏览器日志为空。390px responsive CSS 合同已加入，仍需真实窄屏浏览器封板后才能声称完整移动验收。
- 本地实现不等于上线。发布前必须在真实 PostgreSQL/Supabase 顺序执行/回滚至 `202607190010`，验证回填、旧 Challenge/Bounty RPC、触发器、RLS/RPC ACL、并发 insert/update、账户 merge/export/delete 与 production smoke；内容运营 CMS 仍是后续独立能力。
- 当前自动化证据为 Increment 53 专项 5/5、全量 544/544、typecheck、37 静态页 production build 与 `git diff --check` 通过；仓库没有 lint script，因此不声称 lint。

### Increment 54：Community, Changelog, and Support（本地实现与桌面验收通过，尚未部署）

- 新增可索引 `/changelog/`：版本化 manifest 在加载时校验唯一版本、ISO 日期、倒序、分类和文本上限，页面按 New / Rule / Fixed 展示功能、规则与修复，并进入 sitemap。更新内容仍由 reviewed repository manifest 发布，未扩张为 CMS。
- 首页在最新 release 未读时展示一次性 `alert`，只把公共版本字符串写入 `vexle:last-read-changelog`。SSR 不输出个性化 read state；关闭不调用 API、不创建 cookie/session、不写结果、Growth、概率、保底、Pack、Archive、Sticker、Trophy、Ranking 或任何权益。
- 新增可索引 `/contact/`，为 Account/data、Growth/access correction、Bug、Flag correction 和 Feature feedback 提供证据清单与隐私禁区。`VXL-*` 支持 reference 只在用户点击后由浏览器本地生成，不含 owner/session/account/result，也不上传或持久化。
- 邮箱和 Discord / YouTube / TikTok / Instagram / X 只从严格环境变量读取；合法邮箱才生成 `mailto:`，合法 HTTPS 外链才显示。未配置时明确显示待验证状态而不伪造渠道；全部外链使用 `noopener noreferrer`、`no-referrer`，不附加当前页面、画作、结果、账户或 capability。
- Footer 已加入 Changelog / Contact，既有外部目录链接也补齐安全属性。首页新增提示是预期的可见内容变化，但原 title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 未变；Changelog/Contact 分别拥有唯一 metadata、canonical、H1、breadcrumb JSON-LD 和 sitemap 项。
- 最终证据为专项 6/6、Event/Community 聚焦 12/12、全量 550/550、typecheck、39 静态页 production build 与 `git diff --check` 通过；仓库没有 lint script，因此不声称 lint。1280×720 真浏览器验证两页 document/main 零横向溢出、本地 reference 44px、首页 notice 操作 44px、Dismiss 后刷新保持隐藏，开发日志无 warning/error。当前控制面不能切换 390px，因此真实移动视口、正式渠道配置、生产 HTTP smoke 与部署仍是门禁。

### Increment 55：Content Release Registry（本地实现与桌面/移动验收通过，尚未部署）

- `content-snapshot-v1` 将 Daily rotation、Events、Packs、Daily Bounties、Flag models 与 Grade rules 六个现有权威注册表投影为稳定 canonical JSON；既有 Flag/Event/Bounty 校验与新增 Pack/Grade/跨引用校验在计算 SHA-256 前 fail closed。当前锁覆盖 Daily 16、Event 3、Pack 12、Bounty eligible pool 89、Flag model 89 与 Grade band 8，摘要为 `sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184`。
- `content-release-v1` 只允许 Draft → Review → Approved → Published；preparer 不能批准自己的 release，actor 只能是有界非秘密运营标签，时间必须为单调 canonical UTC，audit sequence/state/digest 必须完全一致。Published 与 Rejected 记录不可变；Rollback 只能创建引用更早 Published 且摘要相同的新 Draft，不能改写历史。
- `npm run content:validate` 是本地/CI 发布门禁，任何域内容漂移、重复 release、非法状态、审批同人、时间倒退、摘要不符或不合法回滚均以非零退出。它只输出内容安全的 release ID、摘要与域计数，不访问 player、result、Growth、reward、entitlement、account、数据库、cookie 或环境秘密。
- 新增 `/ops/content/` 只读运营检查页，展示 release identity、完整/缩略摘要、六域摘要与不可变审批轨迹；页面无 form/input/button、无写 API、无 session/cookie、无 Analytics、无 canonical，使用 `noindex, nofollow, nocache` 且不进入 sitemap。未接管理员 OAuth 前不提供公开或生产写界面、素材上传、定时任务和数据库草稿。
- 聚焦 Content Release + Analytics 9/9、最终全量 557/557、`npm run content:validate`、typecheck 与 40 静态页 production build 已通过。1280×720 与 390×844 真浏览器均确认唯一 H1、零横向溢出、无操作控件、无 Analytics、无 canonical、正确 robots 和零 warning/error；首页公开 SEO 内容、sitemap 结构与既有 39 个静态页均未改动。真实管理员认证、数据库审批/调度、部署 provenance、production HTTP smoke 与显式部署仍是后续门禁。

### Increment 56：OAuth Account Linking（本地实现与桌面/移动验收通过，尚未部署）

- Google/Apple 各有显式 feature flag，合法 provider/Supabase 公共配置缺一即不显示且启动 fail closed。Authorization Code 使用 PKCE S256 和绑定当前 session/provider/attempt/origin 的十分钟签名 state；token exchange 有八秒超时与 64KB 响应上限。
- 回调只取所选 provider 的稳定 subject，立即丢弃 token、email、name、avatar 与 raw subject。`oauth_account_identities` 只存 account、provider、keyed digest 与时间；export 只列 provider label，删除档案级联清除 identity。
- Account 原生 Dialog 明确区分 new-account、add-provider、already-linked、merge 与 conflict，数据写入前展示比较；confirm 重新生成 projection 并复用 `account-merge-v2`。首次连接一次显示恢复码；已连接档案不静默互并，同 provider 不替换身份。sign-out 清除浏览器 cookie 并尽可能撤销非主链接。
- OAuth/Account/Analytics 聚焦 21/21、最终全量 566/566、API 6/6、typecheck、content gate、40 静态页 production build 与 diff 通过。受控本地 provider 在 1280×720/390×844 完成 Google 首次连接、退出后 merge 与 Apple 追加；移动 Table 内滚、确认操作 44px、document 零横向溢出。Account 保持 noindex、无 canonical/Analytics；首页 SEO/favicon/正文基线不变。
- 当前证据仍是 Memory DB 与假 provider。真实 Google/Apple 控制台、`202607190011` Supabase 编译/回滚、RLS/RPC ACL、identity/merge 竞态、生产 secret、正式 redirect allowlist、staging/production smoke 与部署均是发布门禁。

## 5. Risks & Roadmap

### Phased Rollout

#### MVP / Phase 1：基础在线游戏（当前实现）

- 像素级复刻首页、响应式布局与全部绘图工具。
- 每日 Draw、Practice、服务端确定性评分、匿名 Supabase PostgreSQL 持久化与刷新恢复；Practice Result 已具备全尝试私密时间线、筛选、稳定分页、旧比较复看与同旗再练。测试和无外部依赖本地开发使用同语义 Memory DB。
- Game API、HttpOnly 会话、输入校验、同源保护、提交限流与用户主动删除。
- FAQ、About、Privacy、Terms、favicon/OG、canonical、robots、sitemap、基础 JSON-LD。
- 桌面/平板/移动视觉 QA 与构建验证。

#### v1.1：质量、分享与学习内容

- Redo、Triangle、Star、键盘说明、分享卡、评分算法版本化。
- How to Play、国家详情/学习内容；Changelog 与 Contact 已由 Increment 54 在本地完成，待移动与部署门禁。
- Search Console/分析/错误监控、自动 SEO QA、国旗数据编辑流程。
- Build 模式原型与评分黄金集。

#### v2：账户、Packs 与长期进度

- 本地已完成可选恢复档案、跨浏览器数据合并预览/确认、导出/删除、Google/Apple 私密身份绑定/显式 review/merge/退出、Draw 与 Recall 独立每日排行、Recall 0–450 Stats 及逐轮/逐旗/逐 Pack/历史 run 私密分析、三 family 私密每周活跃天数目标、World Map，以及具备隐藏/恢复与选择 ZIP 导出的私密 Gallery；OAuth 后续工作是接入真实 provider、Supabase staging 与生产门禁。
- Open/Growth Packs、限时活动、85% 贴纸、奖杯，以及有效游玩概率与保底；本地已完成首批 Pack 三玩法、Increment 38 的 Live/Coming/Past Event、Increment 39 的三目标 Daily Bounties、Increment 49 的独立 Sticker/Trophy 本地分享卡、Increment 50 的明确同意/可轮换/下线 Public Profile，以及 Increment 51 的有界私密 Activity Inbox。v2 后续继续扩充内容量、OAuth 账户同步与独立 CMS/运营发布流。
- 继续验证和加固当前 Supabase PostgreSQL 适配器，并按容量需要接入对象存储与 CMS；账户删除/导出流程已完成，部署前仍需 staging 安全验证。
- 所有扩展权益只来自有效游玩、里程碑、服务器概率、12 步保底或已本地实现且待 staging/部署的独立 Bounty claim；Event 开放是全局派生状态而不是个人权益输入，分享和邀请也不改变个人权益或概率。
- 私密异步同旗 Draw Challenge、Participant-only Rematch、participant-only 链历史与显式取消均已完成本地验收、尚未部署。只有每份合法独立完成的 fresh entry 可按既有 capped Practice-family 规则请求至多一步；创建/接受/等待/比较/分享/历史读取/取消本身不改变权益。
- 个人 Friend Invite、明确匿名接受与 Account 共同 Challenge/day 摘要已在 Increment 41 本地实现；Private League 的 25 人容量、邀请/审批、Today/7 Days 和有限成员资料已在 Increment 42 本地实现；Increment 48 又为这两个已知关系面补齐私密举报、对称屏蔽、League 匿名化与 Account 解除屏蔽；Increment 51 再把 Friend/Challenge/Rematch/League 的权威状态变化投影为有界站内私密 Activity Inbox。它们仍不是公开好友图谱，不自动创建 Challenge，也未接入好友搜索、邮件/推送/实时通知或 Party 直达。

#### v3：多人和社区

- 最多 6 人的 Party Draw Battle 与 Party Recall Battle、精确四人的 Party Spy、Host-only 版本锁定 Flag Pools，以及参与者私密、逐人同意后由 Host 发布的 Party Recap/分享均已完成本地自动化、生产构建与对应真实浏览器验收。三种模式包含重连、服务器权威状态和既有有效游玩 Growth 边界。Increment 50 已补齐链接直达、不可索引的 aggregate Public Profile，Increment 51 已补齐 Friend/Challenge/Rematch/League 的站内私密 Activity Inbox；好友搜索、邮件/推送/实时通知、公开发现、feed 或 Party 旁观仍未实现，真实 Supabase、负载与部署仍待完成。
- Account 内已完成已知 Friend/League 对象的私密举报与屏蔽，以及现有社交状态的有界站内提醒；后续社区工作仍包括运营审核台、证据/申诉、完整多语言昵称审核、好友搜索、外部/实时通知和活动运营。
- 多语言、地区化内容和高级反作弊。

### Technical Risks

| 风险 | 影响 | 缓解措施 |
|---|---|---|
| RGB 评分对复杂国旗不公平 | 用户不信任分数 | 黄金集、权重图、算法版本、分旗校准 |
| 匿名 cookie 被清理或跨设备不可识别 | Streak 无法关联 | Privacy 明示限制；可选恢复码档案、合并预览与导出；后续 OAuth |
| PostgreSQL 内联 PNG 随流量增长形成存储与传输瓶颈 | 查询延迟、数据库与带宽增长 | 上传大小与频率限制；监控容量；按阈值迁移到受控对象存储并保留所有权校验 |
| Canvas 在低端移动设备卡顿 | 无法完成核心流程 | 节流 Pointer Move、Web Worker/OffscreenCanvas 评估、性能预算 |
| 时区导致每日题不一致 | 社交比较混乱 | 服务器权威 UTC/配置时区；显示重置时间 |
| 关键词密度驱动文案堆砌 | 可读性和搜索风险 | 3%–5% 仅作 QA 区间；自然语言审校；>5% 阻断 |
| 国旗/地区政治争议 | 品牌和准确性风险 | 数据来源、编辑政策、争议处理、纠错渠道 |
| 账户/画廊增加隐私风险 | 合规与信任受损 | 默认私密、最小化、删除/导出、法律评审 |
| Gallery ZIP 导出造成数据库解码或 Node 内存峰值 | 请求超时或进程内存压力 | 1–24 项、3 MiB/项、48 MiB 总门槛；数据库先验 owner/字节校验；staging 建立并发、RSS、响应时间与超时 gate |
| 儿童用户与公开社交 | 高合规风险 | MVP 无账户/聊天；上线前年龄与家长方案评审 |
| Party 状态同步与作弊 | 对战不可用或不公平 | 服务器权威、回合锁定、重连、速率限制、审计日志 |
| Challenge bearer link 泄露、枚举或提前剧透 | 私密作品泄露、公平性破坏 | ≥256 bit 高熵、hash-at-rest、no-referrer/analytics exclusion、字段级状态投影、参与者 compare、七天 TTL 与删除失效 |
| Rematch 并发产生分叉、过期 child 被读取自动替代或身份合并后自对战 | 比较链不一致、重复权益或隐私越权 | 父局事务锁、每父局唯一未取消 child、仅明确 create 可 expired replacement、canonical participant 校验、线性 next-round、entry 幂等与 self-void |
| 64 条历史误读完整 PNG/timeline 或坏链仍返回 sibling capability | Node 内存/延迟放大或私密 URL 越权 | 专用最小 whitelist RPC、禁止 full-result helper、64 条遍历/创建硬上限、participant/provenance/lifecycle/sourceResult 整链 fail closed |
| 取消与 accept/submit/rematch create 并发 | 部分写入、错误终态或重复权益 | challenge 行锁、UUID request 幂等、单次原子状态转换、terminal projection 稳定且取消零 Growth mutation；真实 staging 双连接验证 |
| 第三方徽章/分析不可用 | 布局或隐私故障 | 资产本地化、脚本隔离、超时与降级 |

### Dependencies and Open Decisions

- 运营主体、隐私联系邮箱、团队真实成员：TBD。
- 正式日题时区、国家/地区范围与争议政策：TBD。
- v2 受管数据库、对象存储、托管、OAuth 和分析供应商：TBD。
- 预算、上线日期、成长概率/保底规则负责人和内容运营能力：TBD。
- 建议下一次评审重点：匿名数据保留期、生产托管与备份策略、`202607180002_recall_stats_ranking.sql` 至 `202607180013_private_leagues.sql` 以及 `202607190001_party_draw_battle.sql` 至 `202607190009_practice_attempt_timeline.sql` 的 staging 迁移/回滚、普通建索引写锁、RPC/RLS 权限、v2 合并/导出、Challenge accept/submit、Rematch create/replacement 与 cancel 并发、history 最小投影/64 条容量及删除失效、Practice attempt 同毫秒 keyset/merge/delete/长历史 P95、Gallery revision/ZIP 容量与查询计划，League 25/26 active/pending 并发与快照/删除，Social Safety accept/block、report quota/dedupe、Public Profile publish/rotate/unpublish/report、Activity mark/read/merge 与 merge/delete 双连接竞态和运营处置，Party configure/start/advance/turn/submit/vote、旗池 entitlement/snapshot 与多实例闪现/SSE，Recall/Build 长历史 P95、Event 与 Bounty 双实例 UTC 边界、Bounty claim/reward/permanent-grant 竞态、public API/SEO、生产预聚合与排行风控。

### Increment 57：Long-Term Stats Trends

- `/stats/` 的 Draw、Recall、Build 三个 family 及其既有 scope 现在都返回 `long-term-trends-v1`。投影固定包含截至服务器当前月的 12 个连续 UTC 月桶、最近 90 日、前一段等长 90 日，以及本月截至当前 UTC 日与去年同月相同可比日数的 year-over-year 对照；缺少任一侧历史时显示空值，不捏造百分比。
- Draw 使用平均分/最佳分 0–100，Recall 使用平均积分/最佳积分 0–450，Build 使用 solve rate/平均尝试 1–6。投影只消费各 dashboard 已通过严格规则与当前 scope 筛选的事实，未来日期、非法日期、越界量纲和 Build legacy/damaged 行 fail closed；三种量纲不得归一化混算。
- 本增量不新增长期统计表或 migration。`src/lib/long-term-stats-trends.ts` 是确定性、无 server/database/reward/share 依赖的可重建正确性 oracle，Memory 与 Supabase 继续从既有权威结果/run/attempt 读取并在私有 Stats 请求中生成同一投影。生产预聚合、物化视图或缓存只有在 staging 的真实历史量、API P95、响应体和 Node/数据库资源证明需要后才允许设计，且必须可由事实全量重建。
- UI 使用 Card、Stats、Alert 与内部 overflow Table：空月仍占位，图表有屏幕阅读器明细，12 行表格提供确切数值。该面板无按钮、链接、表单、分享或权益写入；读取响应为 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`，Stats 页面继续 `noindex, nofollow`。
- 本地证据：长期趋势/Stats 聚焦 29/29、API 集成 6/6、最终全量 575/575、typecheck、内容发布校验、40 静态页 production build 与 `git diff --check` 全部通过。1280×720 桌面为 12 栏/月、12 行表且页面零横向溢出；390px Draw/Recall/Build 均为摘要单列，页面宽 375/375，650px 表格只在 344px 内部容器滚动。移动初验发现 daisyUI `stats-horizontal` 的隐式 column flow，补充 `grid-auto-flow: row` 后复检通过；浏览器无 warning/error。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与页面级宽度保持原基线。
- 当前仍是本地实现而非上线。发布前须在真实 Supabase staging 验证三 family 的大历史读取、账户合并/删除后的重建一致性、闰年/UTC 月界、查询计划、响应体、数据库/Node P95 与 production HTTP/SEO smoke；如需预聚合，必须另开带 backfill、revision、双写禁止、漂移对账和回滚方案的增量。

### Increment 58：Archive Discovery Explorer

- `/archive/` 的首屏继续只返回 30 条，但现在可以覆盖从 `2020-01-01` 到昨日的全部 UTC 历史：用户可按月份与 `all/open/completed/locked` 状态筛选、搜索精确日期，或搜索当前规范会话已经通过 Archive unlock 揭晓的国家；锁定日期的国家从搜索输入源和响应中完全排除。
- `archive-discovery-v1` 固定三条精选日期、月份选项、查询归一化和日期范围。列表使用 30 分钟有效、按 HttpOnly session HMAC 签名且绑定 filter/page-size/source revision 的游标；篡改、跨会话、过期和来源变化分别 fail closed。前端在接近列表末尾时自动续载，并始终保留可见的 `Load older dates` 回退；切换查询会取消旧请求，来源变化时从第一页重新建立单一快照。
- Supabase adapter 新增只读取 `id/date_key/created_at` 的 Archive 结果摘要，不在筛选和分页前拉取全部 PNG/Replay 数据；Memory adapter 保持同一语义。本增量不新建表或 migration，解锁、结果保存、账户合并/导出/删除与 Key 账本继续使用既有事实。
- Archive 查询状态只留在 React 内存，不写 URL、localStorage 或公开分享；全部 Archive JSON success/error 继续 `private, no-store`、`Vary: Cookie`、`no-referrer`、`noindex`。浏览、搜索、筛选、精选和续载均不创建 session 以外的权益事实，不改变 Growth、概率、保底、Key、Pack、Sticker、Trophy、Ranking、Stats、Profile 或分享。
- 本地证据：Archive 聚焦 23/23、API 集成 6/6、最终全量 582/582、typecheck、内容发布校验、40 静态页 production build 与 `git diff --check` 全部通过。1280×720 验证 3 列精选、3 列查询和 30→90 自动续载；390×844 验证精选/查询单列、日期与月份/状态筛选、44px 控件、document/main 零横向溢出和 console warning/error 为 0。首页 SEO/favicon/正文布局保持原基线。
- 当前仍是本地实现。发布前须在真实 Supabase staging 验证大 unlocked/result 历史、查询计划、API payload/RSS/P95、午夜 source revision、合并/删除竞态和 production smoke。历史 Recall / Build 已分别由 Increment 59/60 另立规格并完成本地实现。

### Increment 59：Historical Archive Recall

- 已永久解锁的 Archive 日期新增 `Start / Resume / Review Recall`；同一日期、规范 owner 只有一个服务器保存的 `archive` Recall run，题目与该日期 `daily:${dateKey}` 三轮确定性集合一致。锁定日期仍只有 Unlock/Need a Key，不显示或返回 Recall 入口；当前日、未来日和未解锁直达全部 fail closed。
- 既有一次 Archive unlock 同时包含 Historical Draw 与 Recall，不二次消费 Key。Historical Recall 全程不增加 Growth、不推进 Daily Recall streak、不进入 Daily Recall Ranking，也不写 Pack、Sticker、Trophy、Key、概率或保底；它只进入私密 Recall All/Archive Stats 与 deep analysis。
- 完成结果复用 Recall Share Center 和 1080×1350 本地卡片。历史题不受当日剧透窗限制，签名分享立即显示三轮答案；分享仍由用户明确触发，公开投影最小化且不暴露内部 owner/session/run、颜色存储或任何权益账本。
- `/archive/[dateKey]/recall/` 复用服务器闪现、结构候选、区域调色、比较和结果组件，提供 Breadcrumb、唯一 H1、`noindex, nofollow`、无 canonical。账户导出/删除覆盖历史 run；账户合并时 destination 同日期权威、只迁移唯一 source 日期。
- 本地证据：Archive Recall 聚焦 6/6、相关回归 18/18、最终全量 588/588、typecheck、内容发布校验、40 静态页 production build 与 `git diff --check` 通过。1280×900 与 390×844 的 Archive/Recall 均无 document/main 溢出；锁定行移动按钮为 298×44，未授权 Recall 启动按钮禁用且为 46px，控制台无 warning/error。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与正文布局保持原基线。
- 当前仍是本地实现。发布前须真实执行/回滚 `202607190012_archive_recall.sql`，验证 RLS/RPC ACL、同日创建/合并/删除竞态、长历史查询计划/P95、真实解锁三轮与 production smoke。Historical Classic Build 已由 Increment 60 关闭本地功能缺口。

### Increment 60：Historical Archive Classic Build

- 一次永久 Archive unlock 现在覆盖 Historical Draw、Recall 与 Classic Build。unlocked 行提供
  `Start / Resume / Review Build`，locked 行仍只提供 Unlock/Need a Key；打开页面和 GET 状态是纯读，
  只有用户明确点击 Start 才创建服务器 run，且不再次消费 Key。
- 每个规范 owner/date 只有一个 `mode="archive"` Build run。服务端从 unlock 与确定性 Daily 映射推导
  puzzle/country/flag，冻结可解析 model version/SHA，并在创建、恢复和每次 attempt 前重新验证授权与
  `mode/date/puzzle/null-Pack` 组合；重复或并发 Start 返回同一 run。
- Historical Build 完整复用 19 个结构选项、编号区域调色、最多六次服务器反馈、100% 提前胜利和终态
  正确答案比较。完成明确写入 `growth_steps_awarded=0` 与 `archive_no_growth`，不调用 Growth ledger，
  不改变 Ranking、streak、Bounty、Pack、Sticker、Trophy、Key、概率或保底。
- Build Stats 扩展 `all|daily|practice|packs|archive`。Archive 周期、30 日、当前周和长期趋势按完成日
  分桶，私密 history 仍显示历史题日；严格重算拒绝错误 date/puzzle/Pack/source/attempt/feedback/terminal
  记录。Archive scope 没有可配置周目标，只展示只读 active-day context；聚合分享继续支持 copy、PNG
  与 system share，但不新增单局公开 URL 或私密字段。
- `/archive/[dateKey]/build/` 是无 viewer data 的 cookie-invariant client shell，拥有 Breadcrumb、唯一 H1、
  private/no-store、no-referrer、`noindex,nofollow`、无 canonical/sitemap/analytics；它保留 Next.js 16
  RSC/router `Vary` 且不追加 Cookie。hydration 后的 owner JSON API 才按 Cookie 返回私密状态，并统一
  private/no-store、`Vary: Cookie`、no-referrer 与 noindex。
- 账户摘要、JSON 导出与删除覆盖 Archive Build；合并预览计数同日期冲突，commit 以 destination run
  为权威，只迁移唯一 source 日期。`202607190013_archive_build.sql` 提供约束、唯一/查询索引、摘要和
  merge wrapper，保持 service-role-only 数据边界。
- 本地已覆盖锁定直达、显式 Start、刷新/重复创建、结果/零奖励、Archive Stats/history/share、账户
  生命周期、1280×900 与 390×844 响应式；无 document 横向溢出，主要控件 ≥44px，移动表格内部滚动，
  console warning/error 为 0。typecheck、内容发布校验、40 静态页 production build、全量自动化、
  HTTP/SEO 与 diff 门禁通过，首页 SEO/favicon/正文顺序不变。
- 本增量未部署。真实执行/回滚迁移、RLS/RPC ACL、多连接 create/attempt/merge/delete、长历史
  query plan/P95、production OAuth merge、HTTP/SEO smoke 与部署审批仍是发布前门禁。

### Increment 61：Content Release Draft & Deployment Provenance

- Increment 55 的 `content-release-v1` lifecycle 保持不变，canonical snapshot 升级为
  `content-snapshot-v2`：每个 reviewed local Flag path asset 现在必须在 snapshot 中携带 asset identity、
  normalized content SHA、权威 HTTPS source/publisher/retrieval/source SHA、license SPDX 或证据 URL、notice
  和 reviewer/date。当前 Portugal 官方 SVG 是唯一登记对象；缺失、重复、摘要不一致或未审核全部 fail closed。
- 旧 Published `content-release-2026-07-19-01` 保留为历史记录，新 Published
  `content-release-2026-07-19-02` 以新摘要
  `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21` 追加，不能覆盖旧 lock。
- `npm run content:draft` 只有在权威内容发生 intentional drift 时才输出可审阅 Draft artifact；当前干净
  snapshot、重复 ID、倒退时间或非法域内容均拒绝。命令 stdout-only，不自动修改 manifest、数据库或玩家数据。
- `npm run content:provenance:create` 使用 CI-only Ed25519 PKCS8 私钥签发 build envelope，精确绑定当前
  Published release/digest/schema、preview/staging/production、source revision、build ID、key ID 与 build UTC；
  `npm run content:deploy:verify` 使用独立 SPKI 公钥并要求所有预期值完全一致，任何 payload/signature/key/
  environment/build/revision/release/content drift 都 fail closed。SHA-256 仍只是完整性 ID，Ed25519 envelope
  才是签名；它不替代 SBOM、可复现构建、迁移、容量或生产 smoke。
- `/ops/content/` 继续只有只读 Card/Badge/Timeline，新增 repository Draft、asset evidence 与 signed deploy
  workflow 说明，不展示 envelope、环境值、私钥或写控件。页面 Cookie-invariant、无 Set-Cookie、无
  form/input/button/canonical/Analytics/sitemap，使用 no-store/no-referrer/X-Robots noindex。
- 本地证据为 Content Release 聚焦 16/16（provenance 9/9）、全量 604/604、typecheck、内容发布校验、
  40 静态页 production build、HTTP/SEO 与 diff 通过；1280×900 为三列 workflow，390×844 为单列，
  document/main 零横向溢出且 console warning/error 为 0。首页 title、description、canonical、robots、
  唯一 H1、JSON-LD、favicon 与正文结构未改变。
- 本增量没有 migration、玩家 mutation 或商业化逻辑，也尚未部署。管理员 OAuth、认证编辑、数据库
  Draft/approval、素材上传、调度、feature flag、多实例 cache invalidation、生产 rollback，以及 Ed25519
  生产密钥生成/托管/轮换和 CI/CD provider 集成仍是独立门禁。唯一权威契约为
  `docs/research/components/content-release-provenance.spec.md`。

### Increment 62：Authenticated Content Draft Review Workbench

- 新增与玩家账户、匿名会话、恢复档案及玩家 OAuth 完全隔离的内容运营身份域。Google/Apple 入口使用
  Authorization Code + PKCE S256、十分钟签名 attempt 与独立 `VEXLE_CONTENT_OPERATOR_SECRET`；只有已由
  service role 预配置且仍处于 active 的 `editor | reviewer | publisher` 身份才能建立八小时 HttpOnly 会话。
  provider token、原始 subject、email、name、avatar 与 profile JSON 均不落业务响应或运营表。
- `202607190014_content_operator_workbench.sql` 新增 operator、session、workflow、append-only event 与 request
  receipt 五类表，以及 service-role-only provisioning/session/workbench/commit RPC。浏览器不获得表或函数写权限；
  每次 mutation 都重新校验 active/role、UUID request ID、exact revision、row lock、允许的生命周期和 actor 分离。
- Editor 只能导入 `npm run content:draft` 产生的 exact artifact 与 40/64 位 source revision；服务器严格校验
  schema/extra keys、current Published base、六域摘要、artifact digest、preparer 与唯一 release ID。Draft 只能由
  preparer 提交 Review；独立 reviewer 可 Approve，或以 10–500 字原因 Reject。request replay 幂等，request ID
  换义和 stale revision 返回稳定冲突；Rejected 终态不可变。
- `/ops/content/manage/` 是 Cookie-invariant client shell，个性化数据只在 hydration 后由 private/no-store API
  返回。桌面使用分组 Card/List，390px 单列、摘要换行、主控件不少于 44px；状态有文本而非只靠颜色。
  `/ops/content/` 仍是 public/no-store 只读审计页。两页均 noindex、无 canonical/sitemap/Analytics，且没有玩家数据。
- Publisher 角色只显示“activation not connected”，不存在 Publish endpoint、按钮或隐式部署。本增量也不包含
  WYSIWYG、素材上传/转换、scheduled activation、feature flags、跨实例 cache invalidation、部署调用、生产回滚、
  key custody 或 Mexico 授权，不改变任何玩家权益、奖励、概率、排行、Profile、Account 或商业化逻辑。
- 本地证据已覆盖 workbench 聚焦 7/7、全量 611/611、typecheck、六域内容校验、41 个静态页面 production build、
  private/public HTTP header、Cookie-invariant/SEO 回归，以及 1280×900、390×844 的未登录和已认证 Review/Approve
  真浏览器流程；页面无横向溢出且 console warning/error 为 0，首页 title、description、canonical、robots、H1、
  JSON-LD、favicon 与正文结构未改变。
- 本增量尚未部署。真实 Google/Apple provider approval、operator provisioning ceremony、secret rotation、Supabase
  migration compile/rollback、RLS/RPC ACL、多连接并发、日志脱敏、production HTTP/browser smoke 与显式部署审批仍是
  发布门禁。唯一权威契约为 `docs/research/components/content-operator-workbench.spec.md`。

### Increment 63：Reviewed Content Asset Intake

- 认证 Editor 可在 `/ops/content/manage/` 上传不超过 1 MiB 的 PNG 或受限静态 SVG，并同时提交 flag code、内部标题、
  权威 HTTPS 来源、publisher、retrieval date、licence name，以及 SPDX 或 licence evidence URL。严格 JSON、文件名、
  MIME/扩展名、canonical base64、尺寸 16–4096、单帧和 16M pixel 上限均由服务端重新验证。
- SVG 在进入 Sharp/libvips 前拒绝 DOCTYPE/entity、stylesheet、script/style、foreignObject、iframe/object/embed/image/use/link、
  event handler、href/xlink、CSS URL/import 和外部引用。浏览器只读取服务器重新栅格化的 PNG preview；source/preview
  SHA-256 分开保存，不提供 raw download、storage bucket/key 或公开 capability。
- `content-asset-intake-v1` 固定 `draft → review → approved`，或由 reviewer 将 review/approved 置为 terminal rejected。
  uploader/editor 才能提交；不同 actor 的 reviewer 必须明确勾选 visual 与 licence 两项才能批准。每个 mutation 绑定 UUID
  request、exact revision、row lock、meaning digest、append-only event 与幂等 receipt；approval 不改变 Published lock。
- `202607190015_content_asset_intake.sql` 建立私有 `vexle-content-intake` bucket、intake/event/receipt RLS 表及
  service-role-only read/commit RPC。Memory 与 Supabase adapter 使用相同投影；响应不返回 raw object、内部 key、运营
  subject/session、玩家 ID、部署 envelope 或秘密。preview 固定 `image/png`、private/no-store、CSP sandbox 与 nosniff。
- 工作台使用 daisyUI Fieldset/File Input/Card/List/Alert/Badge/Button。1280×720 为 preview/evidence 双列，390×844 为单列；
  实测 document/main/Card 零横向溢出，preview 287px 包含于 353px Card，主要控件最小 44px。上传、提交、独立 reviewer
  勾选与批准已完成真实浏览器闭环；页面无 Publish、raw download，console warning/error 为 0。
- 本地证据：素材专项 7/7、内容运营相关 30/30、全量 618/618、typecheck、`content:validate`、41 页 production build、
  private HTTP/preview header、首页 SEO 与响应式门禁通过。首页 title、description、canonical、robots、唯一 H1、JSON-LD、
  favicon 与正文布局未改变。
- 本增量仍未部署。真实 bucket lifecycle、malware/content scanning、rate limit/orphan cleanup、retention/deletion、service key
  与 operator secret rotation、migration compile/rollback、Storage/RLS/RPC ACL、双连接并发、真实 provider、proxy-log
  redaction、production smoke 与显式部署审批仍是门禁。scheduled activation/rollback 与 provider Worker 后续由 Increment 64/65
  补齐，素材注册由 Increment 66 补齐；真实 key custody、部署证据与 Mexico 授权继续属于外部门禁。

### Increment 64：Controlled Content Activation Orchestration

- Publisher 只能为当前 repository Published release 提交环境专属的 `content-deployment-provenance-v1` Ed25519 envelope、
  规范 UTC 调度时间和可选说明。服务端重新验签并绑定 release/digest/schema/environment/revision/build/key/build time；
  browser 不持有私钥，也不能直接调用 provider 或改 runtime registry。
- `content-activation-plan-v1` 使用 `scheduled → claimed → succeeded|failed`、`scheduled → cancelled` 的 append-only
  生命周期。十分钟 claim lease 允许过期后由新 claim reclaim；同一 request/meaning 幂等恢复，请求换义、旧 revision、旧
  claim、第二个同环境 live plan 或不完整成功证据全部 fail closed。
- Production 必须先有七日内同一 release/digest/schema/revision/build/key 的成功 Staging。成功 ack 必须证明 provider deployment、
  exact source revision、七个固定 cache tags、单调 cache/smoke 时间、精确环境 origin 与 `smokeStatus=passed`；只有 production
  success 在同事务推进 operational active-plan pointer。
- Rollback 不改写旧行：Publisher 选择更早的 succeeded production target，系统创建新的 production plan，记录当前 active
  `rollbackOfPlanId` 与目标 `targetPlanId`，复验并复制旧 provenance，再由相同 Worker claim/ack 流程执行。
- `202607190016_content_activation_orchestration.sql` 新增 plan/event/receipt/state RLS 表、单环境 live partial unique index、
  `FOR UPDATE SKIP LOCKED` due claim 和 service-role-only RPC。浏览器 API 继续使用运营 Cookie；Worker API 只接受独立 Bearer
  secret，响应 `private, no-store`、no-referrer、noindex，并按 Cookie 或 Authorization 设置 Vary。
- `/ops/content/manage/` 新增 daisyUI Publisher 调度、rollback、取消和只读历史；浏览器投影只显示 provenance payload/digest，
  不返回 raw signature、claim ID、worker request ID、session digest 或 secret。页面没有“点击即 Publish”或隐式部署语义。
- 本地验收已于 2026-07-20 完成：Activation 专项 6/6、内容运营相关 36/36、全量 624/624、typecheck、
  `content:validate`、diff 与 41 页 production build 全部通过；该封板点包含四条 Activation API 且不包含临时 QA route；
  Increment 65 随后新增第五条 private renew route。
  1280×720 双 Card、390×844 单列、取消排期 UI→API、44px 控件、document root 零横向溢出和零 console warning/error 均已
  实测。匿名 Browser GET 仅返回 `authenticated:false` 安全投影，Worker 无 Bearer 的合法请求返回 401；private/no-store、
  Cookie/Authorization Vary、no-referrer 与 noindex 响应头正确。首页 title、description、canonical、robots、唯一 H1、单个 JSON-LD
  与 favicon 未改变。真实 SQL compile/rollback、双连接 RLS/RPC 竞态、KMS/HSM、CI/CD artifact custody、provider credential、
  cache backend、production smoke、incident drill 与显式部署审批仍是上线门禁。

### Increment 65：Vercel Content Deployment Worker

- 新增 server-only `content-deployment-worker-v1`。Worker 每次只处理明确的 `staging | production`，以独立 Bearer 从
  Increment 64 outbox claim 到期 plan；idle 不访问 provider。Vercel API origin 固定为 `https://api.vercel.com`，token
  无法由环境变量重定向到其他主机。
- 创建前先按 project、exact source SHA 和三项 plan/build/rules metadata 恢复已有 deployment；零条才允许一次
  `forceNew=1` 创建，一条继续轮询，多条立即 fail closed。创建只使用配置的 GitHub repo/ref 与签名 SHA；READY 仍须重验
  deployment ID、project、target、SHA 和 metadata，不能只信 provider 状态字符串。
- Activation claim 新增 `lease_renewed` append-only 事件和私有 `POST .../worker/:planId/renew`。Worker 在安全窗口内以
  same claim/new UUID/exact revision 续十分钟；Memory/Supabase store、service、Route Handler 和 `202607190016` migration
  使用同一 renew/ack 事务合同，旧 claim、过期 lease 或 stale revision 均不能续期或确认。
- READY 后按固定顺序一次清理 `content-release,daily,events,packs,bounties,flags,grades`；Staging 映射 Vercel preview cache，
  Production 映射 production cache。随后以禁止重定向、no-cache、限时/限字节 HTML GET 检查精确 origin、HTTP 200、
  `text/html` 与 Vexle title。任一阶段失败只提交有界无秘密 failure；全部通过才提交原有 success evidence。
- `npm run content:deployment:worker -- --environment staging|production [--loop]` 提供单次/循环运行；严格环境合同要求
  control origin、独立 Worker secret、least-privilege Vercel token、project/name、GitHub repo/ref、可选 team 和 Staging
  origin。日志只有 rules/environment/phase/plan/provider ID，不输出 token、claim、签名、Cookie 或 provider body。
- 本地验收：Worker 13/13、Activation + Worker 19/19、全量 637/637、typecheck、`content:validate`、diff 与 41 页
  production build 全部通过；内容锁仍为
  `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。本增量没有修改页面、metadata、sitemap、
  玩家、分享、成长、概率、权益或商业化代码，因此首页 SEO 和响应式布局保持 Increment 64 基线。
- 本增量只使用注入式 fake runtime/provider 做本地协议证明，没有真实 Vercel/Supabase 调用或部署。上线仍须真实
  migration compile/rollback、RLS/RPC 与双 Worker 竞态、least-privilege token、project/repo/team ID、Staging alias、cache
  tag 挂载/清除证据、rate limit/quota、secret rotation、proxy-log redaction、canary、rollback drill 与显式部署审批。

### Increment 66：Reviewed Content Asset Registration

- Editor 只能从 exact approved intake revision 准备 `flag-path-asset-geometry-v1`；候选仅接受 300×180 绝对
  `M/L/H/V/C/Q/A/Z` 结构化路径、显式颜色/语义/评分组和既有 `flag-scene-v2` 编译预算，不接受 raw SVG、raw `d`、URL、
  CSS、脚本或远程资源。来源、publisher、retrieval、source/preview digest 与许可证据由服务端从 intake 原样绑定。
- 生命周期为 `draft → review → approved|rejected`。不同 actor 的 Reviewer 必须逐项确认 geometry/licence；UUID request、
  exact workflow/source revision、meaning digest、row lock、幂等 receipt 与 append-only event 共同阻止 stale、自批和换义重放。
  source 后续撤回会使 preview、bundle 和新 transition fail closed。
- 服务端从同一验证后的结构化几何生成私有 PNG，与已有 source preview 并列展示。四条 private API 覆盖 list/prepare、
  transitions、preview 与 approved bundle；响应不暴露 raw 上传、对象 key、OAuth subject/session、玩家数据、签名私钥、claim
  或 provider secret。`202607200001_content_asset_registration.sql` 提供 RLS 表与 service-role-only read/commit RPC。
- Approved 只生成完整 `content-asset-registration-bundle-v1`，浏览器不能写 Git、注册 runtime、创建 Draft 或部署。
  `npm run content:asset:apply -- --bundle <file>` 先 dry-run；显式追加 `--apply` 才在受信仓库生成确定性 asset module，更新独立
  `manifest-data.json`、`asset-modules.json` 和静态 import registry。重复 asset ID、重复 `(flagCode, revision)`、非递增版本或
  manifest/artifact/digest 不一致全部拒绝；高版本追加时保留旧对象与旧证据。
- Repository apply 产生真实 `flags.reviewedAssets` snapshot drift 后，仍须由既有 `npm run content:draft`、认证 Draft review、
  signed activation 和 Worker 流程继续推进。登记不自动改 `flagCatalog`，也不绕过 publication gate；Mexico 仍须 SEGOB 授权。
- 工作台沿用 daisyUI Fieldset/File Input/Card/List/Alert/Badge/Button/Checkbox。最终 1280px source/candidate 双列、390px 单列，
  document/main/section 无横向溢出，主要控件 44px，console warning/error 为 0。私有页保持 noindex、无 canonical/Analytics；
  首页 title、description、`https://vexle.net` canonical、robots、唯一 H1、单个 JSON-LD、favicon 与内容顺序不变。
- 本地封板：素材注册专项 8/8、全量 645/645、typecheck、`content:validate`、`git diff --check` 与 41 页 production build
  全部通过，内容锁仍为 `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。
  本增量没有玩家、分享、成长、概率、权益、奖励或商业化变化，也没有真实 Supabase/Vercel 调用或部署。
- 上线仍须真实 `202607200001` compile/rollback、RLS/RPC ACL、双连接竞态、provider/operator secret、仓库 code review、
  staging canary、production smoke、rollback drill 与显式审批；Mexico authorization 是独立外部门禁。

### Reference and Policy Sources

- 功能参考：`https://vexle.org/`（2026-07-16 浏览器实测）。
- Increment 36 Rematch 权威契约：`docs/research/components/draw-challenge-rematch.spec.md`。
- Increment 37 链历史与显式取消唯一权威契约：`docs/research/components/draw-challenge-chain-history.spec.md`。
- Increment 38 Live Event Pack 唯一权威契约：`docs/research/components/live-event-pack.spec.md`。
- Increment 39 Daily Bounties 唯一权威契约：`docs/research/components/daily-bounties.spec.md`。
- Increment 61 Content Release Draft & Deployment Provenance 唯一权威契约：`docs/research/components/content-release-provenance.spec.md`。
- Increment 62 Authenticated Content Draft Review Workbench 唯一权威契约：`docs/research/components/content-operator-workbench.spec.md`。
- Increment 63 Reviewed Content Asset Intake 唯一权威契约：`docs/research/components/content-asset-intake.spec.md`。
- Increment 64 Controlled Content Activation Orchestration 唯一权威契约：`docs/research/components/content-activation-orchestration.spec.md`。
- Increment 65 Vercel Content Deployment Worker 唯一权威契约：`docs/research/components/vercel-content-deployment-worker.spec.md`。
- Increment 66 Reviewed Content Asset Registration 唯一权威契约：`docs/research/components/content-asset-registration.spec.md`。
- Increment 42 Private Leagues 唯一权威契约：`docs/research/components/private-leagues.spec.md`。
- Increment 43 Party Draw Battle 唯一权威契约：`docs/research/components/party-draw-battle.spec.md`。
- Increment 44 Party Recall Battle 唯一权威契约：`docs/research/components/party-recall-battle.spec.md`。
- Increment 45 Party Spy 唯一权威契约：`docs/research/components/party-spy.spec.md`。
- Increment 46 Party Flag Pools 唯一权威契约：`docs/research/components/party-flag-pools.spec.md`。
- Increment 47 Party Recap 唯一权威契约：`docs/research/components/party-recap.spec.md`。
- Increment 48 Social Safety 唯一权威契约：`docs/research/components/social-safety.spec.md`。
- Increment 49 Sticker / Trophy 独立分享资产唯一权威契约：`docs/research/components/collectible-sharing.spec.md`。
- Increment 50 Explicit Public Profile 唯一权威契约：`docs/research/components/public-profile.spec.md`。
- Increment 51 Private Activity Inbox 唯一权威契约：`docs/research/components/private-activity-inbox.spec.md`。
- Increment 52 Practice Attempt Timeline 唯一权威契约：`docs/research/components/practice-attempt-timeline.spec.md`。
- Increment 53 Grade Flagpole Result 唯一权威契约：`docs/research/components/grade-flagpole-result.spec.md`。
- Increment 54 Community, Changelog, and Support 唯一权威契约：`docs/research/components/community-changelog-support.spec.md`。
- Increment 55 Content Release Registry 唯一权威契约：`docs/research/components/content-release-registry.spec.md`。
- Increment 56 OAuth Account Linking 唯一权威契约：`docs/research/components/oauth-account-linking.spec.md`。
- Increment 57 Long-Term Stats Trends 唯一权威契约：`docs/research/components/long-term-stats-trends.spec.md`。
- Increment 58 Archive Discovery Explorer 唯一权威契约：`docs/research/components/archive-discovery.spec.md`。
- Increment 59 Historical Archive Recall 唯一权威契约：`docs/research/components/archive-recall.spec.md`。
- Increment 60 Historical Archive Classic Build 唯一权威契约：`docs/research/components/archive-build.spec.md`。
- Google title 与关键词堆砌指南：`https://developers.google.com/search/docs/appearance/title-link`。
- Google 支持的 meta 标签：`https://developers.google.com/search/docs/crawling-indexing/special-tags`。
- 欧盟数据处理与数据最小化原则：`https://commission.europa.eu/law/law-topic/data-protection/rules-business-and-organisations/principles-gdpr/overview-principles/what-data-can-we-process-and-under-which-conditions_en`。
- FTC COPPA Rule：`https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa`。
- California Privacy Protection Agency：`https://cppa.ca.gov/`。
