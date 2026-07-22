# Vexle 竞品完整功能对齐产品需求文档（PRD）

- 文档版本：3.4 Full Feature Parity — Deployed Increment 67 + Full Catalogue Guides（Draw 排行已部署为随每日旗帜切换的 UTC Today Top 100、玩家默认公开且可退出；全部九十个审核指南已上线并完成目录/canonical/sitemap 验证；Mexico 仍受授权门禁约束）
- 编写日期：2026-07-20
- 当前产品：https://vexle.net/
- 功能参考：https://vexle.org/
- 初始代码基线：`main` 分支提交 `7dae5d5`；当前本地工作区已推进到 Increment 67。Increment 38–52 均已完成对应本地实现、自动化、生产构建与真实桌面/移动浏览器验收：Increment 40 Growth Hub 的 Stats flow 修复后复检、Increment 41 Friend Invite 双会话接受/轮换、Increment 42 Private League approval/open 双流程与移动排行均已通过；Increment 43–47 的 Party 三模式、Flag Pools 与逐人同意 Recap 已形成浏览器闭环，Increment 48 补齐 Friend/League 已知对象的私密举报、对称屏蔽与 Account 解除屏蔽，Increment 49 为每枚已获得 Sticker 和当前版本 Trophy 补齐独立本地分享卡，Increment 50 再补齐明确同意、最小聚合、可轮换/下线的 Public Profile，Increment 51 补齐 Friend/Challenge/Rematch/League 的有界 Private Activity Inbox，Increment 52 再补齐 Practice 的完整私密尝试时间线、筛选、稳定分页、旧比较复看与同旗再练。Increment 53 已完成 Grade 快照持久化与桌面复验；Increment 54 又完成版本化 Changelog、Contact、首页一次性更新提示与 fail-closed 官方渠道配置；Increment 55 将六类静态内容注册表收束为同一个 SHA-256 发布锁、双人审批/回滚合同和只读运营审计页，并完成 1280/390px 验收；Increment 56 曾补齐可选 Google/Apple 私密身份绑定、回调 review、合并与退出，当前玩家 OAuth 已停用并固定返回 404；Increment 57 为 Draw/Recall/Build 补齐可重建十二月、滚动 90 日与公平同比；Increment 58 把 Archive 从固定近 30 日扩展为全历史月份/状态/安全搜索、精选日期和稳定续载；Increment 59/60 再让一次永久解锁覆盖唯一 Historical Recall 与 Classic Build，并接入各自私密 Archive Stats/历史和零成长边界；Increment 61 完成 intentional diff Draft scaffold、Portugal 素材来源/许可入锁、Ed25519 build provenance 与精确环境验证；Increment 62 再补齐与玩家隔离的运营者 OAuth/会话、service-role 角色预配置、DB-backed Draft import/review/approve/reject、幂等/并发审计和私有工作台；Increment 63 进一步补齐私有 PNG/静态 SVG intake、server-rasterized PNG preview、来源/许可证据和独立 visual/licence review；Increment 64 再以 signed outbox 接通 Staging/Production 调度、独立 Worker evidence、取消和 production rollback，但仍不把浏览器变为部署执行器；Increment 65 现将该 outbox 接到固定 Vercel API、exact Git SHA、crash recovery、lease renewal、七 tag purge 与 bounded root smoke；Increment 66 再把 approved intake 接到 structured geometry review、deterministic repository bundle、显式 dry-run/apply 与真实 Content Draft drift；Increment 67 将 Draw 公共排行收口为 UTC Today Top 100，并补齐精确换榜和私密响应头。Increment 53–54 的历史独立 390px 门禁仍保留。以上增量与九十个审核指南的应用代码已随 Production `2e3c333` 部署，但真实 Supabase/staging、多实例与端到端生产数据验收仍未完成。
- 原始体验文档：`docs/VEXLE-ORG-UX-FLOW.md`
- 文档状态：可进入产品评审、技术拆分与分阶段排期
- 已确认范围：完整覆盖分享、Replay、挑战、Party、Packs、World Map、Account、统计、画廊、排行榜、Leagues、活动与有效游玩成长系统；扩展权益统一由有效游玩、里程碑、服务器概率或 12 步保底产生，活动只可向所有用户临时开放免费内容

> **当前信息架构覆盖（2026-07-21）：** Production `2e3c333` 已部署顶部 `Play / Flags / Account`、首页工具台右侧 Daily Top 100，以及默认开放的 Recall、Build、Party、Packs、Events、Bounties、Growth、Archive、Map、Gallery、Stats、Challenge 与社交模块。玩家账户使用一个“用户名或邮箱”登录标识和密码；Guest Play 始终可用，Google、Apple 与恢复码仅保留历史服务端兼容。生产已有九十个可索引审核指南，`/flags`、跨批次 canonical 样本与 90-guide sitemap 已完成 live verification。高级开关只保留显式 `0` 的紧急回滚语义。应用路由已部署不代表真实 Supabase 增量迁移、权限、容量、凭据、staging、rollback 或正式发布验收已经完成。

> **状态解释：** 各 Increment 小节中的“尚未部署”记录的是该增量完成当日的历史证据，不是当前生产路由状态。现役部署事实和剩余门禁只以 `docs/IMPLEMENTATION-ROADMAP.md` 为准；不得使用历史测试计数或历史发布标签覆盖当前 live verification。

## 1. Executive Summary

### Problem Statement

当前本地开发基线已具备 Daily Draw、Practice、`spatial-colour-v4` 服务端 core/semantic 绘图评分、100 面 `flag-model-v5` / `flag-scene-v2` SHA-256 来源，以及 90 面历史 `flag-model-v4`、89 面历史 `flag-model-v3`、86 面历史 `flag-model-v2` 与 78 面历史 `flag-model-v1` 精确解析、匿名结果保存、独立 Review / Compare、签名分享、Draw 0–100、Recall 0–450 与独立 Classic Build Stats、Draw Daily Ranking 与独立 Daily Recall Ranking、私密 Replay，以及服务器计时的 Daily / Practice / Pack / Archive Recall 和最多六次服务器反馈的 Daily / Practice / Pack / Archive Classic Build。Recall 完成态现已拥有独立 Share Center、30 天 HMAC 链接、UTC 重置前字段级无剧透公开投影与 1080×1350 本地结果卡；Recall Stats 另提供 All/Daily/Practice/Packs/Archive、本地聚合分享，Recall Ranking 提供 Today/7 Days、严格完整性校验、完成前锁定和独立 opt-in/unpublish。Classic Build Stats 提供 All/Daily/Practice/Packs/Archive、四周期、连续 30 日、当前周、七档尝试分布、严格重算后的私密历史与本地聚合分享。Draw、Recall、Build 与 Archive 已冻结模型来源，Pack run 另冻结独立内容版本；有效游玩账本可生成 Growth Pack 候选、领取永久匿名会话访问授权和累计 Archive Key。Packs 已实现搜索、Open/Growth 分区、服务端授权消费、三玩法、19 个共享结构模板、89 面冻结内容包旗帜、5 个 Open Pack、85 分 Sticker、逐 Pack 内容版本 Trophy 与 Pack 分享；Archive 现在由一次永久解锁覆盖 Historical Draw、Recall 与 Build，后两者均明确零当前竞赛/成长副作用；World Map、具备 Visible/Hidden、逐项隐藏/恢复和选择 ZIP 的私密 Gallery、Sticker 装备以及可选恢复档案/跨浏览器规范会话均已接通。每枚已获得 Sticker 与当前版本 Trophy 现在又可独立生成最小文本摘要和 1080×1350 本地卡，无需公开 Profile、上传或公开链接。Party Draw、一次性闪现的 Party Recall，以及固定四人的分区绘画/私密投票 Party Spy 均已形成本地实现闭环；Host 可选且冻结版本的 Party Flag Pools 与逐人同意后才可公开的 Party Recap 也已完成本地闭环。Friend 与 Private League 已知对象现在具备 viewer-scoped Report/Block、对称 Friend 隐藏、League 匿名化和 Account 解除屏蔽。当前 Account 已支持一个用户名或邮箱登录标识加密码，玩家 Google/Apple 仅保留历史兼容且路由停用。核心作答、传播、结构学习、收藏、历史补玩和三种 Party 对战已经建立；本地模型目录为 100 面，生产仍是已验证的 90 面目录，Mexico 公开发布继续受 SEGOB 门禁约束；真实 Supabase staging、社交留存与运营审核体系仍未形成。

Increment 31 进一步在 Draw、Recall、Build Stats 的每个合法范围接入私密每周活跃天数目标：目标配置跨周保留，完成进度从既有统计事实派生，并纳入规范 owner、`account-merge-v2`、`account-export-v2` 与删除生命周期。Increment 32 又为私密 Gallery 增加 Visible/Hidden、逐项隐藏/恢复、revision 绑定游标和 1–24 张原始 PNG 的选择 ZIP；隐藏只改变 Gallery 展示，既有单结果分享保持完整。Increment 33 完成 Daily Draw → Daily Recall 的状态感知交接。Increment 34 已接入私密异步同旗 Draw Challenge：Daily/Practice 结果创建七天邀请，当前 Daily 保持无剧透和唯一 attempt，独立作答使用隔离的 `mode="challenge"`，完成比较仅向两个规范参与者开放。Increment 35 又把时间线 Replay、完成 end card 和静态 fallback 接入同一个 Challenge 创建器，并让 Daily/Practice 导出视频结尾显示通用 Challenge 邀请。Increment 36 现已在 completed participant Compare 内接入线性 Participant-only Rematch；Increment 37 再为原参与者提供私密 Round/Attempt 链历史、服务端授权的跨轮次入口和显式 participant cancellation。Increment 38 已加入公开 Event manifest 与 Growth Pack 临时 overlay；Increment 39 加入 Daily Bounties；Increment 40 用私密 `/growth/` 汇总既有成长事实。Increment 41 现为恢复档案提供一个可轮换的 30 天个人 Friend Invite、匿名明确接受，以及 Account 内完成的共同 Challenge/UTC day 摘要。Increment 42 又在 Account 内加入最多 25 名有效成员的 Private League：恢复档案与已审核公开昵称是创建/加入前置条件，邀请码支持开放或审批加入，Owner 可审批、移除、轮换链接与关闭 League，成员可查看 Today/7 Days Daily 排行和最小公开资料。League 浏览、邀请、加入与管理均不产生权益。Increment 43 已完成 2–6 人 Party Draw Battle；Increment 44 在同一服务器房间状态机加入 Easy/Medium/Hard 一次性闪现的 Party Recall Battle；Increment 45 再加入固定四人、四轮角色/区域轮换、顺序分区作画、私密投票和 Spy 终局排序；Increment 46 为三种模式加入 Host-only、版本锁定的 Classics、Whole World、永久 Growth Pack 与当前 Live Event 旗池；Increment 47 再加入私密完整战报、逐人同意、Host 发布/轮换/撤销和公开本地卡；Increment 48 为 Friend/League 已知对象加入私密举报、对称屏蔽、League 匿名化和 Account 解除屏蔽；Increment 49 为 Sticker/Trophy 加入完全本地的独立分享资产。Draw/Recall 共享 100 Health 与分差伤害，Spy 仅使用 Points；三种模式共享重连、一次性 Growth 与私密边界。Increment 38–49 的应用代码已随 `2e3c333` 部署；仍待闭环的是实际 Supabase schema/权限、真实多实例数据路径、容量和运营验收，而不是页面路由是否已经上线。

Increment 50 更新当前平台基线：站点级 aggregate Public Profile 已通过独立 consent、严格字段白名单、链接轮换/下线、Report-only Safety、跨排行/Friend/League 入口与账户生命周期完成本地封板；它不把私密 Gallery 变为公开作品页，也不引入搜索/feed/view count 或权益。

Increment 51 继续更新社交留存基线：Account 新增从现有 Friend、Draw Challenge/Rematch 与 Private League 权威事实即时派生的有界 Private Activity Inbox；它只新增 owner-scoped read/mutation receipt，不复制第二份事件账本，不引入 email/push/realtime、消息、公开 feed、通知分析或任何权益输入。

Increment 52 更新 Practice 学习闭环：每个已保存 Practice Draw 都进入同一 Result View 下的私密、稳定分页时间线，用户可按旗帜筛选、展开保存作品/参考/评分、复看旧比较并开始同旗新练习；它只读取既有 results，不复制尝试事实，也不把查看次数、筛选或复看作为权益输入。

Increment 53 更新结果反馈与历史一致性：每个 Draw result 在写入时冻结 Grade label/version，Share、Gallery、Challenge 与 Practice Timeline 读取同一保存快照；只有首次非去重 Reveal 计数并升起 Grade 旗，刷新和历史复看静态恢复，90+ 只增加克制回弹且不产生任何权益。

Increment 54 更新信任与支持闭环：公开、版本化 Changelog 记录功能/规则/修复，Contact 提供五类支持清单和只在本地生成的参考号，首页提示按公开版本只显示一次；正式社媒和邮箱只从严格环境配置发布，未确认时 fail closed，不虚构渠道，也不携带作品、账户或 capability URL。

Increment 55 更新内容运营底座：Daily、Events、Packs、Bounties、Flags 与 Grade 六域现在由 deterministic canonical snapshot 与同一个 SHA-256 Published release 锁协调；repository lifecycle 强制 preparer/reviewer 分离、append-only audit 和 rollback-as-new-Draft，`/ops/content/` 提供 noindex/no-analytics 只读审计。它不等于已具备认证编辑、素材上传、数据库草稿、调度或生产回滚的完整 CMS。

Increment 56 更新可选身份闭环：只有合法配置且显式开启的 Google/Apple 才在 Account 出现；Authorization Code + PKCE S256 + state 绑定当前匿名会话，回调只保留 provider keyed subject digest。返回后必须先 review 新建、追加、已绑定、合并或冲突，再由用户明确确认；首次连接仍显示一次恢复码，两个已连接档案不会静默合并。provider 邮箱、姓名、头像与 token 不进入数据库、导出、公开昵称、Analytics 或权益系统。

Increment 57 更新长期学习视图：Draw、Recall、Build 的每个合法 scope 都增加十二个连续 UTC 月、最近/此前等长 90 日和相同可比天数同比；投影只消费原 Stats 已验证事实、保持三种量纲隔离，不创建聚合事实或权益副作用。

Increment 58 更新 Archive 发现体验：从昨日到 `2020-01-01` 的历史可按月份、状态和精确日期查找；国家搜索只命中当前规范会话已经解锁的日期。三条精选日期保持答案隐藏，列表使用 session/filter/source-revision 绑定游标与自动/手动续载，首屏仍有界为 30 条。

Increment 59 更新 Historical Recall：一次永久 Archive unlock 同时授权该日期唯一的服务器保存 Recall run；创建、恢复、三轮、Archive Stats/deep analysis 和即时揭晓分享均重验历史访问，且不推进 Growth、Daily Recall streak、Ranking、Pack 或收藏。

Increment 60 更新 Historical Classic Build：同一 unlock 现在也授权唯一 Build run，显式 Start 前 GET 保持纯读；共享六次反馈完成后写入 `archive_no_growth` 零成长终态。Archive Build 进入独立私密 Stats/history/长期趋势和聚合分享，但不进入训练目标、公开单局 URL 或当前竞赛。

Increment 61 更新内容发布 v1.1：六域 snapshot 现在包含 reviewed local Flag path asset 的来源与许可证据；repository command 只为 intentional drift 生成 stdout-only Draft；Ed25519 envelope 将当前 Published release 精确绑定到 environment、source revision、build 和 key identity，并由独立公钥在部署前验证。它不创建认证 CMS、玩家 mutation 或自动部署。

Increment 62 更新内容运营 v1.2：新 workbench 使用独立于玩家账户的 Google/Apple PKCE 身份域和八小时 digest-only session；运营者只能由 service role 预配置 `editor | reviewer | publisher`。严格导入 repository Draft 后，数据库以 row lock、exact revision、UUID receipt 和 append-only event 支持 submit、独立 reviewer approve 与带原因 reject；`/ops/content/manage/` 只经 private API 读取个性化数据。Publisher 角色目前没有 Publish endpoint、按钮或隐式部署。

Increment 63 更新内容运营 v1.3：Editor 可上传 1 MiB 内 PNG/受限静态 SVG 与来源/许可证据；服务端在保存前做 signature、静态 SVG、尺寸/单帧验证并只向浏览器提供重新栅格化的私有 PNG preview。Uploader 提交后，不同 actor 的 reviewer 必须明确完成 visual/licence 两项检查才能批准；全过程绑定 exact revision、UUID receipt、meaning digest 与 append-only event。批准不注册素材、不改 Published lock、不激活 runtime，也不提供 raw download 或 Publish。

Increment 64 更新内容运营 v1.4：Publisher 可调度由 CI 签名且精确匹配当前 Published release 的 Staging/Production plan；Production 必须复用七日内已通过 Staging 的同一 build。独立 Bearer Worker 到期 claim 后必须回传 provider、exact revision、七个 cache tags、环境 origin 与 passed smoke 才能成功；production success 才更新 active pointer。取消只允许 scheduled，rollback 总是创建指向更早 succeeded production target 的新 plan；浏览器历史不返回 raw signature、claim capability 或 worker secret。

Increment 65 更新内容运营 v1.5：独立 Worker 现使用固定 Vercel API origin，从 exact signed Git SHA 创建或按 plan/build/rules metadata 恢复 deployment，长任务续租同一 claim，READY 后清理七个 cache tag 并对精确环境 root 执行 bounded HTML smoke。它只完成本地 provider 协议，不等于已经配置真实 token、Staging alias、Supabase 或执行部署。

Increment 66 更新内容运营 v1.6：Editor 可把 exact approved intake 转换为严格 300×180 structured geometry；独立 Reviewer 比较 source/candidate preview 并确认 geometry/licence 后生成完整 asset、独立 manifest row 与确定性 private bundle。受信仓库维护者必须先 dry-run，再显式 apply；真实 snapshot drift 后仍走既有 Draft review、signed activation 与 Worker。浏览器不写 Git、不发布，Mexico publication gate 不被绕过。

当前最主要的问题不是单个按钮缺失，而是本地新增内容与生产发布证据尚未闭环：本地可玩目录已扩展到 100 面，生产仍是 live-verified 的 90 面；其余国家必须逐项完成官方来源、几何模型、内容审核、canonical、sitemap 和发布锁，不能把 247 个地图实体批量视作可索引国家页，Mexico 仍由 SEGOB 门禁 fail closed。内容发布锁、Draft scaffold、素材证据、signed deploy verification、认证 Draft review、私有素材 intake/review、reviewed geometry registration、feature-flagged signed activation/production rollback，以及固定 Vercel exact-SHA/cache/smoke Worker 的本地编排已接入，但生产密钥托管、真实 Vercel 凭据/cache tag 挂载、Staging canary、多实例 Supabase 与 deployment drill 仍未形成；Party 已具备 Draw/Recall/Spy、版本锁定 Flag Pools，以及参与者私密、全员同意后才可公开的 Recap/分享，本地自动化与真实浏览器证据已完成，但生产级 Supabase/多实例/负载证据仍缺失。Challenge 已覆盖私密异步一对一 Draw 与原参与者线性 Rematch；Friend Invite 已覆盖个人链接、明确接受和共同 Challenge 摘要；Private League 已覆盖有限成员资料与 Daily 排行；Social Safety 已覆盖这些已知对象的举报与屏蔽；Increment 50 已补齐链接直达的 aggregate Public Profile，Increment 51 已补齐 Friend/Challenge/Rematch/League 的有界站内私密 Activity Inbox，但仍不代表好友搜索、email/push/realtime、通知偏好、公开搜索/feed、消息、运营审核/申诉或完整实时社交已完成。

### Proposed Solution

在保留当前 Draw / Recall / Build 三入口和现有视觉系统的前提下，将 Vexle 扩展为由六个产品循环组成的完整平台：

1. Daily Draw 与 Practice 的绘画、评分、等级、统计和分享循环。
2. Flash Recall 与 Classic Build 的短期记忆和结构化学习循环。
3. Packs、Events、Bounties、Stickers、Trophies 与 World Map 的收集循环。
4. Account、Gallery、Stats、Daily Ranking 与跨设备同步的身份循环。
5. Challenge、好友邀请、Leagues 与 Share Assets 的异步社交循环。
6. Party Draw Battle、Party Recall、Spy 与结果分享的实时多人循环。

完整功能不会一次性同时上线。所有模块必须建立在统一的身份、结果、成长进度、访问权益、分享、内容和事件数据模型上，再按风险和用户价值逐期发布。

### Success Criteria

以下指标是建议的产品验收线。预算、正式发布时间、奖励概率、保底阈值和每日计数上限仍需产品负责人批准。

1. 核心完成率：进入任一游戏模式后完成一次有效提交的会话比例不低于 60%。
2. 结果传播率：Daily 完成用户中至少 12% 触发分享，至少 6% 成功完成复制、系统分享、下载或视频导出。
3. Recall 完成率：开始 Daily Recall 的用户中至少 70% 完成三轮；中途退出率低于 30%。
4. 收集转化率：完成 85 分以上结果的用户中至少 35% 打开 World Map 或 Sticker Book。
5. 账户转化率：访客累计完成三次 Daily 后，登录转化率达到 8% 以上。
6. 成长参与率：累计完成五次有效游玩的用户中至少 45% 打开成长进度或奖励记录，至少 25% 在解锁新权益后七日内使用该权益。
7. 社交转化率：创建 Challenge、League、好友邀请或 Party 邀请的用户中至少 20% 获得一名有效参与者。
8. Party 可用性：房间创建成功率不低于 99%，已连接玩家完成回合的比例不低于 95%，断线后 10 秒内恢复成功率不低于 90%。
9. 性能：移动端 p75 LCP 不高于 2.5 秒，INP 不高于 200 毫秒，CLS 不高于 0.1。
10. 稳定性：无 JavaScript 致命错误的会话比例不低于 99.5%，关键 API 月可用性不低于 99.9%。
11. 可访问性：390、768、1440 CSS 像素基准宽度下核心流程可用；键盘可完成自由绘制以外的入口、状态、结果、分享和账户流程，触摸/指针可完成 Canvas Draw。现有自由绘制限制必须如实披露，不得冒充键盘可绘制。
12. 权益可追溯：所有扩展权益均可追溯到有效游玩、明确里程碑、服务器概率或 12 步保底；活动开放、分享、邀请和外部动作都不改变账户权益、概率或保底。

## 2. User Experience & Functionality

### 2.1 User Personas

| Persona | 核心动机 | 高频行为 | 必须满足的体验 |
|---|---|---|---|
| 每日轻度玩家 | 用两到五分钟完成挑战 | Daily Draw、查看分数、分享 | 无登录可玩、结果即时、次日倒计时、连续天数 |
| 视觉记忆玩家 | 训练短时记忆和结构识别 | Flash Recall、Classic Build | 闪现公平、结构候选合理、区域反馈可解释 |
| 地理学习者 | 记住国旗颜色、布局和符号 | Practice、Packs、Stats | 提示不过度泄露、历史成绩清晰、题库可重复学习 |
| 收藏型玩家 | 填满地图、贴纸册和奖杯 | Packs、Events、World Map | 进度可沉淀、门槛一致、奖励可展示 |
| 社交分享用户 | 把有趣结果发给朋友 | 结果卡、Replay、Challenge | 一键分享、兼容回退、Daily 不剧透 |
| 竞争型玩家 | 比分、对战和长期排名 | Party、League、Daily Ranking | 服务器权威、公平计时、断线恢复、清晰排名 |
| 跨设备用户 | 在手机和电脑继续同一进度 | Account、Gallery、Stats | 匿名数据安全合并、无重复、同步可恢复 |
| 高频成长玩家 | 通过持续游玩扩展内容范围 | 成长进度、Growth Packs、Archive | 概率透明、有保底、奖励可追溯 |
| 内容运营者 | 发布日题、题包和活动 | CMS、Events、Bounties | 定时发布、预览、回滚、版本追踪 |
| 客服与风控人员 | 处理成长奖励、账号和多人问题 | 管理后台、审计日志 | 可定位事件、可纠正异常权益、最小化数据访问 |

### 2.2 功能基线与差距矩阵

状态定义：`已实现` 表示当前实施基线已有完整闭环，`部分实现` 表示已有界面或基础能力但未达到竞品逻辑，`未实现` 表示没有对应产品闭环。应用代码与九十个国家指南已随 Production `2e3c333` 部署；表内“仍缺”主要指真实 Supabase、容量、运营或端到端数据验收，不能再解释为页面路由尚未上线。当前发布证据仍以 `docs/IMPLEMENTATION-ROADMAP.md` 为准。

| 功能域 | 竞品完整逻辑 | 当前状态 | 当前缺口 | 目标阶段 |
|---|---|---|---|---|
| Daily Draw | 全球同题、一次提交、恢复、倒计时 | 部分实现；应用已部署 | 已有一次提交、恢复、等级、百分位、服务器倒计时、私密 Replay、Daily Recall 状态交接与 Challenge 结果动作；仍缺真实 Supabase 端到端与容量验收 | Phase 1 |
| Practice Draw | 无限练习、Skip、结构提示、完整尝试时间线 | Increment 52 完整本地验收通过；应用已部署 | 已有 Skip、防剧透结构提示、私密 Gallery 最新作品、Challenge、全部尝试筛选/稳定分页、详情展开、旧比较复看与同旗再练；仍缺真实 Supabase staging、长历史 P95 与生产数据验收 | Phase 1 |
| 绘图工具 | Brush、Fill、Eraser、Rect、Circle、Line、Star、Undo、Redo、Clear | 部分实现；应用已部署 | 已完成完整工具、50 步双向历史、统一快捷键与 Circle / Star 临时拖动；仍缺更广真机输入验收 | Phase 1 |
| 绘图评分 | 位置、颜色用量、近似颜色、徽章尝试、软边缘 | 部分实现 | 本地已有 `spatial-colour-v4`、持久化 core/structure/emblem 分项、四套冻结权重、自适应一对一语义匹配、`flag-scene-v2` 结构化曲线路径、evenodd/stroke/stencil、Schedule 1 `validMask` 全链和模型 SHA；仍缺 500 张人工黄金集与生产影子校准 | Phase 1–2 |
| 等级系统 | F 到 S+、旗杆动画、85 分贴纸、95 分 S 级 | Increment 53 本地实现与桌面验收通过；应用已部署 | 已有服务端版本注册表、不可变 result Grade 快照、旧结果回填、fresh-only 分数/旗杆动效、静态历史恢复、85 Sticker 与 95 S Tier；仍缺 Grade CMS、独立 390px 复验与真实 Supabase 数据验收 | Phase 1 |
| Daily 结果 | 比较、等级、分数、百分位、个人最佳、倒计时、Recall 导流 | 部分实现 | 本地已有比较、等级、评分分解、完整统计入口、百分位、个人最佳、倒计时、私密 Replay、available/active Recall 导流及私密 Challenge CTA；Challenge 本地验收通过 | Phase 1 |
| Practice 结果 | 比较、等级、挑战朋友、下一题、返回 Daily | 部分实现 | 已有比较、等级、评分分解、分享、Replay、下一题、返回 Daily 与私密 Challenge CTA；Challenge 本地验收通过 | Phase 1–4 |
| 结果分享 | 系统分享、复制、下载、回退方案 | 部分实现 | 已有 Draw Result / Draw Stats / Recall Result / Recall Stats Share Center、签名链接、防剧透公开页，以及 Build Stats 本地聚合 Share Center 和对应 1080×1350 PNG；Challenge 保留同一私密 URL 的文本/系统分享但不公开对手画作；缺普通页面分享埋点 | Phase 1 |
| Replay 视频 | 笔画重放、正确旗帜滑入、分数动画、竖屏本地渲染 | 部分实现 | 已有版本化时间线、私密播放器、品牌片头/绘画/对比/分数/结尾、1080×1920 本地编码、取消、PNG 回退及共享同一创建器的 Challenge CTA；仍缺更广真机编码矩阵 | Phase 2 |
| 好友 Challenge | 同一国旗异步挑战、双方完成后比较与原参与者继续再战 | Challenge / Rematch / History / Cancel 本地验收通过；应用已部署 | Daily/Practice 创建、七天 digest-only link、显式 accept、当前 Daily 无剧透/唯一 attempt、独立 `mode="challenge"`、参与者 compare 已接入；Increment 36 增加同 frozen provenance、同两位 canonical participant 的线性 fresh-result Rematch；Increment 37 增加参与者私密 Round/Attempt history、显式 cancellation、最小字段投影和 64 条原子上限；Increment 51 已把 accept/completed/rematch-ready 接入有界站内 Activity。仍缺真实 Supabase 端到端、完整好友图谱、email/push/realtime 与通知偏好 | Phase 4 |
| Flash Recall | 三轮闪现、结构候选、区域上色、速度衰减、倍率与排名 | 部分实现 | Daily / Practice / Pack 已完成服务器计时、持久化、恢复、450 分、Recall Rank、Daily Streak、Pack-only 旗池、Sticker、成长步数、19 模板/89 面完整游戏模型、无剧透 Share Center、独立 0–450 Stats、Today/7 Days opt-in 排行、私密深度分析、四 scope 每周活跃天数目标、Daily Draw 结果状态交接，以及 Increment 57 的十二月/90 日/同比；仍缺生产容量证据和授权后接入 Mexico | Phase 2 |
| Classic Build | 六次反馈式结构化学习 | 部分实现 | 本地已完成 Daily/Practice/Pack 六次服务器反馈、原子提交、恢复、提前胜利、最终揭晓、固定图形自动提供、Sticker、成长判定、19 模板/89 面完整游戏模型，并已接通四范围 Build Stats、严格重算历史、聚合分享、私密每周活跃天数目标和 Increment 57 长期趋势；仍缺生产预聚合容量判定和授权后接入 Mexico | Phase 2 |
| Build 模板 | 19 种结构、约 90 面可构建旗帜 | 部分实现 | 已完成 19 个共享模板和 89 面完整游戏模型，Build/Recall/SVG/Draw/评分读取同一几何与固定图形源；已冻结 `flag-template-set-v1` 与 `flag-catalog-target-v1`，同色/重复区域暂用兼容映射，只缺 Mexico 授权、竞品模板语义补齐和 CMS | Phase 2 |
| Stats | 完整统计页、30 日图、周期状态、周表现、分享卡 | 部分实现 | 本地已有 Draw 0–100、Recall 0–450 与 Build 判别式视图；三 family 均提供十二个 UTC 月、滚动 90 日和公平同比，Recall/Build/Draw 均有 All/Daily/Practice/Packs/Archive。现有非 Archive scope 支持私密活跃天数目标，Historical Archive scope 只读；目标与来源已纳入 `account-merge-v2`、`account-export-v2` 与删除。仍缺真实大历史容量证据、按证据决定的生产预聚合/缓存 | Phase 1 |
| Percentile | 访客也可查看当天百分位 | 部分实现；应用已部署 | 已接通同日同算法有效池、并列口径和匿名访客展示；仍缺真实生产数据、时间异常/自动化风控与大规模预聚合验收 | Phase 1 |
| World Map | 247 国家、85 分点亮、访客本地保存、账号同步、分享图片 | 部分实现 | 本地已有 247 编辑实体、100 个当前可玩实体、规范账户最高 Draw 分点亮、无障碍列表和 1600×900 聚合分享；Mexico 保持可见但不可玩，生产仍是 90 面目录，仍缺其余实体逐项审核、地图轮廓分享图与真机性能验证 | Phase 3 |
| Packs | 搜索、折叠分类、开放、活动、即将上线、成长解锁 | 部分实现 | 已有 5 个 Open Pack + 7 个 Growth Pack、搜索、Live Events/Open/Coming Soon/Growth 四分区、详情、服务端权限、Draw/Recall/Build、进度与 Event/Bounty 临时访问；第五个 `Heraldry & Shapes` 固定 `pt/hr/np`，仍缺内容 CMS 和大目录折叠 | Phase 3 |
| Stickers | 85 分获得、个人展示、分享卡展示、搜索排序 | 部分实现；Increment 49/50 完整本地验收通过；应用已部署 | 已有服务器最高分、85 分幂等获得、全局搜索排序、单个装备、Map/Ranking/签名分享、逐枚独立文本/系统分享、1080×1350 本地卡，以及明确发布后的当前装备 Sticker 投影；仍缺真实 Supabase 与生产收藏数据验收 | Phase 3 |
| Trophies | 完成整包获得奖杯 | Increment 49 完整本地验收通过；应用已部署 | 已有全册 Sticker 后幂等 Trophy、Pack 展示、私密全局 Collection，以及逐 Pack 独立文本/系统分享和 1080×1350 本地拼图卡；仍缺真实 Supabase 与生产收藏 smoke | Phase 3 |
| Events | 首页横幅、倒计时、活动期开放、结束后进入成长解锁池 | 本地验收通过；公开路由已部署并 live verified | Increment 38 已完成 UTC phase、公开目录/详情/API、Pack overlay、Draw exact-end、Recall/Build grace、SEO 与浏览器验收；仍缺真实 staging、多实例 UTC 与生产数据验收 | Phase 3 |
| Daily Bounties | 每日三个全球同目标、65 分领取、成长步数与临时 Pack 权益 | 本地验收通过；应用路由已部署 | Increment 39 已完成冻结三目标、低分恢复、显式 claim、`+1/+1/+3`、3/3 reward 与 UTC-reset 临时 Pack；仍缺真实 staging 并发、多实例 UTC 与生产数据验收 | Phase 3 |
| Account | 用户名或邮箱标识、密码、跨设备同步、用户名、删除 | 密码账户应用已部署；真实数据库迁移待验 | 已有一个未验证的用户名或邮箱登录标识、密码注册/登录、游客进度合并、导出/删除与设备控制；玩家 Google/Apple 路由停用，仅保留历史服务端兼容。仍缺真实 Supabase staging、标识迁移与生产数据验收 | Phase 3 |
| Public Profile | 明确发布、聚合进度、可轮换/下线、举报 | Increment 50 完整本地验收通过；应用已部署 | 已有恢复档案前置、独立 Display Name/consent、严格 Draw/Recall/Map/Sticker/Trophy 白名单、排行/Friend/League 入口、Report-only Safety、rotate/unpublish/republish、merge/export/delete、noindex/no-analytics 与桌面/移动验收；仍缺真实 Supabase、公开搜索/feed、运营审核和生产数据验收 | Phase 3–4 |
| Gallery | Daily 与 Pack 作品，一旗一张最新版，Party 不进入 | 部分实现 | 本地已有私密 Gallery、Daily/Archive 日期保留、Practice/Pack 最新作品、筛选、revision 绑定签名游标、同会话 WebP 缩略图、所有权原图、Visible/Hidden、逐项隐藏/恢复、1–24 张选择 ZIP 和单结果分享；Public Profile 只展示聚合与当前收藏，不公开 Gallery 作品；仍缺对象存储后台缩略图持久化与生产容量证据 | Phase 3 |
| Daily Ranking | 当天成绩、未完成状态、公开昵称排行 | Increment 67 已完成 Draw UTC Today Top 100；Increment 50 已接 Public Profile | Draw 仅保留 UTC Today，并作为首页绘图工具台右侧的 sticky List 展示；当前算法/模型/发布门禁的合法 Daily 玩家默认进入公开榜，最多返回 100 行，未设置昵称时使用非识别性的 `Player NNN`，并按服务器 `nextDailyAt` 自动换榜。玩家可随时 opt-out；旧 `/rankings/daily/` 固定返回 private/no-store 404，不提供独立文档或跳转。Recall 继续提供 Today / Last 7 Days、完整三轮重算、独立 opt-in、字段白名单和随时 unpublish。仍缺风控审核和生产容量证据 | Phase 1–4 |
| Play Rewards | 有效游玩提升解锁概率、保底、Growth Packs、Archive Keys | 部分实现；应用已部署 | 已有统一账本、CSPRNG、12 步保底、6 步新手 Pack、5 次 Archive Key、候选领取、Pack/Archive 消费、规范账户合并、Bounty 来源与独立 `/growth/` 总览；合法 Challenge/Rematch completion 继续使用 capped Practice-family source，Party Draw/Recall completed 为每位至少一次有效提交者各计一次共享 Party 来源，所有读取/分享/邀请零权益。仍缺运营纠错、真实 staging 与生产数据验收 | Phase 3 |
| Archive Discovery & Play | 全历史月份跳转、安全搜索、状态筛选、精选日期、渐进加载，以及一次解锁后的 Draw/Recall/Build | Increment 58–60 完整本地验收通过；应用路由已部署并 live verified | 已覆盖 `2020-01-01` 至昨日、30 条首屏、月份/状态/精确日期、仅已揭晓国家搜索、3 条版本化精选、稳定续载，以及已解锁日期唯一 Historical Recall/Build 的 Start/Resume/Review、Archive 私密 Stats/历史和零成长边界。仍缺真实 Supabase 大历史容量/P95、并发和生产数据验收 | Phase 3 |
| 好友邀请 | 分享邀请、共同挑战、双方游玩进度 | 部分实现；Increment 41/48/50 完整本地验收通过；应用已部署 | 已有恢复档案个人链接、明确匿名接受、无序 pair 去重、Account 共同完成 Challenge 与 distinct UTC day 摘要、merge/export/delete 和零权益边界；已知 Friend 已接 Report/Block、可见 Public Profile 链接与 Increment 51 accept Activity。仍缺好友搜索、email/push/realtime、League/Party 直达、真实 staging 与生产数据验收 | Phase 4 |
| Leagues | 最多 25 人、审批加入、Today/7 Days、成员资料 | Increment 42/48/50 完整本地验收通过；应用已部署 | 已有恢复档案与审核昵称前置、最多 25 名有效成员/25 个待审批、开放或审批加入、digest-only 邀请轮换、Owner 审批/拒绝/移除/关闭、Today/7 Days Daily 排行、退出快照、成员有限公开资料、merge/export/delete 和零权益边界；已加入 Report/Block、排名事实保留、`Blocked member` 匿名化、资料 fail closed、active published Profile 链接与 Increment 51 申请/加入/决定/退出/关闭 Activity。仍缺真实 Supabase、email/push/realtime 与生产数据验收 | Phase 4 |
| Social Safety | 已知 Friend/League 对象举报、屏蔽与解除屏蔽 | Increment 48 完整本地验收通过；应用已部署 | viewer-scoped HMAC subject、五类举报、Unicode 说明、24h 去重、20/day 与 100-block 配额、对称 Friend 隐藏、accept 原子阻断、League 匿名化、Account Safety、merge/export/delete、Privacy/Terms、桌面/移动浏览器均已接通；仍缺真实 Supabase 双连接竞态、运营审核/申诉、自动化处置与生产数据验收 | Phase 4 |
| Private Activity Inbox | Friend、Challenge/Rematch 与 League 的有界站内提醒 | Increment 51 完整本地验收通过；应用已部署 | 已有 connected-profile 前置、30 日/100 条 read-time projection、43 字符 viewer-authorized event key、mark-one/mark-all、unread count、merge/export/delete、Account UI、私密响应头、零权益边界及 1440×1000/390×844 浏览器验收；仍缺真实 Supabase read/merge 竞态、email/push/realtime、通知偏好、staging 与生产数据验收 | Phase 4 |
| Party Draw Battle | 最多 6 人、100 生命、差值伤害、回合积分、重连 | Increment 43 本地验收通过；应用路由已部署 | 已有私有 capability/短码、2–6 人 Ready、90 秒同旗绘画、服务器评分/伤害/Health/Points/淘汰、最多十轮、heartbeat/SSE/草稿/断线恢复、房间内结果和一次性 Party Growth；仍缺真实 Supabase、跨实例/1,000 房负载与生产数据验收 | Phase 5 |
| Party Recall | 多人闪现记忆，Easy/Medium/Hard | Increment 44 本地验收通过；应用路由已部署 | 已有 Host lobby 配置、Ready 原子重置、900ms prepare、3.5/2.5/1.5 秒服务器同步一次性闪现、90 秒自由绘画、刷新不重放、viewer 隔离、Draw Battle 评分/伤害/终局复用；仍缺真实 Supabase、跨实例同步/负载与生产数据验收 | Phase 5 |
| Party Spy | 4 人、一个 Spy、分区作画、投票 | Increment 45 完整本地验收通过；应用路由已部署 | 已有精确四人容量、四轮均衡角色/区域、briefing 隔离、45 秒顺序分区作画、服务端裁剪、私密投票、Points/终局、重连/离开、账户生命周期与 SQL migration；四独立会话真实浏览器已通过，仍缺真实 Supabase、跨实例/负载与生产数据验收 | Phase 5 |
| Party Flag Pools | Classics、Whole World、已解锁的 Growth Packs、Live Events | Increment 46 完整本地验收通过；应用路由已部署 | Host-only eligibility、不可变 snapshot、Ready reset、Event/Growth 过期后继续完成均已实现；Host/参与者桌面移动浏览器已通过，仍缺真实 Supabase `004`、竞态/负载与生产数据验收 | Phase 5 |
| Party Recap | 排名、真实画作、群聊分享卡 | Increment 47 完整本地验收通过；应用路由已部署 | 已有参与者私密全局、全员逐人同意、Host publish/rotate/revoke、30 日内 digest-only capability、撤回即时关闭、三模式全回合投影、1080×1350 本地卡和零权益分享；全量/构建/SEO/桌面移动浏览器通过，仍缺真实 Supabase/并发/容量与生产数据验收 | Phase 5 |
| 社区与更新 | Changelog、Discord、YouTube、TikTok、Instagram、X、Contact | Increment 54 本地实现与桌面验收通过；应用路由已部署 | 已有版本化 Changelog、Contact、首页一次性提示、Footer 入口、五类支持清单、本地参考号与官方渠道 fail-closed 配置；仍缺正式社媒/邮箱运营配置与独立 390px 复验 | Phase 3 |
| CMS 与运营 | 日题、活动、Packs、Bounties、国旗版本、Grade | Increment 66 Reviewed Content Asset Registration 已完成本地实现；管理路由已部署 | 已有六域 snapshot/Published lock、intentional-diff Draft、Ed25519 provenance、运营者 DB review、私有素材 intake、结构化几何独立审核、确定性 repository bundle/dry-run/apply、signed activation/rollback，以及 Vercel exact-SHA/cache/smoke Worker；仍缺真实 KMS/凭据/Supabase、Mexico 授权、Staging canary、production drill 与运营验收 | Phase 2–3 |

### 2.3 目标信息架构

```mermaid
flowchart TD
    HOME["Home / Play"] --> DRAW["Draw"]
    HOME --> RECALL["Recall"]
    HOME --> PARTY["Party"]
    HOME --> PACKS["Packs"]
    HOME --> GROWTH["Growth"]
    HOME --> MAP["World Map"]
    HOME --> ACCOUNT["Account"]
    DRAW --> DAILY["Daily Draw"]
    DRAW --> PRACTICE["Practice Draw"]
    DAILY --> RESULT["Result Hub"]
    PRACTICE --> RESULT
    RECALL --> DAILY_RECALL["Daily Flash Recall"]
    RECALL --> RECALL_PRACTICE["Recall Practice"]
    RECALL --> CLASSIC_BUILD["Classic Build"]
    RESULT --> SHARE["Share Center"]
    RESULT --> CHALLENGE["Challenge a Friend"]
    RESULT --> STATS["Full Stats"]
    RESULT --> RECALL
    PACKS --> EVENTS["Live / Upcoming Events"]
    PACKS --> OPEN_PACKS["Open Packs"]
    PACKS --> GROWTH_PACKS["Growth Packs / Play-to-Unlock"]
    PACKS --> BOUNTIES["Daily Bounties"]
    ACCOUNT --> GALLERY["Gallery"]
    ACCOUNT --> LEAGUES["Leagues"]
    GROWTH --> PLAY_REWARDS["Play Progress / Rewards"]
    ACCOUNT --> FRIENDS["Friend Invites"]
    PARTY --> DRAW_BATTLE["Draw Battle"]
    PARTY --> PARTY_RECALL["Recall Battle"]
    PARTY --> SPY["Spy"]
```

### 2.4 功能需求

#### 2.4.1 Daily Draw 与 Practice

Daily Draw 必须满足：

- 每个重置周期由服务器发布同一面旗帜，客户端时间不得决定题目。
- 当前竞品在午夜 US Eastern 重置；当前 Vexle 使用 UTC。目标系统必须将重置时区做成服务器配置，并在发布前由产品负责人确定默认值。
- 未登录用户可以开始、提交、恢复当日结果并维护本地统计。
- 同一用户或匿名会话每个周期只有一个权威 Daily 结果，重复提交返回原结果。
- 已完成 Daily 的用户重新打开页面时直接恢复稳定的结果视图，不重播分数和等级动画。
- 结果页显示距离下一次 Daily 的动态倒计时；客户端只负责显示，目标时间来自服务器。
- 完成 Daily 后出现 Recall 导流；完成当天 Recall 后导流隐藏。

Practice 必须满足：

- 可无限开始下一面旗帜，并默认排除刚完成的旗帜。
- 提供 `Skip`，跳过后不生成分数、不计入完成数、不影响 Streak。
- 提供 `Stuck? Get a shape hint`。提示只能说明结构、颜色数量和是否存在徽章，不能泄露颜色位置或完整答案。
- Practice 结果提供 `Draw another flag`、`Challenge a friend with this flag` 和 `Back to today's result`。
- Practice 结果可以进入 Gallery，但不改变 Daily Ranking、Daily Streak 或当天百分位。

绘图工具必须补齐：

- 新增 Star 和 Redo。
- Undo 与 Redo 至少支持最近 50 个操作；Clear、Fill 和形状放置均为可撤销操作。
- Circle 与 Star 放置后，在下一个绘图操作开始前可以拖动位置；新操作开始后固定。
- 快捷键必须覆盖 Brush、Fill、Eraser、Rectangle、Circle、Line、Star、Undo、Redo、画笔尺寸增减。
- 工具状态、快捷键和 How to Play 从同一配置生成，避免帮助文档漂移。

#### 2.4.2 评分、等级与结果反馈

评分已经从 `pixel-distance-v1` 依次扩展为版本化 v2、v3 和当前 `spatial-colour-v4`；v4 将共享固定场景拆成 `structural | key-emblem | decorative`，为小图形增加自适应采样、颜色忠实度与确定性一对一软匹配。当前本地 100 面使用 `flag-model-v5` SHA-256 固定目标与 `flag-scene-v2`；历史 90 面 `flag-model-v4`、89 面 `flag-model-v3`、86 面 `flag-model-v2` 和 78 面 `flag-model-v1` manifest 继续精确解析。结构化 path 支持 `M/L/H/V/C/Q/A/Z`、evenodd、stroke 和 stencil，Nepal Schedule 1 `validMask` 已进入渲染、交互、评分、Replay 与分享全链。历史版本不重算，缺来源的旧结果只能显示当前参考图。目标评分服务至少评估：

- 主要颜色是否出现。
- 颜色是否位于正确区域。
- 每种颜色所占面积是否合理。
- 边界位置和比例是否接近。
- 用户是否尝试关键徽章或符号。
- 自定义颜色是否可映射到合理的官方颜色邻域。
- 手绘边缘是否通过软边缘和位置容差获得公平评分。
- 非矩形旗帜使用真实遮罩，不以空白矩形区域惩罚玩家。

等级系统要求：

- 支持 `F` 到 `S+` 的可配置等级表。
- 已确认竞品门槛：85 分以上至少为 A 级并获得贴纸，95 分以上进入 S Tier，90 分以上触发庆祝效果。
- 其余分段不得由前端硬编码，必须由服务器版本化配置返回。
- 首次展示结果时，分数计数和等级旗杆动画只播放一次。
- 恢复历史结果时直接显示稳定状态。
- 分享卡、Stats、Party、Pack、Duel 和 Bounty 使用同一等级配置。

Daily 结果页必须包含：

- 情绪化标题、国家、用户画作和正确旗帜。
- 数字分数、字母等级、解释文案。
- 当天百分位、个人最佳标记、Today、Best、Streak。
- `Continue to Recall`、`Share result`、`Challenge a friend`、`Share replay video`、`View full stats`、`Start practice`。
- 下一次 Daily 的服务器倒计时。
- Bounty 进行中时显示金色进度票据。

Practice、Pack、Challenge 与 Party 结果密度必须根据场景调整，不复用 Daily 的全部模块。

#### 2.4.3 分享中心

所有分享动作统一进入 Share Center。Share Center 必须根据浏览器能力提供：

1. Web Share API 系统分享。
2. 复制结果文本。
3. 复制公开链接。
4. 下载 PNG 结果卡。
5. 生成 Replay 视频。
6. 创建好友挑战。

分享资产类型：

| 资产 | 内容 | 默认尺寸 | 隐私与剧透规则 |
|---|---|---:|---|
| Daily Result Card | 品牌、题号、等级、分数、Streak、装备贴纸 | 1080×1350 | 重置前默认不显示正确旗帜和国家答案 |
| Practice Result Card | 国家、用户画作、正确旗帜、等级、分数 | 1080×1350 | 允许显示答案 |
| Recall Result Card | 三轮分数、倍率、总分、Recall Rank、Streak | 1080×1350 | Daily Recall 在当日结束前不显示三面正确旗帜 |
| Stats Card | 总等级、Drawn、Best、Streak、Stickers、30 日趋势 | 1080×1350 | 不包含邮箱和真实姓名 |
| World Map Card | 点亮国家、数量、比例、装备贴纸 | 1600×900 | 只显示公开用户名或匿名名称 |
| Party Recap Card | Podium、公开用户名、实际画作、模式 | 1080×1350 | 房间开始前明确告知画作可出现在战报中 |
| Replay Video | 笔画重放、答案滑入、分数与等级动画 | 1080×1920 | 原始视频默认只在设备上渲染 |

分享回退逻辑：

- 不支持 Web Share API 时显示复制与下载。
- Clipboard API 失败时显示可选中的文本框和明确提示。
- 图片或视频渲染失败时，文本和链接分享仍可用。
- 浏览器内容拦截扩展不得导致分享按钮消失。
- 分享事件只记录资产类型、渠道、模式和成功状态，不记录完整画布内容。

#### 2.4.4 Replay 视频

Replay 使用绘图事件时间线而不是屏幕录像。每条记录至少包含工具、颜色、尺寸、起止时间、标准化坐标和形状参数。

渲染顺序：

1. 品牌和题目标识进入。
2. 用户笔画按原始相对时间重放，但总时长压缩到目标区间。
3. 用户作品停留。
4. 正确旗帜滑入。
5. 分数计数和等级动画播放。
6. 结尾显示分享来源和 Challenge CTA。

要求：

- 视频在用户设备本地渲染，默认不上传生成的视频文件。
- 未登录用户的笔画日志保存在设备端，完成导出后按保留策略清理。
- 登录用户为了跨设备渲染可将私密笔画日志同步 7 天；到期自动删除。
- 用户可在账户隐私设置中关闭笔画同步，关闭后只保留最终 PNG。
- 30 秒内完成常规 Replay 渲染；低端设备失败时允许导出静态结果卡。

#### 2.4.5 好友 Challenge / Duel

流程：

1. 发起人在完成的私密 Daily/Practice 结果页、Share Center 之后选择 `Challenge a friend`。
2. 原生 Modal 打开为只读；明确 `Create private invite` 后，服务端用 UUID `requestId` 幂等创建七天、至少 256 bit 熵的 capability link，数据库只存分域 digest。
3. 接收方打开链接时看不到发起人作品、分数、Grade 或答案；GET/链接预览不占座。明确 `Accept & draw` 后，第一位不同 canonical owner 占用唯一 opponent seat。
4. 当前 UTC Daily 继续使用接收方唯一 Daily attempt；已有匹配 Daily 只在明确操作后绑定。Practice、reset 后 Daily 或无历史 Daily 才进入冻结的独立 Draw。
5. 独立结果保存为 `mode="challenge"`；result 插入、entry binding 与 Challenge completion 原子提交，UUID `submissionRequestId` 的重复请求返回第一次结果。
6. 双方完成后，只有两个规范参与者看到 `You / Friend / Correct reference`、整数分、Grade 和胜负；高分胜、同分平，不按时间或 Grade 破平。
7. 双方可复制文本摘要或系统分享同一私密 URL。第一版不创建公开对手作品页，也不提供站内通知、复赛或好友关系。

要求：

- 规则版本固定为 `draw-challenge-v1`。创建时冻结 source flag、model version、canonical hash、scoring algorithm 和 Grade version；只接受当前 owner 的 completed Daily/Practice、可解析且 publication-eligible source。
- URL 不含 user/result/flag/score/date/nickname，数据库不保存 bearer secret。`open | accepted | completed | cancelled` 为持久状态，`expired` 只由服务器时钟投影。
- current Daily open/accepted 在安全动作出现前不得序列化 country、flag/model、creator result 或 reference；不能把隐藏对象先发到 DOM 再用 CSS 隐藏。
- creator/canonical self 永不接受；同一 opponent 重试恢复，第三方得到稳定 claimed。comparison 在 reset 前后都只对两个 participant 可见。
- `mode="challenge"` 明确排除 Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 和通用 result share。Challenge 创建/打开/接受/绑定/等待/比较/分享都不触发权益。
- 只有合法独立 Challenge completion 可按 Practice-family 有效游玩规则，在共享日上限内请求至多 1 步 Growth；saved Daily bind 不重复奖励。幂等键绑定 immutable entry，而非 token 或客户端 result ID。
- merge 后 creator/opponent 归一时置为 `void_self_merge` 并排除 Challenge Growth；export 不含 token/digest；删除任一 owner/source 使邀请与 comparison 失效，另一方无关普通结果不被删除。
- Challenge JSON API 的每个 success/error 都使用 `Cache-Control: private, no-store`、在既有 `Vary` 上追加 `Cookie`，并发送 `Referrer-Policy: no-referrer`。`/challenge/[token]/` document 则固定为完全 cookie-invariant 的 Next.js 16 App Router loading shell：HTML 不解析 viewer、不序列化任何 Challenge 投影，所有 viewer data 在 hydration 后由客户端 JSON API 获取；HTML 使用 private/no-store + Next 16 固有 RSC/router `Vary`（不追加 `Cookie`）+ no-referrer/noindex，无 canonical/sitemap，并在加载路由数据前排除 analytics。
- 第一版明确不包含 Recall/Build/Pack/Archive Challenge、Party、League、friend graph、rematch、notifications、nickname/free-text moderation 或公开 match recap。

Increment 36 Rematch 扩展（上述“第一版不包含 rematch”保留为 Increment 34 的历史边界）：

1. 只有 completed Challenge Compare 的原两位 canonical participant 可看到入口；父局 creator 显示 `Start a rematch`，另一位显示 `Challenge back`。guest/outsider、open/accepted/claimed/expired/cancelled/unavailable、ResultPanel、Replay、Gallery 和公开 surface 均不显示。
2. 入口打开原生 daisyUI dialog；关闭、Esc、遮罩和取消零写入。明确确认后，`POST /api/v1/challenges/:token/rematches` 严格接收 `{ "requestId": "UUID" }`。
3. child 固定 `kind="rematch"`、`parentChallengeId`、`intendedOpponentId` 与 `draw-challenge-rematch-v1`；沿用父局 frozen flag/model/hash/algorithm/Grade 和同两位 canonical participant，但 create 时只建立 creator 空 `mode="challenge"` entry，intended opponent 明确 accept 后才原子创建/恢复自己的空 entry。双方各提交一份 fresh result，绝不复用父局作品、分数或 result binding。根 `sourceResultId` 只作为删除锚点且不进入客户端投影。child 另获新的七天高熵 capability，数据库只存分域 digest，URL 不含 owner/parent/result/flag/score/date/role/nickname。
4. 创建者可立即先画；指定对手只读打开后必须明确 `Accept rematch & draw` 才创建或恢复自己的 entry。任一方可先提交，双方完成前只显示本人的 saved/waiting 状态，不返回对手画作、分数、Grade 或 correct reference。
5. 双方均提交后显示同一参与者私密 Compare；每个 completed child 再提供下一轮入口。下一轮只能从该 child Compare 创建，形成线性链而非从祖先分叉。

约束：

- 每个父局最多一个未取消 child；事务锁父局。两位参与者并发、不同 requestId 竞态与同父局重试均返回第一份 child；同 requestId 跨父局复用冲突。父局完成后重复 create 仍返回同一 child。
- create 必须重新验证 parent completed、caller 是当前 canonical participant、frozen model 仍可执行且通过 publication/compliance gate；客户端不能选择 parent ID、intended opponent、flag、result、model 或 scoring provenance。
- child capability 与 parent 分离；child create/replacement 不修改 parent URL/token、entries、comparison 或 share text，父局仍是原样可恢复的历史比较。
- 唯一未完成 child 若已由服务器时钟判定过期，只有后续明确 create 可将其原子取消为 `expired_replaced` 并建立 replacement；GET、刷新、等待和 Compare 打开不能自动修复或替代。
- 创建/打开/关闭/接受/等待/刷新/比较/复制/分享/取消/过期/replacement 均为零权益；每份真正独立且合法完成的 entry 只能在现有 Practice-family 共享日上限和 timeline/server-time 校验下，以 entry ID 请求至多 1 步 Growth。无商业 multiplier、boost 或 invite credit。
- Rematch 即使冻结来源来自仍有效的 Daily，也不读取、绑定或消费 Daily result/attempt；双方都写独立 `mode="challenge"` result，并继续从 Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 与 generic public result share 排除。
- 等待页分享/复制/手动复制始终使用当前 child 私密 URL；完成分享只含文本摘要与同一 child URL，不产生公开 recap。
- JSON 继续 `private, no-store`、`Vary: Cookie`、no-referrer；HTML 继续 cookie-invariant loading shell、private/no-store、no-referrer、noindex、无 canonical/sitemap/analytics。merge 自对战整链 void，根来源或 owner 删除使链失效，export 仅含本人状态/画作且不含 bearer/digest/对手数据。
- 非目标：商业化、好友图谱/搜索/邀请归因/共享计数、通知/推送/邮件/实时、昵称/聊天/举报/Profile/League/Party、公开 recap/旁观/发现/索引、Recall/Build/Pack/Archive Challenge、自动 create/accept/share，以及观看/获胜/概率/购买奖励。

#### 2.4.6 Full Stats、百分位与排名

访客和登录用户都应拥有 Stats 页面。匿名访客由服务器规范会话确定 owner，恢复档案或登录后按账户合并规则汇入规范 owner。

Stats 页面必须包含：

- 一级 Stats family：Draw、Recall、Build。三者不得混用分数量纲、等级、Streak 或权益阈值。
- Draw 保留 All-time Grade Sticker、Drawn、Best、Current/Longest Streak、Stickers，以及带 85 分 Sticker 线的连续 30 日 0–100 分数图。
- Recall 保留独立 0–450 points、All/Daily/Practice/Packs/Archive、Recall Rank/Streak 与私密深度分析；Archive 不推进 Daily Streak/Ranking。
- Build 使用 `kind="build"`，二级范围固定为 All/Daily/Practice/Packs；概览固定包含 completed runs、wins、win rate、average attempts、average best score、first-try wins、excluded/legacy runs。
- Build 同时提供 Today、7 Days、30 Days、All Time 四周期、连续 30 个 UTC 日、当前 UTC 周和七档尝试分布（1–6 次解出、failed）。Build 的 30 日图展示 solve rate 0–100，不显示 Draw 的 85 分线或 Grade Sticker。
- Build 私密历史按完成时间倒序，投影仅含国家/旗帜、模式、Pack 内容版本、胜负、尝试数、分数、完成时间与反馈计数；原始模板、颜色、内部 ID、模型哈希与权益字段不得返回。
- 每个 family 都应提供与量纲一致的主动分享。Build Stats 只生成聚合文案和 1080×1350 本地 PNG，不创建公开 URL，也不上传图片。

Build Stats 资格与完整性要求：

- 只纳入规范 owner 的终态 Build run；服务端必须从保存的模型版本/SHA 和 Pack 内容版本重建模板、逐次反馈、最佳分数与最终胜负。
- 缺少来源证明的历史 run 计入 `legacyRuns` 并排除；损坏、越界或重算不一致的 run 计入 `excludedRuns` 并排除。内部一致的正常快答或慢答仍是合法私密历史，不复用 Growth 的资格过滤。
- Pack 历史不要求当前仍持有访问权，但保存的 key、content version、position 与 flag 必须命中已注册冻结 manifest；未知/错位内容 fail closed。旗帜模型支持现行 v3 和可验证的 v2/v1。
- 历史游标必须 HMAC 签名并绑定 owner、范围、page size、不可变快照和源数据哈希；账户合并、导出与删除沿用规范 owner 数据边界。
- 页面读取、筛选、分页和聚合分享均为只读，不增加成长步数、概率、保底、Archive Key、Pack 授权、Sticker、Trophy 或任何商业化状态。

百分位要求：

- Daily 结果可显示 `You drew better than N% of players today`。
- 百分位由服务器的有效分数池计算。
- 服务器时间异常、题目过期、重复会话和明显自动化提交不得进入分数池。
- 未登录用户可以获得百分位，但不需要建立公开个人排名。

Daily Ranking 与 League Ranking 必须使用公开用户名，不显示 OAuth 真实姓名或邮箱。

#### 2.4.7 Flash Recall

Daily Recall 在 Daily Draw 完成后解锁。每天三轮，每面旗帜只闪现一次。

已确认竞品规则：

| 轮次 | 闪现时间 | 倍率 | 难度方向 |
|---:|---:|---:|---|
| 1 | 2.6 秒 | ×1 | 简单结构 |
| 2 | 2.1 秒 | ×1.5 | 中等结构 |
| 3 | 1.7 秒 | ×2 | 更复杂结构 |

完整流程：

1. `Eyes up` 准备状态。
2. 服务器同步开始闪现。
3. 旗帜消失，不能再次查看。
4. 从正确模板和五个同结构家族的干扰模板中选择结构。
5. 在编号区域中逐一上色。
6. 记忆衰减计时开始，拖延会降低本轮得分。
7. 全部区域完成后提交。
8. 展示本轮准确率、积分、倍率和正确国家。
9. 进入下一轮或展示三轮总结。

计分要求：

- 三轮满分总计 450 分。
- 结构、颜色区域和提交速度共同决定基础分。
- 倍率由服务器应用，前端不能提交最终积分。
- 返回 Recall Rank，等级范围至少覆盖最高记忆等级到最低趣味等级；具体文案由内容配置管理。
- 维护独立 Recall Streak。
- 完成结果可生成无剧透分享卡。

Practice Recall：

- 不要求先完成 Daily。
- 支持 Easy、Medium、Hard。
- 难度影响闪现时间、结构复杂度、候选相似度和旗帜池。
- Practice 不影响 Daily Recall Streak 和 Daily Recall 排名。

#### 2.4.8 Classic Build

由于竞品 FAQ 仍保留六次反馈式 Build 规则，而当前主流程已升级为 Flash Recall，本产品将二者明确拆分，避免帮助文案和实际模式冲突。

Classic Build 规则：

- 用户知道国家名，不进行闪现。
- 先选择模板，再给编号区域上色。
- 最多六次提交。
- 每次提交返回区域反馈：正确颜色正确位置、正确颜色错误位置、该颜色不存在。
- 反馈不得直接显示正确结构或正确颜色位置。
- 六次内完成则胜利；第六次失败后揭晓答案。
- 支持 Daily Build、Practice Build 和 Pack Build。

模板系统目标：

- 至少 19 种布局，覆盖横条、竖条、十字、Saltire、圆盘、三角、Canton、对角线、带边对角线、Hoist Band 和组合结构。
- 首批至少 90 面可构建旗帜。
- 模板、区域、无障碍标签和评分规则来自同一结构化数据源。
- 简单徽章由模板自动提供，用户只负责结构和颜色。

当前 Build 原型的 6 个模板、自动前进、可回改和逐区反馈可以保留，但必须迁移到服务器题目与结果模型。

#### 2.4.9 Packs、Stickers 与 Trophies

Packs 列表必须支持：

- 搜索 Pack 名称和 Pack 内国家。
- 可折叠分区：Live Events、Open Packs、Coming Soon、Growth Collection。
- 每张卡显示开放状态、名称、故事、旗帜数量、收集进度、开始时间、剩余时间或成长解锁进度。
- Pack 详情显示当前题号、总数、Sticker Book 和下一面旗帜。

收集规则：

- 单面旗帜 85 分以上获得该 Pack 的 Sticker。
- Sticker 可装备到用户头像或用户名旁。
- 装备 Sticker 出现在 Party、Duel、League 和分享卡中。
- 完成整本 Sticker Book 获得 Trophy。
- Sticker Book 支持搜索和排序。
- Pack Gallery 每面旗帜只保留最新一次作品，新的有效作品替换旧作品。
- Party 作品不进入个人 Pack Gallery。

访问规则：

- Open Pack 可以未登录游玩。
- 未登录状态使用 HttpOnly 匿名会话保存 Pack 收藏、Sticker 和 Trophy。
- 账户上线后合并匿名收藏并提供跨设备进度，不得降低已有最佳分或删除合法 Sticker/Trophy。
- Growth Pack 的进入权限由 Play Progress & Reward Service 决定，前端不能只根据按钮状态放行。
- 分享、邀请和外部动作不能改变 Pack 权限；只有 Open 状态、服务器授权和活动时间可以放行。

#### 2.4.10 Events 与 Daily Bounties

Live Event：

- 首页显示限时活动横幅、活动名称、剩余时间、旗帜数量和入口。
- Upcoming Event 提前展示开始时间和内容预告。
- 活动期间对所有用户开放。
- 活动结束后保留只读历史页面，并根据配置进入 Growth Collection，后续只能通过有效游玩获得访问权益。
- 所有活动时间使用服务器时间。
- 当前竞品示例为 2026 World Cup，包含 48 面旗帜。

Daily Bounties：

- 每天向所有玩家发布同样三个目标。
- 完成当天 Daily 后解锁 Bounty Run。
- 每个目标至少 65 分才算领取成功。
- 结果卡显示 1/3、2/3、3/3 金色票据进度。
- 每完成一个目标增加 1 个成长步数；三个目标全部完成后额外增加 2 个成长步数，并可选择任一 Growth Pack 临时解锁至下一次 Daily 重置。
- Bounty 进度使用服务器题目和时间，不能通过修改本地时钟刷新。
- 同一结果只能计入一个 Bounty 目标，不能通过重复提交叠加成长步数。
- 新目标发布时，临时访问权益结束；通过游玩永久解锁的 Pack 不受影响。

#### 2.4.11 Account、同步、Gallery 与 Daily Ranking

Account：

- 支持 Google 和 Apple OAuth。
- 登录不是核心游戏前置条件。
- 用户可设置公开 Display Name；OAuth 真实姓名默认不公开。
- 用户可以装备一个 Sticker。
- 用户可以导出数据、删除账号和撤销授权。
- 删除操作覆盖结果、画作、笔画日志、个人资料、挑战、联盟成员关系和可删除的分析标识。

访客合并：

- 登录前展示将合并的数据摘要。
- 按题目和模式去重；同一 Daily 保留服务器已有权威结果。
- Streak 重新计算，不直接信任客户端数值。
- Sticker、Map 和 Pack 进度取并集。
- 成长步数按去重后的有效结果时间线重新计算；匿名阶段已生成的判定沿用原判定结果，不能通过反复登录重新抽取。
- 已合法获得的永久权益取并集，未领取候选迁移到账户后仍保持原规则版本。
- Gallery 同旗帜保留最新作品，Daily 结果保留当天权威作品。
- 合并完成前不删除本地副本；服务端确认后再标记已迁移。

Gallery：

- 保存 Daily Draw 和 Pack Draw。
- Pack 中同一旗帜只保留最新一次。
- Party Battle 作品不自动进入 Gallery。
- 支持按模式、国家、Pack、分数和日期筛选。
- Gallery 默认私密；用户单独分享某个作品时生成不可猜测链接。
- Gallery 提供 Visible/Hidden 两个私密视图和各自数量；Hide/Restore 只修改可逆展示状态，不删除结果、原图、Stats、Map、Ranking 或已有分享。
- 最新项去重必须先于可见性过滤：隐藏当前 Practice/Pack 最新作品后，旧版本不能重新出现；同槽位的新合法结果默认可见并取代旧隐藏版本。
- 游标签名绑定规范 owner、visibility、筛选、page size、快照与单调 revision。作品或可见性改变后旧游标返回 409 并要求刷新，不能拼接 revision 不同的页面。
- 用户可选择当前已加载的 1–24 张作品导出一次性 ZIP；包含原始 PNG 和字段白名单 `manifest.json`，不包含内部 ID，不创建持久归档或公开 URL。任一项目缺失、跨 owner 或超限时整包失败。
- 既有单结果分享继续由用户主动创建并遵守 Daily 防剧透；隐藏不会自动公开，也不会自动撤销已创建的分享链接。

Daily Ranking：

- 显示当天排名、分数、等级、Streak 和装备 Sticker。
- 用户完成 Daily 后才可查看完整答案相关排行。
- 并列排序依次使用分数、有效完成时间和稳定用户标识。
- 自动化、异常时钟和重复设备结果需要进入风控审核或排除。

#### 2.4.12 World Map

World Map 目标覆盖 247 个可配置国家或地区实体。

要求：

- 任意 Draw 模式中，对地图实体旗帜获得 85 分以上即可点亮领土。
- 地图显示已点亮数量、总数和完成比例。
- 支持平移、缩放、双指缩放和键盘缩放。
- Flag Sticker 随缩放级别调整尺寸，不能遮挡小国。
- 未登录用户的地图进度保存在设备端。
- 登录时将本地地图与账户地图取并集。
- `Share my map` 生成图片；进度为 0 时可以禁用并说明原因。
- Packs 中的州旗、城市旗、组织旗、历史旗和海盗旗只计入 Sticker，不计入领土。
- 地理边界、争议地区和旗帜版本必须有版本号和编辑政策。

#### 2.4.13 免费游玩成长、幸运解锁与历史日题

所有核心模式均可直接开始，扩展内容权益只由有效游玩、明确里程碑、服务器概率、12 步保底和有审计记录的运营纠错产生。活动可以面向所有用户临时开放免费内容，但不是账户权益输入；分享、邀请和其他外部动作同样不属于权益输入。

可获得权益包括：

- 永久解锁一个 Growth Pack。
- 获得一枚 Archive Key，用于补玩一个历史 Daily；补玩成绩不改变原日期排名或 Streak。
- 获得限时 Event Encore Access，在指定期限内重玩已结束活动。
- 解锁不影响竞技公平的分享卡主题、Replay 主题或个人资料外观。
- 当所有 Growth Packs 已永久解锁时，后续 Pack 奖励自动转换为 Archive Key 或完成者纪念收藏，不生成无效奖励。

有效游玩定义：

- 本节的“有效游玩”专指通过服务器规则校验且本次至少新增 1 个成长步数的完成记录；超过每日计数上限的正常游戏仍保存成绩，但不触发幸运判定或 Archive 计数。
- Daily Draw、Daily Recall、Daily Build 当天首次有效完成各增加 2 个成长步数。
- Practice、Pack、Challenge 或完整 Party Match 的首次有效结果增加 1 个成长步数；这些模式合计每天最多贡献 6 个基础成长步数。
- Bounty 的额外步数按 2.4.10 计算，不占上述 6 步上限。
- `Skip`、未提交、Party 中途退出、同旗同模式重复刷分、无有效交互的极速提交、自动化或风控命中结果不计入。
- 同一权威结果不能在多个基础类别重复计数；服务端以 `result_id + reward_rule_version` 保证幂等。

幸运解锁规则：

- 用户完成一次有效游玩后，服务器进行一次 Growth Pack 永久解锁判定；无论本次增加 1 步还是 2 步，都只判定一次。
- 设 `k` 为上一次永久解锁后累计的成长步数；当 `1 <= k <= 11` 时，默认概率为 `p(k) = 8% + 4% × (k - 1)`，即从 8% 逐步提升至 48%。
- 当一次有效游玩使 `k >= 12` 时，该次判定直接触发保底，必定获得一个尚未拥有的 Growth Pack；成功后 `k` 重置为 0。

| 永久解锁后的累计成长步数 `k` | 本次解锁概率 |
|---|---|
| 1 | 8% |
| 4 | 20% |
| 8 | 36% |
| 11 | 48% |
| 12 或以上 | 100%，触发保底 |

- 首次累计达到 6 个成长步数时直接授予新手 Growth Pack，不消耗保底进度，确保新用户能理解体系。
- 用户可在获得奖励后从最多三个符合条件的 Growth Packs 中选择一个；候选项不得包含已永久解锁内容。
- 成功判定立即重置 `k` 并生成待领取记录；用户延后选择不会重复判定或丢失奖励。
- 随机数由服务器安全随机源产生，保存规则版本、判定概率、结果摘要和来源结果，不保存可被客户端预测的种子。
- 成长页面必须在判定前显示当前概率、距离保底的步数、当日已计数步数和未计数原因；概率或保底规则变更需进入 Changelog。

Archive 规则：

- 每累计 5 次有效游玩，固定获得 1 枚 Archive Key；该计数与 Growth Pack 幸运解锁互不重置。
- Archive Key 不过期、不可转让，一次只能开启一个历史 Daily。
- 历史题完成后可进入 Gallery、Stats 和分享中心，但明确标记为 Archive，不进入原日期 Daily Ranking 或 Streak。

访问权益来源：

| 来源 | 权益范围 | 到期逻辑 |
|---|---|---|
| Play Unlock | 用户选择的一个 Growth Pack | 永久，除非确认作弊后撤销 |
| Progress Milestone | 新手 Pack、Archive Key 或外观 | 永久或消耗型，按奖励定义 |
| Bounty Access | 用户选择的一个 Growth Pack | 下一次 Daily 重置 |
| Live Event | 当前活动 Pack | 活动结束时间 |
| Event Encore | 指定历史活动 | 授予后 7 天 |
| Admin Correction | 修复丢失或错误奖励 | 显式设置，必须带审计原因 |

权益解析优先使用永久来源，其次使用结束时间最晚的临时来源。任何临时访问结束都不得删除已合法获得的 Sticker、Trophy、Gallery 作品、Stats 或分享资产。

公平与产品边界：

- 只有服务器确认的有效游玩可以提高概率并推进保底；分享、邀请和外部动作不会改变判定。
- 分享中心始终保留完整能力，不以分享作为领取权益的条件，也不在分享文案中制造奖励压力。
- 权益不可交易、赠送、提现或兑换现实价值；产品不销售随机机会。
- 未登录用户可以在设备端累积待合并成长进度，但永久权益需登录后写入账户；合并前展示摘要并由服务器重新验证。
- 运营只能通过版本化规则调整概率、上限和奖池，不能为单个普通用户静默修改概率。

#### 2.4.14 好友邀请与共同游玩

- Increment 41 已为每个连接恢复档案的 canonical owner 提供一个 30 天个人邀请链接；create 复用 active，明确 rotate 撤销旧链接，数据库只存 capability digest。
- 新用户无需先注册即可打开通用 noindex 页面并明确接受；公开 GET 不创建 cookie/关系/Challenge，只有有效 accept POST 可创建匿名 session。
- 接受后只建立私密连接并进入普通 Play/Account；同旗 Challenge 仍须由任一方完成 Draw 后明确创建。League 或 Party 直达留给对应模块实现，当前不伪造入口。
- Account 页面显示已接受邀请、共同完成且未取消的 Challenge/Rematch 和 distinct UTC 共同游玩天数，但不显示对方邮箱、OAuth 真实身份、内部 ID、画作、分数或 token。
- 邀请关系本身不直接授予 Pack、不提高幸运解锁概率，也不提供邀请人数奖励。
- 双方各自完成的有效 Challenge 结果只计入各自的正常成长步数并遵守每日上限；关系层不增加第二份奖励。Party 结果要等 Party 模块实现后沿用同一原则。
- 自邀请、批量账号和共享设备滥用不产生有效成长记录，且不得影响正常分享链路。

#### 2.4.15 Leagues

- Increment 42 已在本地实现 Private League；创建/加入要求连接恢复档案并拥有当前已审核的公开 Ranking 名称，用户创建后获得邀请码和邀请链接。
- 每个 League 最多 25 名成员。
- Owner 可以要求审批加入、批准或拒绝请求、移除成员、重新生成邀请码和关闭 League。
- 排行视图支持 Today 和 Last 7 Days。
- 显示尚未完成当天 Draw 的成员状态。
- 点击成员可以查看其公开 World Map、Sticker Collection、Trophies 和公开统计。
- 所有页面显示公开用户名，不显示 OAuth 真实姓名。
- 成员离开或被移除后保留历史榜单快照，但不再显示私密资料。
- 打开、加入、管理、排行、资料、复制和分享全部不产生 Growth、概率、保底或权益；真实桌面/移动浏览器验收已完成，Supabase staging 和部署仍待完成。

#### 2.4.16 Party

Party 首页：

- 用户输入公开名称后可以创建房间。
- 用户输入房间码可以加入。
- 创建后生成邀请链接和短房间码。
- 最多 6 名玩家，包括房主。

Draw Battle：

- 所有人每轮绘制同一面旗帜。
- 每人初始 100 Health。
- 回合最高分为基准，其他玩家受到 `最高分 - 自己分数` 的伤害。
- 回合第一名获得 1 Point。
- Health 降至 0 的玩家淘汰。
- 最后一名存活玩家获胜。
- 如果达到回合上限仍有多人存活，Point 优先用于打破平局，再比较 Health 和最后一轮分数。
- 刷新或短暂断线不会立即淘汰；提供至少数秒重连宽限。

Recall Battle：

- 所有人同步看到同一面旗帜并在同一服务器时刻消失。
- Easy、Medium、Hard 控制闪现时间和旗帜复杂度。
- 提交前不能看到其他玩家答案。
- 计分使用 Recall 结构、颜色和速度规则。

Spy：

- 固定 4 人开始。
- 一面旗帜被分成四个绘制区域。
- 三名普通玩家短暂看到完整旗帜；Spy 只获得模糊提示。
- 玩家按顺序完成自己的区域。
- 完成后所有人投票找出 Spy。
- 找对则普通玩家得分；投错则 Spy 得分。
- 角色分配、提示和投票由服务器权威控制。

Flag Pools：

- 房主可选 Classics、Whole World、已通过游玩解锁的 Growth Pack 或当前 Live Event。
- 所有玩家不需要单独解锁房主选择的 Pack，但房主必须已永久解锁或处于有效活动访问期中。
- 房间创建时锁定题库版本，避免游戏中途内容变化。

Party Recap：

- 完成房间的原参与者可私密查看 Podium、总 Point、剩余 Health 或 Spy 聚合、每轮赢家和实际作品。
- 公开链接默认不存在；每位完成 roster 玩家必须在赛后分别明确同意公开其 Party display name 与作品，Ready 不构成同意。
- 全员同意后仅 Host 可发布或轮换独立的 digest-only capability；任一参与者撤回或 Host 撤销都会立即关闭当前链接，最迟随 30 日 Party 保留期失效。
- 公开页与 1080×1350 本地群聊卡只使用安全白名单，不含 session/player/result ID、drawing timeline、个人 Spy ballot、entitlement 或同意明细。
- 查看、复制、系统分享、下载、同意和发布都不增加 Growth、概率、保底、Pack、Sticker 或 Trophy。

#### 2.4.17 社区、Changelog 与支持

- 增加可索引 Changelog，按发布日期记录新功能、规则变化和修复。
- 首页可以展示一次性更新提示，可关闭并记录已读版本。
- 提供经过运营确认的 Discord、YouTube、TikTok、Instagram 和 X 链接。
- Account、成长进度与权益纠错问题进入支持邮箱。
- Bug、旗帜纠错和功能建议可以进入社区渠道或反馈表单。
- 所有外链使用安全属性，不自动发送用户画作、账号数据或挑战令牌。

### 2.5 User Stories 与 Acceptance Criteria

#### US-01：完成 Daily Draw

作为每日玩家，我想在无需登录的情况下完成全世界同一道题，以便获得一次公平的日常成绩。

- 服务器返回题目、开始时间和结束时间。
- 同一周期每个匿名会话或账号只产生一个权威 Daily 结果。
- 刷新后恢复结果，不重复动画。
- 失败提交保留画布并允许重试。

#### US-02：使用完整绘图工具

作为绘画玩家，我想使用 Star、Redo 和可调整形状，以便更准确地还原旗帜。

- Star、Redo、Undo、Clear 在鼠标、触摸和键盘下可用。
- Circle 与 Star 在锁定前可拖动。
- 50 步历史下操作保持可预测。
- How to Play 与实际工具保持一致。

#### US-03：理解成绩

作为玩家，我想看到分数、等级、百分位和差异，以便理解表现。

- 结果包含用户作品、正确旗帜、整数分、等级和解释。
- 85、90、95 三个已确认门槛行为正确。
- 百分位由服务器有效分数池计算。
- 恢复结果时不重复计数或庆祝动画。

#### US-04：分享结果

作为社交用户，我想通过系统分享、复制和下载发送结果，以便朋友立即理解我的成绩。

- 支持 Web Share、Copy Text、Copy Link、Download PNG。
- Daily 默认无剧透。
- 任一渠道失败时至少保留文本复制。
- 分享成功和失败均有明确反馈。

#### US-05：导出 Replay

作为内容分享用户，我想导出绘画过程视频，以便发布到群聊或短视频平台。

- 视频按笔画重建，不录制浏览器界面。
- 正确旗帜和分数在结尾出现。
- 默认在本地渲染，不上传视频文件。
- 低端设备失败时提供静态卡回退。

#### US-06：挑战朋友

作为竞争型玩家，我想发送同旗挑战，以便和朋友公平比较。

- 只有完成的 Daily/Practice owner 可创建七天、digest-only、不可猜测且不含身份/题目的令牌。
- GET 不占座；接收方明确接受前看不到答案和发起人作品，当前 Daily 连国家/模型也不泄露。
- 当前 Daily 复用唯一 attempt，已有结果需明确 bind；UTC reset 后保留画布并明确转为 challenge-only。
- 独立结果以 `mode="challenge"` 原子保存并用 UUID 幂等；重复或改变 payload 不能替换第一次完成。
- 双方完成后只向参与者显示胜负、并排作品与正确 reference；第三方关闭态不含 participant 数据。
- 除合法独立完成外，创建、接受、绑定、比较与分享都不触发 Growth 或其他权益。

#### US-07：完成 Daily Recall

作为记忆玩家，我想完成三轮越来越难的闪现挑战，以便获得 Recall 分数和 Streak。

- 三轮使用 2.6、2.1、1.7 秒闪现。
- 每轮提供正确结构加五个同家族干扰项。
- 倍率为 ×1、×1.5、×2，满分 450。
- 速度衰减和积分由服务器决定。

#### US-08：练习 Classic Build

作为学习者，我想通过六次反馈逐步推理旗帜，以便在不知道答案时也能学习。

- 每次提交返回三态区域反馈。
- 最多六次，胜负状态明确。
- 帮助内容与当前模式一致。
- Build 结果可保存并进入统计。

#### US-09：建立完整 Stats

作为长期玩家，我想查看 30 日趋势和周期表现，以便看到进步。

- 访客也有完整 Stats。
- 30 日图显示缺失日和 85 分线。
- 支持模式和时间筛选。
- Stats 可以生成分享卡。

#### US-10：收集 Sticker 和 Trophy

作为收藏玩家，我想在 Pack 中取得 85 分获得 Sticker，以便完成主题收藏。

- 85 分以上立即获得 Sticker。
- Sticker 可装备并显示在社交表面。
- 全 Pack 完成授予 Trophy。
- Pack 进度在登录设备间同步。

#### US-11：点亮 World Map

作为地理玩家，我想让高分国家点亮地图，以便建立长期世界目标。

- 地图只统计配置为领土的实体。
- 85 分以上点亮。
- 访客本地进度可以合并到账户。
- 地图可缩放并导出分享图。

#### US-12：参加 Event 与 Bounty

作为回访玩家，我想参加限时活动和每日赏金，以便每天都有额外目标。

- Event 和 Bounty 都使用服务器 UTC 时间；Event 的 live 区间固定为 `[startsAt, endsAt)`。
- Event 只临时开放既有 Growth Pack，不写个人 claim、grant 或权益账本，也不提供商业化入口、分享奖励或额外倍率。
- Increment 39 的 Daily Bounties 使用独立 board：每个目标必须由一局独立、服务器验证的有效游玩推进，同一局不得填充多个目标。
- Bounty claim 与 grant 必须作为 Event 之外的规范账户事实原子、幂等保存；浏览、刷新、分享、邀请、购买或 Event 生命周期不能创建 claim/grant。
- 活动结束后状态和历史可解释；Event Pack 恢复普通 Growth Collection 规则，既有永久 grant 不被撤销。

#### US-13：注册并跨设备同步

作为跨设备玩家，我想使用 Google 或 Apple 登录，以便保留进度。

- 匿名结果合并前显示摘要。
- 合并幂等且不降低合法 Streak、Sticker 和地图进度。
- Display Name 与 OAuth 真实姓名分离。
- 用户可以导出和删除数据。

#### US-14：通过游玩获得权益

作为高频玩家，我想让每次有效游玩提升内容解锁概率并积累保底，以便在完全免费且可预测的规则下扩展可玩内容。

- 每次有效游玩只触发一次服务器判定，并显示本次是否计数。
- 成长页面显示当前概率、累计成长步数、当日上限和距离保底的步数。
- 达到保底时必定提供尚未拥有的 Growth Pack 候选。
- 每累计五次有效游玩固定获得一枚 Archive Key。
- 分享、邀请和外部动作不存在概率或步数加成。

#### US-15：邀请好友共同游玩

作为社交用户，我想把同旗 Challenge、League 或 Party 邀请发给朋友，以便一起玩而不是为了兑换奖励。

- 接收者无需先注册即可打开邀请入口。
- 邀请进度只显示公开名称和共同游玩状态，不泄露个人信息。
- 邀请本身不授予权益或改变概率。
- 双方有效结果分别进入各自正常成长进度。

#### US-16：创建 League

作为朋友群管理员，我想创建私密 League，以便比较今天和近七日表现。

- 最多 25 人。
- Owner 可审批、移除和重置邀请码。
- 榜单显示 Today、7 Days 和未完成状态。
- 成员资料只显示公开信息。

#### US-17：进行 Draw Battle

作为聚会玩家，我想与最多五名朋友实时画同一面旗，以便决出最后赢家。

- 最多 6 名玩家，包括房主。
- 100 Health 和分差伤害由服务器计算。
- 回合赢家获得 Point。
- 刷新后在宽限时间内可恢复。

#### US-18：进行 Party Recall 和 Spy

作为聚会玩家，我想切换 Recall 或 Spy 玩法，以便获得不同的群体体验。

- Recall 的闪现和消失在所有客户端同步。
- Spy 只向目标角色显示提示。
- 分区回合和投票顺序由服务器维护。
- 结果可以生成包含实际作品的战报卡。

#### US-19：查看 Gallery 与 Ranking

作为账户用户，我想查看自己的作品和当天排名，以便回顾与比较。

- Gallery 支持筛选并默认私密。
- Pack 同旗帜保留最新版，Party 不自动保存。
- 用户可以逐项隐藏/恢复，不让隐藏最新版暴露旧图；Visible/Hidden 均可查看并保留主动单结果分享。
- 用户可以选择 1–24 张作品下载包含原始 PNG 与白名单 manifest 的 ZIP；跨 owner、缺失或超限选择不得产生部分文件。
- 排名在完成 Daily 后开放完整信息。
- 排名只使用公开用户名。

#### US-20：获得支持并理解更新

作为用户，我想看到 Changelog、FAQ 和支持入口，以便理解规则和解决问题。

- Changelog 记录影响计分、权益和数据的变化。
- FAQ 从功能配置生成关键规则。
- 成长权益纠错和 Bug 有明确的联系渠道与审计编号。
- 旗帜纠错进入版本化编辑流程。

### 2.6 Non-Goals

- 不复制竞品品牌、插画、文案、商标或视觉资产，只对齐功能逻辑。
- 不在本项目范围内开发原生 iOS、Android 或桌面客户端。
- 不提供公开自由文本聊天；Party 只支持结构化游戏状态和预设互动。
- 不允许用户上传未经审核的公开旗帜题库。
- 不使用生成式 AI 决定权威国旗答案或最终比赛分数。
- 不让客户端决定分数、等级、积分、权益、排名或多人胜负。
- 权益系统只包含有效游玩、里程碑、服务器概率、12 步保底和有审计记录的运营纠错，且奖励不可交易或转让；活动开放不写入个人权益。
- 不用分享次数、邀请人数或外部传播行为换取权益或提高解锁概率。
- 不承诺与竞品使用相同重置时区、奖励概率或内容数量；这些参数必须可配置、版本化并由产品负责人批准。

## 3. AI System Requirements

### Applicability

完整功能对齐不依赖生成式 AI。国旗内容、结构模板、评分、等级、成长计数和多人胜负应采用确定性规则；幸运解锁只使用版本化概率与服务器安全随机源，以保证公平、可验证和可审计。

### Tool Requirements

- Canvas 2D 或等价绘图引擎。
- 版本化图像评分服务。
- 结构化 Build / Recall 模板引擎。
- 本地视频编码能力，优先 WebCodecs，回退 MediaRecorder 或静态分享卡。
- 服务端权威计时和实时房间网关。
- 内容管理、对象存储、关系数据库、缓存与队列。
- OAuth、邮件或站内通知集成。

### Evaluation Strategy

评分评估：

- 建立至少 500 张人工标注作品的黄金集，覆盖简单条纹、复杂徽章、非矩形旗帜、颜色近似、位置偏移和恶意输入。
- 人工认为作品 A 明显优于作品 B 的样本对中，算法排序一致率不低于 90%。
- 同一输入在同一算法版本下重复执行 20 次，分数和等级必须完全一致。
- 新评分版本上线前并行影子评估，确认等级分布和 Sticker 获得率没有不可解释突变。

Recall 评估：

- 结构候选中的正确答案必须唯一。
- 五个干扰模板属于同一结构家族，但不能与正确模板视觉等价。
- 三轮满分、倍率和时间衰减在服务器与客户端展示一致。

实时玩法评估：

- 模拟 1,000 个并发房间，状态顺序错误率为 0。
- 重连后玩家 Health、Point、角色、画布和回合时间恢复一致。
- Spy 角色信息不能出现在其他玩家的网络响应中。

如果未来引入 AI 生成个性化反馈，必须单独定义准确率、延迟、成本、拒绝策略、提示注入防护和人工复核，不得直接改变权威分数。

## 4. Technical Specifications

### 4.1 Architecture Overview

当前系统为 Next.js 16、React 19、TypeScript、Supabase Postgres 和匿名 HttpOnly 会话。完整对齐建议保持前端技术栈，并拆分服务职责。

```mermaid
flowchart LR
    WEB["Next.js Web / Canvas"] --> BFF["API Gateway / BFF"]
    BFF --> GAME["Game & Scoring Service"]
    BFF --> ID["Identity Service"]
    BFF --> CONTENT["Content / Pack Service"]
    BFF --> SOCIAL["Challenge / League Service"]
    BFF --> REWARD["Play Progress / Reward Service"]
    WEB <--> RT["Realtime Party Gateway"]
    GAME --> DB["Postgres"]
    CONTENT --> DB
    SOCIAL --> DB
    REWARD --> DB
    GAME --> OBJ["Private Object Storage"]
    RT --> CACHE["Redis"]
    RT --> DB
    BFF --> QUEUE["Job Queue"]
    QUEUE --> SHARE["Share Asset Renderer"]
    QUEUE --> AGG["Stats / Ranking Aggregator"]
    CMS["Admin CMS"] --> CONTENT
    CMS --> GAME
    BFF --> OBS["Analytics / Error Monitoring"]
```

核心原则：

- 所有分数、等级、成长步数、权益、排行榜和多人结果由服务器权威计算。
- PNG、Replay 笔画日志和分享资产放入私有对象存储，数据库只存元数据和引用。
- Party 的热状态放 Redis，回合结束写入 Postgres。
- 分享和统计聚合使用异步任务，主提交接口不等待重型渲染。
- 所有内容对象有版本和发布时间，已经开始的游戏锁定内容版本。

### 4.2 Integration Points

| 集成 | 作用 | 选择状态 |
|---|---|---|
| Supabase Postgres | 结果、账户、内容、成长、权益、社交关系 | 当前已使用，继续扩展 |
| Supabase Auth 或独立 OAuth | Google / Apple 登录 | 供应商待批准 |
| Private Object Storage | 画作、分享图、临时笔画日志、运营素材证据 | Increment 63 已为运营素材冻结私有 `vexle-content-intake` Supabase Storage 合同并完成本地 adapter；Gallery/分享等其他对象域、真实 bucket lifecycle/scanning/ACL/容量与部署仍待验证 |
| Redis | Party、限流、排行榜缓存、一次性令牌 | 待选型 |
| Queue / Cron | Daily 发布、Bounty、分享渲染、聚合 | 待选型 |
| Server-side CSPRNG | 幸运解锁判定与可审计结果摘要 | 使用运行时安全随机源，需安全评审 |
| In-site Activity | Friend、Challenge/Rematch 与 League 状态提醒 | Increment 51 完整本地验收通过；真实 Supabase 与部署待完成 |
| Practice Attempt Timeline | 全部私密 Practice 尝试、筛选、稳定分页与旧比较复看 | Increment 52 完整本地验收通过；真实 Supabase 与部署待完成 |
| Grade Snapshot / Flagpole | 不可变历史 Grade、首次计分与升旗、静态恢复 | Increment 53 本地实现与桌面验收通过；390px 真浏览器、真实 Supabase 与部署待完成 |
| Changelog / Contact | 版本化更新、一次性提示、支持清单与官方渠道 | Increment 54 本地实现与桌面验收通过；390px 真浏览器、正式渠道配置与部署待完成 |
| Content Release Registry | Daily、Events、Packs、Bounties、Flags、Grade 的统一摘要、审批与回滚 | Increment 61–65 已加入 Draft/provenance、认证 DB review、私有素材 intake、signed activation/rollback 与 provider Worker；Increment 66 已补齐 reviewed geometry registration 和显式 repository apply；真实部署待完成 |
| Email / Push Notification | 事务邮件、OS/browser push、偏好与活动通知 | 待选型；不复用 Inbox read receipt 作为营销或权益输入 |
| Analytics / Error Monitoring | 漏斗、性能、错误 | 需与隐私策略一致 |
| CMS | Flags、Packs、Events、Bounties、等级配置 | 六域 Git-backed 发布锁、只读审计、独立运营认证、DB Draft review、私有素材 upload/safe preview/review、structured registration/repository bundle、signed schedule/Worker evidence/rollback outbox 已完成本地实现；真实 KMS/CI/CD provider/cache、Supabase 与生产部署仍需建设 |

### 4.3 Domain Model

| 实体 | 核心字段 | 约束 |
|---|---|---|
| `profiles` | user_id, display_name, equipped_sticker_id, created_at, deleted_at | display_name 可公开，真实姓名不公开 |
| `anonymous_sessions` | id, created_at, last_seen_at, merged_user_id, gallery_revision | revision 单调推进，只用于失效规范 owner 的 Gallery 游标 |
| `flags` | id, code, country, entity_type, geography_version, render_version, difficulty | 版本化，不原地破坏历史答案 |
| `flag_templates` | id, family, regions, svg_definition, accessibility_labels, version | Recall 与 Build 共用 |
| `daily_puzzles` | id, date_key, timezone, draw_flag_id, recall_rounds, starts_at, ends_at, version | 服务器唯一发布 |
| `results` | id, owner_type, owner_id, puzzle_id, mode, flag_id, score, grade, algorithm_version, drawing_asset_id, gallery_hidden_at, created_at | Daily 使用唯一约束；hidden_at 是可逆 Gallery 展示状态，不是删除或权益字段 |
| `drawing_events` | result_id, private_asset_id, expires_at, sync_allowed | 登录用户最多保留 7 天 |
| `recall_runs` | id, owner_id, date_key, mode, total_points, rank, streak | Daily 每日唯一 |
| `recall_rounds` | run_id, round_index, flag_id, flash_ms, template_id, colors, accuracy, base_points, multiplier, final_points, response_ms | 服务器计算积分 |
| `build_runs` | id, owner_id, date_key, mode, pack_key, pack_content_version, flag_code, model_version, model_hash, status, completed_at | 终态统计必须能从冻结来源严格重算；owner 合并、导出、删除沿用规范账户边界 |
| `build_attempts` | run_id, attempt_index, template_id, colors, feedback, score | 每局最多六次；历史私密 API 不返回原始模板与颜色 |
| `daily_stats` | date_key, valid_count, percentile_buckets, grade_distribution | 排除异常提交 |
| `user_stats` | owner_id, mode, period, drawn, best, average, current_streak, longest_streak | 可重建聚合 |
| `packs` | id, slug, title, story, access_type, status, starts_at, ends_at, version | access_type 仅允许 open、event、growth |
| `pack_flags` | pack_id, flag_id, position | 位置唯一 |
| `pack_progress` | user_id, pack_id, flag_id, best_score, sticker_earned_at, latest_result_id | Pack 收藏需账户 |
| `stickers` | id, flag_id, pack_id, asset_version | 可复用到 Profile 和分享卡 |
| `trophies` | id, pack_id, asset_version | 完成整包授予 |
| `user_collectibles` | user_id, collectible_type, collectible_id, earned_at, revoked_at | 权益撤销不删除合法收藏 |
| `map_progress` | owner_type, owner_id, flag_id, best_score, unlocked_at, geography_version | 访客和账户都支持 |
| `events` | id, pack_id, status, starts_at, ends_at, post_event_access | 活动结束行为明确 |
| `bounty_boards` | date_key, target_flag_ids, threshold, reward_expires_at | 每天全球一致 |
| `bounty_claims` | board_id, owner_id, flag_id, result_id, claimed_at | 每目标唯一 |
| `play_progress` | owner_type, owner_id, eligible_play_count, growth_steps_since_unlock, archive_counter, daily_practice_steps, rule_version, updated_at | 匿名会话或账户唯一，服务器增量更新 |
| `reward_rolls` | id, owner_type, owner_id, source_result_id, growth_steps_at_roll, rule_version, probability_bps, outcome, candidate_pack_ids, claimed_pack_id, random_digest, created_at | 每个有效结果最多一次判定，候选不可重复 |
| `access_grants` | user_id, scope_type, scope_id, source_type, source_id, starts_at, ends_at, revoked_at | 仅允许游玩、里程碑、Bounty、Event、纠错来源 |
| `friend_invites` | inviter_id, invitee_id, token_hash, accepted_at, shared_play_count, status | 不包含奖励字段，不改变概率 |
| `draw_challenges` | id, rules_version, challenge_kind, token_hash, creator_id, opponent_id, parent_challenge_id, intended_opponent_session_id, source_result_id, source_mode, frozen flag/model/hash/algorithm/grade, create_request_id, expires_at, status, cancel_reason | 根邀请为 `source`、child 为 `rematch`；令牌只存分域 digest，expired 为服务器投影，每个父局至多一个未取消 child |
| `draw_challenge_entries` | challenge_id, participant_id, entry_mode, submission_request_id, result_id, completed_at | creator/opponent 唯一；根邀请可 saved Daily bind 或 independent result；Rematch create 只写 creator 空 `mode="challenge"` entry，intended opponent 明确 accept 时才原子创建/恢复其空 entry；双方首次提交各自 fresh result 后不可替换 |
| `leagues` | id, owner_id, name, code_hash, join_policy, max_members, status | 最大 25 人 |
| `league_members` | league_id, user_id, role, status, joined_at | Owner、Member、Pending |
| `party_lobbies` | id, code_hash, owner_id, mode, rules, pool_version, status, expires_at | 最大 6 人 |
| `party_players` | lobby_id, player_id, display_name, sticker_id, health, points, connection_state | 公开名称独立 |
| `party_rounds` | lobby_id, round_index, flag_id, starts_at, locks_at, best_score, status | 服务器时钟 |
| `party_submissions` | round_id, player_id, result_id, score, damage, placement | 回合唯一 |
| `party_votes` | round_id, voter_id, target_player_id, created_at | Spy 每人一票 |
| Gallery 最新项投影 | result_id, logical_slot, visibility, revision | 当前从 `results` 按槽位先去重再过滤，不另建可漂移业务表；未来对象存储投影必须可重建 |
| `share_assets` | id, owner_id, type, source_id, status, private_asset_id, public_token_hash, expires_at | 默认私密 |
| `content_versions` | entity_type, entity_id, version, payload, published_at, published_by | 可回滚 |
| `audit_logs` | actor_id, action, entity_type, entity_id, metadata, created_at | 成长、权益纠错和管理操作必记 |

### 4.4 API Surface

当前 API 保留并版本化：

- `GET /api/v1/health`
- `GET /api/v1/puzzles/daily`
- `GET /api/v1/puzzles/practice`
- `GET /api/v1/practice/attempts`
- `GET /api/v1/practice/attempts/:resultId`
- `POST /api/v1/results`
- `GET /api/v1/stats/me`
- `DELETE /api/v1/data`

新增 Draw、Stats 与 Share：

- `POST /api/v1/practice/skip`
- `GET /api/v1/practice/:puzzleId/hint`
- `GET /api/v1/results/:resultId`
- `GET /api/v1/results/:resultId/percentile`
- `GET /api/v1/stats/me/history`
- `GET /api/v1/rankings/daily`
- `POST /api/v1/shares`
- `GET /api/v1/shares/:token`
- `POST /api/v1/replays`
- `GET /api/v1/replays/:jobId`

Recall 与 Build：

- `GET /api/v1/recall/daily`
- `POST /api/v1/recall/runs`
- `POST /api/v1/recall/runs/:runId/rounds/:roundIndex/template`
- `POST /api/v1/recall/runs/:runId/rounds/:roundIndex/submit`
- `GET /api/v1/recall/runs/:runId/result`
- `GET /api/v1/build/daily`
- `GET /api/v1/build/practice`
- `POST /api/v1/build/runs`
- `POST /api/v1/build/runs/:runId/attempts`
- `GET /api/v1/stats/me?mode=build&buildMode=all|daily|practice|packs|archive`
- `GET /api/v1/stats/build/history?mode=all|daily|practice|packs&limit=1..24&cursor=:cursor`

Account、Stats 与 Gallery：

- `GET /api/v1/account/me`
- `PATCH /api/v1/account/me`
- `POST /api/v1/account/merge-anonymous`
- `POST /api/v1/account/export`
- `DELETE /api/v1/account`
- `GET /api/v1/gallery?visibility=visible|hidden&limit=:limit&cursor=:cursor`
- `GET /api/v1/gallery/items/:resultId/thumbnail`
- `GET /api/v1/gallery/items/:resultId/drawing`
- `PATCH /api/v1/gallery/items/:resultId`，严格 `{hidden:boolean}`，逐项隐藏/恢复
- `POST /api/v1/gallery/export`，严格选择 1–24 个 result ID 并即时返回私密 ZIP
- `GET /api/v1/profiles/:username/public`

Packs、Map、Events 与 Bounties：

- `GET /api/v1/packs`
- `GET /api/v1/packs/:slug`
- `GET /api/v1/packs/:slug/progress`
- `POST /api/v1/collectibles/:collectibleId/equip`
- `GET /api/v1/map/me`
- `POST /api/v1/map/share`
- `GET /api/v1/events/active`
- `GET /api/v1/bounties/today`
- `POST /api/v1/bounties/:dateKey/claim`

Play Rewards 与好友邀请：

- `GET /api/v1/progress/me`
- `GET /api/v1/rewards/me`
- `POST /api/v1/rewards/:rewardId/claim`
- `GET /api/v1/access/me`
- `GET /api/v1/friend-invites/me`
- `POST /api/v1/friend-invites`

Challenge、League 与 Party：

- `POST /api/v1/challenges`
- `GET /api/v1/challenges/:token`
- `POST /api/v1/challenges/:token/rematches`
- `POST /api/v1/challenges/:token/accept`
- `POST /api/v1/challenges/:token/entries`
- `GET /api/v1/challenges/:token/result`
- `POST /api/v1/leagues`
- `GET /api/v1/leagues/:leagueId`
- `POST /api/v1/leagues/:leagueId/join`
- `PATCH /api/v1/leagues/:leagueId/members/:memberId`
- `POST /api/v1/leagues/:leagueId/code/rotate`
- `GET /api/v1/leagues/:leagueId/ranking`
- `POST /api/v1/party/lobbies`
- `POST /api/v1/party/lobbies/:code/join`
- `POST /api/v1/party/lobbies/:lobbyId/leave`
- `GET /api/v1/party/lobbies/:lobbyId/state`

### 4.5 Realtime Events

客户端发送：

- `lobby.join`
- `lobby.ready`
- `lobby.rules.update`
- `round.canvas.patch`
- `round.submit`
- `spy.vote`
- `player.heartbeat`
- `player.reconnect`

服务器发送：

- `lobby.state`
- `lobby.player.joined`
- `lobby.player.left`
- `round.prepare`
- `round.flash.start`
- `round.flash.end`
- `round.start`
- `round.lock`
- `round.result`
- `spy.role.assigned`
- `spy.turn.changed`
- `spy.vote.opened`
- `spy.vote.result`
- `player.connection.changed`
- `match.result`
- `lobby.closed`

所有事件包含 `event_id`、`lobby_id`、`server_sequence` 和 `server_time`。客户端按 `server_sequence` 去重和排序。

### 4.6 State Machines

Draw：

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Drawing: puzzle loaded
    Loading --> LoadError: request failed
    Drawing --> Submitting: reveal
    Drawing --> HintOpen: practice hint
    HintOpen --> Drawing: close hint
    Drawing --> Skipped: practice skip
    Submitting --> Drawing: submission failed
    Submitting --> Result: submission accepted
    Result --> Sharing: share action
    Sharing --> Result: share complete or cancelled
    Result --> NextLoading: next practice
    NextLoading --> Drawing: next puzzle loaded
```

Challenge：

```mermaid
stateDiagram-v2
    [*] --> Open
    Open --> Accepted: explicit non-creator accept
    Open --> Expired: server TTL elapsed
    Open --> Cancelled: source/owner invalidated
    Accepted --> DailyFlow: current authoritative Daily
    Accepted --> IndependentDraw: Practice or post-reset source
    DailyFlow --> Accepted: waiting for explicit bind
    DailyFlow --> Completed: saved Daily bound and both entries ready
    IndependentDraw --> Completed: atomic challenge result + entry
    Accepted --> Expired: server TTL elapsed before entry
    Accepted --> Cancelled: delete or self-merge
    Completed --> Compare: canonical participant reads result
    Completed --> Closed: third-party token holder
```

`expired` 由服务器时间投影；accept、Daily bind 与 independent submit 各自幂等。Open/Accepted/Closed 投影不包含 creator result 或 reference；Compare 只包含两幅作品、分数、Grade、结果文本、正确 reference 与安全时间。

Recall：

```mermaid
stateDiagram-v2
    [*] --> Locked
    Locked --> Ready: daily draw complete
    Ready --> Flashing: start round
    Flashing --> ShapeChoice: flash ended
    ShapeChoice --> Painting: template selected
    Painting --> Submitting: all regions filled
    Submitting --> RoundResult: accepted
    RoundResult --> Flashing: next round
    RoundResult --> RunResult: third round complete
```

Party：

```mermaid
stateDiagram-v2
    [*] --> Lobby
    Lobby --> Preparing: host starts
    Preparing --> ActiveRound: server countdown ends
    ActiveRound --> Locked: timer ends or all submit
    Locked --> RoundResult: scores computed
    RoundResult --> Preparing: next round
    RoundResult --> MatchResult: survivor or round cap
    ActiveRound --> Reconnecting: connection lost
    Reconnecting --> ActiveRound: restored in grace window
    Reconnecting --> Eliminated: grace window expired
```

### 4.7 Security & Privacy

身份与会话：

- OAuth 使用 Authorization Code、PKCE、state 和严格 redirect allowlist。
- 匿名 cookie 保持 HttpOnly、Secure、SameSite=Lax。
- 登录后的匿名合并使用一次性服务器令牌，不接收客户端自报分数。
- Display Name 做长度、字符、冒充和敏感词过滤。

游戏公平：

- Daily、Recall、Bounty、Event 和 Party 都使用服务器时间。
- 结果提交包含题目版本和一次性 nonce。
- PNG、笔画事件、模板和区域数据均做尺寸、数量和结构校验。
- 百分位和排行榜排除过期、重复、异常时钟和风控命中结果。

链接与房间：

- Challenge、Share、League 和 Party 令牌使用高熵随机值，数据库只存哈希。
- Challenge 使用专用 secret 和至少 256 bit 分域派生 capability；生产缺失密钥时 fail closed。bearer 明文只允许存在于用户主动复制或系统分享的私密 capability URL 本身，不得进入数据库、日志、metadata、analytics、outbound referrer 或任何额外公开分享载荷；URL 也不得包含可推断 source 的字段。
- Challenge GET 永不占座；create/accept/entry 完整同源并限流。数据库只按高熵 token 的分域 SHA-256 digest 做精确索引查找，不把普通 SQL/Memory 等值查询夸大为恒定时间比较。所有状态使用判别式字段白名单，完成比较另做 canonical participant authorization。
- Rematch create 同样完整同源并只接受父局原参与者；事务锁父局并强制每个父局最多一个未取消 child。intended opponent 不能被第三人替代；GET/刷新不能创建、接受或替代 child，过期替代只发生在后续明确 create。整条链在 canonical self-merge 或根来源/任一 owner 删除时失效。
- 房间码有速率限制、失败退避、过期时间和枚举监控。
- Owner 管理动作写入审计日志。

成长与权益：

- 客户端不能直接增加成长步数、改变概率、触发保底或授予访问权益。
- 每个有效 `result_id` 最多产生一次判定；重复请求必须返回同一结果。
- 判定使用服务器安全随机源，概率以基点整数计算并绑定 `rule_version`，防止浮点和版本漂移。
- 永久 Growth Pack 的撤销只允许确认作弊或运营纠错，并必须保存原因、操作者和审计记录。
- 规则发布前使用固定统计样本验证实际命中率、保底分布和候选 Pack 去重。

隐私：

- `/challenge/**` 在任何路由数据读取前排除 analytics。Challenge JSON API 的所有成功和错误分支统一为 `Cache-Control: private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`。
- `/challenge/[token]/` HTML document 不调用 viewer/session projector，只输出 cookie-invariant loading shell；Challenge 状态、题目、参与者、作品、分数、reference 和错误都必须在 hydration 后由客户端向 JSON API 请求。HTML 使用 `Cache-Control: private, no-store`、`Referrer-Policy: no-referrer`、`noindex, nofollow, nocache`，无 canonical/sitemap；`Vary` 保留 Next.js 16 生成的 `RSC`、`Next-Router-State-Tree`、`Next-Router-Prefetch`、`Next-Router-Segment-Prefetch` 等协商成员以及平台传输成员，不得被替换为或追加 `Cookie`。
- Account export 只包含 created/joined 状态和用户自有画作快照，不含 token/digest；owner/source 删除使 Challenge/comparison 失效。canonical self-merge 置为 `void_self_merge` 并排除 Challenge Growth，不删除普通 Daily Growth。

- Gallery、Replay 笔画日志和原始画作默认私密。
- Gallery JSON、Hide/Restore、ZIP、缩略图和原图的成功与错误响应都使用 `private, no-store` 与 `Vary: Cookie`；写入口执行完整同源校验，其他 owner 与未知结果统一 404。
- ZIP 只允许 1–24 个互不重复的 owned result；数据库在 base64 离开前验证完整选择和解码字节，每张 PNG 最大 3 MiB、PNG 加 manifest 未压缩总量最大 48 MiB。manifest 与服务器文件名不得暴露内部 ID，任一失败不得返回部分归档。
- `gallery_hidden_at` 随结果参加账户合并、导出和删除；隐藏不会删除画作、改变 Stats/Map/Ranking 或撤销单结果分享。浏览、隐藏、恢复、选择、ZIP 下载和分享均不改变有效游玩、概率、保底或权益。
- Replay 视频默认只在设备渲染。
- Party 战报只使用公开名称和被告知可分享的作品。
- 用户可导出和删除账户数据。
- 分析事件不发送画布、邮箱、OAuth token、房间私密码或自由文本。
- 儿童、公开分享、地区隐私和跨境处理在上线前完成法律评审。

### 4.8 Accessibility

- 所有主要触控目标至少 44×44 CSS 像素。
- Canvas 提供文字任务、工具状态和可选结构化替代流程。
- Build 区域同时使用编号、名称、描边和状态文字，不只依赖颜色。
- 计时模式在开始前明确说明；`prefers-reduced-motion` 下关闭非必要动画，但不延长竞争性计时。
- 结果切换后焦点移动到结果标题。
- Dialog 使用原生焦点管理，Esc 可关闭非强制弹窗。
- 图表提供文字摘要和可访问数据表。
- 地图提供国家列表替代视图和键盘搜索。
- Party 关键倒计时提供视觉与可选声音提示，声音默认可关闭。

### 4.9 Performance Budgets

- 首页首屏 JavaScript 压缩后不高于 250 KB，重型 Map、Replay、Party 按路由懒加载。
- Canvas Pointer Move 主线程单帧工作不高于 8 毫秒。
- Draw 提交 API p95 不高于 1 秒，不含异步分享资产渲染。
- 成长计数与幸运判定必须和结果写入处于同一事务，新增服务器处理时间 p95 不高于 100 毫秒。
- Share PNG p95 在 5 秒内可用。
- Replay 常规设备 30 秒内完成，内存峰值不高于 256 MB。
- Party 状态广播 p95 端到端延迟不高于 250 毫秒。
- Pack 列表使用分页或虚拟化，不能一次渲染全部高分辨率封面。
- Map 数据按视口和缩放级别加载。

### 4.10 Analytics Event Plan

| 事件 | 参数 | 目的 |
|---|---|---|
| `game_view` | mode, source, device | 模式入口 |
| `drawing_started` | mode, first_tool, elapsed_ms | 作答参与 |
| `tool_selected` | tool, mode | 工具使用 |
| `practice_hint_opened` | flag_id, elapsed_ms | 提示需求 |
| `practice_skipped` | flag_id, elapsed_ms | 题目质量 |
| `result_completed` | mode, score_band, grade, elapsed_ms | 核心完成 |
| `result_percentile_viewed` | percentile_band | 比较反馈 |
| `share_opened` | asset_type, mode | 分享意图 |
| `share_completed` | asset_type, channel | 分享成功 |
| `replay_rendered` | duration_ms, codec, success | Replay 性能 |
| `recall_round_completed` | round, accuracy_band, response_ms | Recall 难度 |
| `recall_run_completed` | total_band, rank | Recall 完成 |
| `build_attempted` | attempt, shape_correct | Build 学习 |
| `pack_opened` | pack_id, access_type | 内容消费 |
| `sticker_earned` | pack_id, flag_id | 收集成功 |
| `trophy_earned` | pack_id | Pack 完成 |
| `map_opened` | unlocked_count | 长期目标 |
| `map_shared` | unlocked_count, channel | 地图传播 |
| `bounty_claimed` | target_index, score_band | Bounty 进度 |
| `bounty_completed` | temporary_pack_id, bonus_steps | Bounty 完成 |
| `account_signin_started` | provider, source | 登录意图 |
| `account_merge_completed` | result_count, conflict_count | 合并质量 |
| `play_progress_awarded` | source_mode, steps, daily_counted_steps | 成长计数 |
| `reward_roll_evaluated` | probability_band, growth_steps_since_unlock, outcome | 概率与保底校准 |
| `growth_pack_unlocked` | pack_id, source_type, pity_triggered | 权益获得 |
| `archive_key_earned` | eligible_play_count | 历史日题成长 |
| `friend_invite_accepted` | source, entry_mode | 好友邀请使用 |
| `league_created` | join_policy | League 创建 |
| `league_joined` | approval_required | League 增长 |
| `party_created` | mode, pool | Party 创建 |
| `party_joined` | mode, player_count | Party 加入 |
| `party_round_completed` | mode, player_count, latency_band | 实时质量 |
| `party_match_completed` | mode, rounds, reconnect_count | Party 完成 |

`/challenge/**` 不发送任何分析事件，包括创建、接受、完成或分享；排除发生在路由数据加载之前，避免 bearer token、题目和参与状态进入 URL 采集、页面浏览或自定义参数。若未来需要 Challenge 聚合指标，必须先设计服务器端、无 token/身份且与权益完全隔离的隐私评审方案。

### 4.11 SEO 与可索引内容布局

- 首页继续保持一个 H1，模式切换不能新增第二个页面级 H1。
- Draw、Recall、Packs、Party、Stats、Map 的可索引落地页需要唯一 Title、Description、Canonical 和可见说明。
- 游戏内临时状态、挑战令牌、房间、账户、成长记录和私密分享页使用 `noindex`。
- Packs 和历史 Event 可以索引；筛选参数页 canonical 到主列表。
- Flag Detail 页面包含来源、旗帜版本、相关 Pack、Draw 和 Build 入口。
- Canvas、Map 和图表不能成为唯一信息来源，必须提供可索引文字摘要。
- JSON-LD 只描述页面真实可见内容；规则变化后同步更新。
- 发布流程自动检查 Title、Description、H1、Canonical、robots、sitemap、Open Graph 和结构化数据。

### 4.12 Quality and Testing

单元测试：

- 分数、等级、Sticker、Bounty、成长步数、幸运概率、保底、Archive Key 和访问权益规则。
- 验证 `k=1`、`k=11`、`k=12`、跨步到保底、成功重置、每日上限和同结果幂等边界。
- Recall 三轮倍率、时间衰减和满分 450。
- Classic Build 六次反馈和重复提交。
- Party 伤害、淘汰、Point 平局和 Spy 投票。
- Streak、百分位、排名和访客合并。

集成测试：

- OAuth、匿名合并、账户删除和导出。
- Challenge 覆盖 Daily/Practice owner-only create、requestId retry、high-entropy/hash-at-rest、open/accepted 零剧透、accept race/canonical self、saved Daily explicit bind、current Daily unique attempt、UTC reset challenge-only、frozen model、atomic result+entry、submissionRequestId immutable retry、win/loss/tie、participant-only compare、third-party closed、`mode="challenge"` 全投影排除、capped Growth、zero-entitlement actions、merge self-void、export secret exclusion、delete invalidation、CSRF 与 analytics exclusion。
- Rematch 覆盖 completed participant-only 入口与角色文案、dialog open/close/Esc/backdrop 零写入、严格 requestId、父局锁、双方并发 create 单 child、跨父局 requestId 冲突、completed parent 稳定返回、child Compare 才能 next-round、expired unfinished child 仅由明确 create 原子替代，以及 GET/刷新零 mutation。
- Rematch fresh Draw/Compare 覆盖同 frozen provenance/同两位 participant、create 只建立 creator 空 entry、intended opponent 显式 accept 时才原子创建/恢复其空 entry、双方各提交 fresh result、任一方先提交、submissionRequestId 首次不可替换、双完成前对手数据隔离、完成后 You/Friend/Correct 与整数胜负/平局。每份合法独立 entry 至多一个现有 capped Growth；全部非完成动作、copy/share/replacement 零权益且无商业倍率/boost/invite credit。
- Challenge HTTP 分层矩阵必须独立覆盖：所有 JSON API success/error 为 private/no-store + `Vary: Cookie` + no-referrer；同一 token 在无 cookie、creator、opponent、outsider cookie 下返回完全相同且不含 viewer data 的 HTML loading shell，HTML 为 private/no-store + Next 16 RSC `Vary`（无 `Cookie`）+ no-referrer/noindex/no canonical。只有 hydration 后的客户端 API 响应可以产生 viewer-specific DOM。
- Daily Draw → Daily Recall handoff 覆盖 locked/available/active/completed、刷新恢复同态、UTC 换日、外来 localStorage run 拒绝、私密缓存头、模式/公开面隔离，以及读取和点击前后 Growth/claims/grants/collection/ranking/share 零变化。
- Gallery latest-before-visibility、Visible/Hidden 计数、Hide/Restore 幂等、revision 旧游标 409、跨 owner 统一 404，以及合并/导出/删除后旧 owner 失权。
- Gallery ZIP 覆盖 1/24/25 项、重复/非法 ID、请求顺序、文件名/manifest 白名单、hidden 状态、混合 owner 全有或全无、3 MiB/48 MiB、数据库先验字节与零权益副作用。
- 有效结果幂等计数、概率版本、保底触发和权益纠错。
- 对每个非保底概率档模拟至少 100 万次判定，实际命中率与配置值误差不超过 0.2 个百分点，且不存在超过 12 步仍未解锁的样本。
- Pack、Event、Bounty、里程碑和永久/临时权益叠加。
- Challenge、League 审批和邀请码轮换。
- Share、Replay、Map 和 Stats 资产任务。

E2E：

- Daily Draw 到结果、分享、Practice，以及 Continue/Resume → Recall intro/recovery 的完整链路；available 不得自动开始首轮闪现。
- Gallery Visible/Hidden、筛选/分页、隐藏/恢复、旧游标刷新、1–24 张选择、ZIP 下载/失败和既有单结果分享。
- Flash Recall 三轮完整链路。
- Pack 85 分获得 Sticker、完成 Pack 获得 Trophy。
- World Map 访客进度登录合并。
- 连续有效游玩提升概率、触发保底、选择 Growth Pack 和获得 Archive Key。
- 达到 Practice / Pack / Challenge / Party 每日计数上限后仍可正常游玩，但不新增步数、不判定且提示原因。
- Challenge 双方、League Owner 管理、Party 创建到战报。
- Rematch 双角色入口、明确 create、creator 先画、intended opponent 接受、任一方先提交、等待/分享/刷新、双方 Compare、child Compare 下一轮、outsider 关闭态，以及 390px 单列/44px/无根节点横向溢出。

视觉与设备：

- 360、390、768、1024、1440 CSS 像素。
- iOS Safari、Android Chrome、Desktop Chrome、Safari、Firefox、Edge。
- 鼠标、触摸、触控笔和键盘。
- 减少动态效果、高对比度和屏幕阅读器。
- Gallery 在 1280×720 与 390×844 覆盖页签、选择工具条、卡片操作与 Dialog；主要操作不低于 44px，根节点无横向溢出，控制台无 warning/error。

## 5. Risks & Roadmap

### 5.1 Phased Rollout

#### Phase 0：平台基础与规则统一

- 将 Draw、Result、Build 的布尔状态收敛为明确状态机。
- 建立 Flag、Template、Grade、Reset Schedule 和 Content Version 配置。
- 建立对象存储、任务队列、审计日志和功能开关。
- 明确时区、等级表、国旗实体范围、隐私保留期、概率公式和保底阈值负责人。

退出条件：现有 Daily、Practice 和 Build 无回归，所有核心规则由服务器配置返回。

#### Phase 1：结果、等级、分享与 Stats

- Star、Redo、Practice Skip、Practice Hint。
- 评分 v2、F 到 S+、百分位、个人最佳和结果倒计时。
- Share Center、结果卡、Stats 页面与 Stats 分享。
- Daily Ranking 基础聚合。

退出条件：分享成功率、百分位准确性和 30 日统计通过生产数据验证。

#### Phase 2：Replay、Flash Recall 与 Classic Build

- 笔画时间线和本地 Replay 视频。
- Daily Recall 三轮、Practice Recall、Recall Rank 和 Streak。
- 19 模板、90 面可构建旗帜。
- Classic Build 六次反馈。
- CMS 支持旗帜、模板和 Daily 内容发布。

退出条件：Recall 满分、倍率、干扰模板和 Build 反馈通过黄金集；Replay 在目标设备达到性能预算。

#### Phase 3：Account、Packs、Map、Events 与 Play Rewards

- Google / Apple、匿名合并、Gallery 私密整理/导出、公开 Profile。
- Packs、Sticker、Trophy、World Map 和分享图。
- Increment 38 已在本地实现并验收 Live Events、Coming Soon、历史 Event 页面与既有 Growth Pack 临时开放；尚未部署。
- Increment 39 再独立实现 Daily Bounties：目标由彼此独立的有效游玩推进，claim/grant 原子且幂等，不复用 Event 临时开放逻辑。
- 免费游玩成长、幸运解锁、保底、Archive Keys 和访问权益账本。
- Changelog、社区和支持入口。

退出条件：账户删除流程通过法律与安全验收；Event UTC 边界、公开投影和 Pack 访问回归通过；Bounty 独立游玩、claim/grant 与概率、保底、权益来源及叠加规则无错误。

#### Phase 4：Challenge、好友邀请与 Leagues

- Increment 34 本地实现私密异步一对一 Draw Challenge；Increment 35 接入 Replay handoff。两者历史本地验收结论保留，尚未部署。
- Increment 36 已完成原参与者线性 Rematch 的本地自动化、生产构建、浏览器与 HTTP/SEO 验收；真实 Supabase staging 与生产部署仍待完成，不以本地通过声称已上线。
- Increment 41 已完成个人 Friend Invite、明确匿名接受、canonical self/pair 去重、Account 的共同 Challenge/day 私密摘要，以及桌面双会话/390px 浏览器验收；真实 Supabase/production 仍待完成。
- Increment 42 已完成最多 25 人 Private League、open/approval 邀请、Owner 管理、Today/7 Days、退出快照、有限成员公开资料，以及桌面/390px 双会话浏览器验收；真实 Supabase/production 仍待完成。
- Increment 48 已完成 Friend/League 已知对象的 viewer-scoped Report/Block、对称 Friend 隐藏与 accept 阻断、League 排名事实保留/身份匿名化、Account Safety/unblock、merge/export/delete 和桌面/390px 浏览器验收；真实 Supabase/production 仍待完成。
- Increment 50 已完成站点级链接直达 Public Profile；Increment 51 已完成 Friend/Challenge/Rematch/League 的有界私密 Activity；Increment 52 已完成 Practice 全尝试时间线、筛选、稳定分页、旧比较复看与同旗再练的本地自动化、生产构建、HTTP/SEO 与桌面/移动浏览器验收；Increment 53 已完成 Grade 快照与首次旗杆结果的本地实现、自动化、构建和桌面浏览器修复复验。Increment 52–53 的真实 Supabase 与部署仍待完成，Increment 53 另待 390px 真浏览器封板。
- 后续仍需好友搜索、email/push/realtime 与通知偏好、Friend-to-League/Party 直达、运营审核/证据/申诉，以及完整多语言昵称治理；当前 personal/League link、Social Safety 与 Activity 都不扩展为公开发现、实时消息或自动制裁数据面。

退出条件：`004`–`013` 与 `202607190006`–`202607190008` staging、Challenge/Friend/League/Social Safety/Profile/Activity capability 安全、current Daily 无剧透、participant-only compare、每父局唯一 child/线性 next-round/expired replacement、Friend pair/rotate/accept-block/merge/delete、League 25/26 active/pending/Owner/快照/匿名化/merge/delete、report quota/dedupe、Activity foreign/stale/blocked key 与 read/merge 竞态、账户生命周期并发原子性审计通过；自邀请、create、accept、join、manage、wait、compare、copy、share、report、block、unblock、Activity read/open 与 replacement 不能产生额外成长记录或改变解锁概率。

#### Phase 5：Party 实时多人

- 已完成本地验收：Draw Battle、断线恢复与服务器权威房间状态。
- 已完成本地验收：Recall Battle 的 lobby 配置、Easy/Medium/Hard 同步一次性闪现、刷新不重放和 Draw 评分/伤害复用。
- 已完成本地验收：Spy 的精确四人容量、四区顺序绘画、角色/提示隔离、私密投票、四轮均衡和服务端裁剪；四独立会话浏览器闭环通过。
- 已完成本地验收：Flag Pools 的 Host 权限、版本锁定、永久 Growth/current Event eligibility、不可变 snapshot 与 Ready reset；Host/参与者桌面移动浏览器通过。
- 已完成本地验收：参与者私密 Recap、逐人同意、Host publish/rotate/revoke、公开安全页和 1080×1350 本地分享资产。

退出条件：本地四独立会话 briefing→四回合→投票→结果、Flag Pools Host/参与者移动端，以及 Recap 私密查看→逐人同意→发布→公开查看/下载→撤回关闭门禁均已通过；剩余发布条件为真实 `202607190001`–`202607190005` migration/rollback、1,000 并发房间压测、重连、顺序一致性、跨实例同步闪现、Spy 角色隔离、旗池 snapshot/权限竞态、Recap publish/withdraw/rotate 双连接竞态和最大作品 payload/RSS/P95。

### 5.2 Technical Risks

| 风险 | 影响 | 缓解措施 |
|---|---|---|
| 功能范围过大 | 长时间无法形成可发布增量 | 严格按 Phase 和退出条件发布，功能开关隔离 |
| 评分升级改变历史分布 | 用户不信任等级和 Sticker | 算法版本、影子评估、历史结果保留原版本 |
| Recall 客户端计时不一致 | 排名不公平 | 服务器开始时间、客户端时钟校准、迟到容差 |
| 分享卡泄露 Daily 答案 | 破坏日题体验 | Daily 默认无剧透模板，服务端按时间控制内容 |
| Replay 占用内存过高 | 移动端崩溃 | 分段渲染、分辨率降级、静态卡回退 |
| 匿名合并冲突 | 丢失 Streak 或重复奖励 | 幂等迁移、服务器重算、合并预览和审计 |
| 幸运解锁概率实现偏差 | 实际命中率与公示不一致 | 概率基点整数、规则版本、模拟分布与线上监控 |
| 成长与 Bounty 被刷 | 权益失去稀缺性并破坏公平 | 结果幂等、每日上限、设备与行为风控、保底审计 |
| 地图争议与边界变化 | 品牌和法律风险 | 版本化地理数据、编辑政策、纠错流程 |
| Party 状态乱序 | 伤害和胜负错误 | server_sequence、幂等事件、状态快照 |
| Spy 角色泄露 | 模式失效 | 按角色裁剪响应，安全测试网络载荷 |
| 随机权益与儿童用户 | 认知和合规风险 | 公开概率、明确保底、年龄与地区评审 |
| Pack 内容量增长 | CMS 和前端性能下降 | 分页、搜索索引、封面懒加载、内容版本 |
| Gallery 批量原图导出造成数据库解码与 Node 内存峰值 | 请求超时、OOM 或影响其他用户 | 1–24 项、3 MiB/项、48 MiB 总门槛，DB 先验 owner/字节，staging 建立并发、RSS、超时与响应时长 gate |
| 公开名称和分享内容滥用 | 社区安全问题 | 名称过滤、举报、封禁和审计 |

### 5.3 Product Risks

| 风险 | 影响 | 缓解措施 |
|---|---|---|
| Draw、Recall、Build 规则混淆 | 用户不知道模式差异 | 独立入口、规则卡、按钮文案和统一配置 |
| Daily 后 CTA 过多 | 结果页决策负担 | 主 CTA 按用户状态排序，其余进入 Share Center |
| 85、90、95 多门槛难理解 | 奖励认知混乱 | 结果页分别解释 Sticker、Confetti、S Tier |
| 成长解锁过慢 | 用户在体验内容前流失 | 新手 Pack、公开概率、12 步保底、持续数值监控 |
| Party 规则太复杂 | 房间无法顺利开始 | 预设规则、一分钟内开局、模式内逐步说明 |
| 访客与账户数据差异 | 用户不信任同步 | 登录前合并摘要，登录后同步状态提示 |

### 5.4 Dependencies and Open Decisions

- 产品负责人需确定正式 Daily 重置时区。
- 产品负责人需批准完整 F 到 S+ 分段。
- 产品负责人需批准成长步数、每日上限、概率公式、保底阈值和奖励候选规则。
- 法律评审需确认儿童、随机权益、OAuth、分享和地区隐私要求。
- 内容负责人需定义 247 个地图实体、争议地区和旗帜版本政策。
- 技术负责人需选择 Auth、Object Storage、Redis、Queue 和 Monitoring 供应商，并完成服务器安全随机源评审。
- 运营负责人需准备首批 19 模板、90 面 Build 旗帜、Open Pack、Growth Pack、Event 和 Bounty 内容。
- 支持负责人需确认邮箱、响应时限、成长权益纠错和账户恢复流程。
- 预算、团队规模和各 Phase 日期仍待项目排期会议确认。

### 5.5 Definition of Complete Parity

只有以下条件全部满足，才可以宣称达到竞品完整功能逻辑对齐：

- Daily Draw、Practice、完整工具、等级、百分位、结果和恢复上线。
- Share Center、静态卡、Replay、Challenge、Stats 和 Map 分享上线。
- Daily Recall、Practice Recall、Classic Build、19 模板和 90 面旗帜上线。
- Packs、Sticker、Trophy、Events、Bounties、World Map 和 Gallery 上线。
- Google / Apple、匿名合并、跨设备同步、Daily Ranking 和 Profile 上线。
- 免费游玩成长、幸运解锁、公开概率、保底、Archive Keys 和访问权益账本上线。
- 好友邀请、Leagues 和异步 Duel 上线。
- Party Draw Battle、Recall Battle、Spy、Flag Pools、重连和战报上线。
- Changelog、FAQ、社区、Contact、纠错和支持流程上线。
- 安全、隐私、成长公平性、性能、可访问性、SEO 和跨浏览器验收全部通过。

### 5.6 Implementation Progress

#### 2026-07-17 · Increment 01：Grade 与 Result Share Center

已完成：

- 建立 `grade-table-v1`，由服务器结果返回 F 至 S+ 等级，结果页恢复时沿用服务端等级。
- Daily 与 Practice 结果页接入 Share Center。
- 支持 Web Share、复制结果文本、复制公开链接和下载 1080×1350 PNG。
- Daily 分享在 UTC 重置前隐藏国家、正确旗帜和用户画作；Practice PNG 展示双方画布。
- 新增 30 天 HMAC 签名结果链接、所有权校验、防篡改、到期与删除失效逻辑。
- 新增 `/api/v1/shares`、`/api/v1/shares/:token` 和 `noindex` 的 `/share/:token` 公开结果页。
- Clipboard 不可用时提供自动选中的手动复制文本框；生成公开链接后可以直接打开核对。
- 分享不改变成长步数、权益或幸运解锁概率。

验证证据：

- `npm run typecheck` 通过。
- 5 个服务端单元测试通过。
- 生产构建通过，分享 API 与公开页面均出现在 Next.js 路由清单。
- API 集成测试通过，覆盖跨源拒绝、公开链接、公开 API 与 `noindex` 页面。
- 本地浏览器完成 Daily、打开 Share Center、复制链接、导出防剧透 PNG 和打开公开结果页。

后续进度见 Increment 02。

#### 2026-07-17 · Increment 02：完整绘图工具与双向历史

已完成：

- 绘图工具配置集中到单一数据源，工具按钮、快捷键和 How to Play 文案不再分别硬编码。
- 新增 Star 工具和五角星几何渲染，补齐 Brush、Fill、Eraser、Rect、Circle、Line、Star 全套入口。
- Undo / Redo 改为最多 50 步的双向历史；新操作会清除 Redo 分支，Clear、Fill 和形状放置都进入历史。
- 新增 Redo 按钮与 `Ctrl/Command+Shift+Z`、`Ctrl/Command+Y` 快捷键；保留 `Ctrl/Command+Z` Undo。
- 新增 `S` 选择 Star，`[` / `]` 调整画笔尺寸；输入框和可编辑区域不会被全局快捷键打断。
- Circle 与 Star 在创建后、下一次绘图操作开始前可拖动调整；拖动保留首次放置前的同一撤销节点。
- 工具区增加触摸设备可见的形状调整说明，并为工具按钮补齐快捷键、标题和禁用状态。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 14 项测试通过。
- 纯逻辑测试覆盖 50 步有界历史、Undo 后分支、Redo 清理、快捷键唯一性、Star 顶点与形状平移命中。
- 本地浏览器确认 Star 入口、Fill 真实改写画布、Undo 恢复、Redo 重放，以及 `S`、`]`、`Command+Z`、`Command+Shift+Z` 快捷键。
- 桌面工具区保持两列、无文字截断；900、720、540、390 像素断点规则已静态核对，窄屏回落到单列控制坞和两列工具网格。

后续进度见 Increment 03。

#### 2026-07-17 · Increment 03：Practice Skip 与防剧透结构提示

已完成：

- Practice 作答态新增独立的 `Skip` 和 `Stuck? Get a shape hint`，不再用含义模糊的 `Practice another` 代替跳过。
- `POST /api/v1/puzzles/practice/skip` 校验 Practice 题号、执行同源保护并返回排除当前旗帜的新题。
- Skip 不提交画布、不创建结果、不增加 Practice 次数、不改变 Daily Streak；失败时保留当前画布并恢复作答。
- `GET /api/v1/puzzles/practice/hint` 按需返回版本化提示，只包含结构、唯一颜色数量和是否存在独立徽章。
- `practice-hint-v1` 不返回颜色值、颜色顺序、颜色位置、国家名或答案图片；Daily 题号不能调用 Practice Hint / Skip。
- Hint 使用可展开和关闭的内联 Alert，兼容触摸、键盘和屏幕阅读器，不依赖 hover。
- 新题加载时自动清除上一题提示与绘图历史；Practice 作答区只保留 Reveal 主操作，避免重复的换题入口。

验证证据：

- `npm run typecheck`、`npm run build` 和全部 17 项测试通过。
- 服务测试覆盖 Skip 后换题、结果与统计不变、非法 Daily 题号拒绝、16 面旗帜提示完整生成及颜色值零泄露。
- API 集成测试覆盖 Hint、Skip、跨源拒绝、非法模式拒绝、跳过后统计不变与随后正常提交。
- 生产路由清单包含 `/api/v1/puzzles/practice/hint` 与 `/api/v1/puzzles/practice/skip`。
- 本地浏览器完成 Daily → Practice → 打开/关闭 Hint → Skip → 新题可继续作答的完整链路，并核对展开态无布局溢出。

后续进度见 Increment 04。

#### 2026-07-17 · Increment 04：Daily 百分位、个人最佳与服务器倒计时

已完成：

- Daily 题目恢复与结果提交统一返回 `dailyInsights`；Practice 和未完成 Daily 明确返回 `null`。
- 当天比较池只纳入相同 UTC 日期、相同 `algorithmVersion` 的 Daily 结果，并排除当前结果自身。
- 百分位采用“严格低于当前分数”的玩家比例；并列不算超越，四舍五入为整数，空池返回首位玩家状态而不是虚构 0%。
- 结果页展示访客当天百分位、比较人数、Daily 历史个人最佳及本轮是否追平最佳。
- 服务器返回 `nextDailyAt` 与 `calculatedAt`；客户端使用单调时钟显示 `HH : MM : SS`，不依赖设备时间决定 UTC 重置。
- 刷新恢复沿用服务器保存的结果、百分位、个人最佳和重置目标，不重新播放提交态结果文案。
- Daily 洞察采用 daisyUI Stats 结构；桌面三列，720px 以下纵向堆叠。倒计时使用稳定的等宽数字，避免目标浏览器中动画数字带重叠，并提供单一自然语言 timer 读法。
- 新增 `results_daily_pool` 部分索引，支持按 UTC 日期和评分算法版本读取 Daily 比较池。

验证证据：

- `npm run typecheck`、`npm run build` 和全部 20 项测试通过。
- 单元测试覆盖排除自身、并列、最高分、空池、倒计时向上取整与零值钳制。
- 服务与 API 集成测试覆盖首位玩家、两个匿名会话的 0% / 100% 百分位、历史最佳、提交响应和刷新恢复。
- 本地浏览器完成 Daily Reveal，确认百分位、个人最佳与服务器重置目标进入结果页，桌面三列布局正常；倒计时递减与刷新恢复由纯逻辑、服务和 API 集成测试覆盖。
- 390px 断点规则已静态核对：Today / Best / Streak 保持三列，Daily 洞察改为单列，倒计时不换行且没有新增固定宽度子项。

后续进度见 Increment 05。

#### 2026-07-17 · Increment 05：评分 v2 与版本化结果解释

已完成：

- 将服务端权威评分从 `pixel-distance-v1` 升级为 `spatial-colour-v2`，仍只接受校验后的 900×540 PNG，并保持确定性整数总分。
- 将评分拆为位置、官方色邻域、颜色面积、软边界及适用时的关键符号五个维度；普通条纹旗自动重分符号权重，所有有效权重总和固定为 100。
- 位置比较允许一至两个 12px 采样格的递减容差；边界使用软 F1 匹配；近似自定义颜色映射到最近官方色并按 RGB 距离连续扣分。
- 圆盘、Nordic cross 和 Czechia 三角进入 `motif` 维度，既奖励可见尝试，也比较形状和位置；尚未将其表述为完整复杂纹章识别。
- 新结果以 `score-breakdown-v2` 将每个分项的分数和权重写入 `results.score_breakdown` JSONB；API 提交和恢复返回同一明细。
- 旧 `pixel-distance-v1` 结果保留原分数、算法版本和空明细，不被新算法追溯重算；Daily 百分位继续只比较相同算法版本。
- 结果页新增默认展开、可收起的 daisyUI Collapse，并使用原生 Progress 展示所有分项、权重、下一改进重点与两个版本号。
- 720px 以下评分分项改为单列，标题和权重分行；旧版结果使用独立兼容提示，不伪造进度条。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 28 项测试通过。
- 16 面现有规范旗帜覆盖横条、竖条、圆盘、Nordic cross 和 Czechia 三角，全部得到 100 分且所有分项为 100。
- 同一输入重复评分 20 次结果完全一致；测试分别验证位置换错但颜色/面积保持满分、近似色容差、轻微边界偏移和关键符号省略。
- 服务与 API 测试覆盖分项持久化、重复提交、刷新恢复、权重和为 100，以及旧 v1 结果不重算。
- 评分解释组件的服务端渲染测试覆盖默认展开、五个 Progress、最弱项提示、无障碍标签、版本行和旧版兼容提示。
- 当前应用内浏览器没有可用实例，因此没有新增截图证据；390px/720px 通过 CSS 断点、单列规则与无固定宽度子项静态核对。

Increment 13 当时保留的缺口（后续增量已关闭其中多项）：

- 当前旗帜目录没有复杂纹章或非矩形旗帜，尚未实现语义纹章分割与真实外形遮罩。
- 尚未建立 500 张人工标注黄金集、排序一致率报告、生产影子评分与 Grade/Sticker 分布漂移监控。

后续进度见 Increment 06。

#### 2026-07-17 · Increment 06：访客 Stats 与匿名统计分享卡

已完成：

- 新增 `noindex, nofollow` 的 `/stats` 页面，并从站点 Header、Footer 与 Daily / Practice 结果页提供明确入口。
- `GET /api/v1/stats/me?mode=all|daily|practice` 返回当前匿名会话的总览、四个周期、连续 30 个 UTC 日期、当前周进度、近期活跃日期及各模式计数；非法模式返回稳定 `400 INVALID_STATS_MODE`。
- 空会话 Grade 返回 `null`，界面显示 `—`，不把零次游玩误写成 F；All、Daily、Practice 均可切换，Recall 与 Packs 以 Soon 禁用态保留信息架构。
- Today、7 Days、30 Days、All Time 显示平均分、次数和等长前序窗口变化；30 日图保留缺失日、最高分、平均分与 85 分参考线。
- Streak 始终按 Daily 连续性计算；当前周展示七个 UTC 日、本周已过去天数及完成天数；近期列表按活跃日期聚合。
- 新增 Stats Share Center，使用与结果分享一致的 daisyUI Modal、Card、Button 与 Alert，支持系统分享、复制匿名摘要、手动复制回退和下载 PNG。
- Stats 卡只在浏览器本地渲染，固定 1080×1350，包含聚合 Grade、Drawn、Best、Streak、85 分结果数代理指标与 30 日趋势，不含账户、匿名会话 ID 或绘画；弹窗每次打开重置到顶部。

验证证据：

- `npm run typecheck`、`npm run build` 和全部 33 项测试通过。
- 服务端渲染测试覆盖 Stats 页面结构、模式禁用态、分享中心、隐私文案与空状态；聚合逻辑测试覆盖模式、周期、缺失日期、周进度、Streak 和非法模式。
- 本地浏览器分别验证空会话，以及同一匿名会话包含 1 次 Daily 与 1 次 Practice 的聚合结果；All / Daily / Practice 切换数值符合预期。
- 桌面与 390×844 视口均无页面横向溢出；窄屏周期卡保持两列，趋势图在自身容器内滚动，分享操作改为单列。
- 本地 PNG 预览自然尺寸为 1080×1350；弹窗从已滚动位置关闭后再次打开，滚动位置恢复为顶部。

保留缺口：

- Recall 与 Packs 尚无对应结果模型，因此不能伪造筛选统计，继续显示 Soon。
- 当前 85 分数量是现有成绩的阈值代理，不是真实 Sticker 获得台账；待 Sticker 模型上线后切换数据源。
- 访客统计仍绑定当前匿名设备；账户系统上线后需执行可审计、可重试的匿名数据合并。
- 生产数据量增大后，30 日和周期统计需迁移到物化聚合或缓存，并加入性能与漂移监控。

后续进度见 Increment 07。

#### 2026-07-17 · Increment 07：Daily Ranking 基础聚合与访客公开昵称

已完成：

- 新增 `noindex, nofollow` 的 `/rankings/daily` 页面，并从 Header、Footer 与 Daily 结果页提供入口；Practice 不进入排行。
- `GET /api/v1/rankings/daily?period=today|7-days` 返回服务器权威的 Today / Last 7 Days 排名窗口、有效人数、公开榜、当前访客私密名次和公开昵称状态；非法周期返回 `400 INVALID_RANKING_PERIOD`。
- 未完成当天 Daily 时仍返回默认公开玩家的安全榜名、分数、Grade 和榜单行，但不返回当天国家、访客自己的成绩或私密名次；完成后才补充这些本人字段。
- Today 按服务器分数降序、有效完成时间升序、内部稳定会话键排序；Last 7 Days 以七日总分优先，再比较完成天数、平均分、最后有效完成时间和内部稳定键。
- 排名只纳入当前 `spatial-colour-v2` 且提交时间落在题目 UTC 日期内的 Daily；旧评分版本、Practice 和窗口外结果被排除，同一会话同一日期仍由数据库唯一约束去重。
- 合法 Daily 成绩默认进入公开榜，玩家可随时显式 opt-out；未设置 3–20 字符公开昵称时使用不含账户或会话信息的 `Player NNN`。公开响应不包含匿名会话 ID、登录标识、邮箱、OAuth 姓名、画作或精确完成时间。
- `PATCH /api/v1/rankings/daily/profile` 使用同源保护、Unicode NFKC 归一化、字符白名单、保留/冒充/URL 拒绝和大小写无关唯一键；取消勾选立即退出公开榜，删除浏览器游戏数据同时删除昵称。
- 新增 `202607170003_daily_ranking_profiles.sql`，为匿名会话增加公开昵称、规范键和可见性，并添加公开昵称唯一索引与 Daily 排名窗口索引。
- 桌面使用 daisyUI Tabs、Table、Badge、Card 与 Alert；540px 以下切换为 List 行，保留名次、玩家、总分/平均、Grade、Streak 和本人标记。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 39 项测试通过。
- 纯逻辑测试覆盖未完成零泄露、Today 并列、七日总分、旧算法排除、公开/私密边界、昵称归一化、URL/冒充拒绝和会话 ID 零输出。
- 服务/API 集成测试覆盖完成 Daily 前设置可见性、同源拒绝、公开昵称唯一冲突、默认公开/显式退出、非法周期、页面 `noindex` 与匿名删除级联。
- 本地浏览器用两个独立访客完成同一天 Daily：同分时先完成的 `Peer Atlas` 排第 1，当前访客私密名次为第 2；加入 `North Star` 后显示 `You`，退出后立即从公开榜消失，再加入可恢复。
- 浏览器验证保留昵称 `Vexle Official` 被拒绝，Today / Last 7 Days 切换正确；桌面无运行错误，390×844 自动使用 List，`scrollWidth` 为 376px、无页面横向溢出。

保留缺口：

- 当前 Draw 为默认公开且可 opt-out 的安全榜名模型；账户登录标识与邮箱不得作为回退名称。Recall 保持独立 opt-in，不继承 Draw 默认值。
- 公开昵称当前具备基础字符、冒充和有限敏感词边界，但完整多语言审核、举报、冻结、申诉和名称变更限流仍需账户/社区阶段完成。
- 当前只排除旧评分版本、日期外提交和数据库重复；自动化、设备关联与异常时钟需要生产风控信号和人工审核状态。
- 七日榜实时读取七日窗口并为前 50 名补算 Streak；生产规模需迁移到预聚合表/缓存，并保留可重建原始结果。
- Sticker 装备和公开 Profile 尚未实现，因此当前榜单不伪造 Sticker 或个人主页链接。

后续进度见 Increment 08。

#### 2026-07-17 · Increment 08：Replay 时间线、本地播放器与静态回退

已完成：

- 新增 `drawing-timeline-v1`。每条操作记录工具、六位十六进制颜色、2–60 尺寸、相对起止时间和 0–1 标准化坐标；Brush / Eraser 保存带相对时间的点列，Fill 保存种子点，Rect / Circle / Line / Star 保存起止几何。
- 时间线只保留当前有效编辑分支：每次 Canvas 操作与 50 步图像历史一一对应，Undo / Redo 同步移除或恢复事件，新操作会清除 Redo 分支；Circle / Star 在下一笔前移动时替换最后一个形状几何，Clear 作为独立可回放操作。
- 长笔画达到 2,048 点时分层压缩旧采样并保留最新点，避免直接截断后半段；服务端同时限制 500 个事件、20,000 个总点、30 分钟逻辑时长和 256 KiB JSON。
- `POST /api/v1/results` 接受可空 `drawingTimeline`，在评分和写库前执行版本、画布尺寸、时间单调性、坐标、颜色、尺寸、数量和字节上限校验；非法时间线返回 `400 INVALID_DRAWING_TIMELINE`，不会保存结果。
- 新增 `results.drawing_timeline` JSONB 与 `202607170004_drawing_timeline.sql`。新结果提交和当前匿名会话刷新恢复返回同一时间线；旧结果保持 `null`，不伪造过程。
- 结果页新增 daisyUI Modal / Card / Button / Range / Badge / Alert 组成的 Replay Player，在当前设备 Canvas 中按原相对时间重建画作，并将总播放时长压缩到 4–10 秒；支持播放、暂停、重播、拖动时间轴及 `prefers-reduced-motion` 明示。
- 回放完成后正确旗帜滑入，分数和 Grade 进入结尾卡；这是本地预览，不录屏、不上传生成视频，也不把尚未完成的视频编码器表述为可用功能。
- Daily Replay 只在已保存结果的私密结果页打开，并明确提示公开 Daily 分享继续防剧透；公开签名分享响应不包含 `drawingTimeline`。Practice Replay 不显示 Daily 提示。
- 无时间线、时间线过大或未来低端设备渲染失败时保留静态结果卡路径；Daily PNG 继续隐藏国家、答案和画作直到 UTC 重置，Practice PNG 可包含双画布。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 44 项测试通过。
- 时间线测试覆盖四类操作、标准化、重叠时间/非法坐标/超长点列拒绝、点列压缩、Undo / Redo / 分支清除、播放时长与源时间映射。
- 服务与 API 集成测试覆盖提交、幂等返回、刷新恢复、旧结果 `null`、非法时间线 `400`，以及公开分享响应不包含时间线。
- Replay 组件服务端渲染测试覆盖本地播放说明、Range、Daily 防剧透、无视频承诺、静态卡和旧结果回退。
- 本地浏览器完成 Netherlands Daily：点击、Brush 和 Rect 最终形成 3 个有效操作；Undo / Redo 后提交，9.6 秒 Replay 可播放到正确旗帜、48% 与 Grade D，刷新后仍恢复同一 3 个操作。
- 本地浏览器完成 France Practice：2 个 Brush 操作形成 4.0 秒 Replay，正确不出现 Daily 防剧透提示；桌面控制台零 error / warn。
- 390×844 下 Replay 自动转为单列，Modal 内容宽 361px、内部 `scrollWidth` 348px、文档 `scrollWidth` 375px，均未产生横向溢出；Range、播放按钮、答案卡和静态回退保持可操作。

保留缺口：

- 本增量没有实现 1080×1920 视频合成、WebCodecs / MediaRecorder 编码、文件下载、品牌片头/结尾、分数逐帧计数和 Challenge CTA；界面明确称为本地 Replay 预览。
- 为支持当前匿名会话刷新恢复，时间线暂随私密结果存入服务器；目标架构仍需在账户/隐私阶段落实“访客设备端保留、登录用户可选 7 天同步、到期清理”的策略与迁移。
- 当前播放器每帧从头重建到目标时间；大面积 Fill、多事件和低端移动设备仍需加入分段缓存、OffscreenCanvas 评估、内存峰值与 30 秒导出预算测试。
- 时间线只重放最终有效编辑分支，不展示用户曾经撤销的错误笔画；这保证最终画作一致，但如果未来内容需求要展示完整创作犹豫过程，需要引入独立的编辑命令日志。

下一增量：完成 Replay 本地导出的能力探测与竖屏合成层——先实现 1080×1920 品牌/画作/答案/分数时间轴和可靠的编码降级，再决定 WebCodecs、MediaRecorder 与静态卡的目标浏览器矩阵。

#### 2026-07-17 · Increment 09：Replay 竖屏合成、本地编码与可靠降级

已完成：

- 新增 `replay-video-v1` 确定性合成计划。输出固定为 1080×1920、30fps，按品牌片头、绘画重建、作品/答案对比、分数逐步计数与结尾卡五段运行；4–10 秒绘画段对应总时长 8.4–14.4 秒，始终低于 30 秒本地导出预算。
- 每帧复用经过校验的 `drawing-timeline-v1`，在独立 900×540 Scratch Canvas 中映射源时间；对比段使用结果页标准答案 Canvas，分数段展示服务器分数、Grade 与 Daily Streak / Practice Mode，结尾只提供 `vexle.net` 游玩引导，不伪造尚未完成的 Challenge 分享入口。
- 能力探测同时要求 `Canvas.captureStream`、`MediaRecorder` 与可用 MIME；目标顺序为 WebM VP9、WebM VP8、WebM、MP4 H.264、MP4。只有真实支持的配置才启用按钮，不支持时说明原因并保留 PNG，不把能力未知或编码失败展示为成功。
- 视频以 7Mbps 目标码率实时录制、250ms 分块收集并在非空 Blob 后触发下载；构造器不接受码率时自动退回 MIME-only 配置。录制错误、提前停止、停止超时、空 Blob 和超过 30 秒预算都会失败关闭，不产生假文件。
- Replay Modal 使用 daisyUI Button、确定值 Progress 与 Alert 展示五段进度、百分比、成功/失败/取消状态。编码期间暂停预览、禁用静态卡并提供 `Cancel export`；取消或关闭 Modal 会终止动画、停止 MediaStream track、恢复 PNG 路径。
- Practice 有时间线且浏览器支持时立即导出完整视频；Daily 在 UTC 重置前仍可私下观看 Replay，但完整视频按钮被锁定。解锁剩余时间由服务器 `nextDailyAt - calculatedAt` 初始化，再以 `performance.now()` 推进，不使用设备墙钟决定防剧透状态；缺失任一服务器时间时默认继续锁定。
- 编码 Canvas、视频帧、MediaStream、分块和最终 Blob 全部留在当前浏览器；本增量不增加 `/replays` 上传接口，也不改变公开分享载荷。Privacy 页面已明确这一边界。
- 静态 PNG 始终保留：Daily 当前继续导出隐藏国家/旗帜/画作的 1080×1350 防剧透卡，Practice 包含双画布；旧结果、过大时间线、不支持编码的浏览器与主动取消都可立即回到该路径。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 49 项测试通过。
- 新增纯逻辑测试覆盖竖屏尺寸、五段边界、8.4 秒最短计划、30 秒预算、分数缓动、WebM VP8 能力选择、缺少 Canvas/编码器降级、服务器时间基线锁定以及 Daily/Practice 文件名。
- Replay 服务端渲染测试覆盖 Daily 锁定文案和 disabled 状态、Practice 能力探测占位、完整视频入口、静态卡与旧结果回退；初始首页仍不挂载 Replay 客户端内容。
- 本地浏览器完成 Netherlands Daily，1 个有效操作恢复为 4 秒 Replay；完整视频显示 `Video locked until reset`，公开分享防剧透说明和 PNG 路径仍可见。
- 本地浏览器完成 Sweden Practice，1 个 Rect 操作恢复为 4 秒 Replay；浏览器识别 WebM VP9，完整 1080×1920 编码得到非空 Blob 并进入本地下载成功状态。第二次导出在片头 5% 时显示确定进度、`Cancel export` 与禁用的 PNG，取消后明确恢复静态卡。
- 桌面 Replay Modal 保持双栏播放器/答案布局和双导出动作；390×844 下 Modal 宽 361px、内部 `scrollWidth` 348px、文档 `scrollWidth` 375px，视频/PNG 按钮转为 282px 单列，无横向溢出。浏览器控制台未产生 error / warn。
- 首页 SEO 基线保持：title 为 `Vexle – Daily Flag Drawing Game, No Sign Up`，canonical 为 `https://vexle.net`，H1 为 `Vexle — the daily flag drawing game.`；视频功能只在已保存结果的客户端 Modal 中出现，没有改变首屏 SEO 内容结构。

保留缺口：

- MediaRecorder 必须按真实时间录制，最长 Replay 约需 14.4 秒；后续可评估 WebCodecs + muxer 离线加速，但必须先确定 MP4/WebM 容器库、Safari/Firefox 最低版本、内存峰值和无硬件编码时的降级策略。
- 当前视频无音轨、字幕文件、系统分享面板、社交平台安全区域模板或 Challenge 深链；加入任一传播入口前，需要同时完成 Daily 过期规则、平台预览测试和用户可控的无障碍字幕/静音说明。
- 当前只在编码完成后生成一次 Blob；超长时间线虽有 30 秒预算和 256 KiB 上限，但低端设备仍需 OffscreenCanvas、分段位图缓存、编码峰值内存与后台标签页节流压测。
- 下载是设备本地文件，不进入 Gallery、不跨设备同步。未来若提供服务器渲染或可分享视频资产，必须另行设计认证、7 天保留、删除、滥用审核和公开令牌边界，不能复用当前私密时间线接口默认公开。

下一增量：实现 Recall / Build 的结构模板与区域调色板主流程，先统一闪现记忆、结构选择、编号区域、自动推进、回改和提交门槛，再接一次提交/多次尝试的版本化规则。

#### 2026-07-17 · Increment 10：Practice Recall 三轮主流程与共享区域调色板

已完成：

- 将原 Build 内部的 6 种结构预览抽成共享 `StructuredFlagPreview`：两条横带、三条横带、三条竖带、中央圆形、北欧十字和三角旗结构均由同一模板定义驱动；每个区域增加稳定编号坐标，Build 与 Recall 不再维护两份 SVG。
- 新增共享 `FlagRegionPainter`。结构画布、编号区域列表和 8 色调色板使用同一选中状态；选色后自动推进至下一个空区域，已填区域可通过 SVG、区域按钮或键盘 Enter / Space 回改，结构切换会明确清空本轮颜色。
- 首页玩法入口由 Draw / Build 扩展为 Draw / Recall / Build。Recall 是独立作答链路，不向用户暴露当前 Draw 国家答案，也不把旧版单次 Build 冒充成闪现玩法。
- 新增版本化 `recall-practice-v1` 纯逻辑规则：三轮依次闪现 2.6 秒、2.1 秒和 1.7 秒，倍率为 ×1、×1.5 和 ×2，单轮上限分别为 100、150 和 200，总分上限 450。
- 每轮从难度旗池按种子确定目标，再提供正确结构和 5 个干扰结构；候选顺序确定且可复现。当前本地旗池覆盖 11 面可由 6 个共享模板表达的旗帜，后续由模板内容版本扩展至 PRD 目标的 19 模板和 90 面旗帜。
- 完成 `Eyes up → 单次闪现 → 选择结构 → 编号区域填色 → Lock it in → 轮次结果 → 三轮总结` 全流程。国家名称直到提交后才揭晓；提交按钮在所有区域填满前保持 disabled，并使用竞品实测的 `Fill every part to submit` / `Lock it in` 状态文案。
- 记忆强度在闪现结束后开始计时：前 2 秒保持 100%，到 30 秒线性衰减至 45% 并封底。单轮先复用结构与区域颜色准确度，再乘记忆强度和轮次倍率；结果显示 Accuracy、Memory、Multiplier、得分与正确旗帜。
- 三轮总结展示逐轮国家、准确率、倍率、得分、总分 / 450 和版本化 Recall Rank。Practice 可立即重玩、进入 Classic Build 或返回 Draw。
- 使用 daisyUI Card、Alert、Badge、Button、Steps、Progress 与 Stats 建立清晰状态层级；所有结构按钮、区域按钮、颜色按钮和进度均有可读名称或状态，结果区获得焦点并滚入视口。
- 本增量移除首页 WebApplication JSON-LD 中与玩法无关的旧权益描述。Practice 明确只在当前页面内运行，不增加 Daily 分数、Recall Streak、排行榜或成长权益进度；未来只有服务器确认的有效完成才可增加成长步数。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 55 项测试通过；监听临时本机端口的 API 集成测试也在完整权限下通过。
- 纯逻辑测试覆盖三轮时间/倍率、确定性旗池、正确结构加 5 个干扰、满分 450、记忆衰减降分与 Recall Rank 阈值。
- 组件测试覆盖三轮规则展示、本地/成长边界、入口不提前泄露国家、共享区域的编号与 filled / empty 状态、8 色调色板和区域标记。
- 桌面浏览器从独立 Recall 入口完整跑完三轮：闪现阶段只显示旗帜，结构阶段稳定提供 6 个候选且不泄露国家；选择两区域模板后，首个颜色自动推进到第二个区域，按钮由 disabled 的 `Fill every part to submit` 切换为 `Lock it in`；每轮提交后才显示国家、比较、Accuracy / Memory / Multiplier，第三轮后出现逐轮得分、总分 / 450 和 Recall Rank。
- 390×844 下 painter、palette 与提交按钮宽度均为 346px，结构画布、编号区域、8 色按钮、记忆强度、总结得分和动作保持单列可用；文档没有可实际滚动的横向溢出。浏览器控制台无 error / warn。
- SEO 首屏基线未改：title 仍为 `Vexle – Daily Flag Drawing Game, No Sign Up`，canonical 为 `https://vexle.net/`，唯一 H1 仍为 `Vexle — the daily flag drawing game.`；Recall 的动态 H2 不进入首页 H1 层级。

保留缺口：

- 当前是本地 Practice Recall，不调用服务器开始时间，也不保存中间轮次或总结。刷新、跨设备、异常退出恢复、Daily 一次性完成、Recall Streak、排名和成长步数尚未接入。
- Classic Build 仍为单次本地提交；竞品 FAQ 的 6 次结构化反馈、提交历史和完成条件尚未实现。
- 共享引擎当前只有 6 个结构和 11 面 Recall 旗帜，尚未达到 19 模板、90 面旗帜与 CMS 版本化目标；含徽章、复杂分区和非矩形嵌套区域需要继续扩展 SVG 定义与黄金评分集。
- 浏览器计时只适用于不影响权益的 Practice。Daily Recall 必须使用服务器下发的 round start、截止时间、容差和签名结果，客户端不得自行决定排名、Streak 或成长权益。

下一增量：建立版本化 Recall run / round 服务端模型和数据库迁移，接入 Daily 解锁、服务器时间、幂等提交、异常恢复、Streak 与有效游玩成长步数；同时把 Classic Build 扩展为最多 6 次反馈。

#### 2026-07-17 · Increment 11：服务器 Recall run、Daily 解锁与有效游玩成长步数

已完成：

- 将规则升级为共享 `recall-v1`。Daily 和 Practice 均使用 2.6 / 2.1 / 1.7 秒、×1 / ×1.5 / ×2、总分 450 和同一套结构/区域评估；客户端不再提交响应时间、分数、倍率、国家或正确答案。
- 新增 `recall_runs` 与 `recall_rounds`。run 保存匿名会话、Daily 日期、状态、当前轮、总分、Rank、Recall Streak 与成长处理状态；round 保存版本化旗帜、6 个候选、服务器 flash 起止时点、模板、区域颜色、准确率、记忆强度、响应时间和最终分。
- Daily Recall 由当天已保存的 Daily Draw 解锁，`(session_id, date_key)` 保证同一会话每天只有一局。Practice 无需 Daily；两者均支持刷新恢复，当前设备还会恢复未提交的区域配色草稿。
- 新增 `GET /api/v1/recall/daily`、run 创建/恢复、round start/template/submit 共 6 类接口。所有写接口执行同源保护、Zod 输入校验、会话所有权、轮次顺序、候选白名单、8 色白名单和完整区域校验。
- round start 由服务器写入 900ms Eyes up、`flashStartsAt` 和 `flashEndsAt`。客户端用响应中的 `serverNow` 和 `performance.now()` 单调推进；窗口过期的恢复响应不再返回 `flashTarget`，提交前响应和 DOM 都不包含国家名。
- 服务端以 `submitted_at - flash_ends_at` 计算响应时间，应用记忆衰减和倍率。重复提交返回原结果，不能覆盖；未到闪现结束、乱序、非法模板、缺区或额外区域均拒绝。
- 第三轮完成后服务器写入总分、Recall Rank、完成时间和独立 Daily Recall Streak。恢复同一 run 可得到相同逐轮分数、国家、时间和总结，不依赖客户端内存。
- 新增 `play_progress`、`growth_step_events` 与安全定义的原子 `award_growth_steps`。首次有效 Daily Recall 增加 2 步，Practice 增加 1 步且每天最多 6 步；同一 run 来源键最多处理一次。
- 任一轮少于 750ms 或超过 5 分钟时成绩照常保存，但成长原因分别为 `response_too_fast` / `response_timed_out`。总结明确显示是否计数、增加步数、下一次未来权益概率和距 12 步保底距离。
- Recall 入口现在同时展示 Daily 与 Practice：Daily 显示 Draw 解锁状态和 +2，Practice 显示 +1 与当日上限；结果页显示 Server points、Response、Streak 和成长判定。Alert、Badge、Status、Button、Progress、Steps 与 Stats 均遵循 daisyUI 语义。
- Privacy 与后端文档已披露 Recall 旗帜、模板、区域颜色、服务器时点、响应时间、Streak 和成长事件的存储与删除；删除匿名会话会级联删除 Draw、Recall、成长与昵称数据。
- 分享代码和现有签名分享 API 未被修改；权益进度只来自服务端有效游玩。

验证证据：

- `npm run typecheck`、`npm run build` 与全部 60 项测试通过；生产构建列出 6 组 Recall 动态 API 路由。
- 服务测试覆盖未完成 Draw 的 Daily 锁定、精确 900ms + 2.6s 服务器窗口、提前选择拒绝、满分 450、恢复不返回过期目标、乱序、非法模板/颜色、轮次提交幂等、Daily run 幂等、Recall Streak、Daily +2、Practice +1、超快不计、每日 6 步上限和来源去重。
- HTTP 集成在真实 Next.js 生产服务器中完成 Daily Draw 后解锁 Daily Recall，按三轮真实窗口等待并提交正确结构/区域，得到 450 分、1-day Recall Streak 和 +2 步；同时验证提交前载荷不含 country、跨源拒绝、轮次幂等、恢复隐藏过期 target 及会话删除级联。
- 桌面浏览器从锁定的 Daily / 开放的 Practice 入口完成三轮服务器流程：每轮闪现和结构阶段不出现国家，结构由服务器保存，结果显示 Server points 与 Response；第三轮总结为 113 / 450，显示 `Valid play · +1 growth step`、下一次 12% 和距保底 11 步。
- 浏览器在第一轮结果刷新后恢复同一国家、分数和 `Another flag`；另一局在只填第一块区域后刷新，恢复 Server-saved structure、`Region 1 filled` 与 `Region 2 empty`，证明服务器 run 与本机草稿协同恢复。
- 390×844 下 painter、palette、提交按钮和三个总结动作均为 346px 宽；修复根壳层 375/376px 边框舍入后 `document.scrollWidth = clientWidth = 375`、`scrollX = 0`。浏览器控制台无 error / warn。
- SEO 保持不变：title、description、canonical 与唯一 H1 均为原首页值；Recall 仍是客户端模式区，不改写首屏索引结构。

保留缺口：

- 当前成长模型已持久化步数并展示下一次概率，但尚未执行 CSPRNG 幸运判定、生成最多三个 Growth Pack 候选、待领取记录或 `access_grants`。因此界面只说明“下一次权益概率”，不声称已经授予 Pack。
- 现有 Draw / Practice Draw 和单次 Classic Build 尚未写入同一成长事件账本；Daily Draw、Daily Build 的 +2 以及 Challenge / Party / Pack 的 +1 仍需按同一有效交互和每日上限规则接入。
- Recall 结果尚未进入 Stats 的独立 0–450 数据视图、Daily Recall 排行或无剧透 Recall 分享卡；现有 Draw 分享不受影响。
- Practice run 可由同一 HttpOnly 会话通过 run ID 恢复；未登录访客没有跨浏览器同步。区域草稿只保存在当前设备，服务器只保存已选择结构和最终提交颜色。
- 模板候选仍为当前 6 种全部结构，不满足“同结构家族五个相似干扰”的最终内容质量；19 模板、90 面旗帜、黄金集和 CMS 版本仍待建设。

下一增量：将 Draw / Practice Draw / Classic Build 接入统一有效游玩事件账本，补齐服务器 CSPRNG 幸运判定、12 步保底、待领取候选和 `access_grants`，再把 Classic Build 扩展为最多 6 次反馈。

#### 2026-07-17 · Increment 12：实际免费权益发放与六次 Classic Build

已完成：

- 将 `growth-v1` 升级为 `growth-v2`。Daily Draw、Daily Recall、Daily Build 首次有效完成各增加 2 步；Practice Draw、Practice Recall、Practice Build 各增加 1 步，三个 Practice 来源共享每天 6 步上限。
- Draw 只有在私密绘图时间线含真实作画事件且时长为 750ms–5min 时计数；Recall 沿用逐轮 750ms–5min；Build 以服务器 run 创建至完成的 750ms–30min 为有效窗口。不合格结果仍保存，但不会产生判定次数。
- 每次有效完成只执行一次幸运判定。`k=1..11` 使用 `8% + 4% × (k-1)`，`k>=12` 直接保底；判定成功后 `k` 重置。服务器使用 `node:crypto.randomInt(10000)`，数据库保存概率、随机结果摘要、来源和规则版本，不保存可预测种子。
- 累计 6 个总步数直接授予 `World Basics` 新手 Growth Pack，不消耗保底；每累计 5 次有效游玩固定增加 1 枚 Archive Key。所有候选 Pack 都已拥有或被其他待领取记录占用时，幸运命中自动转换为 Archive Key。
- 新增 7 个本地版本化 Growth Pack 定义，其中 1 个新手 Pack、6 个幸运池 Pack。幸运命中立即保存最多三个未拥有且未被其他 pending claim 占用的候选；用户延后选择不会重复抽取或丢失奖励。
- 新增 `growth_reward_claims` 与 `access_grants`。`POST /api/v1/growth/claims/:claimId` 只接受已保存候选，原子写入永久匿名会话 Pack 权益；重复领取同一 claim 返回同一授权。`GET /api/v1/growth` 返回进度、Archive Key、待领取候选和已授权 Pack。
- `GrowthRewardPanel` 已接入 Draw、Recall 与 Build 结果：展示本次是否计数、+1/+2、实际判定概率、未命中后继续累计、12 步保底进度、新手 Pack、Archive Key、最多三候选领取和当前授权列表。分享、邀请、观看和任何外部行为都不会改变概率。
- 新增 `classic-build-v1` 的 `build_runs` / `build_attempts`。Daily Build 同日幂等；Practice 支持客户端 run UUID 幂等，避免 React Strict Mode 或网络重试创建重复 run；刷新从 HttpOnly 会话与本机 run ID 恢复。
- Classic Build 每题最多六次。服务端从 run 解析目标并计算 `correct / misplaced / absent`；前五次 API 和 DOM 不返回正确模板、正确颜色位置或答案图，100 分可提前胜利，第六次失败后才揭晓。
- Build attempt 与 run 的 `attempts_used / status / completed_at` 由 `commit_build_attempt` 在同一数据库事务和行锁内提交；客户端 UUID 提供尝试幂等，并发冲突不能覆盖已保存反馈。
- 新迁移 `202607170006_play_rewards_build.sql` 同时增加成长判定、领取与 Build 原子函数，所有新表启用 RLS，浏览器角色无直接表权限。匿名会话删除会级联删除 Build、候选、Archive Key 和访问授权。
- Privacy 与 Terms 已披露 Build 答案、成长随机摘要、待领取候选、访问授权和删除范围；权益只来自有效游玩，分享不会换取权益。既有 Draw / Stats 分享与签名分享 API 未改动。

验证证据：

- `npm run typecheck`、`npm run build`、`git diff --check` 和全部 67 项测试通过；生产构建新增 3 组 Build 路由与 2 组 Growth 路由。
- 纯服务测试用固定安全随机输入证明：8% 首次概率、来源重复处理不再次判定、幸运命中保存三个候选、领取和重复领取幂等、6 步新手 Pack 不重置保底、5 次有效游玩增加 Archive Key、12 步 100% 保底。
- Build 服务测试证明：Daily run 幂等；前五次 `answer=null`；第六次失败揭晓；满分第一次即可胜利；attempt UUID 幂等；Practice client run UUID 幂等；完成后 +1/+2 进入同一成长账本。
- 真实 Next.js HTTP 流程依次完成 Daily Draw、Daily Recall 和 Daily Build，累计 6 个总步数并生成新手 Pack 授权；验证 Build 跨源创建拒绝、六次反馈、前五次无答案、第六次揭晓、Growth 读取、领取跨源拒绝和删除后候选/授权清空。
- 桌面浏览器提交第一次错误 Build 后只看到区域线索与 `answer still hidden`，刷新后恢复 `Attempt 2 of 6`、相同 0% 和反馈。移动端连续完成第六次后才显示 Netherlands 正确答案。
- 375px 移动端的根 `clientWidth = scrollWidth = 375`、`scrollX = 0`；成长面板与返回按钮均为 346px 宽，实际显示 `+2 growth steps`、本次 12%、下次 16% 和距保底 10 步。开发错误覆盖层检查为 false。
- SEO 保持原首页 title、description、canonical 与唯一 H1；首页结构化数据保留 WebApplication 与可访问性语义。分享组件与 `/api/v1/shares` 路由仍存在。

保留缺口：

- `access_grants` 已真实发放并可恢复，但 Pack 列表、Pack 详情和 Pack Draw/Recall/Build 尚未消费授权；当前候选领取后只能在结果面板的授权列表中确认。
- Archive Key 已真实累计但尚不能选择和开启历史 Daily，也没有消费账本、历史题结果标记或 Archive 分享卡。
- 未登录授权当前绑定 HttpOnly 匿名会话；账户/OAuth、跨设备合并、冲突预览和服务端重新验证尚未实现。
- Build 仍只有 6 个模板和 16 面旗帜；Pack Build、19 模板、约 90 面旗帜、复杂徽章、黄金集与 CMS 版本管理仍待建设。
- Bounty、Pack、Challenge、完整 Party Match 的成长来源以及运营纠错尚未接入；概率调整后台与 Changelog 页面尚未实现。

下一增量：实现 Packs 列表/详情与授权消费，把首批 Growth Pack 接到 Practice Draw / Recall / Build；随后实现 Archive Key 的历史 Daily 选择、原子消费和 Archive 结果标记，同时继续保持分享不影响权益。

#### 2026-07-17 · Increment 13：Packs 授权消费、三玩法与 Sticker Book

已完成：

- 新增版本化 `pack-content-v1`：1 个所有访客可玩的 `Flag Foundations` Open Pack，以及与现有成长授权一致的 7 个 Growth Packs。每个 Pack 具有稳定 key/slug、故事、国家列表、访问类型、排序和视觉主题。
- 新增可索引 `/packs/` 与 8 个静态生成的 `/packs/:slug/` 页面。列表支持按 Pack 名称或内含国家搜索，分为 Open Packs 与 Growth Collection；详情展示总数、下一旗、服务器访问状态、最佳分、Sticker Book 和 Trophy。
- 新增 `GET /api/v1/packs`、`GET /api/v1/packs/:slug` 与 `GET /api/v1/packs/:slug/draw`。Open Pack 直接可用；Growth Pack 的列表、详情、Draw、Recall run 和 Build run 均重新读取服务器 `access_grants`，不能通过修改前端按钮绕过。
- `GameMode`、Draw result、Recall run 和 Build run 增加 Pack 模式与 Pack 标识。Pack Draw 使用服务器选择的下一面未获 Sticker 旗帜；Pack Recall 三轮只从当前 Pack 旗池选择；Pack Build 继续使用最多六次防答案泄露反馈。
- 新迁移 `202607170007_pack_content_progress.sql` 增加 Pack 模式约束、`pack_progress`、`pack_trophies`、`pack_score_events` 和安全定义的 `record_pack_score`。每个来源只处理一次，同旗保存最高分，首次达到 85 分授予 Sticker，全部旗帜达标时只授予一次 Trophy。
- Draw、Recall、Build 都能更新同一本 Sticker Book。重复提交、刷新、网络重试和再次高分不会生成重复 Sticker/Trophy；再次游玩可以提升最高分和最新活动。
- Pack 结果页展示当前 Sticker 数、进度条、新 Sticker/Trophy 状态、下一面 Pack 旗帜和 Pack overview；Build/Recall 总结也显示服务器收藏进度。关闭玩法区后详情重新拉取，避免显示旧进度。
- 分享逻辑完整保留：Pack Draw 可复制文本、系统分享、创建 30 天签名公开链接、下载 1080×1350 PNG 和观看/导出本地 Replay；公开页、分享卡和 Replay 使用 Pack 标签及 85% Sticker 目标，不误写为 Practice。分享和邀请不改变成长概率。
- Stats 的 Packs 模式由不可用切换为可用，当前聚合 0–100 的 Pack Draw；Recall 仍保持不可用，避免把 0–450 总分混入 Draw 图表。Pack Recall/Build 的成绩通过 Sticker Book 展示，后续再增加各自独立统计视图。
- Header、Footer、sitemap 和 Growth 已授权列表增加 Packs 入口。Pack 列表/详情使用唯一 title、description、canonical 和单一 H1；首页原 SEO 标题、canonical、H1 与 JSON-LD 保持不变。
- 产品界面只陈述有效游玩、里程碑、活动、分享与邀请边界。Privacy/Terms 说明实际保存的数据、授权来源和删除范围。

验证证据：

- `npm run typecheck`、`npm test`、`npm run build` 与 `git diff --check` 通过，共 71 项测试。生产构建包含 3 组 Pack API、Packs 列表和 8 个静态详情页。
- 服务测试覆盖 Pack 目录搜索、Open/Growth 权限、6 步新手 Pack 授权消费、Pack Draw/Build 最高分和 Sticker、Pack-only Recall 三轮、全册 Trophy、来源幂等和会话删除级联。
- 真实 HTTP 流程验证：未授权 Growth Pack Draw 返回 403；获得新手 Pack 后可以读取详情和作答；Pack Draw/Build 更新收藏；Packs Stats 计入 Pack Draw；删除会话后授权、进度和 Trophy 清空。
- 桌面浏览器验证 8 张 Pack 卡、Japan 国家搜索得到 4 张匹配卡、Open Pack 详情、锁定 Growth Pack 提示、Draw 提交结果、Pack 分享中心、Build 六次入口和 Pack-only Recall 入口。
- 375px 浏览器验证列表 1 列、详情规则 1 列、Sticker 1 列、三玩法标签全部可见、Canvas 340px、工具区 338px，`scrollWidth = clientWidth = 375`。浏览器控制台无 error。
- SEO 验证：Packs 列表 title/canonical/唯一 H1 正确；首页仍为 `Vexle – Daily Flag Drawing Game, No Sign Up`、`https://vexle.net` 和 `Vexle — the daily flag drawing game.`，首页结构化数据不包含 `Offer`。

保留缺口：

- Increment 13 当时只有 Open 与 Growth 两个分区；Increment 38 已补齐 Live Events、Coming Soon 与活动倒计时，当前仍缺可折叠大目录和运营 CMS。
- Pack 内容复用当前 6 个结构模板和 16 面可表达旗帜，尚未达到 19 模板、约 90 面 Build/Recall 旗帜、复杂徽章、黄金集和内容版本后台。
- Sticker/Trophy 已有真实服务器台账，但装备、个人收藏搜索/排序、公开 Profile、World Map、Gallery 与社交表面展示仍待建设。
- Packs Stats 只聚合 Pack Draw；Pack Recall 的 0–450 趋势、Pack Build 尝试统计和跨三模式的收藏分析需要独立口径。
- 匿名会话可在同一浏览器恢复授权和收藏；账户登录、跨设备合并、冲突预览、恢复码和运营纠错审计尚未实现。

下一增量：实现 Archive Key 历史 Daily 选择、原子消费、幂等恢复、Archive 结果标记与分享；随后扩展 Pack 内容模板、账户合并、World Map 和 Gallery。

#### 2026-07-17 · Increment 14：Archive Key 历史 Daily 消费闭环

已完成：

- 新增个性化 `/archive/` 与 `/archive/:dateKey/`。Archive 首页展示 Key 余额、`n/5` 有效游玩进度、最近 30 个 UTC 历史日期、Locked / Unlocked / Completed 状态；已解锁的更早日期也会保留在列表中。
- 锁定日期不暴露国家；用户选择日期后通过原生 Dialog 确认使用 1 枚 Key。零 Key 状态只引导继续有效游玩，且分享不影响权益。
- 新增 `GET /api/v1/archive`、`POST /api/v1/archive/unlocks` 与 `GET /api/v1/archive/:dateKey`。服务器从日期确定旗帜，客户端不能提交国家或答案；当前日、未来、非法日期和未解锁直接访问都会被拒绝。
- 新迁移 `202607170008_archive_daily.sql` 增加 `archive_unlocks`、Archive result 模式与部分唯一索引；`unlock_archive_daily` 在同一事务锁定成长行、写入解锁记录并扣减 Key。
- 消费同时使用 `(session_id, request_id)` 和 `(session_id, date_key)` 唯一边界。同请求重试、双击及同日期新请求均返回原解锁且不再次扣减；同一请求换日期返回冲突；余额不足返回独立错误。
- Archive Draw 复用现有 Canvas、区域调色板、橡皮擦、Undo/Redo、服务端评分、Compare、评分解释、Replay、PNG 与签名分享。结果页带 Archive 日期和隔离说明，不显示成长奖励。
- Archive result 使用独立 `mode=archive` 与历史 `date_key`，结果提交同日期幂等。`complete_archive_unlock` 校验会话、模式、日期和结果 ID；刷新读取会修复“结果已保存但完成绑定被中断”的故障窗口。
- Stats 新增可用 Archive 筛选并在 All play 中计入历史结果。Daily Streak、Daily Ranking、Daily 百分位、Today Daily 和成长账本仍只读取对应 Daily/有效游玩来源；Archive 完成不会产出 Key 或 Growth Pack，避免奖励循环。
- 分享服务、公开分享页、本地 PNG 和 Replay 使用 Archive 标签；签名分享包含历史日期、国家与画作，不使用当天 Daily 防剧透文案。分享仍不改变 Key、概率、保底或访问授权。
- 匿名数据删除级联清除 Archive result、解锁记录、画作、Replay 时间线和 Key 余额。Archive 页面与公开分享使用 `noindex`，未加入 sitemap；首页 title、description、canonical、唯一 H1 和结构化数据未改动。
- Header/Footer 增加 Archive 入口；移动布局把日期信息和状态叠放，保留右侧 Play/Unlock 动作，540px 以下沿用可横向滚动的主导航。

验证证据：

- `npm run typecheck` 与 `npm run build` 通过；生产构建包含 3 组 Archive API、Archive 列表页和动态历史 Daily 页。
- Archive 服务测试证明：5 次有效游玩获得 Key；首次消费 1→0；重复请求和同日期新请求保持 0；请求跨日期冲突；无 Key、当前/未来/非法日期拒绝；Archive 提交与重复提交幂等；刷新恢复；删除级联。
- 隔离测试证明：Archive 结果为 100 分时 Archive Stats 为 1、Daily Stats 为 0、Daily Streak 为 0、`growthAward=null`、`dailyInsights=null`；签名公开分享标记 Archive 且不遮蔽已结束日期。
- 真实 HTTP 流程覆盖跨源解锁 403、首次解锁 201、重复解锁 200、Archive puzzle、结果提交/重复、Archive Stats、公开签名分享和删除后所有日期重新 Locked。
- 真实浏览器在 375×812 完成“4 次 Practice + 1 次 Daily → 获得 1 枚 Key → 确认消费 → 历史 Draw → Compare → Share → Stats Archive 筛选”的完整路径；Archive 列表、Dialog、321px Canvas、331px 工具区与结果页均无横向溢出，`document.scrollWidth = clientWidth = 360`，浏览器控制台无 error。
- 全量测试更新为 74 项；既有 Draw、Recall、Build、Growth、Pack、Ranking、Stats、分享和 Replay 合同保持通过。

保留缺口：

- Increment 14 当时只支持历史 Draw，并保留历史 Recall / Build、月份跳转、搜索、渐进加载和精选日期缺口。Increment 58 已关闭发现层四项缺口，Increment 59/60 已关闭 Historical Recall / Build 的本地功能缺口；真实 Supabase、容量、并发与部署仍待完成。
- Archive 完成已进入 Stats 与分享，但统一 Gallery、个人收藏筛选、World Map 历史层和公开 Profile 尚未实现。
- Key 与解锁仍绑定当前 HttpOnly 匿名会话；账户登录、恢复码、跨设备合并、冲突预览、运营纠错和审计日志尚未实现。
- 没有本地 Postgres 容器，迁移以类型、SQL 静态审查、Memory 原子模型和真实 Next.js HTTP 流程验证；部署前仍需在 Supabase staging 执行并验证函数权限、约束和并发双请求。

下一增量：扩展 Pack Build/Recall 内容模板与旗帜覆盖；随后实现匿名会话到账户的可预览合并，再把 Sticker、Trophy 和 Archive results 接到 World Map 与 Gallery。

#### 2026-07-17 · Increment 15：Pack 内容 v2、19 模板与 58 面旗帜

已完成：

- 新增共享 `flag-templates` 结构引擎，完整覆盖 19 类模板：2/3/4/5 横带、3 竖带、圆形、北欧十字、居中十字、斜十字、带边斜十字、2/3 横带加三角、旗角加横带、旗杆侧加 2/3 横带、对角分割、带边对角带、四分区和菱形加中心。模板家族统一为 Bands、Crosses、Focus、Split & combine。
- 旗帜目录从 16 面扩展到 58 面。Build 结构选择、Recall 候选、编号 SVG、Draw 正确答案、像素命中、服务端评分、Practice Hint 和测试黄金图全部读取同一模板与颜色数据源，不再各自维护几何分支。
- Build 模板选择使用 daisyUI Tabs 按结构家族筛选；All 展示全部 19 类。旧 `czechia` 模板 ID 继续映射到 `triangle-bands-2`，历史未完成 run、保存状态和评分不会因数据重构失效。
- Recall 每轮始终生成 6 个不同候选：正确结构、同家族干扰项优先、跨家族补足，最后确定性洗牌。58 面旗帜均可生成有效候选，正确答案位置不固定。
- Open Pack 从 4 面扩展为 10 面，7 个 Growth Pack 同步扩充。列表卡展示旗帜数、结构数、最多 8 个国家和剩余数量；详情展示完整国家、结构家族、Sticker Book 与当前/旧版 Trophy 状态。
- 新增 `pack-content-v2` 与迁移 `202607170009_pack_content_v2.sql`。Trophy 和 Pack score event 按内容版本保存；旧 v1 Sticker/Trophy 不删除，API 用 `legacyTrophyEarned` 保留历史成就，只有补齐扩容后的 Sticker Book 才获得当前 v2 Trophy。
- 为内容准确性增加 `complete | structural` 模型声明。当前 9 面省略固定符号或简化关键几何的旗帜显式返回 `puzzle.modelDetail=structural`；Draw / Recall / Build 共用 Alert 说明评分按页面展示结构模型进行。版本化 Daily v1 的原 16 面全部保持 `complete`，目录扩容不会改变 2026-07-16 Ireland、2026-07-17 Netherlands 等历史/当前轮换。
- Packs 页面 SEO 结构保持唯一 title、description、canonical 和 H1；首页 title、description、canonical、H1 与两段 JSON-LD 均未改变。商业化关键词扫描保持为零，分享入口、签名链接、PNG 和 Replay 继续保留且不影响权益概率。

验证证据：

- `npm run typecheck`、`npm test`、`npm run build` 与 `git diff --check` 通过；全量测试为 82 项。测试覆盖 19 模板区域可达性、58 面目录完整性、Recall 六候选、Build 满分、旧模板别名、历史 Daily 固定池、结构模型声明、Pack v2 Sticker/Trophy 兼容和全部 58 面服务端标准答案评分。
- 桌面生产布局验证 Packs 8 张卡、Open Pack 10 面旗帜/10 种结构、Build 全部 19 模板和 Crosses 4 模板筛选；结构区域、编号标记和 8 色调色板一致。
- 375×812 验证 Packs 与 Sticker Book 为单列，Build 家族 Tabs 保持一行横向滚动，Painter、Palette、区域按钮均在容器内；根文档无横向溢出。
- SEO 回归验证首页 title 为 `Vexle – Daily Flag Drawing Game, No Sign Up`、canonical 为 `https://vexle.net`，Packs 列表及 8 个详情页保留独立 SEO；Archive 仍为 `noindex` 且不进入 sitemap。

保留缺口：

- 当前总量为 58 面，距离约 90 面目标仍缺 32 面；复杂徽章、星形、鸟、文字带和不规则几何还没有通用固定符号图层。9 面 `structural` 内容必须在后续内容版本中升级为完整模型，并回归历史分数、Sticker 与 Trophy 兼容。
- 本地没有 Postgres/Supabase staging；`pack-content-v2` 迁移目前通过类型、内存数据库、SQL 静态审查和应用回归，任何部署前仍必须在 staging 验证函数签名、权限、旧 v1 数据迁移与并发 Trophy 授予。
- Pack Recall 0–450 Stats、Pack Build 尝试趋势、全局 Sticker/Trophy Collection、World Map、Gallery、账户合并和跨设备恢复尚未实现。

下一增量：先实现匿名会话到账户的可预览合并，明确 Pack 权益、Sticker、Trophy、Archive Key/结果和 Stats 的逐项冲突策略；随后把收藏数据接入 World Map 与 Gallery，并继续补齐固定符号图层和剩余旗帜。

#### 2026-07-17 · Increment 16：可选恢复档案、匿名数据预览合并与用户数据控制

已完成：

- 新增个性化 `/account/`，但账户仍不是 Play、Packs、Archive、Stats、Ranking 或分享的前置条件。匿名浏览器先展示当前 Results、Stickers、Growth steps、Archive Keys，再允许创建新恢复档案或连接已有档案。
- 当前身份层为本地恢复档案，不伪装成 OAuth。服务器生成 24 位高熵恢复码并仅在创建响应中展示一次；数据库只保存使用独立 `VEXLE_ACCOUNT_SECRET` 计算的 HMAC 和末四位提示。界面明确说明 Google/Apple 未接入，公开 Ranking Display Name 继续与恢复身份分离。
- 新增 `GET /api/v1/account/me`、`POST /api/v1/account/recovery`、`POST /api/v1/account/merge-preview`、`POST /api/v1/account/merge-anonymous`、`POST /api/v1/account/export` 与 `DELETE /api/v1/account`。所有写/导出/删除路由执行同源校验并返回 `private, no-store`。
- 合并必须经过非破坏式预览。预览 Table 分别展示 `This browser / Recovery profile / After merge` 的 Results、Stickers、Pack flags、Archive days、Growth steps 与 Growth access；同时展示冲突数量、完整规则和 10 分钟到期时间。预览本身不移动、删除或重新计算任何数据。
- `account-merge-v1` 冲突规则已实现：目标档案相同日期的 Daily/Archive Draw、Daily Recall 和 Daily Build 为权威；源端非冲突结果迁移；Pack 同旗最高分取大、Sticker 时间取早；Trophy、Archive 日期、访问授权和 pending claim 取并集；目标公开昵称优先，目标为空时才继承源端昵称。
- 重复 Daily Draw/Recall/Build 对应的成长事件从合并计数中移除，避免同一日期重复增加有效游玩。已经写入的概率、roll、候选、claim 和 access grant 保持原值，不重新抽取；成长总步数、保底余量、Practice 当日额度和 Archive Key 余数由合并事件/原余额重建。
- 确认使用不可猜测的一次性令牌；服务端只保存令牌 HMAC。令牌 10 分钟过期、原子消费，网络重试返回同一保存结果。只有提交成功后才建立 `account_sessions` 链接；原浏览器 HttpOnly cookie 不被客户端复制，而是由服务端 `resolve_account_session` 透明解析到规范 owner。
- 新迁移 `202607170010_account_merge.sql` 增加 `accounts`、`account_sessions`、`account_merge_tokens`、`account_merge_audits` 以及摘要、冲突、合并、导出、删除 RPC。新表全部启用 RLS 并撤销浏览器角色权限，只向 `service_role` 授予 RPC 执行权限；同一来源生成新预览时会清除旧未消费令牌。MemoryDatabase 实现同一语义，便于不依赖远程 Supabase 的确定性服务和 HTTP 测试。
- Account 页面支持 JSON 导出。导出包含规范 Results/Drawings、Recall、Build、Growth、Pack、Archive 与公开资料，但移除内部 `session_id`、恢复码 hash 和合并令牌。删除使用原生 Modal 并要求精确输入 `DELETE`，随后删除档案、规范数据和所有链接浏览器；普通 `/api/v1/data` 在已连接状态返回 409，避免产生“只删当前浏览器”的误导。
- Privacy、Terms、Backend、主 PRD 与 `account-center.spec.md` 已补充恢复码风险、合并审计、冲突规则、导出/删除范围和 OAuth 未配置状态。分享 API、签名公开页、本地 PNG/Replay 与 Stats 分享保持不变，分享、邀请和外部活动仍不会影响游玩概率、保底、Archive Key 或访问授权。
- `/account/` 使用 `noindex, nofollow` 且未加入 sitemap。Header/Footer 只增加 Account 入口；首页 title、description、canonical、唯一 H1、JSON-LD 与可索引正文不需要改动。

合并矩阵：

| 数据域 | 冲突键 | 合并结果 |
|---|---|---|
| Daily Draw | UTC date | 目标档案保留，源重复项移除 |
| Archive Draw | historical date | 目标档案保留，源重复项移除 |
| Daily Recall / Build | UTC date + mode | 目标档案保留，源重复项移除 |
| Practice / Pack runs | 唯一 run/result ID | 全部迁移 |
| Pack progress | pack + flag | best score 取大、Sticker 最早时间保留、最新活动按更新时间 |
| Trophy | pack + content version | 并集，最早获得时间保留 |
| Growth random event | global source key | 原记录迁移；不重新 roll |
| Pending/claimed reward | global source key | 原状态与候选保留 |
| Access grant | entitlement type + key | 并集，有效授权不被已撤销副本覆盖 |
| Archive unlock | date | 并集，目标同日记录优先 |
| Public Ranking name | normalized name | 目标优先；目标为空时继承源 |
| Stats/Streak | merged result timeline | 请求时由服务端重新派生，不相加旧摘要 |

验证证据：

- `npm run typecheck`、`npm test`、`npm run build` 与 `git diff --check` 通过；全量测试为 87 项，生产构建包含 `/account` 和 6 组账户 API 路由。
- `account-service.test.ts` 证明恢复码只由创建服务返回、预览不改动目标、目标 Daily 权威、Practice 迁移、Pack 最高分/Sticker/授权并集、重复成长事件去除、规范会话解析、令牌过期和重复确认幂等。
- 导出测试证明响应不含 recovery hash、merge token 或 session ID；删除测试证明全部链接浏览器被覆盖。`account-center.test.ts` 证明可选账户文案、匿名摘要、创建/预览入口、恢复码风险和无商业化 UI。
- 生产 HTTP 集成覆盖恢复档案创建、第二浏览器 Practice 数据、跨源预览拒绝、预览前目标不变、确认后双浏览器规范总数一致、普通匿名删除受阻、JSON 导出和全档案删除。
- 浏览器桌面与 375×812 移动回归确认：唯一 H1、Account active 状态、44px 控件、恢复码确认门槛和删除 Modal 正常；移动根 `clientWidth = scrollWidth = 360`。650px 合并 Table 被限制在 323px 的 `overflow-x:auto` 容器内，Card 保持 361px；系统深色偏好下账户范围仍使用 Vexle 浅色输入和品牌红按钮，控制台无 error。
- 本地没有 Postgres/Supabase staging；迁移目前只有类型、Memory 原子模型、SQL 静态审查和应用回归证据。任何部署前必须在 staging 执行迁移，验证 RPC 权限、行锁、两次并发确认、冲突索引和真实旧数据合并；不得把本地内存测试表述为生产数据库验证。

保留缺口：

- Google/Apple OAuth 尚未接入；当前恢复码无法由服务器找回或轮换。OAuth 上线时应绑定同一个 account ID，使用 Authorization Code + PKCE + state，并保持公开 Display Name 与身份提供商真实姓名分离。
- 当前没有 UI 用于撤销单个已链接浏览器、轮换恢复码或查看合并审计。删除会覆盖全部链接浏览器；下一版需增加设备列表、最后活动、单设备撤销、恢复码轮换和安全通知。
- 合并采用单一规范 owner session，未实现对象存储级画作复制、超大导出流式传输、后台合并任务或运营纠错。数据规模扩大前需增加分页导出、审计保留策略、速率限制和故障恢复。
- World Map、Gallery、装备 Sticker 与公开 Profile 尚未接入规范账户数据。它们必须消费同一个 canonical session，不得另建绕过合并规则的收藏副本。

下一增量：把规范账户的 Sticker、Trophy、Pack 与 Archive 完成状态接入 World Map 和私密 Gallery，并增加恢复码轮换/单设备撤销；OAuth 只在真实提供商凭据、回调域、隐私文本和 staging 安全验证齐备后接入。

#### 2026-07-17 · Increment 17：247 实体 World Map、私密 Gallery 与装备收藏

已完成：

- 新增可索引 `/map/`。地图基于 `@svg-maps/world` v2 的 256 个 SVG 位置，经版本化编辑规则排除 Bouvet、Heard/McDonald、Glorioso、Juan de Nova，并将 6 个 `um-*` 形状合并为一个美国本土外小岛实体，最终得到目标 247 实体。页面公开说明地理版本、来源与编辑边界。
- World Map 不接受客户端写进度。服务端从规范会话的 Daily / Practice / Pack Draw / Archive Draw 结果按旗帜取历史最高分，达到 85% 即永久点亮；较低的再次尝试不降低状态。Recall、Build、Party、分享、邀请和档案操作不参与点亮。
- 当前 58 面旗帜目录与 247 实体分离展示：58 个实体标记可玩，其余保持可见并明确为尚未进入 playable catalog，避免让用户误以为当前版本可以完成 247/247。目录扩充只新增可玩入口，不改写已有点亮。
- 地图实现鼠标滚轮缩放、单指拖动、双指 pinch、100–500% 边界、重置，以及 `+ / - / 0 / Arrow` 键盘操作。SVG 不是唯一内容；`Accessible list` 提供 247 项文本搜索、可玩状态、历史最高分和 Lit/Unlit 状态。
- `Share my map` 在 0 点亮时 disabled，并解释需达到 85%。非空地图通过服务器重新确认聚合数字，再在浏览器本地生成 1600×900 PNG；支持原生文件分享，降级为下载和复制文本。分享只含聚合进度，不含原图、内部 ID 或权益诱因。
- 新增 `GET /api/v1/map/me` 与 `POST /api/v1/map/share`。地图请求使用 canonical session；恢复档案合并后的 Results 并集自动形成地图并集，不另建会降低进度的第二份地图台账。
- 新增 `noindex, nofollow` 的 `/gallery/` 私密 Gallery。Daily/Archive 按权威日期保留，Practice 按旗帜保留最新一张，Pack Draw 按 `(pack, flag)` 保留最新一张；Party 排除，Recall/Build 因没有自由绘图画作不伪装成 Gallery item。
- Gallery 支持模式、国家、Pack、最低分和日期范围筛选。JSON 只返回私密图片 URL；`/api/v1/gallery/items/:resultId/drawing` 再次校验规范会话所有权并使用 `private, no-store` 返回 PNG，其他会话统一 404。
- 单张作品使用键盘可控的 HTML Dialog 查看。`Share result` 继续复用既有 30 天 HMAC 签名链接，只开放所选结果而不是 Gallery；Daily 重置前仍执行防剧透。分享逻辑完整保留且不会改变 Pack 概率、保底、Key、Sticker、Trophy 或 Map。
- 新增全局收藏响应：列出服务器 `pack_progress` 中已获得的 Sticker、当前 `pack-content-v2` Trophy 和已装备 Sticker。Sticker 支持搜索，以及按获得时间、国家、Pack 排序；装备 API 不信任客户端 ID，会重新验证 Sticker 的 `sticker_earned_at`。
- `anonymous_sessions` 增加单个装备 Sticker 字段和 `equip_pack_sticker` 安全函数。账户链接触发器在 Pack progress 合并后处理装备偏好：目标已有选择则保留，目标为空才继承来源；来源偏好清空。Account JSON 导出额外包含无内部会话键的 `{packKey, flagCode}`。
- 装备 Sticker 已接入 World Map、公开 Daily Ranking 行、签名分享文本与公开结果页；Trophy 在 Gallery 收藏架显示。公开展示仍只发生在用户主动加入 Ranking 或创建单结果/地图分享时，私密 Gallery 没有公开 Profile URL。
- 新增 `202607170011_map_gallery_collectibles.sql`、`world-map.spec.md` 与 `private-gallery.spec.md`。Header 增加 Map/Gallery；sitemap 只增加可索引 Map，Gallery 保持排除。首页 SEO title、description、canonical、唯一 H1 和 JSON-LD 未改。

验证证据：

- `npm run typecheck`、`npm test`、`npm run build` 与 `git diff --check` 通过；全量测试更新为 92 项，生产构建包含 Map/Gallery 页面、2 组 Map API、Gallery JSON/私图 API 和 Collectibles/equip API。
- 新增领域测试验证 247 总量、58 playable、84 不点亮/85 点亮、Pack Draw 可点亮、空地图不可分享、聚合分享数字、跨会话私图 404、Practice/Pack 最新作品去重、Daily/Archive 保留、服务端筛选和未获得 Sticker 拒绝。
- 合并测试证明来源已装备 Sticker 在目标为空时迁入 canonical owner，并从来源会话清空；既有账户合并、分享、Ranking、Pack、Archive、成长、评分和删除测试保持通过。
- 生产构建确认 `/map` 与 `/gallery` 为静态 SEO/隐私页面壳，个性化内容由首次客户端 Route Handler 请求建立会话并加载；这避免 Server Component 在无 Cookie 首访时写 Cookie。`/map` 保留独立可索引 metadata 和 sitemap 项，`/gallery` 为 noindex 且不进入 sitemap。
- 本地没有 Postgres/Supabase staging；`202607170011` 仍仅有类型、Memory 语义、SQL 静态审查和应用回归证据。任何部署前必须在 staging 验证 RPC 权限、账户链接触发器顺序、已有账户升级、并发装备与真实大图响应；不得声称已完成生产数据库验证。

保留缺口：

- 地图交互已支持单指拖动、双指 pinch、滚轮和键盘；当前浏览器回归覆盖桌面与 390×844 触控布局，但 iOS/Android 真机仍需验证 Safari 手势竞争、地址栏收缩和低端设备帧率。
- Map PNG 当前是品牌化聚合进度卡，不绘制完整 247 形状缩略图；后续可增加可访问名称列表或低复杂度地图轮廓，但不得把私密最高分明细写入公开卡。
- Increment 17 当时的 Gallery 仍是最新作品视图，没有隐藏/恢复单项、分页、批量导出或对象存储缩略图；后续 Increment 19/32 已分别补齐分页/私密缩略图与隐藏/恢复/选择 ZIP。作品公开仍由既有签名分享完成，不增加默认公开 visibility。
- 恢复码轮换、单设备撤销、OAuth、公开 Profile、固定符号完整层和剩余约 32 面旗帜仍是后续增量；这些缺口不改变本轮“商业化为零、分享保留、权益只由有效游玩产生”的边界。

下一增量：实现恢复码轮换、已链接设备列表与单设备撤销；随后补齐移动端双指 pinch、Gallery 游标分页/私密缩略图，并继续扩展固定符号和剩余旗帜。OAuth 仍需等待真实提供商凭据、回调域和 staging 安全验证。

#### 2026-07-17 · Increment 18：恢复码轮换与单浏览器撤销

已完成：

- `GET /api/v1/account/me` 的连接档案增加 `devices`，每项只包含独立随机撤销 ID、链接时间、最后访问时间、当前浏览器、主数据浏览器和可撤销状态。响应不输出原始 session ID、User-Agent、设备名、指纹、IP 或位置；页面明确说明没有采集这些识别信息。
- 新增 `POST /api/v1/account/recovery/rotate`。必须同源并精确提交 `ROTATE`；服务端生成新的 24 字符高熵恢复码，只返回一次完整值，数据库只保存分域 HMAC 和末四位提示。轮换同时删除该账户所有未确认合并令牌，因此旧恢复码和轮换前的 merge preview 都不能继续连接。
- 新增 `DELETE /api/v1/account/devices/:deviceId`。服务端使用当前 HttpOnly 会话重新查找账户，再在同一账户内匹配随机设备键；不能用另一个账户的键撤销。非主浏览器可逐个断开；如果撤销的是当前非主浏览器，响应后清空其 cookie，使其回到新的匿名档案，而规范结果、Sticker、Trophy、Map、Gallery、成长授权和分享保持在主数据会话。
- 主数据浏览器当前不可单独撤销，因为现有数据表以该匿名 session 作为规范外键。接口返回稳定 `PRIMARY_DEVICE_REQUIRED`，界面显示 `Required`；删除完整恢复档案仍可一次删除规范数据和所有链接。后续如需撤销主浏览器，必须先实现事务式 canonical owner 迁移，不能只删链接留下可继续读取数据的旧 cookie。
- Account Center 新增 `Recovery security` 设备卡、current/primary Badge、最后访问/链接时间、逐设备确认 Modal，以及要求精确输入 `ROTATE` 的恢复码轮换 Modal。新码继续沿用“保存后勾选确认才可关闭”的一次展示模式；桌面为四列设备行，720px 变为三列，390px 变为两列并让断开按钮占满整行，所有操作控件保持至少 44px。
- 新迁移 `202607170012_account_recovery_security.sql` 为既有与新建 `account_sessions` 补充默认 `gen_random_uuid()` 的唯一 `device_key`，并增加 `list_account_devices`、`rotate_recovery_code`、`revoke_account_device` 三个仅 `service_role` 可执行的安全函数。轮换和撤销均锁定账户行；公开角色继续无表权限。
- Privacy、Terms、Backend、主 PRD、Account 组件规范和顶部功能覆盖矩阵已同步。Google/Apple 仍明确为未配置；本轮没有增加商业化、付费、订阅、购买或通过分享获得权益的路径。既有签名结果分享、Map 分享和本地 PNG/Replay 保持不变。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过；全量测试为 94/94，生产路由包含 `/api/v1/account/recovery/rotate` 与 `/api/v1/account/devices/[deviceId]`。
- 服务测试覆盖：设备响应不含原 session ID、唯一 primary/current、主浏览器拒绝撤销、其他浏览器撤销后不再解析到规范会话、当前非主浏览器自撤销返回 `current=true`、规范数据不丢失，以及重新连接后生成新的设备键。
- HTTP 集成测试覆盖：跨源轮换 403、轮换成功、旧 merge token 400、旧恢复码 404、主设备撤销 409、当前设备撤销 200、`Max-Age=0` 清 cookie、撤销后用主浏览器继续导出并最终全档案删除。
- 连接态 Account Center 服务端渲染测试覆盖轮换入口、无指纹说明、Linked browsers、current/primary 状态、可撤销按钮和不输出设备 ID；匿名 Account 入口与原有预览优先流程保持不变。

保留缺口：

- 新迁移尚未在 Supabase staging 执行；部署前必须验证既有 `account_sessions` 回填唯一键、并发轮换/预览、并发撤销、函数权限、审计保留和真实 Cookie 清理。当前只有 Memory 语义、SQL 静态审查和应用/HTTP 回归证据。
- 当前没有设备自定义名称、位置、User-Agent 或指纹，这是隐私边界而非缺失。若未来增加用户手动命名，必须只保存用户输入并提供删除；不得静默推断设备身份。
- 主数据浏览器迁移、恢复码失败限流/告警、恢复码遗失后的人工恢复、OAuth 和公开 Profile 尚未实现。OAuth 仍需真实提供商凭据、回调域、隐私文本和 staging 安全验证。

下一增量：为私密 Gallery 增加稳定游标分页与同会话私密缩略图，避免作品量增长后一次读取全部原图；随后继续扩展固定符号图层和剩余可玩旗帜。分享继续只由用户主动创建单结果或聚合 Map 链接，不能产生成长步数或权益。

#### 2026-07-17 · Increment 19：Gallery 稳定游标与同会话私密缩略图

已完成：

- `GET /api/v1/gallery` 默认返回 12 条，允许 `limit=1..24`，并返回 `pageSize`、当前页数量、完整筛选总数、`hasMore`、`nextCursor` 与固定 `snapshotAt`。前端使用 `Load more` 追加，不再一次读取全部作品。
- 游标以 HMAC 签名并绑定规范会话和标准化筛选条件，内部保存首屏快照以及上一页末尾的 `(createdAt, id)`。顺序固定为 `created_at DESC, id DESC`；浏览期间新保存的画作只会在刷新后的新快照出现，不会让旧快照重复、跳项或漂移。篡改、跨账户或换筛选复用返回稳定 `400 INVALID_GALLERY_CURSOR`。
- 新增数据库 RPC `get_gallery_page`。Daily/Archive 日期保留与 Practice/Pack 最新作品去重、筛选、总数、游标边界和 `limit + 1` 检测均在数据库执行；列表只返回元数据，不读取 `drawing_png_base64` 原始画作列。覆盖索引按规范会话和倒序时间/ID 支撑分页。
- 新增 `/api/v1/gallery/items/:resultId/thumbnail`。端点先按当前 canonical session 执行与原图相同的所有权校验，再使用 Sharp 按需生成 480×288、quality 78 的 WebP；响应为 `private, no-store`。其他会话统一 404，列表不返回公开对象存储 URL。
- Gallery 卡片声明 480×288 固有尺寸并懒加载私密缩略图；900×540 原始 PNG 只在打开 HTML Dialog 后请求。筛选/重置会开始全新快照，加载更多保留当前筛选并去重，查询与追加不能重叠。
- 页脚显示 `Showing x of y`，使用 daisyUI `join + btn`、加载 spinner、`aria-controls`、`aria-busy` 和 polite live region；560px 以下纵向堆叠并让 Load more 占满可用宽度，触控高度至少 44px。
- 分享边界没有改变：只有用户主动点击 `Share result` 才生成既有 30 天单结果 HMAC 链接；Gallery、缩略图与原图继续默认私密。加载、筛选、查看或分享都不增加成长步数，也不改变概率、保底、Archive Key、Sticker、Trophy 或任何权益。
- 新增 `202607170013_gallery_pagination_thumbnails.sql`，同步更新 Gallery 组件规范、Backend 与主 PRD。首页 SEO title、description、canonical、唯一 H1、JSON-LD、可索引正文和 sitemap 未改；`/gallery` 继续 `noindex, nofollow` 且不进入 sitemap。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过；全量测试为 97/97，生产构建包含 Gallery JSON、私有 PNG 和新增私有 WebP 路由。
- 服务测试使用 15 个结果跨三页验证固定快照、排序、无重复、新结果隔离、刷新可见、筛选绑定和篡改拒绝；缩略图测试验证 900×540 PNG 输出 480×288 WebP、体积下降以及跨会话 404。
- HTTP 集成测试验证分页字段、缩略图路径、同会话 `image/webp` 与 `private, no-store`、非所有者 404 和非法游标 400；组件测试验证卡片不把原图放进 `src`、分页计数/控制关系和无商业化界面。
- 生产预览在桌面和 390×844 移动视口完成浏览器验收：页面级横向溢出为 0，移动主内容 `clientWidth/scrollWidth` 均为 370px，筛选输入和按钮均为 44px 高，没有越界元素或控制台 warning/error；移动导航继续使用既有横向滚动策略。
- 本地没有 Postgres/Supabase staging；`202607170013` 目前只有 SQL 静态审查、Memory 同语义实现和应用/HTTP 回归证据。部署前必须在 staging 验证 RPC 权限、真实大数据执行计划、并发插入快照、一致性、超大 PNG 内存峰值和 Sharp 运行时；不得把内存测试表述为生产数据库验证。

保留缺口：

- WebP 当前按请求生成，没有写入对象存储。数据量和访问量增长前可增加私有后台缩略图持久化，但必须先定义保留期、删除级联、授权刷新、失败恢复与缓存键；不能生成公共可枚举 URL。
- Increment 19 当时单项隐藏/恢复、批量导出和流式账户导出尚未实现；后续 Increment 32 已补齐前两项的逐项隐藏/恢复与 1–24 张选择 ZIP，流式账户导出仍是后续容量方向。所有能力必须沿用 canonical ownership，且不得把 Gallery 默认改为公开。
- 固定符号完整图层和剩余约 32 面可玩旗帜、OAuth、公开 Profile、Party 仍是后续增量；商业化保持为零，权益继续只来自有效游玩、里程碑、概率与保底。

下一增量：继续补齐固定符号图层和剩余可玩旗帜，并为 `structural` 模型逐项升级到 `complete`；随后实现 Gallery 隐藏/恢复和批量导出。任何公开或传播入口继续要求用户主动操作，且不产生成长权益。

#### 2026-07-17 · Increment 20：固定图形层与原 9 面模型完整化

已完成：

- 新增 300×180 虚拟坐标系的共享固定图形层，支持 Star、Ellipse、Rectangle、Polygon 与 Polyline，并由同一命中测试/渲染模型服务正确答案 Canvas、缩略图、SVG、Recall、Build、Practice Hint 与服务器评分。
- 原 9 面 `structural` 模型全部升级为当前玩法口径的 `complete`：United Kingdom 增加中心复合十字，Kuwait 增加梯形关键覆盖，Chile/Panama 增加星形，Papua New Guinea 增加镜像布局、鸟形和南十字星，Brazil 增加白色带和星点，Latvia/Botswana/Gambia 使用真实比例方向的非等宽色带。
- 固定图形按 `emblem | geometry` 区分职责。`practice-hint-v2` 只把 emblem 计入“有独立徽章”，但唯一颜色数会包含固定层颜色；提示仍不返回颜色、位置、形状、国家或答案图。
- Build 将固定图形作为系统提供的不可编辑层，显示 `Fixed symbol` Badge 与“只涂编号区域”说明。作答前不套用目标专属色带权重、镜像或正确模板，防止帮助层泄露答案；反馈/最终对比才使用完整目标几何。
- Recall 的可见 flash target 与提交后对比可以使用服务器返回旗码渲染固定层；隐藏恢复涂色阶段不接收目标国家，继续保持防泄露边界。
- Draw 评分升级为 `spatial-colour-v3`。固定层颜色进入 palette，目标像素进入 placement/proportion/edges，固定 motif 进入 motif；对极小符号的调色板存在阈值按实际采样格下限处理。历史 `spatial-colour-v2` 结果、分项和排名版本保持原值，不追溯重算。
- `pack-content-v2` 保持不变：旗帜清单、既有 Sticker、Trophy 和成长授权均不因评分版本升级而改写。版本化 16 面 Daily 轮换也没有变化。
- 新增 `fixed-symbol-layer.spec.md` 并同步 Backend、主 PRD、体验流和 FlagGame/Build/Packs/Result 组件规格。商业化仍为零；分享逻辑、概率、保底、Archive Key、Sticker 和 Trophy 权益规则均未变化。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过；全量测试更新为 101/101。HTTP 集成测试在允许临时本地端口的验证环境中通过。
- 全部 58 面标准答案在 `spatial-colour-v3` 下得到确定性 100 分；专项测试验证固定图形缺失会降低 motif/总分，且固定图形不会增加 Build 可编辑区域。
- 本地生产预览完成 1440px 桌面和 390×844 移动浏览器验收：Brazil 缩略图显示白色带与星点，Panama Build 自动显示两颗星和 `Fixed symbol` 说明；移动主内容 `clientWidth/scrollWidth` 均为 358px，页面根宽 375/375，仅既有主导航保持内部横向滚动，控制台没有 warning/error。
- 首页 SEO 运行时快照仍为唯一 H1、`index, follow`、canonical `https://vexle.net`、原 title/description 和 1 个 JSON-LD 块；本增量未修改首页、metadata、canonical、正文布局或 sitemap。

保留缺口：

- 当前仍为 58 面，距离约 90 面目标缺 32 面。更复杂的国徽、盾徽、文字带、曲线和多色组合需要继续扩充原语或引入经过版本管理的专用矢量资产。
- `complete` 只表示当前版本化游戏模型覆盖产品所需的主要视觉构成，不表示官方旗帜资产或纹章的像素级复刻。内容上线仍需逐面人工审核与来源记录。
- 500 张人工黄金集、生产影子评分校准、非矩形旗帜遮罩、Recall 独立排行/分享、CMS、OAuth、Party 与公开 Profile 尚未完成。

下一增量：优先扩展剩余 32 面可玩旗帜和复杂纹章资产管线，同时保持评分/内容双版本兼容；随后实现 Gallery 单项隐藏/恢复与批量导出。分享继续由用户主动触发，且不增加成长步数或权益。

#### 2026-07-18 · Increment 21：World Symbols 内容包与 70 面完整模型

已完成：

- 可玩目录从 58 面扩展到 70 面，新增 Canada、India、Argentina、Spain、Colombia、Ghana、Senegal、Cameroon、Israel、Singapore、Philippines 与 Dominican Republic。12 面均接入 Draw、Recall、Classic Build、Practice Hint、World Map、Pack 进度、Sticker 与 Trophy 流程，并保持 `modelDetail=complete`。
- 新增 Open Pack `World Symbols`，按固定顺序收录上述 12 面旗帜。Pack 使用独立的 `pack-content-v1`；既有 `Flag Foundations` 与 7 个 Growth Pack 继续使用 `pack-content-v2`，成员、顺序、访问授权、Sticker 和 Trophy 均不改写，因此不需要数据库迁移，也不会把未修改的 v2 Trophy 误判为 legacy。
- 扩展固定图形层的内容应用：Canada 枫叶、India 法轮、Argentina 太阳、Spain 简化盾徽、Ghana/Senegal/Cameroon 星形、Israel 大卫星、Singapore 新月与五星、Philippines 太阳与三星、Dominican Republic 简化中央盾徽均由共享场景模型渲染。固定层继续不可编辑，但在答案、缩略图、Build、Recall 和评分中保持一致。
- `vertical-3` 现在支持非等宽区域，Canada 的 `1:2:1` 垂直色带在 Canvas、SVG、Build 命中和评分目标中共用同一权重。结构化 SVG 的圆盘改为读取每面旗帜自己的半径与偏移，修复 Bangladesh、Palau 与 Japan 的预览几何不一致。
- 固定图形输入校验增加有限数、正尺寸、整数星角、单图形点数和总图形数上限，拒绝 NaN、Infinity 与超界场景。服务器评分缓存不可变规范旗帜的采样目标，减少重复提交时的目标重建；评分语义与 `spatial-colour-v3` 版本保持不变。
- 新增 [`FLAG-CATALOG-TARGET-V1.md`](./FLAG-CATALOG-TARGET-V1.md)，冻结 90 面目标目录：当前 70 面已实现，剩余 20 面按现有原语、复合/重复符号和专用资产三波推进。文档同时记录竞品 19 模板与当前 19 模板并非逐项等价，后续模板迁移必须显式版本化，不能原地改变 Daily v1 或既有 Pack 内容。
- 商业化继续为零。分享仍只由用户主动触发，查看、绘制、Pack 进度或分享均不能购买、兑换或直接增加权益；所有权益仍只来自有效游玩、里程碑、服务器安全概率与 12 步保底。

兼容性边界：

- Daily v1 旗池、数组顺序和历史题目解析完全不变；既有 Pack 的 key、slug、成员顺序和内容版本完全不变。
- `spatial-colour-v3`、`recall-v1`、`classic-build-v1` 与 `growth-v2` 均未升级；历史分数、等级、成长事件、授权、Sticker 和 Trophy 不追溯重算。
- 12 面新内容通过独立 Open Pack 增量发布。当前只扩展 TypeScript 内容清单和共享图形能力，没有修改数据库表、索引、RLS 或生产环境变量。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过；全量测试更新为 103/103。专项覆盖 70 面规范答案、12 面目录/Pack 顺序、Canada 非等宽垂直区域、India/Singapore 等固定 motif 缺失扣分、圆盘偏移/半径回归，以及非法固定场景拒绝。
- 桌面与 390×844 移动浏览器验收覆盖 Packs 列表、World Symbols 详情、Canada Draw/Recall/Build。页面根节点无横向溢出，Build 显示 3 个可编辑区域和 1 个固定符号，`Change Structure` 移动触控高度修正为 44px，控制台无 warning/error。
- 首页 SEO 运行时快照仍为唯一 H1、`index, follow`、canonical `https://vexle.net`、原 title/description 和 1 个 JSON-LD 块；本增量没有修改首页 metadata、可索引正文布局或 sitemap 规则。

保留缺口：

- 距离冻结的 90 面目标仍缺 20 面；其中 South Korea、Portugal、Mexico、Croatia、South Africa 与 Nepal 需要更强的路径、颜色引用、遮罩或专用版本化资产支持。
- 当前 19 个模板可支撑全部 70 面玩法，但还没有逐项覆盖竞品的垂直二分、纯色、简化 Nordic、三色带叠圆盘和对角三分语义。新增模板必须使用新版本迁移，不得改变已发布 Recall/Build 候选的历史含义。
- 固定图形仍缺语义化 scoring role、跨图形颜色引用、自适应遮罩、通用曲线路径和编译缓存的显式内容版本；`complete` 仍表示游戏所需主要构成，不代表官方纹章像素复刻。上线前仍需逐面人工来源审核。

下一增量：先实现目标目录 Wave A 的 Yemen、Bolivia、Peru、Burkina Faso、Jordan、Niger、Laos 与 Myanmar，并设计版本化模板迁移；随后再推进复杂复合符号和专用资产管线。分享继续保留，且不能产生成长步数或权益。

#### 2026-07-18 · Increment 22：Bands & Stars 内容包、78 面完整模型与模板集冻结

已完成：

- 可玩目录从 70 面扩展到 78 面，新增 Yemen、Bolivia、Peru 民用旗、Burkina Faso、Jordan、Niger、Laos 与 Myanmar。8 面均接入 Draw、Recall、Classic Build、Practice Hint、World Map、Pack 进度、Sticker 与 Trophy 流程，并显式标记为 `modelDetail=complete`。
- 新增第三个 Open Pack `Bands & Stars`，固定成员顺序为 `ye, bo, pe, bf, jo, ne, la, mm`，使用独立 `pack-content-v1`。既有 `Flag Foundations`、`World Symbols` 和 7 个 Growth Pack 的 key、slug、成员、顺序、内容版本与历史进度均不改写。
- Burkina Faso、Jordan、Niger、Laos 与 Myanmar 的星形或圆盘使用共享固定图形层；Jordan 使用七角星，Laos 使用 `[1,2,1]` 加权横带与中央白色圆盘。Yemen、Bolivia 和 Peru 使用既有结构模板，其中 Peru 采用无国徽民用版本，避免把复杂国徽错误简化为官方资产。
- 新增 `flag-template-set-v1` 常量并冻结现有 19 个模板 ID 与顺序。`recall-v1` 与 `classic-build-v1` 显式绑定该集合；未来加入新模板时必须发布新的模板集版本，不能让目录扩容静默改变旧 run 的候选结构或恢复语义。
- Packs 列表动态显示 78 面、3 个 Open Pack；World Map 的 playable 口径同步为 78。移动 Build 的关闭、区域和调色板控件统一到至少 44px 触控高度，未改变首页内容结构。
- 商业化继续为零：没有付费、购买、订阅、广告、兑换或分享换权益。分享仍由用户主动触发，且查看、绘制、分享或打开 Pack 都不能直接增加成长步数；Pack 权益继续只来自有效游玩、里程碑、服务器安全概率与 12 步保底。

兼容性边界：

- 版本化 Daily v1 的 16 面旗池、数组顺序和历史日期解析完全不变；扩展目录不会改写过去或未来的已冻结 Daily 题目。
- `spatial-colour-v3`、`recall-v1`、`classic-build-v1`、`growth-v2` 与既有 Pack 内容版本均未升级；历史分数、Grade、成长事件、访问授权、Sticker 和 Trophy 不追溯重算。
- 新内容只增加 TypeScript 目录、独立 Open Pack 和模板集版本常量，不修改数据库表、索引、RLS、生产环境变量或分享协议。标准玩法继续使用统一的 300×180 规范画布；该游戏模型不宣称是任意官方比例下的可下载旗帜资产。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 通过；全量测试保持 103/103。专项测试覆盖 78 面规范答案、8 面关键坐标、Laos `1:2:1` 色带与圆盘、第三个 Open Pack 的开放访问/固定顺序/独立版本、78 面 Pack 覆盖，以及 Recall / Build 对 `flag-template-set-v1` 的冻结绑定。
- 桌面与 390×844 移动浏览器验收覆盖 `Bands & Stars` 详情、Jordan 与 Laos Build、Packs 列表。页面根节点无横向溢出，Jordan 显示 4 个可编辑区域和 1 个固定符号，Laos 显示 3 个可编辑区域和 1 个固定符号；Build 核心控件以及 Packs 搜索框/卡片主操作均不低于 44px。
- 首页 SEO 运行时快照保持唯一 H1、`index, follow`、canonical `https://vexle.net`、原 title/description 和 1 个 JSON-LD 块；本增量没有修改首页 metadata、可索引正文布局或 sitemap 规则。

保留缺口：

- 冻结的 90 面目标仍缺 12 面。South Korea、Portugal、Mexico、Croatia、South Africa、Nepal 等剩余模型依赖复合路径、重复/变换、颜色引用、有效区域遮罩或经过审核的版本化本地矢量资产，不应继续用当前基础原语硬拼。
- 下一批扩旗前应先建立统一编译 scene、`scoringRole`、`colorRef`、自适应语义 mask、严格路径/变换校验，以及 `flagModelVersion + canonicalAssetHash` 持久化；Canvas、SVG、命中测试和评分必须消费同一版本化场景。
- 500 张人工黄金集、真实 Canvas/SVG/评分三方像素一致性、生产影子评分校准、Recall 独立排行/分享、CMS、OAuth、Party 与公开 Profile 仍未完成。

下一增量：先完成复杂旗帜所需的图形引擎基础，修正固定图形语义权重与颜色引用并加入内容版本/黄金图验证；通过后再推进 Wave B/C 的剩余 12 面。分享继续保留且只由用户主动触发，所有权益继续只来源于有效游玩与成长规则。

#### 2026-07-18 · Increment 23：统一旗帜场景、语义评分 v4 与不可变模型来源

已完成：

- 固定图形从平铺 primitive 数组升级为 `flag-scene-v1`。场景支持嵌套 `group`、有界 `repeat`、平移/旋转/缩放/原点变换，以及引用可编辑区域的 `colorRef=region-N`；Canvas、SVG、命中测试、边界计算、Build 固定层与规范 hash 消费同一编译结果。India 的 24 辐条已经迁移到 group/repeat，现有简单构造保持兼容。
- 严格场景校验覆盖非法颜色引用、非有限或不可逆矩阵、过深嵌套、过量重复、循环节点、越界点数和非法语义 ID。每个编译图元具有稳定 `scoringGroup` 及 `structural | key-emblem | decorative`；Spain / Dominican Republic 的识别性盾徽为 decorative，不会因简化纹章影响分数。
- Draw 评分升级为 `spatial-colour-v4` / `score-breakdown-v3`。core 继续评分 placement、palette、proportion、edges；semantic 层按真实图形窗口自适应采样，以颜色忠实度和确定性一对一 precision/recall 分别计算 structure 与 emblem。四套权重总和都为 100：无 semantic、仅 structure、仅 emblem、structure+emblem；结构缺失最多损失 20 分，关键徽记最多损失 11 分，decorative 完全不计分。
- 78 面当前规范答案冻结为 `flag-model-v1`，使用浏览器安全的递归 canonical JSON 和逐旗 literal SHA-256 manifest。摘要覆盖 300×180 base RLE、模板/区域/权重/镜像，以及编译后图层、矩阵、颜色来源、resolved color、scoring role/group；运行时模型与发布摘要不符时直接拒绝。
- Draw 题目、结果、Daily 洞察/排行、Recall round、Classic Build run、Archive unlock 和 Pack 计分均贯通 `flagModelVersion + canonicalAssetHash`；Pack 玩法另保存创建时的独立 `contentVersion`。来源只允许合法 pair 或完整 legacy null/null，半对、畸形或未知摘要 fail closed。活动 Recall/Build 不再用当前模型继续旧 run；Pack 版本变化返回稳定 409。
- 2026-07-19 起的 Daily 只允许完整且匹配该日期旗帜的模型来源进入百分位、公开排行和 streak；更早日期仍可兼容 null/null legacy，但不会接受 partial 或错误摘要。完成态 legacy Draw/Recall/Build 保留原始分数与反馈，比较图统一标注 `Current reference · original revision unavailable`；Replay、PNG 和本地视频不再把当前图误称为历史精确答案。
- 数据库迁移 `202607180001_flag_model_provenance.sql` 为结果、Recall、Build 和 Archive 增加 nullable 来源列与成对/格式约束，并版本化相关 Pack/Archive RPC；没有回填未知历史资产，也没有修改分享协议、成长概率、12 步保底或零商业化边界。

验证证据：

- 78 个 canonical Canvas 在 v4 下均为 100；专项测试覆盖四套权重、结构/徽记遗漏、decorative 排除、同色 flooding、位移单调性、Jordan 小星自适应覆盖和一对一匹配。
- 模型测试验证 78 个发布 SHA、canonical JSON 稳定性、未知/错误摘要拒绝；场景测试验证 group/repeat/transform/colorRef、Canvas/SVG/命中一致性和严格输入边界。
- Draw/Daily、Recall、Build 与数据库来源边界专项回归已通过；覆盖 stale/partial submit、精确 Daily cohort、每日期排行与 cutoff/streak、Pack 版本冻结、活动 legacy/未知 run 拒绝和完成态 legacy 保留。
- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 均通过；全量测试为 145/145，生产构建完成 27 个页面与路由。
- 本地浏览器完成 1440×900 桌面与 390×844 移动验收：页面根节点无横向溢出，Draw 画布、20 个画布控件、Build 结构选择、分区图与两列调色板均正常回流；移动端交互控件最低高度为 44px，控制台无 warning/error。首页 title、description、canonical、robots、唯一 H1 与 JSON-LD 运行时快照保持不变。
- 当前增量仍只在本地；Supabase migration 尚未在 staging 执行，生产发布必须在 UTC 日界线切换评分与来源门槛，不能让同一 Daily 混入 v3/v4 或不同 canonical cohort。

保留缺口：

- `flag-catalog-target-v1` 仍为 78 / 90。Wave B/C 需要贝塞尔/圆弧、复合 path、even-odd 孔洞、通用路径描边、clip/mask、Nepal `validMask`，以及有许可与来源记录的本地矢量资产管线。
- 500 张人工黄金集、真实 Canvas/SVG/评分三方像素审计、生产影子评分、内容 CMS 和历史模型仓库尚未完成；`flag-model-v1` 当前只能解析本版本 manifest，不能伪装成完整历史资产服务。
- 上线前仍需在真实 Supabase 验证新列约束、RPC 默认参数、并发 Daily/Pack/Archive 写入、账户合并保留来源和排行索引计划；未完成这些步骤不得部署本增量。

下一增量：先实现复合 path、孔洞/clip/mask 与非矩形有效区域，建立审核过的本地矢量资产清洗和版本仓库，再按 Wave B → Wave C 推进剩余 12 面。分享继续保留但不产生成长步数、解锁概率、保底进度、Archive Key、Sticker、Trophy 或 Pack 权益。

#### 2026-07-18 · Increment 24：复合路径、Curves & Constellations 与 86 面模型

已完成：

- 可玩目录从 78 面扩展到 86 面，新增 China、United States、Türkiye、Pakistan、Morocco、Algeria、South Africa 与 South Korea。8 面均进入 Draw、Recall、Classic Build、Practice Hint、World Map、Pack 进度、Sticker 与 Trophy 流程，并保持 `modelDetail=complete`。
- 新增第四个 Open Pack `Curves & Constellations`，固定成员顺序为 `cn, us, za, tr, pk, ma, dz, kr`，使用独立 `pack-content-v1`。既有 3 个 Open Pack、7 个 Growth Pack 及其 key、成员、内容版本、历史进度、Sticker 和 Trophy 均不改写。
- `flag-scene-v1` 新增结构化 path：只接受绝对 `M/L/H/V/C/Q/A/Z` 命令，支持 `nonzero | evenodd`、fill/stroke、line cap/join，以及 `clip | mask | valid-mask` stencil。Canvas、SVG、命中测试、边界、服务端评分和 canonical source 消费同一编译几何，不接受不透明的原始 SVG path 字符串。
- 权威构造复核进一步修正 Türkiye、Pakistan、Algeria、South Africa 与 South Korea：Türkiye/Pakistan/Algeria 的新月使用真正 `evenodd` 孔洞而非底色覆盖，星尖方向、半径与中心按构造数据冻结；South Africa 恢复官方 Y 汇合点和白/金/绿层叠，South Korea 恢复太极对角旋转及四卦方向、条宽与断口。坐标级测试覆盖错误区域颜色穿透、左侧白楔和旋转回退。
- 新增版本化 `validMask` 模型与点包含判定，并纳入 canonical source 和服务端 core 评分分母。旗形外样本可从分数排除；Nepal 暂未进入可玩目录，因为显示、指针命中、Fill/Shape、Replay、PNG/视频与公开分享尚未全部使用同一 mask。
- 当前 86 面发布为 `flag-model-v2` literal SHA-256 manifest。历史 `flag-model-v1` 的 78 面 manifest 与解析路径保留，历史 Draw、Recall、Build、Archive 和 Pack 来源继续按原版本恢复；未知版本或摘要仍 fail closed，不能把当前答案冒充历史资产。
- Recall / Build 仍绑定冻结的 `flag-template-set-v1` 19 个模板，模板 ID、顺序和候选语义不变。Increment 24 的单色底、同色或重复可编辑区域暂用兼容映射；这只是内容适配，不是新的模板合同，未来正规化必须发布新模板集与规则版本。
- 商业化继续为零，没有购买、订阅、广告、付费兑换或分享换权益。分享、查看、下载与邀请均不增加成长步数、概率、保底、Archive Key、Sticker、Trophy 或 Pack 权益；权益仍只来自有效游玩、里程碑、服务器概率与 12 步保底。
- 标准图热路径按 scene identity 与完整区域颜色签名复用编译结果，并以保守边界先行排除无关图元；不同 Build 调色和不同 scene 不共享错误缓存。8 面新旗标准 PNG 生成总耗时由约 70 秒降至约 4.6 秒，评分语义和 canonical 结果不变。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 均通过；全量测试为 163/163。37 项模型专项覆盖 86 面 canonical 全部 100 分、86 条 v2 manifest、78 条历史 v1 manifest、所有 path 命令、evenodd/stroke/stencil、缓存隔离、官方构造检查点与错误区域颜色孔洞；服务/HTTP 回归同时覆盖第四个 Open Pack、86 面 Pack/Recall/Build、247/86 World Map、历史来源解析及 19 模板冻结。
- 生产预览构建完成 28 个静态页面，桌面 1440px 与移动 390×844 的 `Curves & Constellations` 详情页根节点均无横向溢出、无控制台 warning/error；移动主 CTA 和进入 Draw 后的模式、颜色、Eraser、形状、Undo/Redo/Clear 与提交控件均不低于 44px。首页运行时仍为原 title/description、canonical `https://vexle.net`、`index, follow`、唯一 H1 与单个 JSON-LD，新 Pack 详情已进入 sitemap。
- 真实 Supabase staging 仍需验证来源对、Pack 内容版本、并发与历史结果恢复；Increment 24 当前仅在本地完成，未部署。

保留缺口：

- `flag-catalog-target-v1` 当前为 86 / 90。Portugal、Mexico、Croatia 需要经权威来源核验、许可记录和版本管理的本地复杂徽章资产；Nepal 需要把现有 `validMask` 贯通显示、交互、Replay 与分享。
- 500 张人工黄金集、真实 Canvas/SVG/评分三方像素审计、生产影子评分、内容 CMS、Recall 独立排行/分享、OAuth、Party 与公开 Profile 仍未完成。

下一增量：优先建立权威本地矢量资产清洗、许可与回滚发布管线，完成 `pt/mx/hr`；并让 Nepal 的 `validMask` 成为显示、绘制、交互、Replay、导出与分享的共同裁剪边界。分享保持完整，但不产生成长或任何权益。

#### 2026-07-18 · Increment 25：Heraldry & Shapes、89 面模型与非矩形全链

已完成：

- 可玩目录从 86 面扩展到 89 面，新增 Portugal、Croatia 与 Nepal；三面均进入 Draw、Recall、Classic Build、Practice Hint、World Map、Pack 进度、Sticker 与 Trophy 流程，并保持 `modelDetail=complete`。
- 新增第五个 Open Pack `open-heraldry-and-shapes` / `Heraldry & Shapes`，固定成员顺序为 `pt, hr, np`，使用独立 `pack-content-v1`。既有 4 个 Open Pack、7 个 Growth Pack 及其 key、成员、内容版本、历史进度、Sticker 和 Trophy 均不改写。
- 发布 `flag-scene-v2`，将本地 path 资产管线与可测资源上限纳入场景合同：最多 512 个展开符号、8,192 个聚合路径点、单个 compound path 2,048 段；超限、非法几何、原始 SVG 字符串或远程运行时资源继续 fail closed。
- Portugal 使用葡萄牙总统府官方 SVG `https://www.presidencia.pt/media/povd31yj/bandeiranacional.svg` 作为导入源。清洗后的结构化 path、来源/内容 SHA-256、来源 URL、许可说明与复核日期写入严格本地 manifest；运行时不加载远程或原始 SVG，官方国徽以可审核、可回滚的编译 scene 发布。
- Croatia 的主盾和五枚冠盾使用官方法律构造派生 scene，冻结盾形、冠盾顺序与位置检查点；不以未经授权的纹章图片或装饰性近似替代权威构造。
- Nepal 按 Schedule 1 构造发布。同一个版本化 `validMask` 已贯通 SVG/Canvas 显示、Canvas 指针命中、Fill/形状交互、服务端 core 评分分母、Replay、PNG/视频和公开分享；旗形外区域始终透明、不可交互且不计分。
- 当前 89 面发布为 `flag-model-v3` literal SHA-256 manifest。历史 `flag-model-v2` 的 86 面与 `flag-model-v1` 的 78 面 manifest 和解析路径保持冻结，历史 Draw、Recall、Build、Archive 与 Pack 来源继续按原版本恢复；未知版本、摘要或不完整来源对仍 fail closed。
- Mexico 未使用近似图补位。由于 SEGOB 授权程序 `SEGOB-2019-069-037-A` 尚未满足，`mx` 继续从公开目录、Open/Growth Pack、当前模型 manifest 和公开分享入口排除；只有授权、来源审核与黄金回归完成后才能发布。
- 商业化继续为零，不接入购买、订阅、广告、付费兑换或分享换权益。分享、查看、下载与邀请均不增加成长步数、概率、保底、Archive Key、Sticker、Trophy 或 Pack 权益；权益只来自有效游玩、里程碑、服务器概率与 12 步保底。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 全部通过；全量测试为 188/188，生产构建完成 29 个静态页面。专项回归覆盖 89 面 v3 canonical/literal manifest、86 面 v2 与 78 面 v1 历史解析、Portugal manifest、Croatia 构造检查点、Nepal `validMask` 全链、第五个 Open Pack、247/89 World Map 和 Mexico 授权门禁；异常或历史导入的 Mexico 结果同样无法新建/读取公开分享，也不会进入地图点亮聚合。
- 本地生产预览完成 1280×720 桌面和 390×844 移动验收：Pack 详情、Draw、Recall、Build、结果比较页与首页均无根节点横向溢出，移动 Draw 画布正确回流为 330×198，调色板按钮为 44px、绘画工具为 46px、主要提交/导航操作为 44–48px，控制台无 warning/error。Portugal、Croatia 与 Nepal 均完成 Draw → 服务端评分 → Review/Compare 全流程并正确显示固定徽记或非矩形轮廓。
- SEO 运行时快照确认首页 title、description、canonical、`index, follow`、唯一 H1 和 1 个 JSON-LD 块未改；`Heraldry & Shapes` 详情页具有独立 title、description、canonical、`index, follow` 与唯一 H1，且 `/packs/heraldry-and-shapes/` 已进入 sitemap。
- 本轮仅完成本地开发，未部署；真实 Supabase staging 的来源对、Pack 内容版本、并发、历史恢复与新场景资源边界仍需单独验证。

保留缺口：

- `flag-catalog-target-v1` 当前为 89 / 90。最后一面 Mexico 仍取决于 SEGOB 授权、权威本地资产、许可记录、manifest 与黄金回归；授权前不得出现在公开目录。
- 500 张人工黄金集、真实 Canvas/SVG/评分三方像素审计、生产影子评分、内容 CMS、Recall 独立排行/分享、OAuth、Party 与公开 Profile 仍未完成。

下一增量：若 Mexico 授权材料完备，则按与 Portugal 相同的审核、manifest、回滚和黄金回归门禁接入；否则保持 fail closed，优先推进不依赖该授权的质量与社交能力。分享保持完整，但不产生成长或任何权益。

#### 2026-07-18 · Increment 26：Recall 无剧透 Share Center

已完成：

- Recall 三轮总结新增独立 Share Center，提供 Web Share、复制结果文本、复制公开链接、下载 1080×1350 PNG、公开页预览和 Clipboard 失败时的可选中文本回退。它不复用强绑定 0–100 Draw Grade 与两张 Canvas 的旧 `ShareCenter`。
- 新增 `POST /api/v1/recall/shares`、`GET /api/v1/recall/shares/:token` 与 `/share/recall/:token`。Recall 使用独立 `v=2, k=recall` 的 30 天 HMAC token 域，只携带 run UUID 和过期时间；现有 Draw / Pack / Archive v1 token 与解析路径未改写。
- 分享服务采用纯只读 loader，不调用 `getRecallRun()`、完成态修复、Growth、Pack 计分或任何权益写服务。只有当前规范会话拥有的 `completed` run 可以创建链接；公开读取不创建会话。
- 创建和读取都会重新验证 `recall-v1`、恰好三轮完成态、三轮服务端重算积分、总分、Rank、模型版本/SHA-256 来源、当前 Pack 内容版本与每面旗帜的 publication gate。篡改、过期、删除、损坏、未知来源或受限 Mexico run 在公开端统一不可用。
- Daily UTC 重置前的服务器投影只保留轮次、倍率、积分、总分 `/450`、Recall Rank 与 Streak；国家、旗码、难度、Accuracy、结构、区域颜色、模型版本与摘要不进入 JSON、公开页或 PNG。Practice、Pack 与已重置 Daily 可以显示国家，但仍不公开用户上色、精确响应时间、成长状态、概率、保底、Archive Key、权限、内部 session 或 run ID。
- 本地 PNG 渲染器只接受创建接口返回的净化 card，不接受已经揭晓答案的 `RecallRunView`，从类型边界避免 Daily 卡片误泄露。公开页使用静态无答案 metadata、`noindex, nofollow, nocache`，不进入 sitemap。
- Recall PNG 页脚从当前产品 `SITE_URL` 派生为 `vexle.net`，不会导向竞品。公开分享页使用 `no-referrer`、静态无剧透 Open Graph/Twitter 文案，并从可选 GA 中完全排除；无效、过期和不可发布 token 返回真实 404 而不是 soft-404。
- 产品继续零商业化。创建、打开、复制、下载和系统分享前后，成长步数、概率、12 步保底、Archive Key、Pack 授权、Sticker 与 Trophy 均不改变；分享文案也不以权益制造传播压力。

验证证据：

- `npm run typecheck`、`npm run build` 与 `npm test` 全部通过；全量测试为 198/198，生产构建继续完成 29 个静态页面，并包含新的动态 Recall 分享 API 与页面。专项覆盖 owner/完成态、服务端重算、Daily UTC 前后净化、token 篡改/过期、旧 Draw token 兼容、Mexico 与过期 Pack fail closed、跨源写保护、PNG 净化类型边界、Pack Progress/Trophy/Archive unlock 零副作用，以及全部 `/share/**` 分析排除。
- 真实浏览器完成 Daily Draw → 三轮 Daily Recall → Share Center → 复制公开链接 → 公开页 → 本地 PNG。1280×720 与 390×844 下公开页和 Dialog 均无根节点横向溢出；移动公开卡为 361px、三轮行为 329px，移动 Dialog 为 361px，所有分享/关闭操作均为 46px。Rank 与 Streak 不再重叠或错列，Dialog 关闭后焦点回到 `Share Recall`，相关页面控制台均无 warning/error。
- 公开页运行时为 `noindex, nofollow, nocache`、`no-referrer`、无 canonical、静态无剧透 Open Graph/Twitter 文案且不加载分析；无效 token 返回 HTTP 404。首页 title、description、canonical `https://vexle.net`、`index, follow`、唯一 H1、单个 JSON-LD、favicon 与 sitemap 边界均保持不变。
- 本地 MemoryDB 可以验证完整安全语义，但真实 Supabase staging 的来源对、并发、查询权限与历史数据仍需独立验收；本增量不新增业务表或迁移。

保留缺口：

- Recall 独立 Today / 7 Days 排行、独立公开 opt-in 和 Stats 的 0–450 视图仍未实现；后续不能直接复用 Draw `ranking_visible` 自动公开 Recall 成绩。
- Mexico 仍等待 SEGOB 授权；授权前继续从目录、模型、Pack 和所有公开分享 fail closed。
- 500 张人工黄金集、像素一致性审计、生产影子评分、内容 CMS、OAuth、Challenge、Party、公开 Profile 与生产级社交风控仍未完成。

下一增量：在不依赖外部授权和 OAuth 的前提下，优先实现 Recall 独立统计与单独公开同意的排行；如要先做公开 Profile，必须新增独立 opt-in、公开字段白名单、Unpublish/删除语义与 Privacy 更新。分享继续完整保留且不成为权益输入。

#### 2026-07-18 · Increment 27：Recall 0–450 Stats 与独立 Daily Recall Ranking

已完成：

- `/stats/?mode=recall&recallMode=all|daily|practice|packs` 已接入独立 Recall 面板。API 以判别式响应明确 `scoreScale=0..450 points` 与 `rulesVersion=recall-v1`；原有 `All Draw`、Daily、Practice、Packs、Archive 继续保持 0–100，不把 Recall points 转成百分比，也不把 Recall run 混入 Draw Grade、Sticker 阈值或模式计数。
- Recall Stats 只聚合完成态、`recall-v1`、合法完成时间与 0–450 总分边界内的 run；Daily 使用权威 `dateKey`，Practice/Pack 使用 UTC `completedAt`。界面提供 Today、7 Days、30 Days、All Time，连续 30 日、当前 UTC 周、Best/平均分、Recall Rank 分布、Daily/Practice/Packs 摘要及独立 Daily Recall Current/Longest Streak。逐轮完整性仍由排名与分享的严格 loader 负责，Stats 不把聚合读接口伪装成新的逐轮反作弊入口。
- 新增 Recall Stats 本地分享：浏览器从净化后的聚合响应生成文案和 1080×1350 卡片，支持 Web Share、复制和下载回退。卡片不包含逐轮国家/答案、用户区域颜色、精确响应时间、内部 session/run ID、账户秘密或权益状态；生成、复制、下载和系统分享不上传图片，也不触发业务写入。
- 新增 `/rankings/recall/`、`GET /api/v1/rankings/recall?period=today|7-days` 与 `PATCH /api/v1/rankings/recall/profile`。Today 依次按总 points 降序、三轮总响应时间升序、完成时间升序和内部稳定键排序；7 Days 依次按总 points、完成天数、平均 points、最后完成时间和内部稳定键排序。公开榜最多返回 50 行，当前访客另有私密位置。
- Recall 排行对每个候选 run 执行严格完整性重验证：必须是当天创建并完成的 `daily` / `recall-v1` 三轮 run，三轮题目与难度/闪现/倍率符合日期确定性规则，模板候选、完整区域颜色、750ms–5min 响应窗口、当前模型版本/SHA-256、publication gate、每轮 memory/accuracy/base/final points、总分与 Rank 全部重算一致。损坏、过期来源、受限内容或计算不一致的 run fail closed。
- 当前访客未完成当天有效 Daily Recall 时，榜单只返回参与人数；题目、公开 Display Name、entries、成绩和私密名次全部锁定。完成后公开投影仍只包含 rank、Display Name、points/average points、completed days、Recall Rank、Streak、viewer 标记及可空且经服务器验证的已装备 Sticker，不返回逐轮答案、结构、颜色、精确响应/完成时间或内部身份字段。
- Draw 与 Recall 可以共享同一个通过规范化和大小写无关唯一检查的 Display Name，但分别使用 `ranking_visible` 和新的 `recall_ranking_visible`。Recall 默认为不公开，`visible:true` 要求有效的当天 Daily Recall 和合法名称；`visible:false` 可在任何时候执行，无需重新完成 Daily Recall，也不会退出 Draw 榜、删除私密成绩或改变 Streak。
- 数据库迁移 `202607180002_recall_stats_ranking.sql` 增加 Recall consent、共享公开昵称唯一约束、非法状态清理、完成态 Recall Stats 索引和 Daily Recall 排行窗口索引。账户状态和 JSON 导出包含 `recallRankingVisible`；全档案删除级联清除 consent、Recall run 与排名来源数据。
- `account-merge-v1` 继续以目标档案设置为优先：目标已有 Display Name 时不继承来源；目标为空时可以继承来源名称和既有 Draw 可见设置，但来源 Recall consent 永不继承，目标 Recall consent 保持原值。合并成功后来源公开名称/规范键及 Draw/Recall 可见位全部清除或重置，避免旧匿名会话继续公开。
- Stats、排行读取、聚合分享及加入/退出 Recall 榜均与 Growth/Pack/Archive/Collection 写服务隔离。它们不会增加有效游玩、成长步数、随机概率、12 步保底、Archive Key、Pack 授权、Sticker 或 Trophy；产品仍保持零商业化，公开排名不兑换权益。
- `/stats/` 与 `/rankings/recall/` 使用 `noindex, nofollow`；个性化 API 使用 `private, no-store` 和 `Vary: Cookie`。移动验收口径覆盖 1280×720 与 390×844 的 All/Daily/Practice/Packs 切换、四周期、空态、锁定态、公开设置、随时退出和分享回退；页面不得产生根节点横向溢出，主要触控目标不得低于 44px。SEO 验收必须同时确认首页 title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 保持既有基线。

验证证据：

- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 全部通过；全量测试为 222/222，生产构建完成 30 个静态页面。新增测试覆盖 Recall Stats 0–450 边界与四子模式、UTC 周期/Streak/Rank 分布、零权益副作用、Today/7 Days 排序与 Top 50、750ms–5min 完整性、完成前无剧透锁定、共享昵称唯一性、Draw/Recall 独立 consent、随时退出、账户 view/export/merge，以及对应 HTTP 缓存头、非法参数、跨源拒绝和页面 metadata。
- 1280×720 与 390×844 真实浏览器完成 Recall Stats 空态、Daily Recall 子模式 URL 切换、本地分享 Dialog、Recall Ranking 锁定态和独立隐私设置验收。两页根节点横向溢出均为 0、控制台无 warning/error；移动 Stats 主操作最低 44px，分享操作 46px，排行操作和昵称输入框均为 46px。浏览器检查发现并修正 Rank 名称/分数区间间距、跨榜入口说明选择器与 40px 操作高度、排行昵称输入框 40px 高度。
- 首页运行时仍为 `Vexle – Daily Flag Drawing Game, No Sign Up`、原 description、canonical `https://vexle.net`、`index, follow`、唯一 H1 `Vexle — the daily flag drawing game.`、单个 JSON-LD 与 `/seo/favicon.svg`；`/stats/` 和 `/rankings/recall/` 为 `noindex, nofollow`，两者均未进入 sitemap。
- 真实 Supabase staging 仍需执行 `202607180002_recall_stats_ranking.sql` 的迁移/回滚、索引与查询计划、RLS/权限、并发可见性切换、历史行清理、账户合并/导出/删除及容量验证；完成前不得把本地实现描述为已上线。

保留缺口：

- Recall Stats 尚未提供逐轮/逐旗/逐 Pack 深度分析、可配置目标、长期同比或生产预聚合缓存；Classic Build 仍没有独立 Stats，Archive 仍只支持历史 Draw。
- Recall Ranking 尚未接入公开 Profile、OAuth、昵称举报/审核、自动化风控、运营纠错和大规模缓存；Challenge、League 与 Party 仍无异步或实时社交基础设施。
- Increment 27 当时 Mexico 授权、500 张人工黄金集、Canvas/SVG/评分三方像素审计、生产影子评分、内容 CMS、Gallery 隐藏/恢复和批量导出仍未完成；Gallery 两项已由 Increment 32 在本地补齐，其他缺口仍保留。

下一增量：优先在真实 Supabase staging 完成 Increment 27 的迁移/回滚、权限、查询计划、并发、历史清理和账户合并/删除验证；通过后再从生产聚合/风控、Recall 深度分析或不依赖公开 Profile 的质量能力中排期。分享与公开排行继续由用户主动触发，并保持零权益副作用。

#### 2026-07-18 · Increment 28：私密 Recall 深度分析

已完成：

- `/stats/?mode=recall&recallMode=all|daily|practice|packs` 已在原 Recall Stats 面板内接入 `Private deep analysis`，分析范围只限当前规范会话拥有的、完成态且通过完整性重验证的 Recall 历史。它不是新的公开页面、排行榜或分享素材来源；逐轮国家、区域选择与精确响应时间始终保留在私密统计边界内。
- 概览固定提供 5 项指标：Analyzed runs、Average accuracy、Average memory、Average response 与 Shape correct。服务端同时保留平均/最佳总分及已排除 run 数用于响应校验，但不会用额外指标模糊 0–450 Recall 总分、0–100 accuracy/memory 与毫秒响应时间的量纲。
- 深度分析固定分为 4 个视图：`By round` 展示三轮尝试数、平均分、accuracy、memory、响应时间与形状正确率；`By flag` 展示国家、尝试数、平均/最佳 accuracy、memory、响应时间、形状正确率和最后出现时间；`By Pack` 按 `packKey + contentVersion` 分组，展示 run 数、平均/最佳 450 分、accuracy 与最后完成时间，并为已归档 Pack 提供稳定回退名称；`Run history` 按完成时间倒序展示模式、总分、Rank、Streak 和日期，每个 run 可展开/收起其三轮明细。
- 严格分析 loader 只接受 `recall-v1`、恰好三轮、合法完成时间、0–450 总分、合法 Rank/Streak 及与模式相符的 Daily/Practice/Pack 元数据。每轮必须满足固定轮次规则、6 个不重复且包含所选模板的候选项、完整合法调色区域、时间顺序与响应耗时一致、模型版本/SHA 可解析，并使用冻结评分函数重算 accuracy、memory、base/final points、形状正确性、总分和 Rank；任一字段缺失、旧来源不可验证、未完成、越界、时序矛盾或重算不一致都 fail closed，并计入 `excludedRuns`。只要内部数据一致，正常的快速或慢速回答仍属于用户历史，不把响应速度误用为 Growth 资格过滤器。
- 界面明确显示 `Private · no rewards`，并说明国家和精确响应时间不会进入公开排行或分享卡。读取、筛选、切换标签、展开历史与加载更多全部为只读操作，不写入 Growth、Pack、Archive、Collection、Sticker、Trophy 或任何商业化/权益状态；分享逻辑继续保留在既有主动触发的 Share Center，深度分析本身不新增分享入口，也不让公开、分享或排名兑换权益。
- 新增固定只读接口 `GET /api/v1/stats/recall/analysis?mode=all|daily|practice|packs&limit=&cursor=`。接口通过规范会话确定 owner，响应固定为 `privacy="private"`、`scoreScale=0..450 points`，使用 `Cache-Control: private, no-store` 与 `Vary: Cookie`；客户端不提交或猜测 run/session ID。
- 历史分页默认每页 8 条、最大 24 条。HMAC 签名游标包含版本、不可变 `snapshotAt`、offset、查询哈希与源数据哈希，并绑定规范会话、筛选模式和 page size；篡改 owner/filter/payload/signature、改变分页口径或快照期间源历史发生变化时都拒绝继续，保证同一快照内无重复、无跳行。底层 Supabase reader 以 `(completed_at, id)` 稳定倒序 keyset 每批读取 200 个 run，并将 round 查询按 100 个 run ID 分块，避免默认 1000 行上限；Memory 实现遵循同一过滤、排序与深拷贝语义。
- 数据库迁移 `202607180003_recall_deep_analysis.sql` 只增加完成态 Recall 的部分覆盖索引 `(session_id, completed_at desc, id desc)`，不新增表、RPC 或 RLS 例外。分析继续从规范 run/round 原始记录现算，不创建第二份可漂移事实源；账户合并、导出和删除仍沿用现有规范数据边界。
- 响应式实现为桌面 Table 与移动 List 双投影；窄屏下筛选/标签/历史操作堆叠且主要操作保持全宽，目标验收视口为 1280×720 与 390×844。SEO 边界没有扩张：功能复用既有 `noindex, nofollow` 的 `/stats/`，未新增可索引 URL、canonical 或 sitemap 条目；个性化接口继续私密且不缓存，首页 title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 文件均不在本增量修改范围内。

验证证据：

- `node --import tsx --test tests/recall-deep-analysis.test.ts tests/recall-analysis-service.test.ts tests/recall-deep-analysis-panel.test.ts` 通过 12/12。纯分析测试覆盖四种模式聚合/排序、损坏/旧版/未完成/时序异常/越界时间戳 fail closed、内部一致的快慢回答保留、历史模型与 Pack 内容版本分组，以及公开投影不泄露内部 ID/存储答案机制；服务测试覆盖 owner 隔离、筛选、同毫秒稳定快照分页、游标 owner/filter/payload/signature 篡改、来源快照变化失效和零 Growth/Pack/Archive 写入；组件测试覆盖 5 项概览、4 个标签、隐私/无奖励文案、桌面 Table/移动 List、ARIA 页签/面板、焦点保留、展开/收起与 Load more 契约。
- `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check` 全部通过；全量测试 234/234、专项 12/12，生产构建完成 30 个静态页面并包含动态 `/api/v1/stats/recall/analysis`。HTTP 集成同时覆盖成功/错误私密缓存头、owner 隔离、字段白名单、非法模式/游标与无 Cookie 新会话。
- 1280×720 与 390×844 真实浏览器覆盖空态、一局真实三轮 Practice、五项概览、四个分析页签、逐轮/逐旗数据、运行历史展开、Enter/Space/方向键/Home/End，以及桌面 Table / 移动 List 双投影。浏览器回归发现并修正 daisyUI Stats/List 默认列流导致的移动概览第 5 项压缩和历史行错位；修正后两种视口均无根节点横向溢出，分析页签为 46px、均指向同一存在的活动面板，控制台无 warning/error。重试/刷新/分页焦点契约由保持按钮可聚焦的 `aria-disabled` 加载态与组件回归单独锁定。
- 首页运行时仍为 `Vexle – Daily Flag Drawing Game, No Sign Up`、原 description、canonical `https://vexle.net`、`index, follow`、唯一 H1、单个 JSON-LD 与既有 `/seo/favicon.svg` / 192px icon；`/stats/` 继续 `noindex, nofollow`，未新增可索引 URL，sitemap 不含 Stats 或私密分析路径。

保留缺口与上线门禁：

- 真实 Supabase staging 仍需验证 PostgREST `.or(...)` keyset 条件在同毫秒记录上的语义、UUID/bigint 稳定排序、200-run/100-ID 分块边界，以及游标快照期间并发完成、合并和删除的行为；验证前不能把 Memory 数据库测试等同于生产分页可靠性。
- 必须在 staging 执行 `202607180003_recall_deep_analysis.sql` 的迁移/回滚、索引体积、`EXPLAIN` 查询计划、是否命中覆盖/部分索引、RLS/service-role 权限和大历史容量/延迟验证。迁移当前使用普通事务内 `CREATE INDEX`，在已有大表上可能持有阻断写入的锁；上线前必须测量建索引时长/锁等待并决定维护窗口或并发建索引方案。当前每次请求仍从规范 run/round 现算并生成源哈希，没有生产预聚合缓存；长历史下的读放大与 P95 延迟是明确风险。
- 本地浏览器门禁已经覆盖 All 范围的空态/真实数据、4 标签、历史展开、键盘、触控尺寸、响应式双投影和 SEO；多页连续 Load more、超长国家/Pack 名与大历史 P95 仍需在 staging 容量数据上补充。Classic Build Stats、可配置训练目标、长期同比及 Mexico 授权仍不属于本增量。

下一增量：先在真实 Supabase staging 完成迁移、keyset/index、RLS、并发、合并/删除与长历史容量门禁，并用 staging 大数据补齐连续 Load more 与长名称回归；这些证据通过后才进入发布流程。私密分析继续保持只读、无奖励、零商业化副作用，既有分享功能继续由用户主动触发。

#### 2026-07-18 · Increment 29：Classic Build Stats、私密历史与聚合分享

本地已完成：

- `/stats/?mode=build&buildMode=all|daily|practice|packs` 已成为独立 Build Stats family。`GET /api/v1/stats/me?mode=build&buildMode=...` 返回判别式 `kind="build"` 响应，不把 Build 尝试、胜率或最佳反馈分数混入 Draw 0–100、Recall 0–450、Grade、Sticker 阈值或 Streak。页面先以 Draw/Recall/Build 一级页签分量纲，再以 All/Daily/Practice/Packs 二级页签分 Build 范围；窄屏允许两级页签独立横向滚动或堆叠，所有活动页签都必须指向唯一存在的面板。
- Build 概览固定返回 completed runs、wins、win rate、average attempts、average best score、first-try wins、excluded runs 与 legacy runs。周期固定为 Today、7 Days、30 Days、All Time，并提供连续 30 个 UTC 日、当前 UTC 周和七档尝试桶（1–6 次解出与 failed）；30 日图显示 solve rate 0–100，分享卡摘要使用 30 日平均尝试数，不复用 Draw 的 85 分线或 Recall Rank。
- 服务端只接受规范 owner 的终态 Build run。每个候选都从保存的 model version/SHA、题目/模式元数据和 Pack content version 重建目标模板，重算逐次 score/feedback、最佳分数与 won/failed 终态。缺少来源证明的旧 run 单列 `legacyRuns` 并排除；损坏、越界或重算不一致的 run 单列 `excludedRuns` 并排除。内部一致的正常快答或慢答仍保留在私密统计，不把 Growth 资格规则移植成历史过滤器。
- 历史解析支持现行 v3 以及可验证的 v2/v1 冻结模型。Pack run 使用保存的 `packKey + contentVersion + position + flagCode`，不重新要求 owner 当前访问权，但必须精确命中已注册冻结 manifest；未保留 manifest 的未知/移除内容和错位记录 fail closed，不能借当前 Pack 冒充历史。
- 新增只读 `GET /api/v1/stats/build/history?mode=...&limit=1..24&cursor=...`，默认 8 条、最大 24 条。历史按 `(completed_at, id)` 稳定倒序；HMAC 游标签名绑定规范 owner、范围、page size、不可变快照与源数据哈希，owner/filter/payload/signature 被篡改、分页口径改变或快照来源变化时拒绝继续。公开给客户端的历史投影仅含国家/旗帜、模式、Pack 内容版本、状态、尝试数、分数、完成时间及反馈计数，不返回原始模板/颜色、内部 ID、模型哈希或奖励字段。
- Build 结果页提供 `View Build stats`；Build Stats Share Center 支持可用时的 System Share、Copy summary、1080×1350 PNG 下载和 Clipboard 手动回退。所有素材从净化后的聚合响应在本地生成，不创建公开 URL、不上传图片，也不暴露单局答案或私密历史。
- 账户合并、JSON 导出和全档案删除沿用规范 owner 的 Build run/attempt 边界；统计、历史、页签、分页与分享全部为纯读或本地动作，不写 Growth、Pack、Archive、Collection、Sticker、Trophy，不产生概率、保底、Archive Key 或任何商业化状态。
- 数据库迁移 `202607180004_build_stats.sql` 只增加终态 Build 的部分索引 `(session_id, completed_at desc, id desc) WHERE status IN ('won','failed') AND completed_at IS NOT NULL`，不创建第二份聚合事实源。Stats 继续从规范 run/attempt 严格重算；生产预聚合仍是待评估优化，不得先行成为可漂移真相源。
- SEO 边界没有扩张：实现复用既有 `noindex, nofollow` 的 `/stats/`，不新增可索引 URL、canonical 或 sitemap 条目；首页 title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 布局不在本增量变更范围内。

验证证据与当前状态：

- 专项命令 `node --import tsx --test tests/build-stats-analysis.test.ts tests/build-stats-dashboard.test.ts tests/build-stats-db.test.ts tests/build-stats-service.test.ts tests/build-stats-panel.test.ts tests/build-stats-share-card.test.ts tests/build-stats-share-center.test.ts` 通过 23/23；全量测试 260/260、`npm run typecheck`、`npm run build` 与 `git diff --check` 通过，全量中的 HTTP 集成 2/2。覆盖聚合/严格排除、官方 Daily 与冻结 Pack manifest、四范围与 UTC 窗口、七档尝试桶、owner 隔离、签名快照分页、账户边界、两级页签、历史投影、分享回退和零权益写入。
- 运行时 HTML 检查确认首页 title/description/canonical/robots/唯一 H1/JSON-LD/favicon 不变，`/stats` 仍 noindex 且不在 sitemap；响应式契约测试锁定 scope 单行滚动、721–900px 三列概览、桌面 Table/移动 List。实时浏览器访问本地 URL 被环境安全策略阻止且未绕过，因此像素级桌面/390px、实际根溢出与控制台验收仍待发布门禁。Increment 29 当前仅为本地实现，尚未部署到线上。

上线门禁与保留缺口：

- 在真实 Supabase staging 执行 `202607180004_build_stats.sql` 的迁移/回滚，测量普通 `CREATE INDEX` 的建索引时长、锁等待和写入影响，并据此选择维护窗口或等价的并发建索引方案；完成前不得直接在生产执行。
- 对 All/Daily/Practice/Packs 与大历史分页运行 `EXPLAIN (ANALYZE, BUFFERS)`，确认部分索引命中、RLS/service-role 权限、owner 隔离、同毫秒稳定排序、并发完成/合并/删除、签名快照失效和冻结 Pack manifest。Increment 29 的 runs/attempts 分块请求混合快照风险已由 Increment 30 的单次数据库 RPC 消除；每页为校验完整源哈希仍会全量读取/重算所选历史，必须以容量/并发样本设置响应体、内存、`statement_timeout` 与 API P95 gate，超标时再设计可重建摘要或缓存。
- 补齐 1280×720 与 390×844 的两级页签、四周期、30 日图、七桶、空态/legacy/excluded 态、多页 Load more、长国名/Pack 名、系统分享/复制/下载/Clipboard 回退，以及首页 SEO 不变回归；确认零根节点横向溢出、键盘页签语义和不小于 44px 的主要触控目标。
- 仍保留可配置训练目标、长期同比、生产预聚合/大规模缓存，以及等待 SEGOB 授权的 Mexico。OAuth、公开 Profile、Challenge、League 与 Party 仍属于独立后续阶段；Build Stats 已不再是功能缺口。

#### 2026-07-18 · Increment 30：Build Stats 单快照 RPC 与迁移原子性

本地已完成：

- 新增 `202607180005_build_stats_snapshot_rpc.sql`。`get_build_stats_snapshot_v1(session_id, snapshot_at)` 是 `STABLE SECURITY DEFINER` 函数，固定 `pg_catalog, public, pg_temp` search path，先按 owner、终态与时间上界物化 runs，再从同一 CTE 关联 attempts；一次 RPC 只能看到同一 PostgreSQL 语句快照。
- RPC 只返回显式列出的分析字段，不返回 `session_id`、Growth、权益或未来新增列；空数组仍返回版本化对象。输入拒绝 null、负数与超过 JavaScript safe integer 的时间。函数撤销 `public/anon/authenticated`，只授予 `service_role`。
- Supabase `getBuildStatsRows()` 从多次 PostgREST 分页/分块改为单次版本化 RPC。adapter 校验 `version`、回显 `snapshot_at`、对象/数组/行形状，并拒绝不属于返回 run 集合的 attempt；排序与 deep-copy 后再交给原有严格分析层。Memory DB 接口不变。
- `classic-build-v1` 重算、冻结模型/Pack manifest、legacy/excluded 计数、HMAC owner/filter/page-size/snapshot/sourceHash 游标、客户端字段白名单、账户合并/删除和零权益边界均未改变。其他 owner、其他 scope、active run 与 `snapshotAt` 后完成不误杀旧游标；scoped attempt 改变仍必须失效。
- 尚未部署的 `004/005` 移除文件内显式 `BEGIN/COMMIT`，由 Supabase CLI 原子提交 DDL 与 migration history。`004` 保留普通部分索引；CLI migration 位于事务中，不能直接使用 `CREATE INDEX CONCURRENTLY`。若 staging 写阻塞不可接受，只能使用经审核的直连 autocommit 两阶段预建并核对 catalog 定义/有效性。

验证证据与当前状态：

- Build 专项命令通过 28/28，全量测试通过 265/265（HTTP 集成 2/2），typecheck 与生产构建通过并保持 30 个静态页面。新增单 RPC、版本/快照/shape fail closed、unscoped attempt 拒绝、service-role-only SQL、无显式迁移事务边界，以及 sourceHash 相关/无关变化矩阵。Increment 30 没有修改 React、页面 metadata、路由、sitemap、分享内容或 SEO 布局。
- 真实 PostgreSQL/Supabase 尚未在本地环境提供，因此 SQL 语法重放、权限、执行计划、并发和容量不能用 mock/Memory DB 代替；本增量仅为本地实现，尚未部署。

上线门禁与保留缺口：

- 在真实 Supabase staging 通过 CLI 完整重放/回滚 `004/005`，确认迁移历史原子登记、RPC 的 anon/authenticated/service_role 权限为 false/false/true，并验证 RLS 与 API 只从 HttpOnly 会话传入规范 owner。
- 测量普通建索引锁等待；检查索引 `indisvalid/indisready/indislive`、完整定义与 predicate。对 RPC 做 `EXPLAIN (ANALYZE, BUFFERS)`，并发完成/合并/删除只能返回完整前态或后态。
- RPC 仍为每页聚合全量 source JSONB，Node 仍全量严格重算与哈希，复杂度没有从 O(total) 降低。长历史必须建立响应体大小、数据库/Node 内存、`statement_timeout`、RPC/API/页面 P95 和连续 Load more gate；生产 revision/摘要只能是可重建派生物，不能成为第二份事实源。
- Increment 29 的 1280×720 / 390×844 像素级、实际横向溢出、控制台、长文本与分享回退浏览器门禁仍未因本轮后端改动自动满足；首页 SEO 不变也仍须随发布候选复测。

下一增量：先完成 Increment 30 staging 迁移、索引/RPC、锁、查询计划、权限、并发、容量/P95、响应式与 SEO 门禁，再决定发布。Build Stats 保持私密、纯读、零商业化，分享继续只由用户主动触发且不兑换任何权益。

#### 2026-07-18 · Increment 31：私密每周活跃天数目标

本地已完成：

- `/stats/` 的 Draw、Recall、Build 三个 family 在当前 scope 下各自显示一张私密目标卡。Draw 支持 `all|daily|practice|packs|archive`；Recall 与 Build 支持 `all|daily|practice|packs`。无目标时可选择并保存 1–7 天，已设置时显示已完成/目标、进度、剩余天数、编辑与移除；达到目标后只切换完成态，不锁定编辑，也不出现领取动作。
- 规则冻结为 `weekly-active-days-v1`：窗口为 UTC 周一 00:00 至下周一 00:00；对应 family/scope 在一个 UTC 日内至少有一次通过既有 Stats 口径的合法游玩即计 1 天，同日多次仍只计 1 天。Build legacy/damaged run 继续由严格统计排除，不能推进目标。该规则不要求连续天数，也不改写 Daily/Recall Streak。
- 每个目标只保存 `family + scope + targetActiveDays + rulesVersion + timestamps` 配置。完成天数不持久化、不递增、不定时重置，而是直接从对应 Dashboard 的 `currentWeek.completedDays` 派生；周切换只改变事实窗口，用户配置跨周保留，避免第二份可漂移进度源。
- 新增私密 `GET/DELETE /api/v1/stats/goals?family=&scope=` 与 `PUT /api/v1/stats/goals`。服务端从 HttpOnly 会话解析规范 owner；PUT 的严格 JSON 只允许 family、scope 和一个整数 `targetActiveDays` 且范围为 1–7，拒绝非法 family/scope、未知字段、字符串、小数和越界值。所有成功/错误响应都保持 `Cache-Control: private, no-store` 与 `Vary: Cookie`，写/删执行 scheme + host + port 完整同源检查。
- `stats_training_goals` 使用 family/scope 唯一约束、目标/规则版本约束、RLS 与 service-role-only 数据访问。数据库只保存配置事实；Stats builder 负责把配置和当前周事实组合成 `weeklyGoal`，三种 family 的分数量尺、历史完整性和分享投影保持隔离。
- 账户中心的私密摘要和合并预览显示 Weekly goals 数量。`account-merge-v2` 以 family/scope 为冲突键：目标档案已有配置时 destination wins，来源不得覆盖；来源无冲突目标继承。预览、原子确认、幂等重试与审计采用同一 v2 规则，确认后旧 owner 不能读取目标。
- `account-export-v2` 仅输出白名单化的 family、scope、targetActiveDays、rulesVersion、createdAt 与 updatedAt；恢复档案全删除和未连接匿名数据删除级联清理配置。恢复码、内部 session/account ID、目标数据库键和合并令牌不进入导出。
- 目标属于私密偏好，不是 Profile、Ranking、Challenge、任务或商业化入口。查看、设置、编辑、删除和达成都不得增加有效游玩、Growth 步数、随机概率、12 步保底、Archive Key、Pack access、Sticker、Trophy 或任何权益，也不得进入 Draw/Recall/Build 分享文案、PNG、Replay 视频、签名链接、公开页或排行榜。

验收标准：

- 功能：三 family 与全部合法 scope 均能独立经历无目标、保存、刷新恢复、编辑、移除、0 天、进行中、恰好达成和超过目标；切换范围不串配置，周切换保留 target，进度始终与相同响应的 `currentWeek.completedDays` 一致。
- API：owner 隔离、非法查询/JSON/额外字段/整数边界、过期写入、重复删除、完整同源、成功与错误私密头全部 fail closed；客户端不能提交或推断 owner ID。目标 GET/PUT/DELETE 不写游玩或权益表。
- 账户：无冲突继承、冲突 destination wins、预览与确认一致、重复确认幂等、旧规则令牌边界、跨浏览器规范 owner、v2 导出字段白名单、匿名删除与全档案删除都必须有回归覆盖。
- 体验：选择器有明确 label，保存/编辑/删除具备忙碌、成功、错误与重试状态；键盘和屏幕阅读器可完成全流程，移动主要操作不低于 44px，删除目标不得误导为删除统计或游玩历史。
- SEO/分享：本增量不得修改首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 或内容布局；`/stats/` 保持 `noindex, nofollow` 且不进入 sitemap。现有分享回归必须断言目标、target、weekly/active-day 完成状态不进入资产。

上线门禁与当前缺口：

- Increment 31 当前仅为本地实现，尚未部署。必须在真实 Supabase staging 通过 CLI 重放与回滚 `202607180006_stats_training_goals.sql`，确认 migration history 原子登记、表约束、RLS、anon/authenticated/service_role 权限、旧 RPC 名兼容包装、新 v2 RPC 与审计版本，不得用 Memory DB 或静态 SQL 正则代替数据库证据。
- staging 必须按真实发布顺序联合验证尚未部署的 `202607180004_build_stats.sql`、`202607180005_build_stats_snapshot_rpc.sql` 与 `202607180006_stats_training_goals.sql`：测量索引写锁，检查 catalog/函数权限与查询计划，并覆盖并发设置/删除目标、完成游玩、账户合并、设备撤销、导出、匿名删除和全档案删除。合并锁序不得死锁，结果只能是完整前态或后态。
- 1280×720 与 390×844 真实浏览器必须覆盖三 family、全部 scope、无目标/刷新/编辑/删除/达成、慢网/错误重试、键盘/读屏/焦点、长文本与触控；页面根节点横向溢出为 0、控制台无 warning/error。受环境策略阻止的本地浏览器证据不能写成已完成，发布候选必须补测。
- 发布前还必须通过周目标专项/API/账户/分享回归、全量测试、typecheck、生产 build、diff 与首页运行时 SEO 快照。任何一项未通过都保持本地未部署状态，不得直接执行生产 migration。
- 可配置训练目标已不再是当前功能缺口。剩余长期方向为长期同比、生产预聚合/大规模缓存、真实流量风控与 Mexico 授权；OAuth、公开 Profile、Challenge、League 与 Party 仍属于独立后续阶段，且不得改变周目标的私密、零权益、零分享副作用契约。

下一阶段：先完成 `004/005/006` staging、账户 v2、并发、全量回归、1280×720/390×844 浏览器与 SEO 门禁，再决定发布。验证通过后再评估长期同比与可重建预聚合；分享继续由用户主动触发，周目标继续只回答个人节奏，不兑换任何权益。

#### 2026-07-18 · Increment 32：私密 Gallery 隐藏/恢复与选择 ZIP

本地已接入：

- `/gallery/` 增加 `Visible` 与 `Hidden` 两个私密页签、各自数量、视图空态和筛选后的稳定列表。卡片与原图 Dialog 都可逐项 Hide/Restore；操作成功后丢弃旧选择与 Dialog 状态，从新的 Gallery revision 刷新。
- 可见性规则冻结为“先选最新版，再过滤”。Daily/Archive 按权威日期、Practice 按 flag、Pack 按 `(pack, flag)` 先选最新结果；隐藏最新版不会暴露旧画作。新的合法结果默认 visible，并取代同槽位的旧 hidden 版本。
- `GET /api/v1/gallery` 增加 `visibility=visible|hidden`，省略时保持 visible。cursor 升级为 v2，HMAC 绑定 canonical owner、visibility、标准化筛选、page size、`snapshotAt`、稳定 `(createdAt,id)` 边界和 owner 的单调 revision；结果新增/删除/迁移或 Hide/Restore 后，旧 cursor 返回 `409 STALE_GALLERY_CURSOR`。
- 新增严格同源 `PATCH /api/v1/gallery/items/:resultId`，body 只允许 `{hidden:boolean}`。操作幂等；非法、其他 owner 或不存在结果统一 `404 GALLERY_ITEM_NOT_FOUND`，不泄露归属。旧 `get_gallery_page` 数据库签名保留为 visible-only 包装，避免滚动发布中的旧实例看到隐藏项。
- Gallery 卡片增加具名复选框、选择已加载项、清空选择与 `Export selected`。一次选择 1–24 张；切换 visibility 或重新筛选时清空选择，避免把不可见旧状态带入新视图。
- 新增严格同源 `POST /api/v1/gallery/export`。服务器按请求顺序创建一次性 Store ZIP32，先写 `manifest.json`，再写安全 ASCII 文件名的原始 PNG；ZIP 不持久化、不上传对象存储、不生成公开 URL。manifest 使用 `gallery-export-v1`，只包含文件名、国家/旗码、模式、分数/等级、日期、可空 Pack 标题、创建时间和 hidden 布尔值，不含 session/account/result 等内部 ID。
- 导出采用全有或全无：1–24 个 ID 必须互不重复、为正 safe integer 且全部属于当前 canonical owner。Supabase RPC 在 `drawing_png_base64` 返回 Node 前完成完整数量、每张解码 PNG ≤3 MiB、选择 PNG 总量门槛校验；应用再把 manifest 计入 48 MiB 未压缩总量。未知、跨 owner、缺失或超限选择不会返回部分 ZIP。
- `202607180007_gallery_visibility_export.sql` 为 `results` 增加可空 `gallery_hidden_at`，为 canonical session 增加单调 `gallery_revision` 与结果/可见性变更 trigger，并提供 v2 page、visibility mutation 和 bounded export RPC。业务 RPC 固定 `search_path`、撤销 public/anon/authenticated，只授权 `service_role`；内部 legacy/owner-lock helper 不对 service role 暴露。
- `gallery_hidden_at` 是结果行的展示状态，因此随既有规范 owner 合并迁移，并进入 `account-export-v2` 的底层结果；匿名删除和全档案删除随结果级联清除。合并/删除会推进或使 revision/owner 失效，旧 owner 与旧 cursor 不能继续读取。Hide/Restore 不改变 result 本体，所以 Stats、Map、Ranking、Daily/Streak 和已有分享保持原语义。
- 既有 `Share result` 完整保留，仍由用户主动创建单结果 30 天签名链接并遵守 Daily 防剧透。隐藏既不会自动公开，也不会撤销已经创建的分享；ZIP 是私密下载，不是批量分享。
- 产品继续零商业化。浏览、筛选、隐藏、恢复、选择、ZIP 下载和单结果分享均不计有效游玩，不增加或降低 Growth 步数、幸运概率、12 步保底、Archive Key、Pack access、Sticker、Trophy、排行资格或任何其他权益。

本地验证已通过 Gallery/账户/SQL/ZIP/响应式专项 41/41、全量 297/297、构建产物 HTTP 集成 2/2、`npm run typecheck`、生产 `npm run build` 与 `git diff --check`；生产构建保持 30 个静态页面。最终构建 HTML 保持首页 title、description、canonical、robots、唯一 H1、单个 JSON-LD 与 favicon，`/gallery/` 保持唯一 H1、`noindex, nofollow` 且不进入 sitemap。源码断点和 SSR 合同测试不等同于以下真实浏览器证据。

验收标准：

- 数据语义：latest-before-visibility、隐藏最新版无旧图回退、新结果默认可见、Hidden restore、visible-only legacy wrapper、result/visibility/merge/delete 的 revision 失效矩阵全部有回归。
- API/权限：非法 visibility/body/ID/count/duplicate、跨源、跨 owner、成功与错误私密头、旧 cursor 409、RPC `service_role`-only、RLS 和无部分 ZIP 全部 fail closed。
- ZIP：1 项和 24 项边界、请求顺序、CRC/ZIP32 结构、安全文件名、manifest 白名单/hidden 状态、3 MiB 单项、48 MiB 总量，以及下载失败清理均需验证。
- 生命周期/权益：账户合并后目标 owner 读取同一 hidden 状态，导出包含状态，匿名/全档案删除清除；所有 Gallery 操作前后 Stats/Map/Ranking、Growth、概率、保底、Key 与收藏账本完全一致。
- 体验：1280×720 与 390×844 覆盖 Visible/Hidden、筛选、分页、Hide/Restore、旧 cursor 刷新、1/24 项选择、ZIP 成功/失败、Dialog、键盘/读屏/焦点、长文案和慢网；主要触控目标 ≥44px、根节点横向溢出为 0、控制台无 warning/error。
- SEO：本增量不得改变首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 或内容布局；`/gallery/` 继续 `noindex, nofollow` 且不进入 sitemap。

上线门禁与当前缺口：

- Increment 32 仅为本地工作区实现，尚未部署。必须在真实 Supabase staging 正向重放和回滚 `202607180007_gallery_visibility_export.sql`，检查列/约束/trigger、函数签名、权限 catalog、RLS、旧/新 RPC 滚动兼容、revision 单调性、owner 锁、字节校验和并发插入/隐藏/恢复/合并/删除；Memory DB、静态 SQL 断言和 Node ZIP 单测不能替代真实数据库证据。
- staging 必须按发布顺序联合验证尚未部署的 `004/005/006/007`，确认 migration history、回滚、函数重命名、账户 v2、写锁/查询计划、权限与并发不会互相破坏。生产执行前必须建立 Gallery 24×3 MiB 上界下的数据库 decode、RPC payload、Node RSS、ZIP 生成时间、网络传输、`statement_timeout` 与 API P95 gate；48 MiB 二进制的 base64 理论字符量约 64 MiB，且尚未包含 JSON/对象副本、manifest、ZIP 输出和 HTTP 缓冲，不能用未压缩门槛代替真实峰值测量。
- 真实浏览器门禁尚未完成；源代码响应式规则或 SSR 字符串测试不能替代 1280×720、390×844 的像素、实际 `scrollWidth`、下载、焦点与控制台证据。首页 SEO 也必须在最终生产 build/preview 快照复测。
- 当前剩余 Gallery 方向仅包括私有对象存储后台缩略图持久化、公开 Profile/公开 Gallery、批量隐藏/删除和持久异步导出；这些不是 Increment 32 范围，未来必须先定义保留期、删除级联、授权刷新、撤销与滥用边界。

下一阶段：先完成 `004`–`007` 的 staging、账户生命周期、权限、并发、ZIP 容量、全量回归、1280×720/390×844 浏览器与 SEO 门禁，再决定发布。分享继续由用户主动触发，Gallery 私密整理/导出继续保持零商业化和零权益概率副作用。

#### 2026-07-18 · Increment 33：Daily Draw → Daily Recall 状态交接

本地已接入：

- 完成的私密 Daily Draw 结果新增状态感知动作：当天没有 Recall run 时显示 `Continue to Daily Recall`，存在 active run 时显示 `Resume Daily Recall`；Daily 未完成或 Recall 已完成时不显示。Practice、Pack、Archive、Gallery、Stats、Ranking 和公开 Draw/Recall share 均不接收该投影。
- 投影固定为 `locked | available | active | completed`，由服务器使用当前规范 owner、服务器 UTC `dateKey`、当天 Daily Draw result 与当天 Daily Recall run 纯读取。新提交和刷新恢复读取同一规则；昨日 run、客户端时钟以及 localStorage 中过期或其他 owner 的 run ID 都不能覆盖服务器状态。
- Continue/Resume 只把既有首页切换到 Recall surface，并将焦点交给可编程聚焦的 Recall 入口。`available` 不创建 run、不自动点击 `Start Daily Recall`、不预开第一轮 900ms Eyes up 或 timed flash；用户仍须明确开始。`active` 只走既有 canonical-owner 恢复流程。
- 返回 Draw 后保存的结果继续存在；Recall surface 返回当前服务器状态时同步更新 handoff，使完成的 run 不会在结果页残留 Resume 动作。
- handoff 是现有 Draw/Recall 事实的派生视图，不新增数据库表、migration、账户合并规则、导出字段或删除规则。合并、删除或新的 UTC 日会在下一次服务器读取自然反映。
- 所有 handoff 读取、按钮点击、页签切换与返回 Draw 都是纯读或本地导航，不修复/创建 run，不写 Growth、幸运概率、12 步保底、Archive Key、claims、Pack access、Sticker、Trophy、ranking consent、share 或 collection。只有实际完成且通过现有完整性校验的 Daily Recall run 才沿用 `growth-v2`。
- handoff 状态不进入 URL、metadata、analytics、Replay、Gallery ZIP、Stats 卡、Ranking 行或公开分享。承载私密 handoff/Recall 状态的成功与代表性错误响应必须统一 `Cache-Control: private, no-store` 与 `Vary: Cookie`。

验收标准：

- fresh Daily completion → Continue；同 owner/day active run → Resume；completed run → 无 handoff；Daily 未完成、Practice、Pack、Archive 与公开 share → 无 handoff。
- 新提交与刷新恢复对同一 owner/day 返回相同投影；UTC rollover 忽略前一日 run；外来 localStorage run 不能授权恢复或改变投影。
- available 点击后焦点进入 Recall surface，但 `Start Daily Recall` 保持未激活；active 由服务器恢复；返回 Draw 保留结果；Recall 完成后旧 Resume 消失。
- handoff 读取/点击前后 Growth steps、概率、guarantee distance、Archive Keys、claims、grants、Pack progress、Sticker、Trophy、ranking consent 与 share 数量完全一致。
- 1280×720 与 390×844 覆盖动作出现/消失、焦点、键盘/读屏、返回 Draw、慢网/错误、至少 44px 触控、动作区纵向换行、根节点零横向溢出和控制台零 warning/error。
- 本增量不得新增可索引 URL、canonical 或 sitemap 条目，也不得改变首页 title、description、robots、唯一 H1、JSON-LD、favicon 和 SEO 内容布局。

上线门禁与当前缺口：

- Increment 33 仅为本地工作区实现，尚未部署；当前不包含真实 Supabase staging 或生产部署证据，不能因本地门禁通过而宣称已发布。
- 本地专项 5/5、全量 303/303、`npm run typecheck`、生产 `npm run build`、`git diff --check`、移动静态合同和最终 SEO 基线比对均已通过，构建保持 30 个静态页面；私密成功与代表性错误响应已验证 `private, no-store` / `Vary: Cookie`。
- 1280×720 与 390×844 真实浏览器已完成 fresh Continue、active Resume、completed 隐藏、焦点交接、无自动 Start、返回 Draw、44px 触控和零横向溢出验证，控制台零 warning/error；首页 SEO 内容布局与上一版预览深度相等。
- 既有未发布的 `004`–`007` staging、权限、并发、账户生命周期与 Gallery ZIP 容量门禁仍然有效。Increment 33 不新增 migration，也不能绕过这些发布阻断项。

下一阶段：在真实 Supabase staging 重放并验收 `004`–`007`，完成账户/权限、并发与 Gallery ZIP 容量门禁后再决定发布。handoff 继续保持私密、纯读、零权益和无自动开始；Challenge 进入 Increment 34 独立增量，Party、Events 与 Bounties 仍属于后续阶段。

#### 2026-07-18 · Increment 34：私密异步同旗 Draw Challenge

本地实现范围：

- 已完成的私密 Daily/Practice ResultPanel 在 Share Center 后接入 `Challenge a friend`。原生 daisyUI Modal 只有明确 `Create private invite` 才执行写入；UUID `requestId` 重试恢复同一七天链接，并提供 system share、copy、manual-copy 与 status 入口。
- `draw-challenge-v1` 冻结 source flag、model version、canonical SHA、scoring algorithm 与 Grade version。capability 至少 256 bit 服务端派生熵，URL 不含 owner/result/flag/score/date/nickname，数据库只存分域 digest。
- 接受后的 Canvas 解析创建时冻结的精确 model/hash，缺失或不匹配即 fail closed；Compare 的 correct reference 由服务器按同一修订栅格化并仅以 PNG data URL 返回参与者，不输出内部 hash。七天 TTL 只使未完成 `open/accepted` 过期；已完成比较不因 TTL 消失，但恢复仍受冻结修订可解析性与当前 publication/compliance gate 约束。
- Invite GET 不占座；第一位非 creator canonical owner 明确 accept 后获得唯一席位。同一 opponent 重试恢复，creator/canonical-self 拒绝，第三位 token holder 得到 claimed/closed 投影。
- 当前 UTC Daily 在接受前隐藏 country、flag/model、creator result 和 reference。已有匹配 Daily 只在用户明确操作后绑定；未完成时复用唯一 Daily attempt。若 reset 先发生，Canvas 保留并要求明确 `Submit as challenge only`。
- Practice、post-reset Daily 或无 historical Daily 的对手进入冻结独立 Draw。独立结果保存为 `mode="challenge"`；PNG/timeline/model/hash 服务端验证与评分后，result、entry、completion 原子提交，UUID `submissionRequestId` 重试保持第一次结果 immutable。
- create/result 配额在数据库事务内通过规范 session 锁原子执行，SQL 使用 session UUID 排序 → Challenge → entry/result 的统一锁序；Memory mutation 串行化，服务层按 owner/request single-flight，死锁/序列化失败只做有界重试。请求体受覆盖 chunked request 的流式硬上限保护，create/entries 的无 cookie 非法写入不会创建会话。
- 完成比较只向 creator/opponent 返回两幅 drawing、整数 score、Grade、win/loss/tie、correct reference 与安全时间；不返回 owner/session/result ID、token digest、timeline、internal hash 或对方 Growth。分数相同即平局，不使用时间/Grade 破平。
- `mode="challenge"` 从 Draw Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 与 generic result share 明确排除。Challenge JSON API 的所有 success/error 使用 private/no-store + `Vary: Cookie` + no-referrer；document 只输出 cookie-invariant loading shell，使用 private/no-store + Next 16 RSC `Vary`（无 `Cookie`）+ no-referrer/noindex，无 canonical/sitemap/analytics。所有 viewer data 只由客户端 API 获取。
- 创建、打开、接受、绑定、等待、比较、复制、system share、取消和过期全部为零权益动作。只有真正独立且同时通过客户端时间线与服务器 accept→result 至少 750ms 校验的完成 entry，可在 Practice/Pack/Challenge/Party 共享日上限内，以 immutable entry key 请求至多 1 步 Growth；saved Daily bind 不重复奖励。
- Account merge 迁移关系，canonical self-merge 置为 `void_self_merge` 并排除 Challenge Growth；export 不含 token/digest，owner/source 删除使 Challenge/comparison 失效且不删除另一方无关普通结果。

明确非目标：

- 本增量不包含 Recall/Build/Pack/Archive Challenge、Party、League、friend graph、rematch、notifications、nickname/free-text moderation、public match discovery/recap 或对手作品公开页。
- Events、Bounties、CMS、Mexico publication 与生产部署不在本增量；邀请/分享不能兑换奖励或提高概率。

最终验证与发布门禁：

- Increment 34 当前状态为“本地验收通过，尚未部署”。Challenge/HTTP 专项 27/27、全量 328/328、typecheck、production build 与 diff 通过；1280×720/390×844 Chromium 已完成 Practice 创建、接受、真实指针作答、双方 compare 与第三方关闭态。三图 5:3、控件 ≥44px、零横向溢出、零 console/page error/analytics request；无 cookie 预览/第三方/非法 entry 不建会话；首页 SEO 快照前后相同。真实 Supabase/PostgreSQL 迁移与分布式并发尚未执行，因此该本地结论不等于可发布或已上线。
- 真实 Supabase staging 必须按顺序联合重放/回滚 `202607180004`–`202607180008_draw_challenges.sql`，核验 migration history、RLS、service-role-only RPC、digest-at-rest、accept/submit race、result+entry atomicity、Growth idempotency、self-merge void、account export/delete、旧实例滚动兼容及既有 Gallery ZIP 容量门禁。
- 真实浏览器必须覆盖 Daily/Practice create/retry/copy、active Daily no-spoiler、accept、saved Daily bind、reset challenge-only、independent draw/submit、wait/completed/claimed/expired/error、participant compare、third-party closed、keyboard/reader、≥44px controls、390px single column、zero document overflow 与 zero console warning/error。
- HTTP/SEO 门禁必须证明：所有 Challenge JSON API success/error 为 private/no-store + `Vary: Cookie` + no-referrer；同一 token 的无 cookie、creator、opponent、outsider document body 是同一无 viewer data 的 loading shell，HTML 为 private/no-store + Next 16 RSC `Vary`（不含 `Cookie`）+ no-referrer/noindex/no canonical，viewer DOM 只在 hydration 后的 API 请求生成。首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与内容布局不变，Challenge 继续无 sitemap/analytics。上述门禁和既有 `004`–`007` 阻断项全部通过前不得上线。

#### 2026-07-18 · Increment 35：Replay → Private Challenge Handoff

本地实现范围：

- 私密、完成、未隐藏且有持久 result ID 的 Daily/Practice Replay 在播放前、播放完成 end card 和无时间线静态 fallback 均提供 `Challenge a friend with this flag`；Pack、Archive、Challenge-mode、隐藏结果与公开投影不接入。
- `ResultPanel` 只挂载一个 `ChallengeCenter`，通过最小 `ChallengeCenterHandle.open()` 同时服务结果页和 Replay。Replay 先关闭自己的 dialog，再于下一 animation frame 调用 handoff；任意时刻只有一个 open dialog，关闭 Challenge 后焦点回到规范结果 CTA。
- 打开 Replay、播放、seek、导出、打开/取消 Challenge 创建器均不写 Challenge。只有用户明确点击既有 `Create private invite` 才 POST；两个入口共享同一 requestId、失败重试、ready invite 和 URL。
- `replay-video-v1` 格式、codec 与 filename 不升级，仅按 mode 决定 outro：Daily/Practice 为 `Challenge a friend / WITH THIS FLAG AT VEXLE.NET`，Pack/Archive 继续 `Draw the next one`。测试以 sentinel token、私密 URL、result/user ID 锁定无私密标识进入画布文本。
- 390px 下未完成 end card 完全折叠，不留下灰色空块；完成后再作为单列卡显示 CTA。Replay 和 Challenge 主要动作均至少 44px，dialog/root 无横向溢出。
- 产品继续零商业化：观看、分享、导出、创建、复制与系统分享邀请都不增加 Growth、概率、保底、Key、Pack access、Sticker、Trophy 或其他权益；既有合法独立 Challenge completion 的至多一步规则不变。

本地验证证据：

- Replay/Challenge/视频专项 23/23、全量 336/336、typecheck、production build 与 diff 检查通过；构建仍为 30 个静态页面。
- 1280×720 真实浏览器完成 Practice 指针绘制、Reveal、Replay 开始/完成卡、handoff、取消、结果入口明确创建和 Replay 再次进入；ready URL 完全相同，dialog transition 为 Replay closed → Challenge open，焦点和关闭回退正确。
- 390×844 最新构建中，隐藏 end card 为 `display:none`，Replay dialog `clientWidth=scrollWidth=344px`，CTA 44px；Challenge 操作 44px，根节点无横向溢出。console warning/error 和 analytics resources 均为 0。
- 首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与 SEO 内容顺序未变；无新增 URL、metadata 或 sitemap 项。

发布门禁与非目标：

- 本增量无新 API、表、RPC 或 migration，不改变 Challenge bearer、TTL、same-origin、private/no-store、`Vary: Cookie`、no-referrer、noindex、账户合并/删除或 Growth 语义。
- rematch、friend graph、notifications、League、Party、public recap、自动创建/自动弹窗、观看/分享奖励、视频上传和 server render 仍为非目标。
- 整体工作区尚未上线；发布仍需真实 Supabase staging 联合验证 `004`–`008`、权限/并发/容量/账户生命周期、最终生产浏览器/SEO 回归与部署审批。

#### 2026-07-18 · Increment 36：Participant-only Draw Challenge Rematch

本地实现范围：

- completed Compare 内只有父局原两位 canonical participant 可进入 Rematch；父局 creator 显示 `Start a rematch`，另一位显示 `Challenge back`。guest、outsider 与任何未完成/不可用状态不显示入口。
- 原生 daisyUI dialog 的打开、关闭、Esc、遮罩和取消都不写数据；明确确认才调用严格 `{ "requestId": "UUID" }` 的 `POST /api/v1/challenges/:token/rematches`。
- `draw-challenge-rematch-v1` child 保存 `kind="rematch"`、`parentChallengeId`、`intendedOpponentId`，沿用父局 frozen flag/model/hash/algorithm/Grade 与同两位参与者。create 时只建立 creator 空 `mode="challenge"` entry；intended opponent 明确 accept 时才原子创建/恢复自己的空 entry，双方最终各提交一份 fresh result。根 `sourceResultId` 仅作为删除锚点，不绑定 child entry。
- 创建者可立即先画；固定 intended opponent 必须明确 `Accept rematch & draw`。任一方可先提交，双方完成前只看自己的 saved/waiting 状态；双完成后才显示 You/Friend/Correct 与整数胜负/平局。completed child 再提供下一轮入口，下一轮只可从该 child Compare 创建。
- 每个父局至多一个未取消 child；父局事务锁使双方并发、不同 requestId 竞态和重试返回同一 child。已完成父局也返回既有 child；同 requestId 跨父局复用冲突。expired unfinished child 只在后续明确 create 时原子标记 `expired_replaced` 并替代，GET/刷新/等待绝不触发。
- 新增迁移 `202607180009_draw_challenge_rematches.sql`；Memory 与 Supabase 需要保持相同的线性链、canonical owner、accept、submit、replacement、merge、export 与 delete 语义。

权益、隐私与非目标：

- create/open/close/accept/wait/refresh/compare/copy/share/cancel/expiry/replacement 全部零权益。每份真正独立且合法完成的 fresh entry 只能按既有 Practice-family 共享日上限、timeline/server-time 与 entry ID 幂等规则请求至多一步 Growth；不存在商业 multiplier、boost、invite credit 或分享奖励。
- 等待与完成分享只传播当前 child 的私密 URL/文本；不创建公开 recap。JSON/HTML 继承 Challenge 的 private/no-store、Cookie Vary 分层、no-referrer、cookie-invariant loading shell、noindex、无 canonical/sitemap/analytics。outsider 使用通用关闭态且不创建会话。
- canonical self-merge 使相关链 void 并排除 Growth；根来源或任一 owner 删除使相关链失效。export 只含本人状态与作品，不含 bearer/digest 或对手数据。
- 不包含好友图谱/搜索/邀请归因/共享计数、通知/推送/邮件/实时、昵称/聊天/举报/Profile/League/Party、公开 recap/旁观/发现/索引、Recall/Build/Pack/Archive Challenge、自动 create/accept/share 或观看/获胜/概率/购买奖励。

最终验收与发布门禁：

- Increment 36 已完成本地验收、尚未部署：Rematch service/UI/静态 DB 专项 33/33、HTTP API 4/4、迁移契约 12/12、全量 346/346、typecheck、production build 与 diff 均通过；仓库无 `lint` script。
- 1280×720 浏览器完成 parent `Challenge back`、显式 create/copy、creator fresh draw、waiting、固定对手明确 accept/submit、刷新 Compare、child `Start a rematch` 与父局恢复同一 child；dialog 首焦点与关闭焦点回归通过。390×844 下画布/等待/三图 Compare/dialog 单列、关键按钮 44–48px、根节点零横向溢出，console warning/error 为 0。
- 本地 Challenge HTML 验证 private/no-store、no-referrer、noindex/nofollow/noarchive/nosnippet、无 canonical、无 Set-Cookie，且无 Cookie/参与者 Cookie body 相同。首页生产 HTML 保持既有 title/description、`index, follow`、`https://vexle.net` canonical、唯一 H1、1 个实际 JSON-LD script 与 `/seo/favicon.svg`；本增量未改 sitemap 或 SEO 内容结构。真实 Supabase staging 仍必须联合重放/回滚 `202607180004`–`202607180009_draw_challenge_rematches.sql`，核验 migration history、函数编译、RLS/RPC 权限、父局锁、唯一 child、双连接并发 create、expired replacement、两角色 submit、Growth 幂等、merge/export/delete 与旧实例兼容；完成生产回归和部署审批前不得称为已上线。

#### 2026-07-18 · Increment 37：Participant-only Challenge Chain History & Explicit Cancellation

本地实现范围：

- 每个 participant-visible Challenge 状态下方新增客户端加载的 `Match history`。任一原参与者可从当前 capability 查看同一根链的 Original challenge、Rematch、Round/Attempt、Current、Waiting/In progress/Completed/Expired/Ended、日期和角色安全进度；只有 completed 项显示本人/对方整数分数及 Win/Loss/Tie。
- 其他轮次只能通过服务端在完整 participant、谱系、来源和 lifecycle 校验后返回的相对 `Open round` URL 打开。客户端不从 challenge ID、parent 或 digest 猜测 bearer token；outsider、缺失会话、删除态、self-merge 或坏链统一 fail closed，纯读 history 不创建会话。
- 未完成且未过期的 source/rematch 为合资格参与者提供 `Cancel challenge`、`Decline rematch` 或 `End this rematch`。原生确认 dialog 的打开、关闭、Escape、遮罩和保留比赛都零写入；只有明确确认才以严格 UUID `requestId` 调用 participant-only cancel。成功后当前 view 与 history 都刷新为 Ended，已保存 entry/result、Growth 和完成轮次不被删除或回滚。
- 取消在 challenge 行锁内验证 canonical participant 与 lifecycle，并一次写入稳定终态。相同 requestId 重试幂等；不同 request 不覆盖原取消原因、时间或 request ID；completed、expired、system-cancelled 等终态不能被 participant cancel。
- history 使用专用最小 `DrawChallengeHistoryRecord` 白名单，只读取谱系、冻结来源、lifecycle、participant/entry linkage、排序和 completed integer score；不得读取、构造或序列化 PNG/base64、drawing timeline、reference、score breakdown、Grade、Growth 或完整 result row。
- 根链最多 64 条记录。Rematch create 在同一事务中先处理 requestId 幂等，再原子拒绝第 65 条；cycle、fork、多个 active/completed child、participant pair、frozen provenance、lifecycle 或冻结 `sourceResultId` 关联不一致时整链 fail closed，不返回部分历史或 sibling URL。
- 新增 `GET /api/v1/challenges/:token/history`、`POST /api/v1/challenges/:token/cancel` 与迁移 `202607180010_draw_challenge_chain_history.sql`。JSON success/error 延续 private/no-store、`Vary: Cookie` 与 no-referrer；challenge document 仍为 cookie-invariant noindex loading shell，无 canonical/sitemap/analytics。

本地验证证据与发布门禁：

- 全量测试 365/365、`npm run typecheck`、production `npm run build` 与 `git diff --check` 通过；仓库没有 `lint` script，因此不声称 lint 已验证。安全复核未发现剩余 High/Medium 问题。
- 1280 桌面与 390×844 Chromium 覆盖 timeline、Round/Attempt、participant-authorized 旧轮次入口、取消确认与 Ended 终态；控件至少 44px、根节点无横向溢出、console warning/error 为 0。浏览器自动化容器未能向原生 dialog 派发 Escape；Escape 的零写入契约由 native-dialog 组件测试覆盖，不把该工具限制冒充真机证据。
- Challenge HTML 继续 private/no-store、no-referrer、noindex、无 canonical，服务端 HTML 不含 history 或 sibling token；首页、layout、sitemap、JSON-LD、header/footer、analytics 与 challenge shell 的 SEO 基线文件哈希均与增量前一致。
- Increment 37 仅完成本地验收，未部署，也未在真实 PostgreSQL/Supabase 执行。发布前必须在真实 Supabase staging 按序重放/回滚 `202607180004`–`202607180010_draw_challenge_chain_history.sql`，验证函数编译、RLS/RPC ACL、最小投影查询计划与负载、64/65 边界、双连接 rematch/cancel/accept/submit 竞态、幂等、merge/export/delete、旧实例兼容和既有 Gallery ZIP 容量门禁，再完成生产浏览器/HTTP/SEO 回归与部署审批。

#### 2026-07-18 · Increment 38：Server-authoritative Live Event Pack

本地实现范围：

- 新增版本化 `live-event-v1` manifest，以稳定 key/slug、冻结 Pack content version、`startsAt`、`endsAt` 与 `postEventAccess="growth"` 描述公开 Event。服务端只接受合法 UTC 时间，phase 严格为 start 前 `upcoming`、`[startsAt, endsAt)` 内 `live`、`endsAt` 起 `ended`；未知 Pack、开放 Pack、starter milestone、版本漂移、无效/重叠区间均 fail closed。
- 首页在既有介绍下增加 `h2` Event spotlight；Packs 固定按 `Live Events / Open Packs / Coming Soon / Growth Collection` 投影，同一 Pack 同时只出现一次。新增 `/events/` 目录与稳定 `/events/[slug]/` 详情/历史页，Live、Upcoming 与 Past 共用不可变公开内容，阶段和倒计时由服务器时间刷新。
- 新增公开只读 `GET /api/v1/events` 与 `GET /api/v1/events/active`。响应只含 Event/Pack 白名单和 `serverNow`，使用 `Cache-Control: no-store`，不读取或创建会话，不发送 `Set-Cookie` 或 `Vary: Cookie`；客户端倒计时只用服务器锚点加 `performance.now()` 显示，不能授权访问。
- Pack 权限优先级为 Open Pack、既有永久 grant、当前 live Event overlay、locked。Event overlay 是全局派生状态，不写个人 `access_grants`、claim、session Event 行或权益审计；Event 结束后 Pack 回到 Growth Collection，玩家此前或期间正常取得的永久 grant 继续有效。
- Event 浏览、倒计时、进入、结束、分享和临时开放均为零权益、零商业化动作，不改变 Growth 概率、12 步保底、Archive Key、pending reward、Sticker、Trophy、Ranking、Challenge 或任何购买/广告/订阅状态。只有真正完成的既有 Pack 游玩继续按原 capped Practice-family 规则请求至多一步，并沿用原 Pack progress、Sticker、Trophy 与普通解锁 roll；不存在 Event bonus、multiplier、invite credit 或 share reward。

边界、SEO 与发布门禁：

- Draw 是无持久 run 的提交：即使 Canvas 在 Event 内打开，若无永久 grant 且在精确 `endsAt` 或之后提交，服务端必须在 result、Growth 和 Pack progress 写入前返回稳定 `403 EVENT_ENDED`。`endsAt - 1ms` 仍属于 live，`endsAt` 不属于 live。
- Recall 与 Build 只允许由 live 期间创建且保存服务器 `created_at`、Pack key 与冻结版本的 run 使用宽限；每次 mutation 和 completion 都先校验永久访问或 Event run 资格。宽限截至 `endsAt + 30 minutes`，之后返回 `409 EVENT_RUN_EXPIRED`，保留已保存的私密 round/attempt，但不发 Growth 或 Pack progress；玩家日后获得普通永久 grant 后可继续同一冻结 run。
- `/events/` 与每个 `/events/[slug]/` 都应拥有唯一 title、description、canonical、Open Graph URL、唯一 `h1`、可见日期/内容与 breadcrumb JSON-LD，并进入 sitemap；Past 页面继续可索引。Event API、Pack 私密进度接口、倒计时参数和筛选 URL 不进入 sitemap。首页只增加可见 spotlight，原 title、description、canonical、robots、唯一 `h1`、既有 JSON-LD 图与 favicon 契约保持不变。
- Increment 38 不新增 migration，已完成本地验收但尚未部署。Event 专项 12/12、Event + Build + Recall + Pack 32/32、Event UI 6/6、全量 384/384 通过；typecheck、production build 与 diff 检查通过，构建生成 34 个静态页面。生产 Chromium 在 1280×900 与 390×844 下验证首页、Event 目录/详情与 Packs 无根节点横向溢出，主要 Event 操作 ≥44px，console warning/error 为 0；公开 Event HTTP no-store、cookie-invariant、无 Set-Cookie/无 Cookie Vary；首页 metadata、canonical、robots、唯一 H1、JSON-LD 与 favicon 保持增量前基线。仓库无 lint script，因此不声称 lint 已验证。发布前仍必须在真实 Supabase/PostgreSQL staging 按顺序重放/回滚既有 `004`–`010`，验证函数/索引/RLS/RPC ACL、账户 merge/export/delete、Pack progress 并发、Gallery ZIP 容量及多实例 UTC 时钟边界。

#### 2026-07-18 · Increment 39：Daily Bounties

- 新增 `daily-bounty-v1`、`/bounties/`、三目标冻结 board、独立 Bounty Draw/服务器评分、65 分显式 claim、`+1/+1/+3` Growth、3/3 后显式 UTC-reset 临时 Pack 与 all-owned 终态；提交、低分、重试、浏览、分享和邀请都不发权益。
- Bounty 是 canonical owner 私密事实，与 Event 全局 overlay 隔离；result 排除 Stats/Ranking/Streak/Map/Gallery/Replay/分享/Challenge/Pack progress/Sticker/Trophy，并纳入 merge/export/delete。迁移 `202607180011_daily_bounties.sql` 提供原子 RPC、RLS/ACL 与幂等边界。
- 本地验收已完成：全量 413/413、focused、typecheck、production build、diff、1280×900/390×844 浏览器、HTTP 与 SEO 通过；未部署，真实 Supabase `004`–`011`、双连接竞态、多实例 UTC、账户生命周期和生产 smoke 仍是门禁。

#### 2026-07-18 · Increment 40：Private Growth Hub

- 新增私密 `/growth/`、Header/Footer 入口和结果级导航，复用 `growth-v2` 与现有 claim；展示 verified plays、Growth steps、next chance、12-step guarantee、Practice today、Archive Keys、pending choices 及永久/临时 Pack access。`bounty` grant 展示服务器精确 UTC expiry，页面不计算概率/ownership/expiry，也不新增奖励来源。
- Growth document 固定 Cookie-invariant 通用 shell、唯一 H1、独立 title/description/canonical、`noindex, nofollow` 且不进 sitemap。所有个性化数据只通过私密客户端 API 返回，不进入 SSR/RSC、metadata、analytics 参数或外链。
- `GET /api/v1/growth` 与 claim success/error 统一 private/no-store、Cookie Vary、no-referrer；claim 要求 existing canonical session、same-origin、UUID、512-byte 严格 JSON `packKey`，重试继续幂等。读取、刷新、导航和打开 Pack 都是零权益动作。
- focused 14/14、全量 420/420、typecheck、production build、HTTP/SEO 与 36 静态页面通过。桌面 1280×900 与修复后的 390×844 生产构建浏览器均通过：Stats 已从隐式 column flow 改为显式 row flow，document/main/Stats 零横向溢出，desktop 四列/mobile 单行投影正确，主要控件至少 44px，console/page error 和 analytics 请求为 0；HTTP 200、唯一 H1、robots/canonical 合同保持正确。Increment 40 已完成本地验收，真实 Supabase/staging 与部署仍待完成。

#### 2026-07-18 · Increment 41：Friend Invites and Shared Play

- 新增 Account `Friends and shared play`、`/invite/:token`、个人 create/rotate、公开 preview、明确 anonymous accept、私密 connections/共同 Challenge/day 投影，以及 `friend-invite-v1` Memory/Supabase 同语义服务。
- `202607180012_friend_invites.sql` 使用 digest-only capability、30 天 TTL、每 owner 单一 active、无序 pair 唯一、RLS/service-role-only RPC，并覆盖 canonical merge collapse/self removal、最小 export 与 delete cascade。接受只建关系，不自动创建 Challenge；所有关系动作零权益。
- `/invite` 为 force-dynamic 通用 noindex/noarchive shell，无 canonical、analytics 或 sitemap；公开 GET cookie-invariant/no-store，Account/accept 私密响应使用 private/no-store、Cookie Vary、no-referrer。SEO 内容布局只新增私密 noindex route，首页及既有可索引页面未修改。
- 专项 12/12、全量 430/430、typecheck、production build（36 个静态页面）和 diff 通过。两个独立浏览器会话完成 create→preview→explicit accept→owner aggregate 0→1→rotate/old-link closed；390×844 preview/accepted 无 document/card 横向溢出，主要控件至少 44px，console/page error 为 0。invite document 的 HTTP 200、唯一 H1、noindex、无 canonical/analytics、private/no-store 与 no-referrer 均通过。Increment 41 已完成本地验收；真实 Supabase `004`–`012`、secret、SQL/RLS/RPC、双连接竞态、生产 smoke 与部署仍未完成。

#### 2026-07-19 · Increment 42：Private Leagues

- Account 新增 `Private Leagues`：满足恢复档案和已审核公开 Ranking 名称后，可创建开放加入或 Owner 审批的 League。每个 League 最多 25 名 active 成员（包含 Owner）和 25 个 pending 请求；Owner 可审批、拒绝、移除成员、切换加入策略、轮换邀请码或关闭 League，普通成员可明确退出。
- `/league/:token` 只渲染通用 noindex/no-referrer shell；匿名公开 preview 不创建 Cookie，只显示 League 名、Owner 公开名、加入策略和人数。加入必须显式 POST，且要求调用方已连接恢复档案并拥有当前公开名称；不能借能力链接自动创建长期身份。
- League 排行只读取当前可验证 `spatial-colour-v4` 的 Daily Draw。Today 按当日有效分数排序，Last 7 Days 按总分、完成天数、平均分和稳定顺序排序；未完成的 active 成员仍显示，退出、移除或关闭时保存有界 Daily 快照，历史榜不会因成员离开而重写。
- 成员资料只投影已公开名称以及 World Map、Sticker、Trophy 和聚合 Stats 的有限公共字段，不暴露作品、邮箱、OAuth 信息、恢复码、session、内部 owner ID 或 capability。League 创建、打开、加入、审批、移除、退出、排行、资料、复制、分享、轮换和关闭全部不写 Growth、概率、保底、Key、Pack、Sticker 或 Trophy。
- `202607180013_private_leagues.sql` 提供 digest-only capability、成员/快照/幂等回执/审计表、RLS 与 service-role-only RPC，并纳入 canonical merge、最小 export 和 delete/close 生命周期。生产必须独立配置至少 32 字符的 `VEXLE_LEAGUE_SECRET`。
- 专项 12/12、全量 440/440、`npm run typecheck`、production build（36 个静态页面）与 `git diff --check` 已通过；Route Handler 测试覆盖成功/错误私密头、公开 preview Cookie 不变、无会话不创建身份、同源与能力链接 noindex。独立桌面 owner/member 会话完成 approval request/approve 与 Today/7 Days 双人排名；1280×900 owner 和 390×844 member 又完成 open invite/join。最终浏览器确认 Table→List、页签/panel、双人排名、零横向溢出、全部交互控件至少 44px、零 console/page error；初验发现的 40px 邀请动作和 Select 已修复。capability document 的 HTTP 200、唯一 H1、noindex、无 canonical/analytics、private/no-store 与 no-referrer 均通过。Increment 42 已完成本地验收；真实 Supabase `004`–`013` 的 SQL 编译/回滚、RLS/RPC ACL、25/26 active/pending 并发、合并/删除/快照、生产 smoke 与部署仍是发布门禁。

#### 2026-07-19 · Increment 43：Party Draw Battle

- 新增公开 `/party/` create/join、八位短码和高熵私有 `/party/:token`；Host 加最多五位朋友，所有 2–6 位 active 玩家 Ready 后开始。私有 preview 只返回 Host/人数/容量/可用性，token document 保持 cookie-invariant noindex shell。
- `party-draw-v1` 冻结 `party-classics-v1`、flag model/hash 和 90 秒服务器 deadline。最高分得 1 Point，其余按分差扣 100 Health；并列最高都得分且零伤害，0 Health 淘汰，最多十轮后按 Points、Health、最近轮分和稳定顺序排序。
- 5 秒 heartbeat、15/45 秒重连状态、有序 SSE、viewer-only draft、HMAC submission nonce、锁前字段裁剪、锁后真实作品/分数、Host advance 和 completed standings 已形成完整本地闭环。Party 不进入通用 result、Stats、Ranking、Gallery、Map、Replay 或公开分享；至少一次有效服务器评分提交者在 completed 时各获得一次幂等 Party Growth。
- `202607190001_party_draw_battle.sql`、Memory/Supabase adapter、严格 Route Handler、账户 merge/export/delete 和 30 日保留已实现。专项 18/18、全量 456/456、typecheck、production build、diff 与 1280×900/390×844 真浏览器通过；真实 Supabase、双连接/跨实例、1,000 房负载、生产 secret、HTTP/SEO smoke 和部署待完成。

#### 2026-07-19 · Increment 44：Party Recall Battle

- 既有 Party lobby 可由 Host 在开局前选择 Draw 或 Recall；Recall 提供 Easy 3.5s、Medium 2.5s、Hard 1.5s。语义配置变化原子清空全部 Ready，重复相同配置保持 no-op/idempotent。
- Recall round 由服务器写入 900ms prepare、统一 flash start/end、随后 90 秒 drawing 和 lock。prepare 只显示 Eyes up；flash 只向 active eligible viewer 返回 `flashTarget`；drawing 开启后参考旗从 DOM 移除，刷新/重连不会重放，draft/submit 在 drawing start 前由服务和数据库拒绝。
- Recall 复用 Draw 的 2–6 人、0–100 `spatial-colour-v4`、Health/Points/伤害/淘汰/终局、断线恢复、房间隐私和一次性 Party Growth；不接入单人 `recall-v1` 结构/区域/0–450 Stats。`202607190002_party_recall_battle.sql` 增加 mode/rules/difficulty 与 flash 时间约束、Host configure、Ready reset、事件/回执和 start/advance 时间线，同时保留既有 Draw digest。
- 专项 21/21、全量 461/461、typecheck、production build 与 scoped diff 通过。1280×900 和 390×844 真浏览器均完成 prepare→flash→draw；flash 为 reference=1/drawing=0，drawing 为 reference=0/drawing=1，document root 无横向溢出，移动 button/input ≥44px，console warning/error 为 0。首页 SEO metadata/H1/JSON-LD/内容布局未修改；真实 Supabase `001`→`002`、双连接 configure/start/advance、跨实例同步/SSE、1,000 房负载、生产 secret、smoke 与部署仍是门禁。

#### 2026-07-19 · Increment 45：Party Spy

- 既有 Party lobby 新增 `spy`：最多且开始时必须正好四名 connected/active/Ready 玩家；Spy 配置固定 `party-spy-v1`、四轮、四个 45 秒 2×2 区域和 30 秒投票。四轮中每位玩家恰好担任一次 Spy，并按稳定 join order 轮换四个区域；第五席配置拒绝保持原子且不驱逐现有玩家。
- 900ms prepare 后，三名 operative 仅在 3.5 秒 briefing 获得无国家名的完整旗帜，Spy 仅获得粗粒度布局/颜色数量提示。viewer projector、SSE 和私有投票在结果前不暴露其他角色、flag/model/hash、其他 draft 或 ballot；刷新不会重放 briefing。当前玩家可用既有工具绘制，但客户端限制活动区域，服务端再次生成裁剪后的透明 PNG，区域提交不可变；超时/离开产生空白区域和 abstain。
- 四区完成后每人只能锁定一张非自己的私密票；至少两名 operative 投中才抓获 Spy。抓获时三名 operative 各得 1 Point，否则 Spy 得 1 Point；Health/伤害不参与。终局按 Points、Spy escapes、correct operative votes 与稳定 join order 排序。完成/提前完成只复用一次既有 Party Growth，角色、投票、胜负和分享不增加概率或权益。
- `202607190003_party_spy.sql`、Memory/Supabase adapter、严格 vote Route Handler、账户 merge/export/delete、离开/断线/关闭和 30 日保留边界已实现。专项 33/33、全量 473/473、typecheck、production build（37 个静态页面）和 scoped diff 已通过；SQL 目前只有静态 migration contract，未在真实 PostgreSQL/Supabase 编译。
- 1280×900 公共 Party 页面、390×844 Spy create/Host 房间和四个独立会话 briefing→四 turns→vote→result 已完成真浏览器检查：角色 1/3、顺序区域授权、submission nonce 隔离、结果前 ballot 私密、四票结果、移动 Lobby/briefing/voting/result 均零横向溢出、可点击目标至少 44px，console warning/error 为 0；私有 token 页保持 `noindex, nofollow, nocache`、无 canonical。真实 Supabase `001`→`003`、双连接/跨实例、1,000 房负载、生产 secret、HTTP/SEO smoke 和部署仍待完成。

#### 2026-07-19 · Increment 46：Party Flag Pools

- Host 可在 lobby 为 Draw、Recall 或 Spy 选择 `Classics`、`Whole World`、已永久解锁且未撤销的 Growth Pack，或当前精确版本的 Live Event 旗池；非 Host 只能看到已选旗池的安全摘要，不能读取 Host entitlement 或候选列表。任何受邀玩家都能参与已选旗池，选择行为本身不授予 Pack、Event、Growth 或其他权益。
- 每次选择保存 `party-pool-v1` 不可变 snapshot、SHA-256 digest、类型/key/version/title 和 1–89 个唯一 flag code。语义变化原子清空全部 Ready；相同 `poolId` 重试保持幂等。开局、推进与恢复只从已存 snapshot 取题，因此 Host 后来失去权限或 Event 到期不会改写房间或中断比赛；新选择仍重新执行当前 eligibility。
- `202607190004_party_flag_pools.sql` 增加 pool 字段、不可变约束、round membership trigger、create/mutate RPC、永久 Growth transaction recheck、兼容旧 Classics digest 和隐私安全 export；浏览器角色无表/RPC 权限。Memory/Supabase adapter、严格 Route Handler、Host UI 与邀请预览使用同一合同。
- Flag Pools/Party 专项、Party 全套、全量回归、`npm run typecheck`、production build（37 个静态页面）与 `git diff --check` 通过。1280×900 Host 与 390×844 participant 已真实创建/加入并从 Classics 切到 Whole World；Host `aria-pressed=true`，参与者只看到 `89 frozen flags` 安全摘要，双方 document/root 零横向溢出、控件至少 44px、console warning/error 为 0。浏览器检查发现并修复移动邀请页底部返回操作 40px 高度，现为 44px。
- 本增量只修改私有 Party room/invite 投影，没有改动首页或公开 `/party` 的 SEO 内容布局。SQL 当前只有静态 migration contract；真实 Supabase `001`→`004` 编译/回滚、RLS/RPC ACL、双连接 entitlement/configure/start/advance、Event 到期与永久授权撤销竞态、跨实例/负载、生产 smoke 和部署仍待完成。

#### 2026-07-19 · Increment 47：Party Recap & Consent-based Sharing

- completed Draw、Recall 与 Spy 房间现在为原参与者提供惰性加载的 `Review full recap`：Podium/完整 standings、冻结 pool、所有 result rounds、真实提交/缺交占位、score/damage，以及 Spy 四区 composite、caught/escaped 与 operative 命中总数。专用 projector 不返回个人 ballot、drawing timeline、session/player/result ID、request/digest 或 entitlement。
- 公开分享默认关闭。每位 completion-roster 玩家必须通过同源、严格 JSON、UUID request 明确 consent；私密页只显示 `n/n` 与本人状态，不指出谁未同意。withdraw 与 active publication 在同一事务内失效，Ready、参与、获胜、邀请或查看结果均不视为同意。
- 全员同意后只有 Host 可 publish、rotate 或 revoke。32-byte secret-derived HMAC capability 只由 Host session 重建，数据库仅保存 domain-separated SHA-256 digest 与 request/revision/expiry；公开有效期为发布后 30 天与源 Party 保留截止的较早者。公开 GET 不创建会话、heartbeat、view count 或奖励写入，并在每次读取时重验完成态、保留期、roster 和全部同意。
- `/party/recap/:token` 是 Cookie-invariant、无 canonical/sitemap/analytics 的 force-dynamic noindex shell；公开 JSON/HTML 使用 no-store/no-referrer。页面提供系统分享、复制/手动回退和浏览器本地 1080×1350 PNG；卡片显示前三名及最多九个获胜作品/Spy composite，其余留在完整页面。
- `202607190005_party_recap.sql` 新增 consent/publication 表、digest-only capability、RLS/service-role-only RPC、幂等 receipt action、删除撤销和仅含本人 Recap 状态的 export。Memory/Supabase adapter、四个 Route Handler、私密/公开 UI、Privacy/Terms 与 migration contract 已接通；三模式专项、Party 全套、全量 491/491、typecheck、production build（37 个静态页面）、diff 与 SEO 响应回归通过。1280×900/390×844 真浏览器完成创建→Whole World→双人作答→私密 Recap→逐人同意→Host 发布→公开访问→复制/1080×1350 下载→参与者撤回；私密/公开页面零横向溢出、控件至少 44px、撤回前 console warning/error 为 0，撤回后只有公开 API 预期 404。Increment 47 可称完整本地验收，但尚未上线。
- 本增量未修改首页或公开 `/party` 的 title、description、canonical、robots、H1、JSON-LD、favicon 或正文布局；只新增 noindex capability route，并为 Privacy/Terms 增加必要的公开同意政策说明。真实 Supabase `001`→`005` 编译/回滚、RLS/RPC ACL、双连接 publish/withdraw/rotate、清理、最大 10×6 payload/RSS/P95、跨实例读取、production smoke 与部署仍是发布门禁。

#### 2026-07-19 · Increment 48：Social Safety

- Friend connection、League ranking 和 League member management 只为当前 viewer 实际遇到且仍合资格的其他人下发 viewer-scoped `safetySubjectKey`。43 字符 key 由 canonical viewer/subject 与独立 `social-safety-v1` secret HMAC 派生，不能跨 viewer 使用，也不暴露规范 owner、session、connection、member、League 或 report ID。
- `Report` 与 `Block` 是分离动作。Report 要求五类固定原因，可选说明经纯文本、无 URL/HTML/control、500 Unicode 字符上限校验；同 reporter/subject/source/reason 24 小时去重，每 UTC 日最多 20 条新记录，状态固定 `received`。它不会自动制裁、改名、通知、公开标记或增加奖励。
- 任一方向 active block 都在两人之间形成对称 Friend 隐藏，并让 `accept_friend_invite_v1` 在 canonical session 锁内、返回 existing pair 前拒绝接受。League 成员数、有效 Daily 分数、排序、退出快照和 Owner 审计保持原值，但双方互见名称统一为 `Blocked member`，`profileAvailable=false`；unblock 后未删除的既有身份投影即时恢复。
- Account 的 `Safety` 区域展示 block 时保存的公开名称快照、时间和明确 `Unblock` 确认。merge 去 self、折叠 duplicate directed blocks/24h report windows 并保留最早 active 时间；export 只包含本人最小 block/report 摘要，不含 note、subject key、规范 ID、report/receipt ID 或他人报告；full deletion 清理任一方向 block、本人发出/收到的报告和相关 receipts。
- `202607190006_social_safety.sql`、Memory/Supabase adapter、Friend/League service 投影、三个 Route Handler、Account UI、Privacy/Terms 和专项回归已接通。全量 499/499、typecheck、production build（37 个静态页面）和 diff 通过；1280×900/390×844 真浏览器完成 Friend 与 League Report/Block/Safety unblock，验证 League `2 members / 2 valid Daily results` 在匿名化前后保持、身份与 profile fail closed、解除后无需刷新恢复、根节点零横向溢出、触控目标至少 44px、移动弹窗完整落在视口内且 console warning/error 为 0。
- 本增量没有修改首页内容文件或公开 SEO 结构；运行时仍为 `Vexle – Daily Flag Drawing Game, No Sign Up`、既有 description、`https://vexle.net` canonical、`index, follow`、唯一 H1、一个 JSON-LD 与 `/seo/favicon.svg`。真实 Supabase `001`→`006` 编译/回滚、RLS/RPC ACL、双连接 accept/block、merge/delete、moderation operations、production smoke 与部署仍是发布门禁。

#### 2026-07-19 · Increment 49：Sticker / Trophy Independent Share Assets

- 私密 `/gallery/` 的 Collection 区为每枚已获得 Sticker 和每个当前内容版本 Trophy 提供独立 `Share`。Sticker 使用精确 Pack/国家/旗帜，Trophy 使用 Pack title、真实全册数量和最多 12 面旗帜的稳定拼图；搜索/排序继续作用于完整 Sticker 列表，不会只分享当前装备项。
- `collectible-share-v1` 在浏览器生成最小文本摘要与 1080×1350 PNG。系统分享支持时携带 PNG `File`，否则回退到文本；另提供复制、可选择的手动文本和本地下载。图片不上传，不创建公开 capability、Profile、feed、view count 或 analytics，也不把 owner/session/result/collectible 内部 ID、score、概率、保底或 entitlement 写入输出。
- `GET /api/v1/collectibles` 仍是唯一收藏事实源，当前版本 Trophy 只新增公开 Pack slug/count 投影；历史未验证版本 fail closed。成功 GET/equip 响应使用 `private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`。分享、复制、预览和下载都不调用权益 mutation，账户 merge/export/delete 不增加衍生资产记录。
- 专项与全量自动化、typecheck、production build（37 个静态页面）和 diff 通过。1280×720 与真实 390×844 同源生产 iframe 验证 11 个真实服务器收藏入口、44px 交互、零横向溢出、弹窗完整、Sticker/Trophy PNG 自然尺寸均为 1080×1350，且控制台无 warning/error。真浏览器发现嵌套 Share dialog 被 `.sticker-shelf .card-body` 误套父级 grid，已改为 direct-child selector 并复检。
- 本增量未修改首页内容/metadata；title、description、canonical、robots、唯一 H1、JSON-LD、favicon 与正文结构保持 Increment 48 基线。没有新 migration；真实 Supabase、production HTTP/browser smoke 与部署仍待完成。公开 Profile、收藏 feed、公开链接、索引、撤回和审核必须另立隐私及滥用契约。

#### 2026-07-19 · Increment 50：Explicit Public Profile

- Account 新增独立 Public Profile consent；恢复档案与合法 Display Name 是前置条件，publish 不自动打开 Draw/Recall Ranking。owner 可更新名称、复制/系统分享、rotate、unpublish 和 republish，旧 key 与下线 key 立即 fail closed。
- 公开字段严格限制为 Display Name、重新验证的 Draw/Recall aggregate、World Map 数、当前装备 Sticker 和当前版本 Trophy。专用最小 Draw rows、完整 Recall 三轮重算、模型/算法/日期/Pack publication gates 与末尾 publication revision recheck 排除损坏、旧版本和竞态数据；作品、日期、Gallery、关系、Party、账户/内部 ID 和权益均不公开。
- 公开 Profile URL 已接入 Draw/Recall Ranking、Friend connection 和 active Private League member；Social Safety block 继续隐藏双方入口。其他已连接恢复档案只可提交私密 Profile Report，不提供 Profile Block、自动制裁、公开标记或奖励。
- `202607190007_public_profiles.sql`、Memory/Supabase adapter、owner/public/viewer/report Route Handlers、Account/Public UI、账户 merge/export/delete、Privacy/Terms 与 noindex/no-analytics SEO 边界已接通。没有公开搜索、feed、关注、评论、view count、公开 Gallery 或 OAuth 同步。
- 最终本地证据为 typecheck、production build（37 个静态页面）与 525/525 全量测试通过；1440×1000/390×844 真浏览器完成 publish→跨用户 report→rotate→旧链接关闭→unpublish→关闭→republish，根节点无横向溢出、可见操作至少 44px、console error 为 0。公开页唯一 H1、`noindex, nofollow, nocache`、无 canonical/analytics；首页 SEO 内容与布局保持 Increment 49 基线。
- 真实 Supabase migration 编译/回滚、RLS/RPC ACL、publish/rotate/unpublish/report/merge/delete 双连接竞态、多实例失效、生产 `VEXLE_PUBLIC_PROFILE_SECRET`、production smoke 与部署仍待完成；本地封板不等于已上线。

#### 2026-07-19 · Increment 51：Private Activity Inbox

- Account 在 Friend 与 Private League 管理之前新增 `Activity`。未连接恢复档案时只显示前置说明；连接后返回最近 30 日、最多 100 条 Friend accepted、Challenge accepted/completed、Rematch ready 与 League request/join/decision/leave/close 事件，并显示私密 unread count。
- 事件不写第二份业务事实。`private-activity-v1` 从既有 source identity、kind 与 transition timestamp 派生 43 字符 HMAC key；`mark-one` 每次只在当前 viewer 仍合资格的 bounded projection 内解析，foreign/stale/expired/blocked/malformed key 统一 fail closed。`mark-all` 只作用于当前投影，两个动作都以 UUID requestId payload-bound 幂等。
- 新持久状态仅有 canonical owner、source-fact fingerprint、readAt 与 mutation receipt。Account merge 保留仍合资格事件的已读状态并折叠重复；export 只含 category/kind/title/occurredAt/readAt；full deletion 清除 read/receipt。响应与错误不包含 token/digest、source/session/owner/result/member ID、成绩、画作或恢复身份。
- `GET /api/v1/activity` 不创建匿名 session；GET/POST 都是 private/no-store、Cookie Vary、no-referrer，POST 另要求完整同源、严格 JSON 与 1,024-byte 上限。UI 覆盖 loading/prerequisite/empty/error/unread/read、Refresh、Mark all read 和逐项 Open；未读 Open 先成功标记再导航，失败保留并允许重试。
- 列表、刷新、标记、打开、导出和合并全部零权益、零概率、零保底、零商业化。Unread count、阅读速度、打开率、邀请量和通知量不是任何 reward 输入；没有 email/SMS/push/service worker/WebSocket/SSE、后台 polling、消息、公开 feed、view count、通知偏好或 analytics。
- `202607190008_private_activity.sql`、Memory/Supabase adapter、service、两个 Route Handler、Account UI、Privacy/Terms 与账户生命周期已接通。最终证据为 Private Activity/Account 专项 9/9、跨 Account/Friend/Challenge/League/Safety/Activity 82/82、全量 531/531、typecheck、production build（37 个静态页面）和 diff 通过。1440×1000/390×844 生产浏览器完成全新无档案前置、空态、真实 Friend 未读、Refresh、mark-one/open、mark-all、断连错误保留与恢复；根节点/Activity 均无横向溢出，操作高 44px，正常流程 console warning/error 为 0。生产 HTTP/SEO 复验确认首页基线不变、Account noindex、匿名 Activity GET 无 Set-Cookie 且私密头完整、匿名 mutation fail closed、私密路由不进 sitemap。
- 真实 PostgreSQL/Supabase migration 编译/回滚、RLS/RPC ACL、read/merge 双连接竞态、跨实例一致性、生产 `VEXLE_ACTIVITY_SECRET`、staging smoke 与部署仍待完成；站内 Inbox 核心实现不等于完整通知平台或已上线。

#### 2026-07-19 · Increment 52：Practice Attempt Timeline

- 完成的私密 Practice Result 新增 `Every Practice attempt, kept in order.`。默认 8 条、最大 24 条，按 `created_at DESC, id DESC` 稳定排序；可按当前历史中存在的旗帜筛选并用签名 snapshot cursor 继续加载，当前打开结果有明确文本状态。
- 列表只返回国家、时间、分数、Grade、Replay 可用性和 current 标记。展开后 detail API 才返回 owner 保存的作品、可解析 frozen provenance 时的精确参考、评分分项，以及 `Open comparison` / `Practice this flag`；复看不复制或重算结果，同旗入口只取新的未评分 Practice puzzle。
- `202607190009_practice_attempt_timeline.sql` 只给既有 results 增加 partial index 和 service-role-only keyset RPC。游标签名绑定 canonical owner、country、page size、snapshot 与 last tuple；Memory/Supabase adapter、merge/delete、错误投影与 private/no-store/Cookie Vary/no-referrer 保持同一合同，列表无 PNG/base64/raw timeline。
- 所有查看、筛选、翻页、展开、旧比较、Replay 与同旗入口均零权益、零概率、零保底、零公开副作用；只有用户提交新的合法 Practice result 才继续走现有有效游玩判定。
- 最终证据为专项 8/8、兼容回归 64/64、全量 539/539、typecheck 与 production build（37 个静态页面）通过。1280×720 真浏览器完成 9 次提交、8/9→9/9、Latvia 筛选、详情、旧比较与同旗再练；390×844 初验发现并修复 4px compact timeline 内溢出，复测 document/timeline 为 375/375 与 346/346，操作 44px，console warning/error 为 0。HTTP/SEO 确认私密头、无 sitemap/public page，首页 metadata/H1/JSON-LD/favicon/正文布局不变。
- 真实 Supabase `202607190009` 编译/回滚、索引查询计划、RLS/RPC ACL、同毫秒/并发 keyset、merge/delete、生产 secret、长历史 P95、staging smoke 与部署仍待完成；本地封板不等于已上线。

#### 2026-07-19 · Increment 53：Grade Flagpole Result

- `grade-table-v1` 现在通过服务端版本注册表暴露完整 F–S+ bands。每个新 Draw result 显式保存 `grade_label` 与 `grade_config_version`；迁移回填全部旧结果并将快照设为不可空、合法且不可变，结果读取不再按当前表重算历史 Grade。
- `202607190010_grade_result_presentation.sql` 的 compatibility trigger 让旧 Challenge/Bounty explicit-column RPC 在滚动发布期间自动得到 v1 快照，并拒绝部分字段、v1 score/label 不匹配与后续改写。bounded snapshot RPC 解析 canonical owner、最多 24 IDs、仅 service role 可调用。
- `GradeFlagpole` 只在首次非 deduplicated Reveal 播放一次 0→server score 和旗杆升起；刷新、Daily/Pack/Archive/Bounty 恢复与 Practice 旧结果复看为 `restored` 静态终态。90+ 只加轻微回弹；没有彩带、声音、震动、弹窗、商业升级或权益变化。
- 辅助技术只接收一次最终 score/Grade；可见逐帧数字和旗杆装饰隐藏，reduced-motion 立即终态。Grade 使用 daisyUI Badge，状态使用 Status，版本字符串可见。Share、Gallery/ZIP、Practice Timeline 和 Challenge Compare 读取保存 Grade。
- 专项 5/5、全量 544/544 覆盖版本 bands、Memory insert/校验、保存序列化、Stats 保存 Grade、fresh/restored SSR、RAF cleanup、reduced-motion、migration backfill/trigger/ACL 与 SEO/sitemap 源码边界；typecheck、37 静态页 production build 与 `git diff --check` 通过。1280×720 真浏览器验证首次 16%→29%、刷新后静态 29%，并在首轮截图发现/修复分数与旗杆重叠；复验矩形不相交、score card 288/288、document 零溢出、主 CTA 44–46px、日志为空，首页 SEO 基线不变。
- 390px 真浏览器仍待完成，因此本增量只标记“本地实现与桌面验收通过”。真实 `202607190010` 编译/回滚、旧 RPC、回填、trigger/RPC ACL、并发、账户生命周期、production smoke 与部署仍待完成；Grade CMS 是后续独立增量。

#### 2026-07-19 · Increment 54：Community, Changelog, and Support

- `src/lib/community.ts` 现在提供按日期倒序、版本唯一、文本有界且 category 受限的 Changelog manifest；`/changelog/` 以 New / Rule / Fixed 分类展示更新，并提供唯一 title、description、canonical、H1、breadcrumb JSON-LD 和 sitemap 入口。
- 首页 `LatestUpdateNotice` 只读取最新公开 release，初始 SSR 不声称个性化已读状态；客户端仅以 `vexle:last-read-changelog` 保存当前公共版本字符串。Dismiss 后立即隐藏且刷新后保持已读，storage 受限时仍可继续游戏；提示不创建 cookie、session、结果、事件或权益写入。
- `/contact/` 提供 Account/data、Growth/access correction、Bug、Flag correction 与 Feature feedback 五类证据清单，明确禁止发送 recovery code、私密 invite 或完整账户导出。可选 `VXL-*` reference 只在明确点击后由浏览器随机生成，不含或保存 owner/session/result/account 标识，复制失败可手动选择。
- 支持邮箱只接受合法 `VEXLE_SUPPORT_EMAIL`；Discord、YouTube、TikTok、Instagram、X 只接受对应环境变量中的合法 HTTPS URL。未配置/非法值不渲染可点击渠道；外链使用 `noopener noreferrer` 和 `no-referrer`，不追加当前 URL、作品、账户、结果或 capability。Footer 在所有标准页面加入 Changelog/Contact，既有 directory 外链也补齐相同安全属性。
- Increment 54 专项 6/6、Event/Community 聚焦 12/12、最终全量 550/550、typecheck、39 静态页 production build 与 `git diff --check` 通过；仓库没有 lint script，因此不声称 lint。1280×720 真浏览器确认 Changelog/Contact document 与 main 零横向溢出、唯一 H1、canonical、index/follow，本地 reference 输入/按钮 44px；首页更新提示操作 44px，Dismiss 后刷新不再出现，原 title/description/canonical/robots/H1/JSON-LD/favicon 均不变。开发日志只有 React DevTools/HMR info/log，无 warning/error。
- 当前浏览器控制面不支持切换 390px 视口，因此移动真浏览器仍是本增量发布门禁；正式社媒账号和支持邮箱也需运营提供后再配置。没有新数据库 migration 或 staging 数据依赖，但 production build/HTTP/390px smoke、渠道验证和显式部署仍未完成，本地封板不等于上线。

#### 2026-07-19 · Increment 55：Content Release Registry

- `src/lib/content-release.ts` 现在先复用 Flag/Event/Bounty 的既有校验并补齐 Daily/Pack/Grade/跨域校验，再将 Daily 16、Event 3、Pack 12、Bounty eligible 89、Flag model 89 与 Grade band 8 投影为稳定 `content-snapshot-v1`。数组顺序保留、对象键 canonical 化，当前精确摘要为 `sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184`。
- `src/lib/content-release-lock.ts` 定义 `content-release-v1`：Draft → Review → Approved → Published，preparer 只能提交且不能自批，actor 为非邮箱/非秘密有界标签，UTC 时间单调，audit sequence/action/from/to/digest 与 lifecycle 必须完全一致。Published/Rejected immutable；rollback 只能是引用历史中更早 Published、相同 digest 的新 Draft。
- `npm run content:validate` 校验六域、release history 与 current lock；内容漂移、重复 ID、非法状态、同人审批、时间倒退、摘要不符和伪 rollback 都 fail closed。命令与库不导入 `@/server`，不访问数据库、player、result、Growth、reward、entitlement、account、cookie、localStorage 或环境秘密。
- `/ops/content/` 以只读 Card/Badge/Timeline 展示 release ID、完整 digest、六域版本/计数和四步 audit；无 form/input/button、写 API、session、canonical、Analytics 或 sitemap 项，metadata 固定 `noindex, nofollow, nocache`。正式管理员 OAuth 与权限模型未建立前，不提供生产编辑/Approve/Publish/rollback 控件。
- Content Release/Analytics 聚焦 9/9、最终全量 557/557、CLI gate、typecheck 与 40 静态页 production build 通过。1280×720 为 document/main 1265/1232，390×844 为 375/388，main 后代均无越界；两视口唯一 H1、无 canonical/Analytics/写控件、robots 正确，console warning/error 为 0。首页 SEO、公开 sitemap 内容和既有 39 个静态页面没有变化。
- 本增量无 migration，且 Git actor 只是本地流程标签，不是强身份。管理员 OAuth、数据库 draft/approval、asset pipeline、scheduled activation、feature flags、deploy provenance、多实例 cache invalidation、production rollback orchestration、HTTP smoke 与显式部署仍是独立后续门禁。

#### 2026-07-19 · Increment 56：OAuth Account Linking

- Google/Apple 各自使用显式 feature flag；合法 Supabase URL/公开 key/provider 配置缺一即 fail closed，Account 不渲染入口，直接启动也不创建 session。Authorization Code 使用 PKCE S256、十分钟 HMAC state/attempt cookie、严格 callback origin 与安全 return path。
- 回调以八秒超时和 64KB 流式上限交换 code，校验所选 provider identity 后立即丢弃 token、email、name、avatar 与 raw subject。数据库只保存 provider、account、keyed subject digest 和时间；export 只输出 provider label，删除档案级联删除 identity。
- 返回 Account 后，native Dialog 明确区分 new-account、add-provider、already-linked、merge 与 conflict。任何写入前显示来源/目标/combined projection 和 destination-authoritative 规则；确认时重新计算 digest/projection。首次连接一次展示 recovery code，返回身份复用 `account-merge-v2`；两个已连接档案或同 provider 不同身份不静默合并。
- Account 提供当前浏览器 sign-out，清理 session/attempt/review cookie 并尽可能撤销非主链接。OAuth start/review/confirm/signout 全部 private/no-store、Cookie Vary、no-referrer；mutation 同源且 body 有界。所有动作与 Growth、概率、保底、Archive、Pack、Sticker、Trophy、Ranking publication 和分享写路径隔离。
- Account/OAuth/Analytics 聚焦 21/21、最终全量 566/566、API 集成 6/6、typecheck、content gate、40 静态页 production build 与 diff 通过。1280×720 与 390×844 浏览器完成 Google 首次连接、退出后 merge 与 Apple add-provider；移动 merge Table 内滚、确认操作 44px、document 零横向溢出。初验发现并修复 Public Profile 输入区移动内溢出。Account 继续 noindex、无 canonical/Analytics；首页 title/description/canonical/robots/H1/JSON-LD/favicon/正文不变。
- 当前完整跳转由受控假 provider 与 Memory DB 验证。真实 Google/Apple 控制台与批准、Supabase `202607190011` 编译/回滚、RLS/RPC ACL、identity/merge 双连接竞态、生产 secret、redirect allowlist、代理日志净化、staging/production smoke 与部署仍是独立发布门禁。

#### 2026-07-19 · Increment 57：Long-Term Stats Trends

- `long-term-trends-v1` 在每个 Draw/Recall/Build scope 内固定投影 12 个连续 UTC 月、最近/前一段等长 90 日，以及同日数的 month-to-date year-over-year；没有双方事实时明确显示不可比较。
- 三 family 保留各自权威量纲：Draw 0–100 平均/最佳，Recall 0–450 平均/最佳，Build solve rate/平均尝试。只有既有 Stats 层严格验证的记录进入趋势；非法、未来、越界和 legacy/damaged 源 fail closed。
- 投影是纯函数且可从权威事实完全重建，本增量没有新表、migration、缓存、分享、Ranking 或权益路径。私有 API 增加 no-referrer；面板为只读 Card/Stats/Chart/Table，不进入任何分享资产。
- 聚焦 29/29、API 6/6、全量 575/575、typecheck、content gate、40 静态页 production build 与 diff 通过。1280×720 和 390px 浏览器覆盖三 family；修复移动 daisyUI 隐式列后，摘要严格单列、document 零横向溢出、650px 表仅内部滚动、浏览器无 warning/error。首页 SEO/favicon/布局保持原基线。
- 真实 Supabase 大历史 P95、合并/删除重建、查询计划与生产 smoke 未完成；生产预聚合/缓存仍为有证据后才能开启的后续增量，本功能尚未部署。

#### 2026-07-19 · Increment 58：Archive Discovery Explorer

- `archive-discovery-v1` 将 `/archive/` 从固定近 30 个 UTC 日期扩展为 `2020-01-01` 至昨日的可查询全历史，但首响应仍固定最多 30 条。用户可按月份、all/open/completed/locked 状态、精确日期或当前规范会话已揭晓国家筛选；锁定 country/flag 不进入查询源或响应。
- 三条版本化精选日期复用现有 unlock/play/review 状态且始终保持锁定答案隐藏。列表接近末尾时自动续载，同时提供 `Load older dates`；客户端以 AbortController 和请求版本避免查询串页，source revision 变化时从第一页重新建立快照。
- 游标为 30 分钟 session HMAC capability，绑定规则版本、filter、page size、最新日期、来源修订和末尾日期；篡改、跨会话、filter 变化、过期与来源变化 fail closed。Supabase 新增轻量 `id/date_key/created_at` 结果摘要读取，分页前不拉取所有 PNG/Replay；没有新表、migration 或第二事实源。
- 所有 Archive GET/unlock/detail success/error 使用 private/no-store、Cookie Vary、no-referrer 和 X-Robots noindex；筛选只在页面内存，不进入 URL/storage/share。浏览、搜索、筛选、续载、精选和 Dialog 均零权益、零概率、零商业化，只有既有明确 unlock 消费有效游玩获得的 Key。
- 聚焦 23/23、API 6/6、全量 582/582、typecheck、content gate、40 静态页 production build 与 diff 通过。1280×720 验证三列精选/查询、日期/月份/状态、锁定国家隐私和 30→90 自动续载；390×844 为单列、44px 控件、document/main 零横向溢出，两个视口 console warning/error 为 0。首页 SEO/favicon/正文布局保持 Increment 57 基线。
- 本增量尚未部署。真实 Supabase 大 unlocked/result 历史、查询计划、payload/RSS/P95、UTC 午夜 source revision、合并/删除竞态与 production smoke 仍是门禁；历史 Recall/Build 已由 Increment 59/60 另立规格并完成本地实现，认证运营精选编辑器仍是独立后续。

#### 2026-07-19 · Increment 59：Historical Archive Recall

- 已解锁 Archive 日期新增显式 Historical Recall 状态：available/active/completed 分别投影为 Start/Resume/Review Recall，与 Play/Review Draw 并列；锁定日期只显示 Unlock/Need a Key，不能推断或直达 Recall。一次永久 unlock 同时覆盖该日期 Draw 与 Recall，不重复消费 Key。
- `archive-recall-v1` 复用 `daily:${dateKey}` 的确定性三轮、共享服务器闪现/结构候选/区域调色/比较/结果与冻结 model provenance。每 owner/date 只允许一个 `mode="archive"` run；GET 是纯读，所有 mutation 重验永久 unlock，当前/未来/锁定日期和错误 date/mode/Pack 组合 fail closed。
- 完成 run 进入私密 Recall All/Archive Stats 与 deep analysis，分享沿用签名 Recall Share Center 并立即揭晓历史答案。Archive Recall 对 Growth、streak、Daily Ranking、Pack、Sticker、Trophy、Key、概率与保底全部零副作用；账户导出/删除覆盖，合并时 destination 同日期权威。
- `202607190012_archive_recall.sql` 增加 mode/date 约束、Archive 唯一索引、轻量摘要与 merge wrapper，RLS/执行权限继续 service-role-only。独立页面为 Breadcrumb + 唯一 H1，private/no-store/no-referrer、`noindex,nofollow`、无 canonical，也不进入 sitemap 或 Analytics。
- Archive Recall 聚焦 6/6、相关回归 18/18、最终全量 588/588、typecheck、content gate、40 静态页 production build 与 diff 通过。1280×900 与 390×844 浏览器确认 Archive/Recall 零横向溢出、锁定行不含 Recall URL、44–46px 控件、未授权直达禁用、控制台零 warning/error；首页 SEO/favicon/正文布局保持 Increment 58 基线。
- 本增量尚未部署。真实 migration 编译/回滚、RLS/RPC ACL、同日并发、unlock/merge/delete 竞态、长历史查询计划/P95、真实已解锁三轮与 production smoke 仍是发布门禁。Historical Classic Build 已由 Increment 60 关闭本地功能缺口；认证运营精选编辑器继续作为独立后续。

#### 2026-07-19 · Increment 60：Historical Archive Classic Build

- 已解锁 Archive 行新增 `Start / Resume / Review Build`，与 Draw/Recall 并列；锁定行不显示 Build URL。
  打开 `/archive/[dateKey]/build/` 与 GET 状态不创建 run，用户明确点击 Start 后才由严格 Archive variant
  创建每 owner/date 唯一 run，重复或并发创建恢复同一事实且不重复消费 Key。
- `archive-build-v1` 复用 19 个结构选项、编号区域调色、最多六次服务器反馈、100% 提前胜利和终态
  比较。服务端从永久 unlock 与确定性 Daily 映射推导 flag/puzzle，冻结 model version/SHA，并在每次
  mutation 重验历史日期、owner、mode/puzzle/null-Pack 和来源。
- 完成写入 `growth_steps_awarded=0`、`growth_reason=archive_no_growth` 与 processed timestamp，不调用
  Growth ledger，不改变 Ranking、streak、Bounty、Pack、Sticker、Trophy、Archive Key、概率或保底。
  结果页以明确零奖励提示替代 Growth 面板，并提供 Review Draw、Review Recall、Back to Archive 与
  Archive Build Stats。
- Build Stats 支持 `all|daily|practice|packs|archive`；Archive 周期/趋势按完成日分桶，history 保留历史
  题日，严格重算拒绝损坏的 date/puzzle/Pack/source/attempt/feedback/terminal 组合。Archive scope 无
  周训练目标写控件；聚合 share 仍是本地文本/PNG/system share，不创建单局公开 URL。
- `202607190013_archive_build.sql` 增加 mode/date 约束、每 owner/date 唯一/查询索引、轻量摘要与
  destination-authoritative merge wrapper；账户 summary/export/delete 覆盖 run/attempt。HTML document
  是 cookie-invariant client shell，private/no-store/no-referrer/noindex、无 canonical/sitemap/analytics，
  保留 Next 16 RSC `Vary` 且不含 Cookie；hydration 后 owner API 才使用 `Vary: Cookie`。
- 本地自动化、typecheck、content gate、40 静态页 production build、diff 与 1280×900/390×844
  浏览器闭环通过；两个视口无 document 横向溢出，主要动作 ≥44px，移动 Stats 表内部滚动，console
  warning/error 为 0。首页 title/description/canonical/robots/H1/JSON-LD/favicon/正文顺序保持原基线。
- 本增量尚未部署。真实迁移编译/回滚、RLS/RPC ACL、多连接 create/attempt/merge/delete、长历史
  query plan/P95、production OAuth merge、HTTP/SEO smoke 与部署审批仍是发布门禁。

#### 2026-07-19 · Increment 61：Content Release Draft & Deployment Provenance

- `content-snapshot-v2` 在原六域 canonical projection 中加入 reviewed local Flag path asset evidence。当前
  Portugal 官方 SVG 的 asset/revision/content SHA、权威 HTTPS source/publisher/retrieval/source SHA、
  license SPDX/evidence/notice 与 reviewer/date 都进入发布摘要；manifest/local object 一一对应、几何、来源、
  许可、摘要和 review 任一不合法即 fail closed。
- 历史 `content-release-2026-07-19-01` 保持原 `content-snapshot-v1` 与摘要不变；新的 Published
  `content-release-2026-07-19-02` append-only 锁定 `content-snapshot-v2`，当前摘要为
  `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。
- `npm run content:draft` 仅在 intentional content drift 时输出 `content-release-draft-artifact-v1`；干净
  snapshot、duplicate ID、倒退时间与非法域拒绝，且命令不写 repository、DB、Cookie 或玩家事实。
- `content-deployment-provenance-v1` 以 Ed25519 canonical signature 绑定 current Published release/digest/
  schema、preview/staging/production、40/64 hex revision、build ID、key ID 和 UTC。create 只从 CI 私钥环境读取
  PKCS8 DER，verify 只从独立公钥环境读取 SPKI DER，并对 expected environment/build/revision/key/current
  content 精确比较；私钥不进入 envelope、stdout、错误或页面。
- `/ops/content/` 仍是 Cookie-invariant、无 session/Set-Cookie/form/input/button/canonical/analytics/sitemap
  的只读 noindex 页面，只显示 release、六域摘要、Portugal source/license evidence、命令与 audit。HTTP
  使用 public/no-store、no-referrer 与 noindex/nofollow/noarchive/nosnippet。
- Content Release 聚焦 16/16（provenance 9/9）、全量 604/604、typecheck、content gate、40 静态页
  production build、HTTP/SEO 与 diff 通过。1280×900 三列与 390×844 单列均无 document/main 溢出，唯一
  H1、console warning/error 为 0；首页 metadata、canonical、robots、JSON-LD、favicon 与正文顺序不变。
- 本增量没有 migration、玩家 mutation、奖励或商业化逻辑，且尚未部署。认证 CMS v2、生产密钥生成/
  托管/轮换、CI/CD provider artifact 传递、Supabase/容量 smoke 与 deployment approval 仍是独立门禁。

#### 2026-07-19 · Increment 62：Authenticated Content Draft Review Workbench

- 新增完全独立于玩家账户的内容运营身份域。Google/Apple 使用 PKCE S256 与十分钟 signed attempt，运营会话使用
  独立 secret、32-byte bearer、digest-only storage 和八小时 HttpOnly Cookie；callback 丢弃 provider token、raw
  subject、email、name、avatar 与 profile。身份必须事先由 service role 预配置 active actor 和
  `editor | reviewer | publisher` 角色，未知/停用/无角色身份统一拒绝。
- `202607190014_content_operator_workbench.sql` 增加 operators、sessions、workflows、append-only events 与
  idempotency receipts；所有表启用 RLS 并撤销浏览器权限，只通过 service-role RPC 做原子 provisioning、session、
  workbench read 与 transition commit。Memory store 复制相同身份、并发、幂等和 lifecycle 语义供本地确定性测试，
  但不作为生产证据。
- Editor 导入 exact `content-release-draft-artifact-v1` 与 source revision；服务器严格校验 schema/extra keys、
  current Published base、六域顺序/摘要、digest、唯一 release ID 与 preparer。preparer/editor 才能 submit；不同 actor
  的 reviewer 才能 approve；reviewer 以 10–500 字原因 reject。UUID receipt 支持同义重放，换义与 stale revision
  冲突；每次变更有 row lock 和一条 append-only event，Rejected 不可重开。
- `/ops/content/manage/` 是 private/no-store/noindex 的 Cookie-invariant client shell，个性化 actor、roles、base、
  最新 50 条 workflow、六域摘要和私密 audit 只从 hydration 后 API 获取。Publisher 只看到 activation 未连接说明；
  Route/UI 都没有 Publish。公开 `/ops/content/` 仍保持 cookie-invariant、public/no-store 只读报告。
- workbench 聚焦 7/7、全量 611/611、typecheck、六域 content validation、41 静态页 production build、HTTP/SEO/
  Cookie invariance 与 diff 通过。1280×900 与 390×844 均完成未登录和已认证 Review/Approve 交互；无横向溢出，
  主要控件不少于 44px，console warning/error 为 0。首页 metadata、canonical、robots、H1、JSON-LD、favicon 与
  正文布局未改变。
- 本增量没有玩家 mutation、权益、奖励、概率或商业化副作用，也尚未部署。真实 provider approval、operator
  provisioning/revocation ceremony、secret rotation、migration compile/rollback、双连接 RLS/RPC ACL、并发
  transition、audit retention、proxy-log redaction、production smoke 与显式部署审批仍是硬门禁；素材上传已由下方
  Increment 63 本地补齐，调度/Worker/rollback 已由 Increment 64/65 补齐，素材注册已由 Increment 66 补齐；真实 key custody
  继续属于外部门禁。

#### 2026-07-19 · Increment 63：Reviewed Content Asset Intake

- Editor 可在认证工作台提交 `flag-source-reference` PNG 或受限静态 SVG；raw 上限 1 MiB，metadata 必须包含 flag code、
  内部 title、权威 HTTPS source/publisher/retrieval、licence name，以及 SPDX 或 licence evidence URL。JSON extra key、
  路径/Unicode 混淆文件名、MIME/扩展名/signature 不一致、非 canonical base64、0-byte、未来日期全部 fail closed。
- PNG 必须为单帧有效图；SVG 在 Sharp/libvips 前拒绝 DOCTYPE/entity、stylesheet、script/style、foreignObject、
  iframe/object/embed/image/use/link、event handlers、href/xlink、CSS URL/import 与所有外部引用。解码尺寸限定 16–4096、
  不超过 16M pixels。浏览器只获得重新栅格化、960×576 内不放大的 PNG preview；raw SVG/PNG、bucket/object key 无路由。
- `content-asset-intake-v1` 固定 uploaded draft → submitted review → approved，或 review/approved → terminal rejected。
  uploader/editor 才能 submit；不同 actor reviewer 必须明确记录 visualChecked 与 licenseChecked 才能 approve。所有动作要求
  active session/current role、same-origin、UUID request、exact revision、row lock、meaning digest、幂等 receipt 和一条
  append-only event；批准不注册 manifest、不创建 release、不解锁 Mexico、不激活 runtime、不部署或公开分享。
- `202607190015_content_asset_intake.sql` 建立私有 `vexle-content-intake` bucket、intake/event/receipt RLS 表，以及
  service-role-only workbench/get/receipt/preview/commit RPC。Supabase adapter 用 unique internal key 写 source/preview，并在
  preview/DB 失败时 best-effort cleanup；workbench projection 只包含 evidence、audit 和鉴权 preview path。
- `/api/v1/ops/content/assets`、`.../:assetId/transitions` 与 `.../:assetId/preview` 继承运营 Cookie、private/no-store、
  Cookie Vary、no-referrer、noindex；preview 增加 inline PNG、CSP sandbox、nosniff 与 digest ETag。`/ops/content/manage/`
  增加 daisyUI Fieldset/File Input/Card/List/Alert/Badge/Button 表单、队列、checks、reject reason 与批准后 no-activation 提示。
- 本地素材专项 7/7、内容运营相关 30/30、全量 618/618、typecheck、content gate、41 静态页 production build、HTTP/SEO/
  diff 通过。1280×720 与 390×844 真浏览器完成 upload → submit → independent review checks → approve；document/main/Card
  无横向溢出、控件最小 44px、preview contained、无 Publish/raw download，console logs 为空。首页 metadata、canonical、
  robots、唯一 H1、JSON-LD、favicon 与正文布局未改变。
- 本增量尚未部署。真实 bucket lifecycle、malware/content scanning、rate limit/orphan cleanup、retention/deletion、service
  key/operator secret rotation、migration compile/rollback、Storage/RLS/RPC ACL、双连接并发、proxy-log redaction、incident
  audit export、真实 provider、production smoke 和显式部署审批仍是硬门禁。scheduled activation/rollback 与 Worker 已由
  Increment 64/65、素材注册已由 Increment 66 在本地补齐；真实 key custody 与 Mexico authorization 仍是外部门禁。

#### 2026-07-20 · Increment 64：Controlled Content Activation Orchestration

- Publisher 在私有工作台粘贴完整 CI-signed Ed25519 provenance，选择 Staging/Production 与调度时间。服务端重新验签并要求
  current Published release/digest/schema、environment、source revision、build/key ID 与 build UTC 精确一致；browser 不能签名、
  运行 shell、直接调用 provider/cache 或修改 runtime。
- `content-activation-plan-v1` 采用 scheduled/claimed/succeeded/failed/cancelled、十分钟 lease/reclaim、UUID meaning receipt、
  exact revision 与 append-only event。单环境最多一个 live plan；Production 要求七日内同 build 成功 Staging。
- Worker 使用独立 Bearer secret 和 Authorization Vary claim/ack。成功必须回传 provider deployment、相同 source revision、
  `content-release,daily,events,packs,bounties,flags,grades` 全部 cache tags、单调时间、精确 environment origin 与 passed smoke；
  只有 production success 原子更新 operational active pointer。
- Cancel 只允许未 claim scheduled plan。Rollback 不复活旧行，而是锁定当前 active 和更早 succeeded production target，复验
  目标 signature，复制 target/provenance 并建立新的 production plan，再走相同 Worker 流程。
- `202607190016_content_activation_orchestration.sql` 增加 plan/event/receipt/state RLS 表、partial unique live index、
  `FOR UPDATE SKIP LOCKED` due queue 与 service-role RPC。Browser 投影移除 raw signature/claim ID/worker request ID；错误和成功
  均 private/no-store、no-referrer、noindex。
- 工作台新增响应式 schedule/rollback/cancel/history Cards，使用 daisyUI semantic components，控件至少 44px、长 digest 可换行；
  文案明确“schedule durable work”而不是点击即 Publish。本地 Activation 6/6、内容运营 36/36、全量 624/624、typecheck、
  `content:validate`、diff 与 41 页 production build 全部通过，最终产物无临时 QA route。1280×720 双 Card、390×844 单列、
  取消排期 UI→API、document root 零横向溢出、44px 操作和零 console warning/error 已实测。匿名 Browser GET 仅返回
  `authenticated:false` 安全投影，Worker 无 Bearer 的合法请求返回 401，private/Vary/no-referrer/noindex headers 正确；首页
  title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 保持不变。
- 当前未部署。真实 Postgres migration compile/rollback、RLS/RPC 双连接竞态、KMS/HSM 与 rotation、CI/CD artifact custody、
  provider/cache credentials、真实 staging/production smoke、rollback/incident drill、日志脱敏和显式部署审批仍是硬门禁。

#### 2026-07-20 · Increment 65：Vercel Content Deployment Worker

- 新增固定 `https://api.vercel.com` 的 server-only Worker 和安全 CLI；一个进程只处理显式 Staging 或 Production，idle claim
  不访问 provider。所有 token、project/name/team、numeric GitHub repo/ref、origin 和 timing 在网络请求前严格校验，Vercel
  bearer 不能通过配置重定向。
- 创建前按 project、exact signed SHA、environment、plan/build/rules metadata 搜索已有 deployment；零匹配才单次
  `forceNew=1` 创建，一匹配恢复，多匹配 fail closed。丢失 create 响应会再次恢复而非盲目重试；READY 后继续重验
  deployment ID、project、target、Git SHA、safe hostname 与 metadata。
- Claim 新增 same-claim/new-request/exact-revision 的十分钟 lease renewal、`lease_renewed` append-only event 和私有 renew API；
  Memory/Supabase store、service 与 migration commit RPC 同步支持 renew，过期、替换、终态或 stale claim 不能续期/ack。
- Provider READY 后一次清理七个 ordered cache tag，Staging 映射 preview、Production 映射 production；精确环境 root smoke
  禁止重定向并要求 200、HTML、Vexle title、final URL 相同和 256 KiB 上限。任何 terminal/mismatch/cache/smoke 失败只 ack
  稳定无秘密 failure，全部通过才提交原有 deployment/cache/smoke success evidence。
- Worker 13/13、Activation + Worker 19/19、全量 637/637、typecheck、内容锁、diff 与 41 页 production build 已通过；
  digest 仍为 `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。本增量没有页面、
  SEO/sitemap、玩家、分享、成长、权益、概率、奖励或商业化代码变化，也没有发起真实 Vercel/Supabase 调用。
- 当前仍未部署。真实 `202607190016` compile/rollback、RLS/RPC grants、双 Worker renew/reclaim 竞态、least-privilege Vercel
  credential、project/repo/team、Staging alias、cache tag attachment/invalidation、quota/rate limit、secret rotation、proxy-log
  redaction、Staging canary、Production smoke、rollback incident drill 与显式部署审批仍是发布门禁。

#### 2026-07-20 · Increment 66：Reviewed Content Asset Registration

- 新增 `flag-path-asset-geometry-v1`、`content-asset-registration-v1`、`content-asset-registration-artifact-v1` 与
  `content-asset-registration-bundle-v1`。Editor 只能绑定 exact approved intake revision；来源、digest 与 licence 由服务端复制，
  候选只接受 300×180 absolute structured geometry 并通过既有 `flag-scene-v2` compiler/limits。
- Registration 采用 `draft → review → approved|rejected`、preparer/reviewer 分离、geometry/licence 双检查、UUID request、exact
  workflow/source revision、meaning digest、row lock、receipt 与 append-only event。source withdrawal、stale、自批、换义 replay、
  geometry/artifact/manifest drift 均 fail closed；队列不返回 raw geometry 或完整 artifact。
- 新增四条 operator-private API、server-generated structured PNG preview 与 approved bundle attachment，以及
  `202607200001_content_asset_registration.sql` 的 RLS registration/event/receipt 表和 service-role-only RPC。浏览器仍不写 Git、
  不持有 raw upload/storage key/secret、不创建 Release Draft、不 schedule/deploy，也没有 Publish 按钮。
- Repository registry 拆成独立 `manifest-data.json`、`asset-modules.json` 与静态 `reviewed-assets.ts` import map；运行时按 asset ID
  和 `(flagCode, revision)` 交叉校验。`npm run content:asset:apply -- --bundle <file>` 为零写入 dry-run，显式 `--apply` 才确定性
  生成 asset module 并更新三个 registry 文件。重复 ID/版本和同旗非递增版本拒绝，更高 revision 追加且保留旧证据。
- 只有 apply 后真实 `flags.reviewedAssets` snapshot drift 才允许既有 `content:draft` 生成 Draft；后续仍须独立 DB review、signed
  activation 与 Worker。登记不自动接入 `flagCatalog`，不绕过 publication gate，Mexico 继续等待 SEGOB 授权。
- Workbench 采用 daisyUI Fieldset/File Input/Card/List/Alert/Badge/Button/Checkbox。最终 1280px 两 preview 双列、390px 单列，
  document/main/section 无横向溢出、主要控件 44px、console warning/error 为 0；私有页 noindex/无 canonical/gtag，首页 SEO、
  favicon 和正文顺序保持基线。
- Registration 8/8、全量 645/645、typecheck、content lock、diff 与 41 页 production build 全部通过。临时 repository fixture
  证明 dry-run 零写、apply 四文件、重复拒绝、同旗新版本保留历史，以及 Content Snapshot digest 的真实变化；当前权威 digest
  仍为 `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。
- 本增量不修改玩家、分享、成长、概率、保底、权益、奖励或商业化，也没有真实 Supabase/Vercel 调用或部署。真实 migration
  compile/rollback、RLS/RPC ACL/双连接 race、secrets、仓库 review、Staging canary、Production smoke、rollback drill 与显式审批
  仍是上线门禁；Mexico authorization 为独立外部事项。

#### 2026-07-20 · Increment 67：UTC Daily Draw Top 100

- Draw `/#daily-ranking` 收口为当前 UTC 日唯一榜单，并以首页绘图工具台右侧的 sticky List 呈现；有效玩家默认公开并可明确退出，空昵称使用不含登录标识的 `Player NNN`，公开行最多 100 个，`participantCount`、`publicEntryCount` 与完成后本人私密名次继续覆盖完整合法池。旧 `/rankings/daily/` 固定返回 private/no-store 404，不提供独立文档或跳转；Recall 与 Private League 的七日榜保持不变。
- 排名只接受当前评分算法、确定性当日旗帜、有效模型来源、Daily publication gate 和 `[00:00, 24:00)` UTC 完成时间内的 Daily result；旧算法、Practice、Archive、跨日、错误旗帜和 stale model 均 fail closed。同分按有效完成时间和不公开稳定键排序。
- GET 无参数与 `period=today` 等价，`period=7-days` 和其他周期返回私密 `400 INVALID_RANKING_PERIOD`。成功/错误与 profile mutation 都使用 `private, no-store`、`Vary: Cookie` 和 `Referrer-Policy: no-referrer`。
- 响应新增 `nextDailyAt`。首页侧栏首次加载、同页 Daily 保存事件、手动刷新、focus/visibility 恢复和 UTC 边界都会取消旧请求并重新读取；新旗帜日立即切换到当天公开榜，不轮询，也不保留昨日榜面；当天国家和访客私密结果仍等到本人完成后返回。
- Daily 结果面板将排行榜提升为始终可见的次级 `View today's Top 100` 锚点入口；Draw 七日 Tabs/聚合列已移除，桌面右侧 List 与窄屏堆叠 List、主动昵称、Sticker、Profile 和随时退出保持不变。首页 SSR/RSC 不含任何 viewer 数据。
- 本增量不新增表、迁移、成长、概率、保底、Archive Key、Pack access、Sticker/Trophy 发放或商业化路径；继续使用 `results_daily_once` 与现有 Daily 排名索引。Mexico 仍由 Daily publication gate fail closed，真实 Supabase staging/容量/部署仍需显式审批。
- 2026-07-21 产品调整取消 Draw 公共榜的完成门禁并改为默认公开：未完成访客可见公开安全榜名和成绩；未设置昵称时使用 `Player NNN`，显式 opt-out 继续私密。当天国家与访客私密结果仍按本人完成状态隔离。原 Increment 67 的门禁与 opt-in 验收由该规则替代。

### 5.7 Research Sources

- `docs/VEXLE-ORG-UX-FLOW.md`，2026-07-17 浏览器实测。
- `docs/PRD.md`，当前产品实施基线。
- `docs/research/components/daily-recall-handoff.spec.md`，Increment 33 的状态、隐私、账户、权益与无自动开始权威契约。
- `docs/research/components/draw-challenge.spec.md`，Increment 34 的 lifecycle、current Daily fairness、atomic entry、Growth、account/privacy/SEO 与 UX 权威契约。
- `docs/research/components/replay-challenge-handoff.spec.md`，Increment 35 的单实例 handoff、dialog/focus、视频隐私、响应式与零权益权威契约。
- `docs/research/components/draw-challenge-rematch.spec.md`，Increment 36 的唯一权威契约，覆盖 participant-only 入口、线性 child、fresh entry、并发/replacement、Growth、隐私与非目标。
- `docs/research/components/draw-challenge-chain-history.spec.md`，Increment 37 的唯一权威契约，覆盖 participant-only 历史、Round/Attempt、显式取消、最小投影、64 条容量与 fail-closed 边界。
- `docs/research/components/live-event-pack.spec.md`，Increment 38 的唯一权威契约，覆盖 UTC `[startsAt, endsAt)`、公开 Event 投影、无个人 grant 的 Pack overlay、Draw 精确结束边界、Recall/Build 30 分钟宽限、SEO/sitemap 与零商业化边界。
- `docs/research/components/daily-bounties.spec.md`，Increment 39 的冻结 board、独立结果、显式 claim、临时 grant、账户生命周期、SEO 与零商业化权威契约。
- `docs/research/components/growth-hub.spec.md`，Increment 40 的私密 Growth 投影、UI 状态、claim 安全、SEO、响应式与验证门禁权威契约。
- `docs/research/components/friend-invites.spec.md`，Increment 41 的个人 capability、明确接受、共同 Challenge 聚合、账户生命周期、零权益、SEO 与响应式权威契约。
- `docs/research/components/private-leagues.spec.md`，Increment 42 的容量、邀请、审批、Daily 排行、退出快照、成员资料、账户生命周期、零权益、SEO 与响应式权威契约。
- `docs/research/components/party-draw-battle.spec.md`，Increment 43 的房间、Ready、评分/伤害、重连、隐私、Growth、SEO、响应式与验证门禁权威契约。
- `docs/research/components/party-recall-battle.spec.md`，Increment 44 的模式/难度、同步闪现、viewer 投影、Draw 复用、配置幂等、零商业化、SEO、响应式与验证门禁权威契约。
- `docs/research/components/party-spy.spec.md`，Increment 45 的精确四人容量、角色/提示隔离、四轮区域轮换、服务端裁剪、私密投票、账户生命周期、零商业化与发布门禁权威契约。
- `docs/research/components/party-flag-pools.spec.md`，Increment 46 的 Host eligibility、不可变 snapshot、Ready reset、Event/Growth 生命周期、隐私、零权益副作用与发布门禁权威契约。
- `docs/research/components/party-recap.spec.md`，Increment 47 的私密完整战报、逐人同意、Host 发布/轮换/撤销、公开字段白名单、本地卡、隐私、零权益与发布门禁权威契约。
- `docs/research/components/social-safety.spec.md`，Increment 48 的已知对象 eligibility、viewer-scoped subject capability、举报/屏蔽、Friend/League 投影、账户生命周期、隐私、零权益与发布门禁权威契约。
- `docs/research/components/collectible-sharing.spec.md`，Increment 49 的独立 Sticker/Trophy 分享投影、本地文本/系统分享/1080×1350 PNG、隐私、零权益与发布门禁权威契约。
- `docs/research/components/public-profile.spec.md`，Increment 50 的独立 consent、严格公开投影、链接生命周期、Social Safety、账户生命周期、SEO、响应式与发布门禁权威契约。
- `docs/research/components/private-activity-inbox.spec.md`，Increment 51 的权威事件投影、opaque key、read receipt、账户生命周期、零权益、SEO、响应式与发布门禁权威契约。
- `docs/research/components/practice-attempt-timeline.spec.md`，Increment 52 的既有 results 复用、最小列表/按需详情、稳定快照分页、旧比较复看、账户生命周期、零权益、SEO、响应式与发布门禁权威契约。
- `docs/research/components/grade-flagpole-result.spec.md`，Increment 53 的版本化 Grade 快照、回填/不可变性、fresh-only 分数/旗杆动效、静态恢复、reduced-motion、零权益、SEO 与发布门禁权威契约。
- `docs/research/components/community-changelog-support.spec.md`，Increment 54 的版本化 Changelog、一次性更新提示、支持路由、本地 reference、官方渠道 fail-closed、外链隐私、SEO 与发布门禁权威契约。
- `docs/research/components/content-release-registry.spec.md`，Increment 55 的六域 canonical snapshot、SHA-256 lock、双人审批、append-only audit、rollback new Draft、只读运营审计页与认证写后台非目标权威契约。
- `docs/research/components/oauth-account-linking.spec.md`，Increment 56 的 provider 配置、PKCE/state、最小 identity、显式 review/merge、冲突/退出、账户生命周期、SEO、响应式与发布门禁权威契约。
- `docs/research/components/long-term-stats-trends.spec.md`，Increment 57 的 UTC 月桶、滚动/同比窗口、三量纲、纯投影、隐私、响应式与容量门禁权威契约。
- `docs/research/components/archive-discovery.spec.md`，Increment 58 的全历史过滤、锁定答案隐私、精选日期、稳定游标、渐进加载、响应式与容量门禁权威契约。
- `docs/research/components/archive-recall.spec.md`，Increment 59 的历史 Recall 唯一 run、解锁权限、确定性三轮、零权益、Stats/分享、账户生命周期、响应式与发布门禁权威契约。
- `docs/research/components/archive-build.spec.md`，Increment 60 的历史 Build 唯一 run、纯读入口、六次反馈、零成长终态、Archive Stats/历史、账户生命周期、响应式与发布门禁权威契约。
- `docs/research/components/content-release-provenance.spec.md`，Increment 61 的 intentional-diff Draft、reviewed Flag asset 来源/许可、Ed25519 build provenance、精确环境验证、只读 Ops 与生产密钥边界权威契约。
- `docs/research/components/content-operator-workbench.spec.md`，Increment 62 的独立运营身份、service-role 角色、数据库 Draft review/approve/reject、幂等/并发、私有 workbench、无 Publish 与生产门禁权威契约。
- `docs/research/components/content-asset-intake.spec.md`，Increment 63 的私有 PNG/静态 SVG intake、静态内容校验、安全 PNG preview、独立 visual/licence review、对象存储/RLS/API/响应式与发布门禁权威契约。
- `docs/research/components/content-activation-orchestration.spec.md`，Increment 64 的 signed activation、Staging promotion、Worker outbox/evidence、cancel/reclaim、production pointer、rollback、RLS/API/响应式与上线门禁权威契约。
- `docs/research/components/vercel-content-deployment-worker.spec.md`，Increment 65 的固定 Vercel origin、exact-SHA create/recovery、lease renewal、cache purge、bounded smoke、CLI/秘密边界与发布门禁权威契约。
- `docs/research/components/content-asset-registration.spec.md`，Increment 66 的 approved intake 绑定、structured geometry、独立审核、private preview/bundle、deterministic repository apply、snapshot drift、响应式与上线门禁权威契约。
- https://vexle.org/，Draw、Recall、Party、Packs、World Map、Account 当前界面。
- https://vexle.org/faq，账号、评分、Build 和数据规则。
- https://vexle.org/changelog/，World Map、Packs、Stickers、Replay 与评分更新。
- https://vexle.org/changelog/challenger/，等级、Flash Recall、Leagues、Bounties、Stats、Party 新模式与跨设备更新。
- [Jordan Constitution（官方 PDF）](https://www.ipa.gov.jo/EBV4.0/Root_Storage/AR/EB_Info_Page/dostor_english.pdf)，国旗比例与七角星尺寸。
- [Lao National Assembly · About the Lao PDR](https://na.gov.la/about-the-lao-pdr/?lang=en)，红蓝带比例与中央白色圆盘尺寸。
- [Government of Niger · Le Niger](https://www.gouv.ne/index.php/98-le-niger)，橙白绿三色与中央橙色圆盘。
