# Vexle 在线国旗绘画游戏产品需求文档（PRD）

- 文档版本：1.1 Implementation Baseline
- 日期：2026-07-16
- 产品类型：浏览器在线游戏
- 视觉基线：`https://www.vexle.pro/`
- 功能参考：`https://vexle.org/`
- 已确认前提：不做游戏下载平台；当前没有既定成功指标、预算、截止日期或强制技术栈。
- 约束处理：下文指标为建议验收线；预算、上线日期与未来规模化基础设施仍为 TBD。当前后端实现以匿名会话、Next.js Route Handlers 和 SQLite 为基线。

## 1. Executive Summary

### Problem Statement

传统国旗游戏多为选择题或看旗猜国家，用户只需被动识别，难以训练对颜色位置、比例、符号与结构的主动记忆。Vexle 需要提供一个无需安装、打开即玩的在线画旗挑战，让用户通过“从记忆绘制—揭晓—对比评分”在短时间内获得娱乐和地理学习反馈。

### Proposed Solution

Vexle 首版提供每日一题、完整画布工具、揭晓对比、服务端 0–100 评分、匿名保存成绩与无限练习；页面同时具备清晰的 About、Privacy、Terms 和 SEO 内容框架。后续参考 vexle.org，逐步加入拼旗 Build、主题 Packs、限时活动、账户同步、世界地图进度、画廊、排行榜、好友挑战和最多 5 人的 Draw Battle。

### Success Criteria

用户未设定业务 KPI，以下为建议验收线，并非已承诺目标：

1. 技术质量：移动端 p75 LCP ≤ 2.5s、INP ≤ 200ms、CLS ≤ 0.1；无 JS 致命错误的会话 ≥ 99.5%。
2. 核心漏斗：进入游戏后完成一次 Reveal 的会话比例 ≥ 60%；Reveal 后进入 Practice 或次日再访比例在上线 4 周内建立基线。
3. 留存建议：D1 回访率 ≥ 20%，连续 3 天完成率 ≥ 8%；若流量不足 1,000 UV，仅记录基线而不做显著性结论。
4. SEO：品牌词 `Vexle` 首页可见正文密度保持 3%–5%，当前实测 3.07%；每个可索引页面都有唯一 title、description、canonical、H1 与结构化数据策略。
5. 可用性：390px、768px、1440px 三个基准宽度下所有核心控件可见且可操作；键盘、鼠标、触摸均能完成一局。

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
| 核心游戏 | `/` 每日 Draw、Practice、首次玩法引导、常驻三步说明、工具、评分、统计、FAQ | 是 | 持续优化 |
| 信任页 | `/about/`、`/privacy/`、`/terms/` | 是 | 持续更新 |
| 学习内容 | 首版首页含 How to Play 模块；独立 `/how-to-play/`、`/flags/[country]/`、策略/地理文章 | 部分 | v1.1 |
| 拼旗玩法 | `/build/`：选模板、给区域上色、6 次反馈 | 否 | v1.1/v2 |
| 题包与活动 | `/packs/`、`/events/[slug]/`、贴纸册 | 否 | v2 |
| 账户与进度 | `/account/`、`/map/`、`/gallery/`、`/leaderboard/` | 否 | v2 |
| 社交对战 | `/party/`、好友挑战链接、最多 5 人房间 | 否 | v2/v3 |
| 运营与支持 | `/faq/`、`/changelog/`、`/contact/` | 部分 | v1.1 |
| 管理后台 | 国旗、日题、活动、内容、风控、用户支持 | 否 | v2 |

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
  F --> G["保存 Today / Best / Streak"]
  G --> H{"下一步"}
  H --> I["Practice another"]
  H --> J["分享结果（v1.1）"]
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
- 工具：Brush、Fill、Eraser、Rect、Circle、Line、Undo、Clear、颜色板、自定义颜色、2–60 画笔尺寸。
- 快捷键：B/F/E/R/C/L，Ctrl/Cmd+Z 撤销；输入框聚焦时不得触发游戏快捷键。
- Reveal 后展示用户画布、标准旗、匹配百分比、分段反馈、Today/Best/Streak。
- 每日题首次揭晓后锁定，Practice 不受限制。
- Daily 已完成时不再展示貌似可编辑的锁定画布；使用明确完成态说明成绩已保存及公平性原因，并将 `Start practice` 设为主要下一步。

#### B. 评分系统（MVP）

- 当前实现由服务器解码 900×540 PNG，按 12px 步长与标准旗结构采样，以 RGB 距离折算 0–100 分；浏览器传入的分数不会被信任。
- 评分必须对大色块和布局敏感，对细小纹理适度容错；同一输入必须输出相同分数。
- 反馈分段：90+ 优秀；70–89 接近；40–69 可识别；0–39 鼓励重试。
- v1.1 需建立不少于 100 组人工标注样本，校准复杂旗帜、徽章旗帜和纯色边界的公平性。

#### C. Practice（MVP）

- 点击 Practice another 随机选择与当前不同的国旗。
- 清空画布、结果和状态，重新启用 Reveal。
- 练习分不改写每日完成状态；已计入独立 Practice 次数，后续可在界面展开历史统计。

#### D. Build（参考 vexle.org，v1.1/v2）

- 用户先从横条、竖条、十字、圆盘、三角、对角线、Canton 等模板中选择结构，再给区域上色。
- 每题最多 6 次提交；反馈指出结构或区域颜色是否正确，不直接泄露答案。
- 首版候选模板至少覆盖参考站观察到的 19 类结构。
- 完成条件、失败状态和再次练习入口必须明确。

#### E. Packs、活动与收藏（参考 vexle.org，v2）

- 支持免费题包、限时活动、Premium 题包和 Coming Soon 状态。
- 每个题包显示名称、描述、国旗数量、进度、开放/结束时间和访问权限。
- 参考规则：单旗 85% 以上盖章；完成题包获得奖杯；贴纸可展示在个人资料。
- 限时活动必须显示剩余时间、当前题号、总数和服务器时间；结束后只读展示历史成绩。

#### F. Account、地图、画廊与排行（参考 vexle.org，v2）

- Google/Apple OAuth 为候选登录方式；最终身份提供商 TBD。
- 跨设备同步 Streak、每日成绩、题包进度、贴纸和画廊。
- 85% 以上的国家在个人世界地图中点亮。
- 每日排行按分数、完成时间和有效性排序；并列规则需固定。
- 画廊默认私密；用户明确操作后才可通过不可猜测链接分享。

#### G. Party 与好友挑战（参考 vexle.org，v2/v3）

- 私人房间最多 5 人；所有人每轮绘制同一国旗。
- 最接近者获胜，其余玩家扣血，最后存活者赢得整场。
- 创建者可设置轮数、回合时间、题库和房间可见性。
- 房间码需短而不可枚举；支持断线重连、房主退出迁移、超时与恶意昵称过滤。
- 好友挑战可生成一次性或限时链接；接收方完成后双方才看到对方作品，避免答案泄露。

#### H. 内容、社区与信任（MVP/v1.1）

- FAQ 解释玩法、工具、每日机制、移动端支持和学习价值。
- About 展示使命、产品方法、编辑/国旗数据标准、更新时间、团队角色和联系渠道。
- Privacy、Terms 必须在所有页面可达，并在账户/分析/支付上线前更新。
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
- Packs 显示权限、进度、85% 盖章阈值、结束时间和奖励。
- 未登录用户可试玩免费内容；需要同步的动作前再提示登录。

#### US-09 多人对战（后续）

作为竞争型玩家，我想邀请朋友画同一面旗并比较结果。

- 房间可容纳 2–5 人；状态由服务器权威维护。
- 所有人在倒计时结束前不可看到答案或其他人的画布。
- 重连、超时、房间失效和主持人离开都有明确状态。

### Non-Goals

- MVP 不做原生 iOS/Android 应用、游戏下载器或桌面客户端。
- MVP 不做账户、支付、Premium、公开个人主页、聊天、用户上传公开内容和实时多人。
- MVP 不使用生成式 AI 生成标准国旗或决定最终评分。
- MVP 不保证历史/政治争议地区的权威裁定；国旗数据需有来源和编辑政策。
- 不为达到 3%–5% 密度进行关键词堆砌；自然可读性和页面意图优先。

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

- Web：Next.js 16 App Router、React 19、TypeScript 5.9、原生 CSS；不使用 daisyUI。
- 游戏：客户端 Canvas 900×540 执行绘图、Undo、Flood Fill 和形状操作；服务器验证 PNG 尺寸、格式与大小，并完成权威评分。
- API：Next.js Route Handlers 提供日题、练习题、提交、统计、健康检查和删除数据接口；使用 Zod 校验请求。
- 数据：静态、共享的国旗定义与 UTC 日题选择；SQLite 保存匿名会话、每日/练习成绩和 PNG，默认路径为 `.data/vexle.sqlite`。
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
| `FlagGame` | 每日/练习 API 状态、提交与恢复、错误处理、键盘与画布调度 |
| `DrawingCanvas` | 响应式 Canvas 与 Pointer Events |
| `DrawingTools` | 颜色、工具、Undo/Clear、尺寸 |
| `ResultPanel` | 用户作品、标准答案、分数、Today/Best/Streak |
| `FaqSection` | 可索引 FAQ 与原生 disclosure |
| `SiteFooter` | 信任/收录徽章与外部链接 |
| `ContentPage` | About、Privacy、Terms 的一致壳层 |
| 后续 `BuildGame` | 模板选择、区域上色、6 次反馈 |
| 后续 `PackBook` | 题包、进度、贴纸、奖杯、活动倒计时 |
| 后续 `PartyLobby` | 房间、回合、生命值、结果与重连 |

### Data Model

| 实体 | 核心字段 | MVP 存储 | v2 存储 |
|---|---|---|---|
| Flag | code, country, aliases, ratio, renderDefinition, difficulty, sourceVersion | 静态 TS | DB + 版本化 CDN |
| AnonymousSession | id, createdAt, lastSeenAt | SQLite；浏览器仅持有 HttpOnly UUID | 受管数据库/Redis |
| DailyPuzzle | dateKey, mode, flagCode, startsAt, endsAt | 服务器按 UTC 计算 | 可运营配置/CMS |
| DrawingResult | id, sessionId, puzzleId, dateKey?, mode, flagCode, score, algorithmVersion, drawingPng, createdAt | SQLite BLOB | 对象存储 + DB 元数据 |
| UserStats | today, best, streak, playedDaily, practiceCount | 按 SQLite 结果实时计算 | DB 聚合/缓存 |
| Pack | slug, title, description, flags, access, startsAt, endsAt | 无 | DB/CMS |
| Stamp | userId, packId, flagCode, score, earnedAt | 无 | DB |
| Lobby | code, ownerId, players, rules, roundState, expiresAt | 无 | Redis + DB 结果 |
| Consent | userId/sessionId, region, purpose, version, timestamp | 必要时本地 | DB/Consent Platform |

### Integration Points

- MVP：内建 Game API 与 SQLite 持久化；可选隐私友好分析、错误监控和托管。
- v1.1：Search Console、站点分析、分享图生成、反馈/联系邮箱。
- v2：OAuth、数据库、对象存储、排行榜、支付（若启用 Premium）、内容管理。
- v2/v3：WebSocket 实时房间、限流、昵称审核、举报与客服工具。

### 已实现 API（MVP）

- `GET /api/v1/health`：数据库健康检查。
- `GET /api/v1/puzzles/daily`：返回 UTC 日题、是否完成、可恢复结果和统计。
- `GET /api/v1/puzzles/practice?exclude=:flagCode`：返回不同于当前国旗的练习题。
- `POST /api/v1/results`：接收 `puzzleId`、`mode`、`drawingDataUrl`；服务器校验并评分，Daily 幂等。
- `GET /api/v1/stats/me`：返回 Today、Best、Streak、Daily/Practice 次数。
- `DELETE /api/v1/data`：删除当前匿名会话的绘画与结果并清除 cookie。
- 写/删接口执行同源校验；结果提交限制为每匿名会话 10 分钟 60 次；错误使用稳定 `code` 与可读 `message`。

### 后续 API（v2/v3）

- `GET /api/v1/packs`、`GET /api/v1/packs/:slug`
- `POST /api/v1/challenges`、`GET /api/v1/challenges/:token`
- `POST /api/v1/lobbies`、`POST /api/v1/lobbies/:code/join`
- WebSocket：`lobby.state`、`round.start`、`round.lock`、`round.result`、`player.reconnected`
- 新增写接口必须有幂等策略、鉴权/匿名会话标识、限流和结构验证。

### Security & Privacy

#### MVP 数据处理

- 默认不要求姓名、邮箱、密码或付款数据。
- 提交后的绘画、服务器分数、题目标识、模式和时间按随机匿名会话存入服务器 SQLite；用途在 Privacy 页面披露。
- 必要 cookie 仅保存随机 UUID，设置 HttpOnly、SameSite=Lax，并在生产环境设置 Secure。
- 用户可从 Privacy 页面调用删除接口，删除当前会话的全部结果与绘画并清除 cookie。
- 服务器可能产生 IP、User-Agent、请求时间和 URL 日志；必须限定用途、访问权限与保留期。
- 分析默认最小化；启用非必要 cookie/持久标识前，根据投放地区实施同意或其他合法基础并完成法律复核。
- 外部徽章已本地化；外链点击不自动向第三方发送绘画或账户数据。

#### Privacy Policy 页面必须包含

1. 数据控制者/运营主体、联系邮箱与生效日期（主体和邮箱当前 TBD）。
2. 收集的数据类别：本地游戏数据、必要日志、可选分析、账户/支付/社交数据（仅在上线后列入）。
3. 每类数据的目的、地区适用的法律基础、是否必需及拒绝后影响。
4. Cookie、服务器存储、SDK 和第三方服务清单。
5. 数据接收方、跨境传输机制、保留期和删除策略。
6. 用户访问、更正、删除、限制/反对、可携带、撤回同意和申诉渠道（依地区适用）。
7. 儿童条款：产品受众定位、年龄策略、家长通知/同意及删除流程；账户或广告上线前必须专项法律评估。
8. 自动化决策说明：游戏分数仅用于娱乐反馈，不产生法律或重大现实影响。
9. 安全措施、政策更新通知、历史版本和联系渠道。

#### 合规设计原则

- 数据最小化、目的限定、透明、准确、保留期限制和访问控制。
- 若服务面向或已知收集 13 岁以下美国儿童个人信息，必须在收集前完成 COPPA 范围判断、家长通知与可验证同意方案。
- CCPA/CPRA、GDPR、PIPL 等是否适用取决于运营主体、用户地区、规模和处理活动，必须由律师在上线账户、广告、支付或社交功能前确认。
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
| Privacy/Legal Reviewer | 政策、儿童、广告、账户与地区合规 | 按里程碑外部评审 |
| Community/Support | 社区、举报、活动和客服 | v2 起 |

### SEO Layout

#### 关键词架构

- 主关键词：`Vexle`。
- 首页次关键词：`daily flag drawing game`、`flag drawing game`、`draw flag from memory`、`daily flag game`。
- 玩法页：`how to play Vexle`、`Vexle drawing tools`、`Vexle score`。
- 国家页：`draw the flag of [country]`、`[country] flag drawing game`。
- 题包/活动页：`Vexle flag packs`、`World Cup flag drawing game` 等事件意图词。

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
- Packs/活动页链接到旗帜详情与游戏；过期活动保留可索引总结，不直接删除有价值 URL。
- 分页/筛选页若无独立价值，canonical 到主列表或 noindex。

#### Schema 与技术 SEO

| 页面 | JSON-LD | 关键技术项 |
|---|---|---|
| 首页 | WebSite、WebApplication、FAQPage、HowTo | canonical、OG、Twitter、唯一 H1、玩法步骤可见且与 JSON-LD 一致 |
| About | AboutPage/Organization（有真实主体后） | 编辑团队、更新时间、联系 |
| Privacy/Terms | WebPage | no 虚构主体，版本日期 |
| How to Play | HowTo（满足内容规则时） | 步骤可见、图文一致 |
| Pack/Event | CollectionPage/Event（真实事件时） | 状态、开始/结束、更新日期 |
| Flag detail | Article/WebPage | 来源、编辑/复核、相关内链 |

- `robots.txt` 允许核心页并声明 sitemap；XML sitemap 只含 canonical、可索引、返回 200 的 URL。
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
- 事件命名、保留期、同意策略和供应商在上线前写入数据清单。

### Quality and Testing

- 单元：服务端 PNG 校验、精确/空白得分、日题幂等、streak、Practice、数据删除、过期题拒绝。
- 组件：工具互斥、按钮禁用、FAQ disclosure、导航 active、结果空态/揭晓态。
- API 集成：匿名 cookie、日题提交/去重/恢复、Practice、统计、同源保护和删除全链路。
- E2E：浏览器完成一局、刷新恢复、Practice 换题、Privacy 删除、控制台零错误。
- 视觉：1440/768/390 与基准截图逐区比较；浏览器扩展浮层不计入差异。
- 性能：Canvas 大色块 Fill、连续 Pointer Move、低端移动设备内存与主线程占用。
- SEO：渲染后 HTML、JSON-LD、sitemap、robots、canonical、关键词密度。
- 安全：依赖审计、CSP、XSS、开放重定向、OAuth state/PKCE、房间码枚举与限流（按版本）。

## 5. Risks & Roadmap

### Phased Rollout

#### MVP / Phase 1：基础在线游戏（当前实现）

- 像素级复刻首页、响应式布局与全部绘图工具。
- 每日 Draw、Practice、服务端确定性评分、匿名 SQLite 统计与刷新恢复。
- Game API、HttpOnly 会话、输入校验、同源保护、提交限流与用户主动删除。
- FAQ、About、Privacy、Terms、favicon/OG、canonical、robots、sitemap、基础 JSON-LD。
- 桌面/平板/移动视觉 QA 与构建验证。

#### v1.1：质量、分享与学习内容

- Redo、Triangle、Star、键盘说明、分享卡、评分算法版本化。
- How to Play、国家详情/学习内容、Changelog、Contact。
- Search Console/分析/错误监控、自动 SEO QA、国旗数据编辑流程。
- Build 模式原型与评分黄金集。

#### v2：账户、Packs 与长期进度

- OAuth、跨设备同步、世界地图、画廊、每日排行。
- Free/Premium Packs、限时活动、85% 贴纸、奖杯。
- 将当前 API 扩展到 PostgreSQL、对象存储、CMS、登录用户删除/导出流程。
- 支付仅在定价、退款、税务、隐私和儿童合规完成后上线。

#### v3：多人和社区

- 最多 5 人 Draw Battle、好友挑战、重连与服务器权威状态。
- 社区入口、举报/封禁、昵称审核、活动运营。
- 多语言、地区化内容和高级反作弊。

### Technical Risks

| 风险 | 影响 | 缓解措施 |
|---|---|---|
| RGB 评分对复杂国旗不公平 | 用户不信任分数 | 黄金集、权重图、算法版本、分旗校准 |
| 匿名 cookie 被清理或跨设备不可识别 | Streak 无法关联 | Privacy 明示限制；v2 登录同步；导入/导出 |
| SQLite/PNG 随流量增长形成单机瓶颈 | 写入延迟或磁盘增长 | 上传大小与频率限制；监控容量；v2 迁移 PostgreSQL + 对象存储 |
| Canvas 在低端移动设备卡顿 | 无法完成核心流程 | 节流 Pointer Move、Web Worker/OffscreenCanvas 评估、性能预算 |
| 时区导致每日题不一致 | 社交比较混乱 | 服务器权威 UTC/配置时区；显示重置时间 |
| 关键词密度驱动文案堆砌 | 可读性和搜索风险 | 3%–5% 仅作 QA 区间；自然语言审校；>5% 阻断 |
| 国旗/地区政治争议 | 品牌和准确性风险 | 数据来源、编辑政策、争议处理、纠错渠道 |
| 账户/画廊增加隐私风险 | 合规与信任受损 | 默认私密、最小化、删除/导出、法律评审 |
| 儿童用户与广告/社交 | 高合规风险 | MVP 无账户/聊天；上线前年龄与家长方案评审 |
| Party 状态同步与作弊 | 对战不可用或不公平 | 服务器权威、回合锁定、重连、速率限制、审计日志 |
| 第三方徽章/分析不可用 | 布局或隐私故障 | 资产本地化、脚本隔离、超时与降级 |

### Dependencies and Open Decisions

- 运营主体、隐私联系邮箱、团队真实成员：TBD。
- 正式日题时区、国家/地区范围与争议政策：TBD。
- v2 受管数据库、对象存储、托管、OAuth、支付和分析供应商：TBD。
- 预算、上线日期、商业模式、Premium 定价：TBD。
- 建议下一次评审重点：匿名数据保留期、生产托管与备份策略，以及 v1.1 是否加入分享。

### Reference and Policy Sources

- 功能参考：`https://vexle.org/`（2026-07-16 浏览器实测）。
- Google title 与关键词堆砌指南：`https://developers.google.com/search/docs/appearance/title-link`。
- Google 支持的 meta 标签：`https://developers.google.com/search/docs/crawling-indexing/special-tags`。
- 欧盟数据处理与数据最小化原则：`https://commission.europa.eu/law/law-topic/data-protection/rules-business-and-organisations/principles-gdpr/overview-principles/what-data-can-we-process-and-under-which-conditions_en`。
- FTC COPPA Rule：`https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa`。
- California Privacy Protection Agency：`https://cppa.ca.gov/`。
