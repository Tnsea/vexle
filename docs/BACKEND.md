# Vexle 后端交付说明

- 实施基线：Deployed Increment 67 + Advanced Product Launch（Production `8302d4f` 已开放 UTC Daily Draw Top 100、密码账户、国家 slug、高级页面/API 及全部一百个审核指南；100-guide 国家目录、十个新增 canonical 与 sitemap 已于 2026-07-22 完成线上验证；真实 Supabase 增量迁移、生产凭据闭环、Mexico 授权与正式发布验收仍待完成）
- 最后更新：2026-07-22
- Increment 36 唯一权威契约：`docs/research/components/draw-challenge-rematch.spec.md`
- Increment 37 唯一权威契约：`docs/research/components/draw-challenge-chain-history.spec.md`
- Increment 38 唯一权威契约：`docs/research/components/live-event-pack.spec.md`
- Increment 39 唯一权威契约：`docs/research/components/daily-bounties.spec.md`
- Increment 40 唯一权威契约：`docs/research/components/growth-hub.spec.md`
- Increment 41 唯一权威契约：`docs/research/components/friend-invites.spec.md`
- Increment 42 唯一权威契约：`docs/research/components/private-leagues.spec.md`
- Increment 57 唯一权威契约：`docs/research/components/long-term-stats-trends.spec.md`
- Increment 58 唯一权威契约：`docs/research/components/archive-discovery.spec.md`
- Increment 59 唯一权威契约：`docs/research/components/archive-recall.spec.md`
- Increment 60 唯一权威契约：`docs/research/components/archive-build.spec.md`
- Increment 61 唯一权威契约：`docs/research/components/content-release-provenance.spec.md`
- Increment 62 唯一权威契约：`docs/research/components/content-operator-workbench.spec.md`
- Increment 63 唯一权威契约：`docs/research/components/content-asset-intake.spec.md`
- Increment 64 唯一权威契约：`docs/research/components/content-activation-orchestration.spec.md`
- Increment 65 唯一权威契约：`docs/research/components/vercel-content-deployment-worker.spec.md`
- Increment 66 唯一权威契约：`docs/research/components/content-asset-registration.spec.md`
- Increment 67 唯一权威契约：`docs/research/components/daily-ranking.spec.md`
- Increment 43 唯一权威契约：`docs/research/components/party-draw-battle.spec.md`
- Increment 44 唯一权威契约：`docs/research/components/party-recall-battle.spec.md`
- Increment 45 唯一权威契约：`docs/research/components/party-spy.spec.md`
- Increment 46 唯一权威契约：`docs/research/components/party-flag-pools.spec.md`
- Increment 47 唯一权威契约：`docs/research/components/party-recap.spec.md`
- Increment 48 唯一权威契约：`docs/research/components/social-safety.spec.md`
- Increment 49 唯一权威契约：`docs/research/components/collectible-sharing.spec.md`
- Increment 50 唯一权威契约：`docs/research/components/public-profile.spec.md`
- Increment 51 唯一权威契约：`docs/research/components/private-activity-inbox.spec.md`
- Increment 52 唯一权威契约：`docs/research/components/practice-attempt-timeline.spec.md`
- Increment 53 唯一权威契约：`docs/research/components/grade-flagpole-result.spec.md`
- Increment 54 唯一权威契约：`docs/research/components/community-changelog-support.spec.md`
- Increment 55 唯一权威契约：`docs/research/components/content-release-registry.spec.md`
- Increment 56 唯一权威契约：`docs/research/components/oauth-account-linking.spec.md`

> **当前玩家账户覆盖（2026-07-20）：** 对外玩家界面只收集一个“用户名或邮箱”登录标识和密码，注册与登录共用该标识；标识不验证，不接邮件服务，不发送验证码，也不提供邮件找回。密码只保存随机盐、版本化 scrypt 哈希；返回登录复用 `account-merge-v2` 合并游客进度。注册/登录使用 HMAC 摘要键的数据库权威速率限制，原始标识/IP 不写入限制表。玩家 OAuth 路由固定返回 404；既有 identity 与恢复哈希仅作历史兼容，运营者身份域不受影响。

> **默认运行范围：** Recall、Build、Packs、Events、Bounties、Growth、Archive、Map、Gallery、Stats、Party、Challenge、社交及相关 API 默认开放；`NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES=0` 仅作为紧急回滚。当前本地与生产目录均使用 100 面 `flag-model-v5`；国家发布门禁仍可独立排除具体国家。玩家 OAuth、独立 Daily 排行内页与 Mexico 门禁不受高级开关影响，继续 fail closed。应用和本次十页扩展已经部署，但这不等于真实 Supabase 增量迁移、权限、容量、凭据、staging、rollback 与端到端生产数据验收已经完成。

> **当前发布解释：** 应用路由与一百个国家指南已在 Production `8302d4f` 部署并可访问；十个新增页面、其 canonical 与 100-guide sitemap 已于 2026-07-22 完成线上验证。下文 Increment 的“尚未部署”是增量完成当日的历史状态，现役发布事实以 `docs/IMPLEMENTATION-ROADMAP.md` 为准。

## 当前范围

当前后端覆盖 UTC 每日题、随机练习题、Practice Skip、防剧透结构提示、`spatial-colour-v4` 服务端 core/semantic 评分与持久化解释、当前本地与生产 100 面 `flag-model-v5` canonical SHA-256 来源，以及历史 90 面 `flag-model-v4`、89 面 `flag-model-v3`、86 面 `flag-model-v2` 和 78 面 `flag-model-v1` 精确解析、版本化 Grade、每日结果幂等、刷新恢复、Today/Best/Streak、个人最佳、同模型当天百分位、下一次 Daily 的服务器时间，以及彼此隔离的 Draw 0–100、Recall 0–450 与 Classic Build Stats。Build Stats 包含 All/Daily/Practice/Packs/Archive、四周期、连续 30 个 UTC 日期、当前周、七档尝试分布、严格来源重算、签名快照私密历史和本地聚合分享。系统另有默认公开且可 opt-out 的 Draw Daily Ranking、独立 opt-in 的 Daily Recall Ranking、匿名数据删除，以及 Draw 与 Recall 两套签名分享。v5 延续 v4 的结构图形、关键徽记和纯装饰独立语义及自适应一对一匹配；历史 v1–v4 结果保留原值。`recall-v1`、`classic-build-v1` 已支持 Daily、Practice、Pack 与已解锁 Archive 日期，并冻结精确模型来源；Recall 完成态另有纯只读、UTC 重置前字段级净化的 Share Center。`growth-v2` 统一处理有效游玩、服务器安全随机判定、12 步保底、新手 Pack、待领取候选、Archive Key 和访问授权。Packs 列表/详情、服务端授权消费、Pack Draw/Recall/Build、85 分 Sticker、全册 Trophy 与 Pack 分享均已接通；冻结内容包仍由 89 面模型分布在 5 个 Open Pack 与 7 个 Growth Pack。Archive 已支持从 2020-01-01 到昨日的全历史月份/状态/搜索、精选日期与稳定续载；一次永久解锁覆盖 Historical Draw、Recall 与 Build，三种玩法各自恢复和复看。Historical Recall/Build 均不进入当前竞赛或成长，Build 以 `archive_no_growth` 终态明确记录零权益。当前玩家账户通过一个用户名或邮箱登录标识加密码连接规范账户，并保留跨浏览器会话、无指纹设备列表、单设备撤销、JSON 导出和全账户删除；玩家 OAuth 路由已停用，旧 identity、恢复码与 Apple 数据类型仅在服务端兼容。World Map 已从规范 Draw 结果派生 247 个实体，其中生产目录有 100 个当前可玩；私密 Gallery 已接入 Visible/Hidden、稳定 revision 游标分页、逐项隐藏/恢复、1–24 张选择 ZIP、同会话 WebP 缩略图与原图所有权校验，Sticker 装备和 Trophy 收藏架也已经接入。生产应用已使用 100 面目录；十个新增页面已部署并完成线上验证。密码账户的新标识迁移仍须在真实 Supabase staging 编译、执行并验证，且尚无完整生产迁移凭证。产品保持零商业化：分享、查看 Stats/排行/私密历史、Gallery 浏览/隐藏/恢复/导出、加入或退出公开榜、下载、邀请、OAuth 与 Historical Build 操作不产生成长步数、概率、保底、Archive Key、Sticker、Trophy 或 Pack 权益，权益只来自合资格有效游玩。

Daily 私密读取使用独立轻量模块，不把评分、Bounty 或提交路径装入该 Serverless 冷启动。新 UUID 直接生成必为空的 Daily 投影；已有 raw session 在同一网络轮次并行执行 `resolve_account_session` 和 raw owner 的 Daily/Stats/Recall 读取，解析到不同规范 owner 时才丢弃 raw 投影并安全重读。幂等 session create/touch 使用 Next `after` 在响应发送后完成，所有后续 mutation 仍通过既有 session helper 在业务写入前再次确保行存在；直接 Route Handler 测试没有 after-context 时同步回退。Daily Stats 分页在不足一页时立即结束，不再发送尾随空查询。成功响应继续 `Cache-Control: private, no-store`、`Vary: Cookie`，并返回不含查询或身份细节的 `Server-Timing: daily;dur=...` 与 `X-Vexle-Daily-Duration`。

Increment 43 新增 `party-draw-v1` 私密实时 Draw Battle：Host 加最多五位朋友可通过高熵邀请或八位短码明确加入，2–6 位 Ready 玩家使用同一冻结旗帜完成最多十轮、每轮 90 秒的服务器权威绘画与评分。所有玩家从 100 Health/0 Points 开始；最高分得 1 Point，其他玩家按分差扣 Health，0 Health 淘汰，终局按 Points、Health、最近轮分和稳定加入序排序，唯一存活者始终获胜。HTTP mutation 配合有序 SSE 通知，刷新/断线恢复不会创建座位、提交、推进或发放 Growth；草稿和未锁定作品只对本人可见。Party 结果不进入通用 result、Stats、排行、Gallery、Map、Replay、分享或收藏，只有至少一次有效服务器评分提交的完整参赛者在比赛 completed 时各获得一次幂等 `sourceType="party"` Growth 来源。

Increment 44 在同一私密房间状态机加入 `party-recall-v1`，不复制第二套对战账本。Host 可在 lobby 阶段配置 `draw | recall`；Recall 的 `easy | medium | hard` 只控制 3,500/2,500/1,500ms 的同步闪现，语义配置变化会在一个 mutation 中清空全部 Ready、增加 sequence 并发出最小事件。Recall round 使用服务器写入的 prepare/flash/drawing/lock 时间线，viewer 只有在 active、合资格且处于闪现窗口时才获得 `flashTarget`；drawing 开始后恢复只返回现有 puzzle workspace，不再返回可渲染 reference。草稿与提交在 `starts_at` 前由服务和数据库共同拒绝。评分、分差伤害、Health/Points、淘汰、终局、Growth、merge/export/delete 与 30 日保留继续复用 Draw Battle；单人 `recall-v1` 的结构区域和 0–450 统计不进入 Party Recall。

Increment 45 在相同状态机加入 `party-spy-v1`：lobby 最多且开始时必须正好四名 connected/active/Ready 玩家，四轮分别冻结一名 Spy、四个 join-order 轮换区域与 prepare/briefing/45 秒 turns/30 秒 vote 时间线。Operative 只在 briefing 得到参考旗；Spy projector 不构造 puzzle，只返回粗粒度布局/颜色提示。当前玩家独占 nonce/draft/submit，服务器将 900×540 PNG 再裁剪为只有其 2×2 区域不透明；已锁区域不可改，超时/离开为空白。投票按 voter 唯一且禁止 self，结果前只投影本人 ballot；至少两名 operative 投中才抓获。Spy 使用 Points/escape/correct-vote/join-order 排序，不使用 Draw Health 伤害；完成只复用现有一次性 Party Growth。

`202607190003_party_spy.sql` 新增 matched mode/rules/capacity、confidential round 字段、immutable region/vote 表、safe events/receipts，以及 create/join/mutate/state/draft/submit/vote/export/merge/delete RPC。新表开启 RLS，浏览器角色没有 table/RPC grant，只有显式 service-role business RPC。Memory adapter 与 Supabase adapter 保持相同 viewer、截止时间、幂等、离开/断线/关闭和账户生命周期语义；真实 SQL 编译仍属于 staging 门禁。

Increment 46 在 Party 房间上加入 `party-pool-v1`。Host-only eligibility 解析 Classics、Whole World、永久且未撤销的 Growth grants 与当前精确版本 Live Event；participant configure 在读取 entitlement 前拒绝。lobby 保存 pool type/key/version/title、唯一 flag code snapshot 与 SHA-256 digest，语义变化清空 Ready，相同 poolId 保持幂等；start/advance 只消费 snapshot，后续 Event 到期或 Host 权限撤销不改变既有房间。公开邀请只返回 title/count，账户导出只返回 type/title/version/count，不返回 codes、digest、内部 Pack/Event key 或 Host entitlement。

`202607190004_party_flag_pools.sql` 增加 pool 列、不可变/容量/类型约束、Classics backfill、round membership trigger，并替换 create/mutate RPC 以原子保存 snapshot、兼容旧 Classics request digest 和在事务内复核永久 Growth grant。新约束与 RPC 继续仅向 service role 开放；Memory/Supabase adapter、API、UI 与测试共享同一池合同。真实 SQL 编译、RLS/RPC ACL 与 entitlement/到期双连接竞态仍属于 staging 门禁。

Increment 47 新增 `party-recap-v1`。completed Draw/Recall/Spy 的原参与者可读取所有 result rounds、standings、真实提交或缺交占位；Spy 只投影四区 composite、caught/escaped 与 operative 命中总数，不读取个人 ballot。逐人 consent 默认缺失，私密响应只返回 `n/n` 与本人状态；全员同意后仅 completion-roster Host 可 publish/rotate/revoke。公开 capability 由独立 secret-derived HMAC 生成，存储仅保存 domain-separated SHA-256 digest，最长 30 天且不超过源 Party 保留期；任一 withdraw、Host revoke、玩家 deletion 或源数据失效都会 fail closed。

`202607190005_party_recap.sql` 增加 consent/publication 表、扩展幂等 receipt action、私密/公开 read RPC、consent/publication mutation RPC、删除撤销 trigger 和仅含本人 Recap 状态的 account export。新表开启 RLS，浏览器角色没有表/RPC权限，业务 RPC 只授予 service role。公开 Route Handler 不读取/创建 session、不设置 Cookie、使用 no-store/no-referrer/noindex；服务层再将内部 rows 投影为无 ID/digest/timeline/ballot/entitlement 的白名单。查看、同意、发布、复制、分享与本地 PNG 均不调用 Growth 或任何权益写路径。

Increment 48 新增 `social-safety-v1`。只有 connected recovery profile 可以读取或修改状态；Friend 与 League 私密投影仅为当前实际可操作的对象下发 viewer-scoped 43 字符 HMAC `safetySubjectKey`。服务端不能按昵称、邮箱、账户 ID 或 capability token 任意查人，key 也不会进入 URL、公开文档、metadata、analytics、日志、导出或错误响应。

Directed block 在读取语义上形成对称 pair barrier：Friend Account 投影从双方移除既有连接，`accept_friend_invite_v1` 在 canonical anonymous-session 锁内、返回 existing pair 之前重验 active block；League 仍保留成员数、排名、退出快照与有效 Daily facts，但双方互见名称为 `Blocked member`、`profileAvailable=false` 且不再收到新的 subject key。unblock 不重建事实，只让未删除的既有 Friend/League 投影重新可见。

举报要求固定 source/reason、可选 500 Unicode 字符纯文本说明、UUID payload-bound receipt、24 小时同 reporter/subject/source/reason 去重和每 UTC 日 20 条新举报上限；block 上限为每 owner 100 条 active directed rows。成功与代表性错误均 private/no-store、Cookie Vary、no-referrer；GET 不创建 session，POST 使用严格同源 JSON 与 512/1,024-byte 硬上限。报告状态固定 `received`，不会自动制裁、通知、公开标记或调用权益写路径。

`202607190006_social_safety.sql` 增加 block/report/receipt 表、viewer-safe read/mutation RPC、Friend accept 防护、League/Friend 投影支持、merge/export/delete trigger 与 service-role-only 权限；浏览器角色无表或 RPC grant。merge 会去 self、折叠 directed block、保留最早 active 时间并合并 24 小时报告窗；export 只含本人 active block 名称快照/时间及本人报告 reason/source/time/status，不含 note、subject key、规范 ID、report/receipt ID 或他人报告。full deletion 删除任一方向 block、本人发出或针对本人的报告和相关回执。Memory/Supabase adapter 使用同一合同；真实 SQL 编译与竞态仍属于 staging 门禁。

Increment 49 不新增 endpoint、数据库表、RPC、migration、公开 token 或上传路径。`GET /api/v1/collectibles` 仍是 Sticker/Trophy 所有权唯一事实源；当前版本 Trophy 的私密投影只增加当前 Pack 的公开 `packSlug` 与 `flagCount`，供客户端生成稳定的本地分享摘要和拼图。历史 Trophy 或未注册内容版本继续 fail closed，客户端不能提交或覆盖收藏事实。

Increment 50 新增 `public-profile-v1`。已连接恢复档案的 owner 可经 `/api/v1/profiles/me` 明确 publish、update_name、rotate 或 unpublish；公开 `/api/v1/profiles/[profileKey]` 只返回经专用最小 Draw row 和完整 Recall 三轮重算验证的聚合白名单，viewer/report endpoint 则保持私密。公开 Profile 采用稳定 22 字符 capability、独立 revision/幂等回执、Social Safety report eligibility、账户 merge/export/delete 生命周期和 `202607190007_public_profiles.sql`；它不新增公开搜索/feed/view count，也不写任何 entitlement。

Increment 51 新增 `private-activity-v1`。`GET /api/v1/activity` 从既有 Friend、Challenge/Rematch 与 Private League 权威事实按当前 canonical recovery owner 即时派生最近 30 日、最多 100 条私密事件；匿名 GET 不创建 session。事件 key 是独立 secret 派生的 43 字符 HMAC，`POST /api/v1/activity/read` 只可对当前 viewer 仍合资格的 key 执行 `mark-one`，或对当前有界投影执行 `mark-all`。新增持久状态仅为 source-fact fingerprint read receipt 与 UUID payload-bound mutation receipt；显示名称、League 名、Challenge token、成绩、画作和消息均不持久化到 Inbox 表。merge 折叠读状态，export 只输出当前投影的最小摘要，full deletion 清除 receipt。`202607190008_private_activity.sql` 保持 RLS 与 service-role-only RPC；读取、刷新、标记、打开、导出和合并均与所有 entitlement 写路径隔离。

Increment 52 新增 `practice-attempt-timeline-v1`，但不新增业务事实表。`GET /api/v1/practice/attempts` 从既有 `mode="practice"` results 为 canonical owner 返回国家筛选、最小摘要与 `(created_at DESC, id DESC)` 稳定快照分页；`GET /api/v1/practice/attempts/:resultId` 再做 owner 校验并返回一个既有结果的完整比较投影。`202607190009_practice_attempt_timeline.sql` 仅增加 partial index 与 service-role-only `get_practice_attempt_page_v1`，游标签名绑定 owner/filter/page-size/snapshot/last tuple。列表不读取 PNG/base64 或原始 timeline；详情按需返回保存作品、可解析的冻结参考、评分与 Replay。两类读取、筛选、复看与同旗入口都与 entitlement mutation 隔离，merge/delete 继续复用 results 的规范生命周期。

Increment 53 将普通 Draw Grade 从读时派生升级为结果写入时冻结。`results.grade_label` 与 `results.grade_config_version` 经 `202607190010_grade_result_presentation.sql` 回填并设为不可空；`freeze_result_grade_snapshot_v1` 为旧 explicit-column Challenge/Bounty RPC 补齐 v1 Grade、拒绝 v1 score/label 不匹配，并禁止后续修改。应用新写入显式提交 `currentGradeSnapshot(score)`；Memory adapter 执行等价校验。`toStoredResult`、Share、Gallery、ZIP manifest、Practice Timeline 与 Challenge Compare 返回保存 label/version，不再用当前表改写历史。`get_result_grade_snapshots_v1` 只为 canonical owner 的至多 24 个内部 result IDs 批量返回 Grade 快照，且仅 service role 可执行。前端 fresh/restored 只是展示状态，不进入数据库、奖励、分享或统计事实。

Increment 54 不新增 endpoint、数据库表、migration、cookie、server ticket 或对象存储。`src/lib/community.ts` 是版本化 Changelog 与渠道配置的单一只读源：manifest 在模块加载时校验，邮箱与社媒环境变量非法或缺失时 fail closed。首页只在浏览器 localStorage 保存一段公共 release version；Contact 的 `VXL-*` reference 只在浏览器内生成和复制，不发送到服务器。Changelog/Contact/Footer 不导入 server、Growth、reward、entitlement 或 result mutation 服务，也不把当前 URL、作品、账户或 capability 附加到外链。

Increment 55 同样不新增 endpoint、数据库表、migration、cookie、session、对象存储或公开 mutation。`src/lib/content-release.ts` 只消费 Daily、Event、Pack、Bounty、Flag 与 Grade 静态权威源，完成域校验后生成 deterministic `content-snapshot-v1` 与 SHA-256；`src/lib/content-release-lock.ts` 保存 `content-release-v1` 的不可变状态/审计合同，强制双人审批、单调 UTC、Published immutable 与 rollback-as-new-Draft。`scripts/validate-content-release.ts` 是 CI/本地门禁；`/ops/content/` 只读取已校验摘要，不导入 server service，不访问 player/account/result/Growth/entitlement，也不提供 form、button 或写 API。管理员 OAuth、数据库草稿/审批、调度和生产 rollback orchestration 继续明确留在后续范围。

Increment 56 新增 `oauth-account-v1`。启动路由只接受显式开启且配置合法的 Google/Apple，生成 PKCE S256 与十分钟签名 attempt cookie；`state` 绑定原始 session、provider、attempt、verifier 与安全 callback origin。回调使用八秒超时和 64KB 流式响应上限交换 code，严格选取当前 provider identity，立即丢弃 access/refresh token、email、name、avatar 与 raw subject，只把使用独立 Account secret 计算的 HMAC subject digest 放入十分钟 review ticket。

`GET/DELETE /api/v1/account/oauth/review`、`POST /confirm` 与 `POST /signout` 都使用 private/no-store、Cookie Vary、no-referrer；mutation 要求完整同源且 JSON 有界。confirm 会重新计算 digest 与合并 projection，首次连接建立普通恢复档案并一次返回恢复码，返回身份通过既有 `prepareAccountMergeByAccountId`/`commitAccountMerge` 原子并入 provider 账号。两个已连接账号或同 provider 不同 identity 均 fail closed。数据库 `oauth_account_identities` 只保存 account、provider、subject digest 与时间，唯一约束/RLS/service-role ACL/删除级联写入 `202607190011_oauth_account_linking.sql`；Account export 只列 provider 标签。所有 OAuth 路径与 entitlement service 隔离。

`CollectibleShareCenter` 只消费该私密投影，在浏览器生成 1080×1350 PNG；Sticker 使用精确旗帜，Trophy 以稳定顺序最多绘制 12 面旗帜但保留真实全册计数。系统分享在支持 `navigator.canShare({ files })` 时附带 PNG `File`，否则只分享文本；复制和下载均有本地回退。组件不调用 fetch、analytics、Growth、Pack grant、Archive、equip 或其他 mutation，object URL 在下载/预览替换和卸载时撤销。

收藏 GET 与装备成功响应使用 `private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`；分享 UI 不输出 owner/session/result/collectible 内部 ID、score、概率、保底或 entitlement。账户合并、导出与删除继续作用于既有收藏事实，不需要为本地衍生资产增加生命周期记录。

Draw、Recall 与 Build 的每个 Stats scope 现可保存一个 1–7 天私密周活跃目标；同一 UTC 日多局只计一天，进度完全从现有严格筛选事实派生，不落库、不重置、不要求连续。目标配置跟随规范 owner，合并时目标档案冲突项优先、非冲突来源项继承，导出使用显式白名单，匿名/档案删除级联清除。查看、设置、达标或移除目标均不进入分享、排行、Growth、概率、保底或任何访问权益。

Gallery 的 `gallery_hidden_at` 是结果行上的可逆展示状态，不是删除或公开权限。数据库先完成 Daily/Archive/Practice/Pack 的最新版去重，再应用 Visible/Hidden；隐藏最新版不会暴露旧图，新结果默认 visible。owner 的 `gallery_revision` 在结果或可见性变化时单调推进并使旧游标返回 409。选择导出使用 `gallery-export-v1`，由数据库先验 canonical ownership 与解码字节，再在 Node 一次性生成不持久化的 ZIP；既有单结果签名分享保持不变。

Daily Draw 读取与提交现在附带纯读的 `dailyRecallHandoff`：服务器按规范 owner 与 UTC `dateKey` 从既有 Daily result 和 Daily Recall run 派生 `locked | available | active | completed`。该投影不创建/修复 run、不调用 Growth 或 Pack 写路径，也不新增表、迁移、账户合并规则、导出字段或删除规则；昨日 run、客户端时钟和 localStorage run ID 不能改变服务器状态。

Increment 34 在已完成的 Daily/Practice Draw 结果上接入 `draw-challenge-v1` 私密异步一对一 Challenge。服务端冻结来源 flag/model/hash/algorithm/Grade 版本，创建七天高熵 capability link，显式占用唯一 opponent seat，并在独立作答时原子写入 `mode="challenge"` result、entry 和完成状态。当前 Daily 复用唯一权威 attempt；已有 Daily 只在明确操作后绑定，UTC reset 后才可明确转为独立 Challenge。完成比较只向两个规范参与者返回，Challenge mode 被 Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 与通用分享全部排除。该增量已完成本地验收，尚未部署。

Increment 35 不新增后端能力：`ResultPanel` 与 Replay 只共享现有 `ChallengeCenter` 实例，打开 handoff 不发请求，只有明确 `Create private invite` 继续调用原 `POST /api/v1/challenges`。因此没有新 endpoint、payload、cookie、表、RPC 或 migration，也不改变 requestId 幂等、七天 TTL、canonical owner、token digest、same-origin、private/no-store、`Vary: Cookie`、no-referrer、账户生命周期或 Growth 规则。Daily/Practice 本地视频 outro 只接收 mode 和固定产品文案，不能接收 capability token、私密 URL、result/user/session ID。

Increment 36 新增 `draw-challenge-rematch-v1` 与 `POST /api/v1/challenges/:token/rematches`。completed parent 的任一原参与者可明确创建或恢复唯一未取消 child；child 沿用同 frozen flag/model/hash/algorithm/Grade、同两位 canonical participant，保存 `kind="rematch"`、`parentChallengeId` 与固定 `intendedOpponentId`。create 时只建立 creator 空 `mode="challenge"` entry，creator 可立即先画；intended opponent 明确接受时才原子创建或恢复自己的空 entry。双方均可先提交各自 fresh result，只有两份 entry 都完成后才比较。该增量已完成本地自动化、构建、浏览器与 HTTP/SEO 验收，尚未部署；真实 Supabase staging 仍待完成。

Increment 37 增加 participant-only Challenge chain history、服务端授权的跨轮次 capability、显式 cancellation、最小字段投影和每根链 64 条原子上限；新增 `GET /api/v1/challenges/:token/history`、`POST /api/v1/challenges/:token/cancel` 与 `202607180010_draw_challenge_chain_history.sql`。该历史记录保留为既有本地实现，Increment 38 不改写其隐私、幂等或发布门禁。

Increment 38 增加 `live-event-v1` 不可变公共 manifest、服务器 UTC phase、首页/目录/详情 Event projection，以及覆盖既有非 starter Growth Pack 的临时全局访问层。Pack 分区现在为 Live Events、Open Packs、Coming Soon、Growth Collection，访问优先级固定为 Open、个人永久 grant、Live Event overlay、locked。Event overlay 不创建个人 `access_grants`、claim、participant row 或 entitlement audit；Event 结束后无永久授权的 Pack 回到 Growth Collection，活动期通过普通 Growth claim 获得的永久授权继续有效。本增量不新增数据库 migration。

Event live 区间严格为 `[startsAt, endsAt)`。无永久授权的 Pack Draw 必须在 `endsAt` 前通过访问预检；活动期由服务器创建的 Recall/Build run 可凭可信 `created_at`、Pack key 与冻结内容版本完成到 `endsAt + 30 minutes`，每次 mutation 和 completion 都在写入前检查，越界返回 `409 EVENT_RUN_EXPIRED`。后来获得永久 grant 可恢复同一冻结 run。Event 浏览、倒计时、预览、开始、结束和分享全部零权益、零商业化；只有真正完成并通过既有校验的 Pack play 沿用 capped Practice-family 至多一步 Growth、现有随机判定和收藏规则，不存在 Event bonus、付费、广告、分享门槛、邀请奖励、商业 multiplier 或 boost。

Increment 39 新增 `daily-bounty-v1` 私密账户域。服务器按 UTC 日持久化一张不可变的全局三目标 board，冻结 flag、model version、canonical asset hash、评分版本和 content hash；只有同一规范 owner 已完成当前 UTC Daily Draw 才能提交 Bounty Draw。每个结果只能绑定一个 target，0–64 只保存私密尝试，65–100 才可显式 claim。三个原子 claim 分别写入 `+1/+1/+3` Growth steps、一次 eligible-play/Archive 增量和一次既有 Growth 决策；结果提交本身不发 Growth，也不消耗 Practice-family 六步上限。

第三张 ticket 后必须再显式完成 reward transaction：服务器在锁内重新计算未永久拥有的 Growth Pack，保存一个 terminal reward，并在选择 Pack 时创建 `source_type="bounty"`、到下一 UTC reset 失效的临时 grant；all-owned 分支不创建 grant。访问优先级扩展为 Open、永久、Event、有效 Bounty、locked。Bounty result 明确排除 Stats、Ranking、Streak、Map、Gallery、Replay、分享、Challenge、Pack progress、Sticker 和 Trophy，只进入规范 owner 的 merge/export/delete；系统保持零购买、广告、付费墙、分享门槛和邀请兑换。

Increment 40 不新增表、migration、RPC、概率规则或权益来源；它为既有 `growth-v2` 增加私密 `/growth/` 客户端投影，并加固已有 Growth Route Handlers。`GET /api/v1/growth` 是页面唯一 loader，继续按 canonical owner 返回进度、Archive Keys、pending claims 与未过期 access；Bounty grant 的 `endsAt` 由服务端过滤和返回，客户端不能延长、补造或把临时授权升级为永久授权。

Increment 41 新增 `friend-invite-v1`：只有连接恢复档案的 canonical owner 能创建或轮换一个 30 天个人 capability；recipient 可在无需注册的情况下明确接受。接受只建立私密无序关系，不自动创建/接受 Challenge，也不写 Growth、概率、保底、Archive Key、grant 或收藏。Account 投影只返回关系角色、已公开 Ranking 名称、接受时间、双方完成且未取消的 Challenge/Rematch 数和 distinct UTC days；内部 owner/invite/connection/result/Challenge ID、token、画作和分数不离开服务层。

`POST /api/v1/growth/claims/:claimId` 现在要求完整同源、现有 canonical session、严格 UUID claim、`application/json`、最多 512 bytes 且 body 只能含字符串 `packKey`。缺失 Origin、跨源、超限、非法 JSON/shape、非法 UUID、缺 session 和服务错误都使用稳定状态/错误码，并与成功响应统一经过 `Cache-Control: private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`。claim 继续由原服务执行候选归属、ownership 与幂等校验；GET/页面加载不会为已有 session 之外创建第二个 owner，也不会因读取触发 Growth/claim/grant 写入。

## 架构与运行

- Next.js 16 Route Handlers 同时承载网页和 `/api/v1` API。
- Supabase Postgres 通过服务端 `@supabase/supabase-js` 客户端持久化；浏览器不会收到数据库密钥。
- 生产环境必须配置 `SUPABASE_URL` 与 `SUPABASE_SECRET_KEY`（兼容旧名 `SUPABASE_SERVICE_ROLE_KEY`）。
- 生产环境必须额外配置至少 32 字符的 `VEXLE_SHARE_SECRET`，用于签名不可猜测的 30 天结果链接；密钥不得暴露给浏览器。
- 生产环境必须另外配置至少 32 字符且不同于分享密钥的 `VEXLE_ACCOUNT_SECRET`，用于恢复码和合并令牌的 HMAC；生产缺失时账户写操作返回 503，不使用开发默认值。
- 生产环境必须配置独立的 `VEXLE_CHALLENGE_SECRET`，用于分域派生 capability token；它不得复用分享/账户密钥或暴露给浏览器。生产缺失时 Challenge 创建 fail closed，本地 Memory DB 才可使用测试默认值。
- 生产环境必须配置独立且至少 32 字符的 `VEXLE_FRIEND_INVITE_SECRET`，用于分域派生个人邀请 capability；数据库只保存 SHA-256 digest。它不得复用 Share/Account/Challenge 密钥，缺失时生产创建/恢复链接 fail closed。
- 生产环境必须配置独立且至少 32 字符的 `VEXLE_PARTY_SECRET`，用于从 lobby/request 语义确定性重建 Party invite 与短码；数据库只保存分域 SHA-256 digest。密钥不得复用其他 capability 密钥，缺失或更换时生产 Party 创建/恢复 fail closed。
- 生产环境必须配置独立且至少 32 字符的 `VEXLE_ACTIVITY_SECRET`，用于生成不可解码的私密 Activity event key；它不得复用 Share/Account/Challenge/Friend/League/Party/Public Profile 密钥或暴露给浏览器。缺失时生产 Activity 投影 fail closed。
- 数据库结构位于 `supabase/migrations/202607160001_vexle_schema.sql`；`202607170001` 至 `202607170013` 依次增加 Daily 洞察、评分明细、Ranking、Replay、Recall/成长、Build、Pack、Archive、账户合并/安全、Map/Gallery/收藏与分页缩略图能力。`202607180001_flag_model_provenance.sql` 为 Draw 结果、Recall、Build、Archive unlock 和 Pack 原子计分增加可校验的模型来源与 Pack 内容版本，并以成对约束阻止半套来源。`202607180002_recall_stats_ranking.sql` 增加独立 `recall_ranking_visible` 同意位、共享公开昵称唯一约束及完成态 Recall / Daily Recall 排行查询索引；迁移会把不具备合法公开昵称的 Recall 可见状态重置为 false。RLS 已开启，`anon` 与 `authenticated` 角色没有表访问权限；受保护 RPC 只授予 `service_role`。
- `202607180003_recall_deep_analysis.sql` 增加 `(session_id, completed_at DESC, id DESC)` 的完成态 partial covering index，用于规范 owner 的私密分析快照和稳定历史次序；它不新增表、公开权限或业务写入。
- `202607180004_build_stats.sql` 增加终态 Build 的部分索引 `(session_id, completed_at DESC, id DESC) WHERE status IN ('won','failed') AND completed_at IS NOT NULL`，用于规范 owner 的四范围聚合与私密历史；它不新增表、RPC、RLS 例外或第二份聚合事实源。
- `202607180005_build_stats_snapshot_rpc.sql` 增加版本化 `get_build_stats_snapshot_v1`：以单个 `STABLE` 语句快照返回规范 owner 在 `snapshotAt` 前的终态 run 与关联 attempts。函数固定 `search_path`、显式白名单字段、拒绝越界输入，撤销 `public/anon/authenticated` 并只授权 `service_role`；它不创建缓存表或新业务记录。
- `202607180006_stats_training_goals.sql` 新增受 RLS 保护的规范 owner 周目标表与 service-role-only
  CRUD RPC，并将账户合并/导出升级为 `account-merge-v2` / `account-export-v2`。旧 RPC 实现
  仅保留为 definer 内部函数，原 RPC 名转发 v2，支持应用与数据库滚动发布。
- `202607180007_gallery_visibility_export.sql` 为 `results` 增加可空 `gallery_hidden_at`，为 `anonymous_sessions` 增加非负 `gallery_revision`，并用 result insert/delete/owner move/visibility change trigger 推进 revision。迁移新增 visible/hidden page v2、幂等 visibility mutation、bounded export RPC 与规范 owner 锁；旧 `get_gallery_page` 签名重建为 visible-only 包装。公开、anon、authenticated 均无表/RPC 权限；page/set/export 业务 RPC 只授权 `service_role`，legacy 与 owner-lock helper 不授予 service role。
- `202607180008_draw_challenges.sql` 新增 Challenge/entry、来源与模型冻结、token digest、状态/TTL、唯一对手/幂等 request 约束和 service-role-only 原子写入口；账户合并、导出、删除与 self-merge void 规则同时升级。迁移不得向 `anon` 或 `authenticated` 开放表/RPC，也不得把 bearer token 写入数据库。
- `202607180009_draw_challenge_rematches.sql` 为 `draw_challenges` 增加 source/rematch kind、`parent_challenge_id` 与 `intended_opponent_session_id`，增加每父局一个未取消 child 的约束和 `draw-challenge-rematch-v1` 原子创建/替代语义；child create 只写 creator 空 Challenge entry，intended opponent 明确 accept 时才原子创建/恢复其空 entry。父局 source result 只保留为根删除锚点。账户合并/导出/删除必须覆盖整条线性链，RPC/表仍仅允许 `service_role`。
- `202607180010_draw_challenge_chain_history.sql` 增加 participant cancellation 约束与唯一 request ID、service-role-only 最小 history RPC、64 条链容量保护及账户生命周期升级；history 不读取完整 result/PNG/timeline/reference/Growth，整链 provenance 或 lifecycle 异常时 fail closed。
- `202607180011_daily_bounties.sql` 增加不可变 board/target、Bounty result provenance、target claim、terminal reward、临时 access grant、UUID request/语义幂等与 service-role-only 原子 RPC；同步升级 canonical merge、account export/delete、RLS/ACL 与 Bounty projector 排除。浏览器角色不能直接读取表或调用业务 RPC。
- `202607180012_friend_invites.sql` 增加 30 天 digest-only personal invite、每 canonical owner 一个 active link、无序 pair 唯一关系、显式 accept、completed/non-cancelled Challenge UTC 聚合、账户 merge 去重/自关系清理与 delete cascade；表开启 RLS，浏览器角色无表/RPC 权限，业务 RPC 只授予 `service_role`。
- `202607180013_private_leagues.sql` 增加 digest-only League、最多 25 active/25 pending 成员、Daily 退出快照、mutation receipt 与管理审计；create/join/approve/reject/remove/leave/close/policy/rotate 使用 service-role-only RPC，并升级 canonical merge、最小 export 与账户删除关闭/退出语义。
- `202607190001_party_draw_battle.sql` 增加 Party lobby/player/round/draft/submission/event/receipt、digest-only capability、严格递增事件序列、viewer nonce digest、2–6 容量、原子回执和账户 merge/export/delete 生命周期；所有表启用 RLS，浏览器角色无表/RPC 权限，业务 RPC 仅授权 `service_role`。
- `202607190002_party_recall_battle.sql` 扩展 mode/difficulty 与 flash 时间约束、Host configure、Ready reset 和 viewer-safe state；`003_party_spy.sql` 再增加精确四席/四轮、区域/vote 表、私密投影与账户生命周期；`004_party_flag_pools.sql` 保存并校验不可变题池 snapshot；`005_party_recap.sql` 增加逐人同意、digest-only publication、公开读取重验、撤回/删除失效和安全 export。四个增量继续保持 RLS 与 service-role-only RPC。
- `202607190006_social_safety.sql` 增加 viewer-scoped report/block 与账户生命周期；`202607190007_public_profiles.sql` 增加独立公开 consent、digest-only publication 与最小聚合；`202607190008_private_activity.sql` 增加 owner-scoped read/mutation receipt、Friend/Challenge/League source projection RPC 及 merge/delete 生命周期。三者继续保持浏览器角色零表/RPC 权限，业务函数只授予 `service_role`。
- 尚未部署的 `202607180004` 至 `202607180013` 以及 `202607190001` 至 `202607190008` 必须由 Supabase CLI 按顺序应用并原子登记 migration history，不得绕过 staging 直接在生产手工执行。`202607180004` 保留普通部分索引，因为 CLI migration 本身位于事务中，不能直接改用 `CREATE INDEX CONCURRENTLY`；若 staging 证明写阻塞不可接受，须由直连 autocommit 会话先按同名同定义并发预建、核对 catalog 有效性，再运行 migration 登记。Challenge/Bounty/Friend/League 迁移继续验证既有并发与账户门禁；Party `001`–`005` 还必须验证函数实际编译、RLS/RPC ACL、secret、configure/start/advance/turn/submit/vote、旗池 entitlement/到期、publish/withdraw/rotate 双连接竞态、删除/清理、最大 Recap payload/RSS/P95、跨实例时间/SSE、1,000 房负载和 Cookie-invariant capability page；Social Safety/Public Profile/Activity `006`–`008` 还必须覆盖 report/block、publish/rotate/unpublish、read/merge 双连接竞态、跨实例失效及三套独立生产 secret。
- 测试通过 `VEXLE_USE_MEMORY_DB=1` 使用进程内数据库，不依赖本地 SQLite 或远程 Supabase。
- 本地开发：`npm run dev`；生产验证：`npm run build && npm start`。

## API 契约

| Method | Path | 作用 |
|---|---|---|
| GET | `/api/v1/health` | 返回服务与数据库状态 |
| GET | `/api/v1/puzzles/daily` | 获取 UTC 日题、已完成结果、统计、Daily 结果洞察与私密 Recall handoff 投影 |
| GET | `/api/v1/puzzles/practice?exclude=ie` | 获取练习题，可排除当前国旗 |
| GET | `/api/v1/puzzles/practice/hint?puzzleId=practice:jp` | 获取不含颜色位置与答案图的版本化结构提示 |
| POST | `/api/v1/puzzles/practice/skip` | 跳过当前练习题并返回不同旗帜，不生成结果或统计 |
| GET | `/api/v1/practice/attempts?country=lv&limit=8&cursor=…` | 私密返回 canonical owner 的 Practice 尝试摘要、旗帜筛选与稳定 HMAC 快照分页；列表无 PNG/base64/原始 timeline |
| GET | `/api/v1/practice/attempts/:resultId` | owner-only 读取一个既有 Practice 结果的完整比较、评分与 Replay 投影；foreign/missing 统一 404 |
| POST | `/api/v1/results` | 上传 PNG，服务器校验、评分并保存；Daily 响应附带同一私密 Recall handoff 投影 |
| GET | `/api/v1/recall/daily` | 返回 Daily Recall 解锁、当天 run、服务器时间与成长进度 |
| POST | `/api/v1/recall/runs` | 创建 Daily、Practice 或 Pack run；Daily 同日幂等，Pack 校验访问权限与客户端 UUID |
| GET | `/api/v1/recall/runs/:runId/result` | 恢复当前会话拥有的 run、轮次和总结 |
| POST | `/api/v1/recall/runs/:runId/rounds/:round/start` | 由服务器开启 900ms Eyes up 与单次闪现窗口 |
| POST | `/api/v1/recall/runs/:runId/rounds/:round/template` | 在闪现结束后保存合法结构选择 |
| POST | `/api/v1/recall/runs/:runId/rounds/:round/submit` | 校验完整区域颜色并由服务器计算响应时间与分数 |
| POST | `/api/v1/recall/shares` | 为当前规范会话拥有的完整 Recall run 创建 30 天签名链接与净化 card |
| GET | `/api/v1/recall/shares/:token` | 纯只读公开 Recall 投影；Daily UTC 重置前只返回三轮积分/倍率与聚合成绩 |
| POST | `/api/v1/build/runs` | 创建或幂等恢复 Daily / Practice / Pack Classic Build run |
| GET | `/api/v1/build/runs/:runId` | 恢复当前会话拥有的六次 Build 状态和反馈 |
| POST | `/api/v1/build/runs/:runId/attempts` | 原子保存结构/区域答案并返回防剧透反馈；最多六次 |
| GET | `/api/v1/growth` | 返回成长进度、Archive Key、待领取候选和已授权 Pack |
| POST | `/api/v1/growth/claims/:claimId` | 从服务器保存的最多三个候选中领取一个永久 Pack 授权 |
| GET | `/api/v1/packs?q=:query` | 返回 Live Events、Open Packs、Coming Soon、Growth Collection，按 Event/Pack/国家搜索并附带当前会话进度；同一 Pack 只投影一次 |
| GET | `/api/v1/packs/:slug` | 返回 Pack 详情、服务器访问状态、Event context、旗帜列表、最佳分、Sticker、Trophy 与下一题 |
| GET | `/api/v1/packs/:slug/draw?position=:n` | 服务器验证访问后返回指定或下一面 Pack Draw 题 |
| GET | `/api/v1/events` | 公开返回全部 Live/Upcoming/Past Event allowlist 与 `serverNow`；no-store、无 session、无 `Set-Cookie`、无 `Vary: Cookie` |
| GET | `/api/v1/events/active` | 公开返回当前 Live Event 和最近 Upcoming Event，供首页 spotlight 使用；任意访客 cookie 不改变 projection |
| GET | `/api/v1/bounties/today` | 私密返回当前 UTC Daily prerequisite、冻结三目标、每目标 best/claim 状态、ticket/reward 进度、Pack allowlist 与服务器 reset 时间 |
| POST | `/api/v1/bounties/:dateKey/claim` | 严格判别 `claim_target` / `claim_reward`；以 UUID requestId 原子领取 target Growth 或在 3/3 后保存临时 Pack/`all_owned` 终态 |
| POST | `/api/v1/party/lobbies` | 明确创建 2–6 人私密 Party lobby；成功时才可建立普通匿名会话 |
| POST | `/api/v1/party/lobbies/join` | 使用八位短码显式加入；无效、过期或满员统一返回不可用 |
| GET / POST | `/api/v1/party/invites/:token[/join]` | Cookie-invariant no-store 预览；只有显式 join POST 建立会话/座位 |
| GET / PATCH | `/api/v1/party/lobbies/:lobbyId` | 参与者读取权威房间状态；Ready、start、advance、heartbeat、leave、close 严格动作 |
| PUT | `/api/v1/party/lobbies/:lobbyId/draft` | 幂等替换 viewer 私有 PNG/timeline 草稿，其他参与者不可见 |
| POST | `/api/v1/party/lobbies/:lobbyId/rounds/:roundId/submit` | 校验 viewer nonce、冻结模型、PNG/timeline/服务器窗口并原子评分锁轮 |
| GET | `/api/v1/party/lobbies/:lobbyId/events` | 参与者专属有序 SSE；支持 Last-Event-ID/after 恢复且事件不含作品、提前分数或 capability |
| GET | `/api/v1/archive` | 返回最近 30 个历史 Daily、Key 余额、有效游玩余数和当前状态 |
| POST | `/api/v1/archive/unlocks` | 使用 UUID 请求幂等地消费 1 枚 Key 并永久开启一个历史 Daily |
| GET | `/api/v1/archive/:dateKey` | 恢复当前会话已解锁的历史 Daily 或已保存结果 |
| GET | `/api/v1/build/archive/:dateKey` | 纯读取已解锁日期的 Historical Build 身份与唯一 run；锁定/当前/未来/非法日期 fail closed，读取不创建 run |
| POST | `/api/v1/shares` | 为当前会话拥有的结果创建 30 天签名链接 |
| GET | `/api/v1/shares/:token` | 读取公开结果；有效 Daily 重置前隐藏答案和画作 |
| GET | `/api/v1/stats/me?mode=all|daily|practice|recall|build|packs|archive&recallMode=all|daily|practice|packs|archive&buildMode=all|daily|practice|packs|archive` | 获取规范 owner 的判别式 Draw 0–100、Recall 0–450 或 Build 统计；`recallMode`/`buildMode` 只在对应 family 适用，Build 响应固定为 `kind="build"` |
| GET / PUT / DELETE | `/api/v1/stats/goals?family=…&scope=…` | 私密读取、保存或移除当前规范 owner 的 1–7 天周活跃目标；PUT 使用严格 JSON，写请求完整同源校验 |
| GET | `/api/v1/stats/recall/analysis?mode=all|daily|practice|packs&limit=8&cursor=…` | 获取规范会话的私密 Recall 逐轮/逐旗/逐 Pack 聚合与签名快照分页历史 |
| GET | `/api/v1/stats/build/history?mode=all|daily|practice|packs|archive&limit=8&cursor=…` | 获取规范 owner 严格重算后的私密 Build 历史；Archive 保留历史题日并按完成日计入周期，`limit` 为 1–24，游标签名绑定 owner/范围/页大小/快照/源摘要 |
| GET | `/api/v1/rankings/daily[?period=today]` | 获取公开 UTC Today Draw Top 100、完整有效/公开人数、服务器重置时间，以及完成后当前访客可见的私密名次；其他周期返回 400 |
| PATCH | `/api/v1/rankings/daily/profile` | 可选设置共享 Display Name，并明确退出或重新加入默认公开的 Draw 榜；不要求先完成 Daily |
| GET | `/api/v1/rankings/recall?period=today|7-days` | 获取严格完整性校验、完成前锁定的 Today / Last 7 Days Daily Recall Ranking 与私密名次 |
| PATCH | `/api/v1/rankings/recall/profile` | 完成有效 Daily Recall 后以独立 consent 加入 Recall 榜，或随时退出公开榜 |
| GET | `/api/v1/account/me` | 返回当前浏览器的恢复档案状态与规范数据摘要 |
| POST | `/api/v1/account/recovery` | 为未连接浏览器创建恢复档案；完整恢复码只返回一次 |
| POST | `/api/v1/account/recovery/rotate` | 精确确认后轮换恢复码；旧码和所有未确认合并令牌立即失效 |
| DELETE | `/api/v1/account/devices/:deviceId` | 逐个撤销非主浏览器链接；撤销当前浏览器时清除会话 cookie |
| POST | `/api/v1/account/merge-preview` | 使用恢复码生成非破坏式摘要、冲突和 10 分钟一次性令牌 |
| POST | `/api/v1/account/merge-anonymous` | 确认原子合并并将当前浏览器链接到规范会话；令牌重试幂等 |
| POST | `/api/v1/account/export` | 导出规范档案 JSON，排除内部会话键和恢复/合并秘密 |
| DELETE | `/api/v1/account` | 删除档案、规范数据和所有已链接浏览器会话 |
| DELETE | `/api/v1/data` | 删除未连接匿名会话的全部数据；已连接时要求改用 Account 删除 |
| GET | `/api/v1/collectibles` | 返回规范会话已获得的 Sticker、当前版本 Trophy 和已装备 Sticker |
| POST | `/api/v1/collectibles/:collectibleId/equip` | 验证 Sticker 已由 Pack 有效游玩获得后装备；`none` 取消装备 |
| GET | `/api/v1/gallery` | 返回当前规范会话的 Visible/Hidden 私密 Gallery 元数据与两类数量；支持 `visibility`、筛选、1–24 条 `limit` 和 revision 绑定签名快照 `cursor`，默认 visible/12 条 |
| GET | `/api/v1/gallery/items/:resultId/thumbnail` | 所有权校验后按需生成 480×288 WebP，并以 `private, no-store` 返回 |
| GET | `/api/v1/gallery/items/:resultId/drawing` | 所有权校验后以 `private, no-store` 返回一张私密 PNG |
| PATCH | `/api/v1/gallery/items/:resultId` | 严格 `{hidden:boolean}`、完整同源并按 canonical owner 幂等隐藏/恢复；其他 owner 与未知项统一 404 |
| POST | `/api/v1/gallery/export` | 严格选择 1–24 个 owned result，一次性返回含原始 PNG 与白名单 manifest 的私密 ZIP；任一失败不返回部分文件 |
| GET | `/api/v1/map/me` | 从规范 Draw 结果派生 247 实体的最高分、85% 点亮状态和已装备 Sticker |
| POST | `/api/v1/map/share` | 有至少一个点亮实体时返回聚合分享文案；PNG 由浏览器本地生成 |
| POST | `/api/v1/challenges` | 为 owned completed Daily/Practice result 幂等创建七天私密邀请 |
| GET | `/api/v1/challenges/:token` | 返回按 viewer/server time、source/rematch kind 净化的状态；GET 不占座、不接受、不创建或替代 child |
| POST | `/api/v1/challenges/:token/rematches` | completed parent 的原参与者以严格 UUID requestId 创建/恢复唯一线性 child；expired replacement 只在本明确动作发生 |
| POST | `/api/v1/challenges/:token/accept` | 根邀请明确占用唯一 opponent seat；Rematch 只允许固定 intended opponent 在 explicit accept 后原子创建/恢复其空 entry |
| POST | `/api/v1/challenges/:token/entries` | 根邀请可绑定 saved Daily；独立根/Rematch 均原子提交本参与者 fresh Challenge Draw |
| GET | `/api/v1/challenges/:token/result` | 只向 creator/opponent 返回完成比较 |
| GET | `/api/v1/challenges/:token/history` | 只向当前 canonical participant 返回同根链最小 Round/Attempt 历史与服务端授权的相对轮次 URL；读取不创建会话 |
| POST | `/api/v1/challenges/:token/cancel` | 合资格 participant 以严格 UUID requestId 幂等结束未完成且未过期对局；不删除 entry/result 或回滚 Growth |
| GET | `/api/v1/friend-invites/me` | 私密返回当前恢复档案的 active 个人邀请、关系数、完成的共同 Challenge 与 distinct UTC shared days；读取不创建 session |
| POST | `/api/v1/friend-invites` | 恢复档案 owner 以严格 `create|rotate + requestId` 创建/轮换个人链接；同源、512-byte、语义幂等 |
| GET | `/api/v1/friend-invites/:token` | cookie-invariant/no-store 预览 active/expired/revoked 和可选已公开 Ranking 名称；不创建 session/关系/Challenge |
| POST | `/api/v1/friend-invites/:token/accept` | 匿名访客明确接受；同源、256-byte、严格 UUID requestId，只有此有效动作可创建 recipient session cookie |
| GET | `/api/v1/activity` | 仅对已连接规范恢复档案返回最近 30 日、最多 100 条 Friend/Challenge/Rematch/League 私密事件与 unread count；匿名读取不创建 session |
| POST | `/api/v1/activity/read` | 严格同源、最大 1,024 bytes、UUID payload-bound 幂等地 `mark-one` 当前合资格 event key 或 `mark-all` 当前有界投影 |

`POST /api/v1/results` 还接受严格 `mode="bounty"` 分支：服务器从当前不可变 board 重新解析 `dateKey + targetKey + puzzleId + flag/model/hash/algorithm`，校验独立 drawing timeline 并权威评分后保存结果。0–64 分只更新私密最佳成绩，65–100 分才返回可领取结果；提交本身不写 Growth、claim、reward 或 grant。已领取 target 的旧标签页提交稳定返回 `BOUNTY_TARGET_ALREADY_CLAIMED`，到达精确 UTC reset 后旧 board 写入 fail closed。

`dailyRecallHandoff` 只出现在私密 Daily Draw 响应中：

```json
{
  "dateKey": "2026-07-18",
  "status": "available",
  "nextDailyAt": "2026-07-19T00:00:00.000Z"
}
```

`locked` 表示当天 Daily Draw 未完成；`available` 表示 Draw 已完成且没有 Daily Recall run；`active` 表示当天 run 未完成；`completed` 表示当天 run 已完成。`dateKey` 与 `nextDailyAt` 均由服务器 UTC 日界生成。读取该投影只允许调用 Daily result/Recall run 的纯读查询；不得调用会修复 run 的 getter、`process_growth_play`、Pack 计分、claim/grant、collection、ranking 或 share 写路径。

前端仅在完成的 Daily Draw 结果上把 `available` 映射为 `Continue to Daily Recall`、把 `active` 映射为 `Resume Daily Recall`；按钮只切换既有 Recall surface。继续后仍必须由用户明确 POST `/api/v1/recall/runs` 才会创建/开始 Daily run；handoff 本身不会开启 Eyes up 或 timed flash。Practice、Pack、Archive 与公开分享的 handoff 固定为 `null` 或完全省略，不能把私密状态带入公开投影。

承载 handoff/Recall 私密状态的成功与代表性 400/403/404/409/500 响应必须同时返回 `Cache-Control: private, no-store` 和 `Vary: Cookie`。规范 owner 始终由 HttpOnly 会话解析；localStorage 只能提示 UI 尝试恢复，不能授权其他 owner 的 run。读取、点击、页签切换和返回 Draw 不写任何 entitlement 状态。

Challenge 创建 body 只接受：

```json
{
  "resultId": 42,
  "requestId": "5ec3b272-a670-4b9d-a983-e3cb757b8610"
}
```

`resultId` 必须是当前规范 owner 的已完成 Daily/Practice source result。服务端重新解析 source result、当前可执行评分算法、publication gate 和模型 pair，生成 Challenge UUID，再以专用 secret、UUID 与 requestId 分域派生至少 256 bit token。数据库只保存 token digest；同 owner/request 重试返回同一 URL，URL 绝不包含 owner、result、flag、score、date 或 nickname。创建请求受同源、速率与 payload 限制，打开创建 Modal 本身不调用 API。

`GET /api/v1/challenges/:token` 使用 `open | accepted | completed | expired | cancelled` 判别式投影；`expired` 只由服务器时间计算。open/accepted 响应不序列化 creator drawing、score、Grade、timeline 或 correct reference。当前 UTC Daily 在接受前还隐藏 country、flag、model 与 creator result；GET、bot preview 和 refresh 都不会占用席位。

`POST /api/v1/challenges/:token/accept` 的 body 为严格空对象 `{}`。第一位不同于 creator 的 canonical owner 原子占用唯一 opponent seat；同一 owner 重试恢复，其他 owner 收到 claimed，creator 或账户合并后 canonical-self 稳定拒绝。接受只返回下一步：等待、已领取、完成当前 Daily、绑定 saved Daily 或开始独立 Challenge Draw。

绑定 saved Daily 的 entry body 为：

```json
{
  "kind": "bind_daily",
  "submissionRequestId": "5ec3b272-a670-4b9d-a983-e3cb757b8610"
}
```

服务器只绑定 opponent 在 source date/flag 下的 canonical Daily。打开或接受不会自动绑定；绑定不创建第二个 result，也不产生 Challenge Growth。

独立/UTC-reset 转换提交 body 为：

```json
{
  "kind": "draw_challenge",
  "submissionRequestId": "5ec3b272-a670-4b9d-a983-e3cb757b8610",
  "puzzleId": "challenge:opaque-server-id",
  "drawingDataUrl": "data:image/png;base64,...",
  "drawingTimeline": { "version": "drawing-timeline-v1" },
  "flagModelVersion": "flag-model-v3",
  "canonicalAssetHash": "sha256:<64 lowercase hex characters>"
}
```

服务器验证 accepted canonical owner、TTL、冻结 puzzle/model/hash、当前可执行 algorithm、PNG 900×540/大小和完整 timeline，再按冻结旗帜评分。`mode="challenge"` result、entry binding 与 Challenge completion 在同一数据库事务提交；UUID `submissionRequestId` 重试返回第一份 immutable result，改变 payload 不能覆盖或重算。当前 Daily 在 UTC reset 前仍通过普通 `/api/v1/results` 保存唯一 Daily，随后明确绑定；reset 后保留的画布只有在用户明确 `Submit as challenge only` 时走独立 body。

`GET /api/v1/challenges/:token/result` 只允许 creator/opponent。比较字段限于双方 drawing、整数 score、Grade、win/loss/tie、correct reference 与安全时间；不返回 session/account/result ID、token digest、timeline、内部 asset hash 或对方 Growth。高分胜、同分平，不以完成时间或 Grade 破平。第三方 token holder 在任何时间都只收到关闭投影。

只有合法独立 Challenge completion 可用 immutable entry source key 请求一个 `sourceType="challenge"` 的 Practice-family Growth step，并受 Practice/Pack/Challenge/Party 共享日上限、有意义交互/时间和幂等规则约束。result/entry 事务失败时不得存在 Growth source；事务成功但投影失败时只允许用同一 entry key 修复一次。create/open/accept/bind/wait/compare/copy/system-share/cancel/expiry 全部不调用 entitlement 写路径。

Rematch 创建 body 只接受：

```json
{
  "requestId": "5ec3b272-a670-4b9d-a983-e3cb757b8610"
}
```

额外字段、非 UUID、跨父局复用同一 requestId 或非父局 completed participant 一律 fail closed。服务端在父局事务锁内重新验证 parent completed、caller canonical participant、frozen model 可执行和 publication/compliance gate，再解析 canonical creator/opponent 与 frozen provenance；客户端不能选择 parent ID、opponent、flag、result、model 或 scoring provenance。每个父局最多一个未取消 child。两位参与者并发、不同 requestId 竞态和同父局重试均返回第一份 child；父局已完成且已有 child 时始终返回同一 child，禁止从祖先生成平行分支。下一轮只允许从当前 completed child 的 Compare 明确创建。

child 使用 `kind="rematch"`、`parentChallengeId`、`intendedOpponentId` 与 `draw-challenge-rematch-v1`，生成新的七天高熵 token/digest。它冻结与父局相同的 flag、model version、canonical hash、algorithm 与 Grade rules。create 时只建立 creator 空 `mode="challenge"` entry；intended opponent 明确 accept 时才原子创建或恢复自己的空 entry。创建时没有 result submitted，也不把父局 `sourceResultId`、result、drawing 或 score 绑定到 child entry；双方最终各提交一份 fresh result。`sourceResultId` 只继续作为整条链的根删除锚点，并从客户端 projection 中移除。

child 是独立 capability row；create 或 `expired_replaced` replacement 不更新 parent token、URL、entries、comparison snapshot 或 share text。parent 保持原样可恢复，next-round 只以当前 completed child 作为下一次 parent。

创建 child 的 participant 可立即提交自己的独立 Draw。另一位必须是固定 `intendedOpponentId`，其 GET 是只读，只有严格空对象 `{}` 的 `Accept rematch & draw` 才创建或恢复其 entry；outsider 不得接受、替代或获知 country。任一 participant 可先提交；每份 entry 采用稳定 UUID `submissionRequestId`，第一次 result + entry 绑定原子且 immutable。双方完成前 projection 只返回 viewer 自己的 saved/waiting 状态，不返回对手 drawing/score/Grade/reference；双方完成后沿用参与者私密 Compare。

Rematch 不调用根邀请的 Daily bind 分支；即使 frozen source 是仍有效的 Daily，也不读取、绑定或消费 Daily result/attempt。双方都必须写独立 `mode="challenge"` result，且这些结果继续从 Draw Stats、Ranking、Streak、percentile、Gallery、Map、Pack、Archive 和 generic result share fail closed。

唯一未完成 child 若按服务器时钟已过期，只有后续明确的 Rematch create 可在同一事务内将旧 child 取消为 `expired_replaced` 并创建 replacement。GET、document render、refresh、wait、compare 和 accept 都不得执行自动 repair/replacement。Memory 与 Supabase adapter 必须保持相同的父局锁、唯一 child、replacement、accept、submit 与线性链语义。

create/open/close/accept/wait/refresh/compare/copy/share/cancel/expiry/replacement 均不调用 entitlement 写路径。每份真正独立且合法完成的 Rematch entry 仅可按现有 Practice-family 共享日上限、timeline/server-time 校验，以 entry ID 请求至多一个 Growth step；不增加 multiplier、boost、invite credit 或其他商业/分享奖励。

Gallery 列表使用 cursor v2。HMAC payload 绑定 canonical owner、`visibility`、规范化筛选、page size、固定 `snapshotAt`、稳定的 `(createdAt,id)` 页尾和 `gallery_revision`；签名/owner/筛选/visibility 不匹配返回 `400 INVALID_GALLERY_CURSOR`，合法 cursor 的 revision 已过期返回 `409 STALE_GALLERY_CURSOR`。新结果、删除、owner 迁移、Hide/Restore 都会推进 revision。数据库按逻辑槽位先选最新版，再过滤 visibility，保证隐藏最新版不会让旧图回退；旧签名 `get_gallery_page` 只能返回 visible，避免滚动发布中的旧应用读取 hidden。

可见性写入 body 只能是：

```json
{ "hidden": true }
```

`hidden: true` 使用首次隐藏时间并保持重复请求幂等，`hidden: false` 清空该时间。result ID 必须是正 safe integer，其他 owner、未知 ID 或不支持的结果模式统一 `404 GALLERY_ITEM_NOT_FOUND`。Hide/Restore 仅改变 Gallery 展示；原结果、绘画、Stats、Map、Ranking、Streak、Growth 和既有分享不变。

选择导出 body 只能是：

```json
{ "resultIds": [42, 57] }
```

数组必须包含 1–24 个互不重复的正 safe integer。`get_gallery_export_rows_v1` 解析 canonical owner，在任何 base64 行返回应用前验证完整数量、每张解码 PNG ≤3 MiB、选择 PNG 总量 ≤48 MiB；应用生成 manifest 后再次执行 PNG + manifest ≤48 MiB。未知、跨 owner、缺失或超限选择整包失败，分别使用不泄露归属的 404 或 413，不返回部分 ZIP。

ZIP 规则版本为 `gallery-export-v1`，按请求顺序写 `manifest.json` 和 `drawing-<两位序号>-<flagCode>-<mode>.png`。manifest 只列 fileName、country、flagCode、mode、score、grade、dateKey、packTitle、createdAt 和 hidden；不包含 result/session/account ID、恢复信息、概率、保底或权益。归档只存在于当前响应，`Content-Type: application/zip`、`Content-Disposition: attachment`、`X-Content-Type-Options: nosniff`，不持久化、不生成公共 URL。

提交结果请求：

```json
{
  "puzzleId": "daily:2026-07-16:ie",
  "mode": "daily",
  "flagModelVersion": "flag-model-v3",
  "canonicalAssetHash": "sha256:<64 lowercase hex characters>",
  "drawingDataUrl": "data:image/png;base64,...",
  "drawingTimeline": {
    "version": "drawing-timeline-v1",
    "canvas": { "width": 900, "height": 540 },
    "durationMs": 1200,
    "events": [
      {
        "tool": "brush",
        "color": "#169b62",
        "size": 16,
        "startedAtMs": 100,
        "endedAtMs": 600,
        "points": [
          { "x": 0.15, "y": 0.2, "atMs": 100 },
          { "x": 0.3, "y": 0.8, "atMs": 600 }
        ]
      }
    ]
  }
}
```

客户端不得提交或决定 `score`、`scoreBreakdown`、`grade`、`flagCode` 与 `algorithmVersion`。客户端回传的是服务器题目响应中的模型版本/摘要和可选 Pack 内容版本；服务器由 `puzzleId` 重新解析并校验，内容已变化时返回 `409 PUZZLE_CONTENT_EXPIRED`。合法 900×540 PNG 使用 `spatial-colour-v4` 计算整数分，并用 `grade-table-v1` 返回 F 至 S+。Daily 的同一会话/日期只保存一条，重复提交返回已保存结果和同一成长判定。Draw 只有在私密时间线含真实绘制事件且时长处于 750ms–5min 时才增加成长步数；不合格成绩仍正常保存。

`drawingTimeline` 可空，用于私密结果页 Replay，不参与分数计算。`drawing-timeline-v1` 只接受 900×540 逻辑画布、单调且不重叠的相对时间、0–1 坐标、六位十六进制颜色和 2–60 尺寸；Brush / Eraser、Fill、四种 Shape 与 Clear 使用各自明确字段。单条最多 2,048 个点、总计最多 20,000 个点、500 个事件、30 分钟和 256 KiB JSON。非法输入返回 `400 INVALID_DRAWING_TIMELINE`。新结果与当前会话的 Daily 恢复会返回时间线；旧结果返回 `null`。公开分享 API 永不返回该字段。

新结果会返回并持久化评分解释：

```json
{
  "algorithmVersion": "spatial-colour-v4",
  "flagModelVersion": "flag-model-v3",
  "canonicalAssetHash": "sha256:<64 lowercase hex characters>",
  "scoreBreakdown": {
    "version": "score-breakdown-v3",
    "components": [
      { "key": "placement", "score": 82, "weight": 31 },
      { "key": "palette", "score": 91, "weight": 14 },
      { "key": "proportion", "score": 76, "weight": 14 },
      { "key": "edges", "score": 68, "weight": 10 },
      { "key": "structure", "score": 88, "weight": 20 },
      { "key": "emblem", "score": 70, "weight": 11 }
    ]
  }
}
```

四套权重分别覆盖无 semantic、仅 structure、仅 emblem 和两者同时存在；权重总和恒为 100。核心颜色/布局仍使用 12px 软容差网格，结构与徽记按自适应窗口、颜色忠实度及确定性一对一 precision/recall 计算；`decorative` 完全不进入评分。旧 `pixel-distance-v1` 行的 `score_breakdown` 为 `null`，v2/v3 行保留既有 breakdown；API 保留所有历史分数和版本，不追溯重算。

`flag-model-v3` 的 canonical source 覆盖当前 89 面，并把 `flag-scene-v2` 的结构化 path paint/stencil 和可选 `validMask` 纳入摘要。Path 只接受绝对 `M/L/H/V/C/Q/A/Z` 命令，支持 `nonzero | evenodd`、fill/stroke、line cap/join，以及 `clip | mask | valid-mask` stencil；原始 SVG 字符串和非法几何 fail closed。Portugal 使用葡萄牙总统府官方 SVG 经审核、规范化后写入严格 manifest 的本地 path 资产；Croatia 使用官方法律构造派生 scene；Nepal 的 Schedule 1 `validMask` 已贯通显示、Canvas 指针、Fill/形状、服务端评分、Replay、PNG/视频与分享。`flag-model-v2` 的 86 面和 `flag-model-v1` 的 78 面 literal manifest 继续用于精确解析历史来源，不能以 v3 当前资产冒充历史答案。Mexico 因 SEGOB 授权程序 `SEGOB-2019-069-037-A` 尚未满足而继续 fail closed，公开目录、Pack 与 manifest 均不含 `mx`。

已完成的 Daily 在获取题目和提交结果时都会返回同一结构的 `dailyInsights`；未完成 Daily 与所有 Practice 响应返回 `null`：

```json
{
  "dailyInsights": {
    "percentile": 67,
    "comparisonCount": 24,
    "isPersonalBest": true,
    "personalBest": 88,
    "nextDailyAt": "2026-07-18T00:00:00.000Z",
    "calculatedAt": "2026-07-17T08:00:00.000Z"
  }
}
```

百分位只比较相同 UTC 日期、评分算法版本、模型版本和 canonical 摘要的有效 Daily 结果，并排除当前结果本身。计算口径为“严格低于当前分数的其他结果数 / 其他有效结果总数”，四舍五入为整数；并列分数不会被计为超越。没有其他结果时返回 `percentile: null` 和 `comparisonCount: 0`，不会虚构 0%。`nextDailyAt` 与 `calculatedAt` 均由服务器给出，客户端以单调时钟递减显示，不使用本机墙上时间决定重置点。

Practice Hint 使用 `practice-hint-v2`，只返回结构描述、包含固定层后的唯一颜色数量、是否有独立徽章与规则版本。只有 `role=emblem` 的固定层会设置徽章提示，纯关键几何不会误报。它不返回色值、颜色顺序、颜色位置、国家名、图形形状或答案图片。Skip 请求只接受合法的 `practice:xx` 题号，返回排除当前旗帜的新题和未改变的统计；该操作不写入 `results`。

Recall 使用 `recall-v1`。Daily run 只有在同一匿名会话已完成当天 Daily Draw 后才可创建，并由 `(session_id, date_key)` 唯一约束保证同日只有一局；Practice 可直接开始。创建或开始轮次时，服务器写入 `flash_starts_at` 和 `flash_ends_at`，客户端只用服务器时间锚点和单调时钟显示。闪现结束后的恢复响应不再返回 `flashTarget`；国家名只在该轮提交成功后的 `result` 中返回。

模板接口只接受本轮的 6 个候选；提交接口要求所选模板的每个区域恰好出现一次且颜色属于 8 色白名单。最终 `response_ms = submitted_at - flash_ends_at`，客户端不能提交分数、时间、倍率、国家或正确答案。重复轮次提交返回已保存结果；乱序、闪现未结束、缺少模板、非法区域和跨会话 run 均被拒绝。三轮上限为 450，Daily 完成后计算独立 Recall Streak。

Recall 完成会进入 `process_growth_play`：首次有效 Daily Recall 增加 2 步，Practice 增加 1 步且所有 Practice 来源每天合计最多 6 步。任一轮响应少于 750ms 或超过 5 分钟时成绩仍保存，但判定为 `response_too_fast` 或 `response_timed_out`；同一 run 的 `source_key` 只处理一次。

Recall 分享不复用会触发完成态修复的 `getRecallRun()`，而是直接只读 `recall_runs / recall_rounds`。创建与读取均重新验证 `recall-v1`、三轮完整性、服务器重算的每轮分数/总分/Rank、模型来源、当前 Pack 内容版本和 publication gate；服务不导入 Growth、Pack 计分或权益写接口。Daily 重置点由 `date_key + 1 UTC day` 计算：重置前轮次的 country、flagCode、difficulty、accuracy、结构、区域颜色、模型版本与摘要均为空或不返回，只保留 round、multiplier、points、总分 `/450`、Rank 与 Streak。Practice、Pack 和重置后的 Daily 可以返回国家及已验证来源，但永不返回用户区域颜色、精确响应时间、成长状态或命名的内部 session/run 字段；签名 token 本身以 base64url payload 编码 run UUID 与过期秒。1080×1350 PNG 只消费创建响应内的服务器净化 card 并在浏览器本地生成。

Classic Build 使用服务器保存的 run 和最多六条 attempt。客户端只提交 UUID 幂等键、候选模板和完整区域颜色；服务器解析 run 内的旗帜、运行 `evaluateBuild`，原子写入 attempt 与 run 状态。前五次响应只包含 `correct / misplaced / absent` 反馈，不返回正确模板或正确颜色位置；100 分提前结束，第六次仍未完成则失败并揭晓答案。Daily Build 完成增加 2 步，Practice Build 增加 1 步；总用时少于 750ms 或超过 30min 时不增加成长。

`growth-v2` 对 Draw、Recall、Build 使用同一原子账本：Daily 首次有效完成增加 2 步，Practice 增加 1 步且所有 Practice 模式每天合计最多 6 步。每次有效完成只执行一次 Pack 判定；`k=1..11` 的概率为 `8% + 4% × (k-1)`，`k>=12` 必定触发保底并重置为 0。随机数来自 Node `crypto.randomInt(10000)`，数据库保存概率、随机结果摘要、规则版本和来源，但不保存可预测种子。累计 6 步直接授予 `World Basics` 新手 Pack且不重置保底；每 5 次有效游玩固定增加 1 枚 Archive Key。幸运命中保存最多三个未拥有且未被其他待领取记录占用的候选；领取由数据库原子函数写入永久 `access_grants`。所有 Pack 都已拥有时，后续命中转换为 Archive Key。

Pack 内容按 Pack 独立保存 `contentVersion`。既有 Flag Foundations 与 7 个 Growth Pack 保持 `pack-content-v2`；`World Symbols`、`Bands & Stars`、第四个 Open Pack `Curves & Constellations` 和第五个 Open Pack `Heraldry & Shapes` 各自使用初始 `pack-content-v1`。`open-heraldry-and-shapes` 的固定成员顺序为 `pt, hr, np`；新增它不会让未修改 Pack 的 v2 Trophy 变成 legacy。89 面完整游戏模型继续共用冻结的 19 个 `flag-template-set-v1` 结构模板；同色或重复区域暂用兼容映射，不能借目录扩容重定义模板 ID 或历史 run 语义。未来增加模板必须创建新集合和规则版本。每次列表、详情、题目、Draw 提交和 run mutation 都使用同一服务器访问解析器：Open 直接可用；Growth Pack 依次接受个人永久 `access_grants` 或当前 Live Event overlay，前端状态不能越过访问控制。Pack Draw 复用当前绘画评分，Pack Recall 的三轮只从当前 Pack 选旗并从 19 个模板中生成正确答案加五个干扰项，Pack Build 复用六次反馈和结构家族筛选。任一模式的服务器分数会以来源键原子写入 `pack_progress`：同旗保留历史最高分，首次达到 85 分记录 Sticker，Pack 内全部旗帜达标时按 `(session_id, pack_key, content_version)` 授予 Trophy。既有 Sticker、v1/v2 Trophy 和成长授权均保留；重放、重试和网络重复不会生成重复收藏。Pack 作为 Practice 类有效游玩增加 1 步，并与其他 Practice 来源共享每日 6 步上限。

`live-event-v1` manifest 为每个公共 Event 固定 key/slug、文案、现有非 starter Growth Pack、冻结内容版本、`startsAt`、`endsAt` 和 `postEventAccess="growth"`。投影前验证 Pack、内容版本、publication gate、UTC 区间、key/slug 唯一和 live window 不重叠；任一异常 fail closed，不能出现“页面隐藏但 Pack 仍被打开”。`GET /api/v1/events` 与 `/active` 返回 allowlist 和 `serverNow`，不调用 session resolver；Event 页面以静态 manifest 提供 canonical 内容，再由公开 API hydration phase/countdown。

Event phase 为 `upcoming`、`live`、`ended`，live 精确覆盖 `[startsAt, endsAt)`。Pack Draw 是无服务器 run 的提交，因此无永久 grant 时必须在 `endsAt` 前完成访问预检；到达边界返回 `403 EVENT_ENDED`，结果、Growth 和 Pack progress 都不写。Recall/Build 只允许活动期服务器创建且来源/版本一致的 run 使用 30 分钟 grace；每次 mutation 先检查当前永久权限或可信 run grace，`endsAt + 30 minutes` 起返回 `409 EVENT_RUN_EXPIRED`。完成预检先于 Pack progress 与 Growth，避免两套事实分叉；之后获得永久 grant 可恢复同一冻结 run。

题目响应同时返回 `puzzle.modelDetail`。`complete` 表示当前版本化游戏模型包含其玩法所需的主要视觉构成，不等于官方旗帜资产的像素复刻；`structural` 保留给固定符号或关键几何仍被抽象的未来内容。当前 89 面全部为 `complete`；Increment 24 新增 China、United States、Türkiye、Pakistan、Morocco、Algeria、South Africa 与 South Korea，Increment 25 新增 Portugal、Croatia 与 Nepal。固定层在 Build 中不可编辑且由系统自动提供；Recall 隐藏恢复阶段不会获得目标国家。版本化 Daily v1 旗池、既有 Pack 成员和位置均未改写。

Archive 最近历史窗口为前 30 个 UTC 日期，当前日与未来日期不能消费。`unlock_archive_daily` 先锁定当前会话的 `play_progress`，再校验 `(session_id, request_id)` 与 `(session_id, date_key)` 两个唯一边界；首次成功扣减 1 枚 Key，网络重试、双击和同日期新请求都返回原记录且不再次扣减。Archive Draw 保存为独立 `mode=archive`，由 `complete_archive_unlock` 把结果与解锁记录绑定；刷新会修复极短的“结果已写入、完成标记尚未绑定”窗口。Archive 完成进入 Stats、签名分享、PNG 与 Replay，但不调用成长账本，不进入 Daily 百分位、Daily Ranking 或 Streak。

Stats 支持 Draw 的 `all`、`daily`、`practice`、`packs`、`archive` 查询，并以 `mode=recall&recallMode=all|daily|practice|packs|archive` 或 `mode=build&buildMode=all|daily|practice|packs|archive` 切换独立 family。Draw 始终使用 0–100 分，Recall 始终使用 `recall-v1` 的 0–450 points，Build 响应固定 `kind="build"` 并分别声明 attempts 1–6 与 best score 0–100；`All Draw` 不会混入 Recall/Build run。Recall Stats 只接纳完成态、来源版本正确、时间与总分边界合法的 run。Build Stats 则从保存的模型版本/SHA、模式/日期或 Pack content version 和 attempts 严格重建目标，重算逐次 score/feedback、best score 与终态；Archive 还要求合法历史 `date_key`、`archive:<date>:<flag>` puzzle identity、空 Pack 字段和可解析冻结来源。缺来源证明的旧 run 单列 legacy，损坏或重算不一致单列 excluded，二者都不进入 KPI。非法主模式返回 `400 INVALID_STATS_MODE`；非法子模式与在错误 family 附带子模式分别返回对应的 `INVALID_*_STATS_MODE` / `*_STATS_MODE_NOT_APPLICABLE`。响应包含：

- Draw：All-time Grade、Drawn、Best、Current/Longest Streak、85% 旗帜数，以及 Today / 7 Days / 30 Days / All Time、连续 30 日趋势和 UTC 当前周；空结果的 Grade 为 `null`，前端显示 `—`。
- Recall：总 run 数、Best `/450`、平均 points、Recall Rank 分布、Daily / Practice / Packs 子模式摘要，以及 Today / 7 Days / 30 Days / All Time、连续 30 日趋势和 UTC 当前周。
- Build：completed runs、wins、win rate、average attempts、average best score、first-try wins、excluded/legacy runs，Daily / Practice / Packs / Archive 子模式摘要，Today / 7 Days / 30 Days / All Time、连续 30 个 UTC 日 solve rate、UTC 当前周，以及 solved-in-1..6 / failed 七档尝试分布；Archive 的时间桶按完成日计算，私密历史仍保留原历史题日。
- Daily Recall 的 Current/Longest Streak 由合法 Daily run 日期单独派生；切换到 Practice 或 Packs 不会伪造或改写 Streak。
- 三套响应都返回显式 family、量尺/单位与规则版本；前端以 discriminated response 渲染，不能把三套字段强制拼成同一 Grade、Sticker、Rank 或 Streak 语义。

Stats PNG 在浏览器本地生成，不上传服务器。Draw、Recall 与 Build 分别使用自己的 1080×1350 聚合卡；Recall 卡仅含子模式、`/450` 聚合成绩、Rank 分布、Streak 和趋势；Build 卡仅含范围、聚合胜率/尝试/趋势并以 30 日平均尝试数作摘要。两者都不包含单局答案、用户上色、精确响应时间、邮箱、账户名、匿名会话 ID 或权益状态。系统分享不可用时继续提供复制文案、下载和 Clipboard 手动回退；生成、复制、下载和系统分享都是本地只读动作，Build 不创建公开 URL。

Recall 深度分析使用独立纯读 loader，不调用可能对完成态补跑 Growth/Pack 处理的 `getRecallRun()`。它按规范 owner 读取固定 `snapshotAt` 前的完成 run，并分块加载对应 rounds；只接受 `recall-v1`、恰好三轮、合法时间顺序、可解析版本来源、完整答案，以及 Accuracy/Memory/base/final points、总分和 Rank 全部重算一致的记录。超快或超时但内部一致的完成记录可留在私人历史，不因此获得成长资格或公开排行资格；legacy、未知来源、缺轮和损坏记录 fail closed，并仅以 `excludedRuns` 数量提示。

响应白名单包含五项私密概览、三轮聚合、逐旗与保存的 `packKey + contentVersion` 聚合，以及每页 run 的国家、难度、points、Accuracy、Memory、精确 response time 与 shape 结果；不返回内部 run/session/account ID、模板候选、选择模板、区域颜色、模型摘要、Growth、概率、保底或收藏账本字段。历史 Pack 不重新要求当前 access 或内容版本。游标由服务器密钥 HMAC，并绑定规范 owner、模式、页大小、快照和源摘要；篡改、跨 owner、换筛选或合并/删除导致的数据变化统一返回 `400 INVALID_RECALL_ANALYSIS_CURSOR`。接口使用 `private, no-store` 与 `Vary: Cookie`，不创建公开 URL、不进入 Stats 分享或分析事件。

Build 私密历史复用同一严格 loader，但不返回原始 template/colors。它保留已验证的 v3、v2、v1 模型；Pack 还必须让保存的 `packKey + contentVersion + position + flagCode` 精确命中已注册冻结 manifest，未知版本、未保留 manifest 的移除 Pack 或错位内容统一 fail closed，且历史读取不重新要求当前 Pack access。投影白名单只有 country/flag、mode、Pack version、won/failed、attempt count、best/final score、completed time 和 feedback counts。默认 8 条、最大 24 条，按 `(completed_at, id)` 稳定倒序；HMAC 游标绑定 owner、Build 范围、page size、不可变 `snapshotAt` 和源数据哈希，篡改或快照期间合并/删除/新增导致来源改变时拒绝继续。所有成功响应均为 `private, no-store` 与 `Vary: Cookie`。

Draw Daily Ranking 仅支持当前 UTC `today`；无参数与 `period=today` 等价，`7-days` 和其他周期返回 `400 INVALID_RANKING_PERIOD`。有效 Draw 成绩默认公开，玩家可明确退出；自定义 Display Name 可空，空值使用只在当前响应排名中生成的 `Player NNN`，不得回退到用户名、邮箱、session 或账户标识。公开行的成绩、Grade、Streak、可选 Sticker/Profile 与最多 100 行排序对所有访客可见，不要求当前访客先完成 Daily；`participantCount` 与 `publicEntryCount` 覆盖完整合法池。未完成当天合资格 Daily 时，`puzzle`、访客成绩、Grade 与私密名次仍被遮蔽；完成后才返回当天国家和本人字段。排序按分数降序、有效完成时间升序和内部稳定会话键；只纳入当前评分版本、确定性当日旗帜、有效模型来源、Daily publication gate 且 `created_at` 落在对应 UTC `date_key` 内的 Daily。响应以 `generatedAt + nextDailyAt` 驱动跨 UTC 自动换榜。Recall 与 Private League 的七日榜保持独立契约。

Draw 访客默认进入公开榜，不要求先完成当天 Daily，也不要求先设置名称；空名称在每次响应中投影为不含登录标识的 `Player NNN`。玩家可随时以 `visible: false` 明确退出，也可用 `visible: true` 重新加入；可选的两榜共享 Display Name 必须通过 3–20 字符、Unicode 归一化、允许字符、URL/保留/冒充词检查，规范键大小写无关唯一。退出后成绩仍参与访客自己的私密名次与百分位，但名称和结果不再出现在 Draw 公开行，也不会自动改变 Recall consent。API 永不返回内部会话键或精确完成时间。

Daily Recall Ranking 使用独立 `/rankings/recall` 页面和 `recall_ranking_visible` consent，支持 `today` 与 `7-days`，不读取 Draw 的 `ranking_visible` 自动公开 Recall 成绩。加入前必须已完成当天有效 Daily Recall 并设置合法共享 Display Name；退出公开榜可在任何时刻执行，无需再次完成 Daily Recall。Today 依次按总 points 降序、三轮总响应时间升序、完成时间升序和内部稳定键排序；七日榜依次按总 points、完成天数、平均 points、最后完成时间和内部稳定键排序。公开榜最多返回 50 行，公开字段只包含名次、Display Name、聚合 points、完成天数、Recall Rank、Streak、是否当前访客，以及可空且经服务器验证的已装备 Sticker；内部 ID、逐轮答案、模板、颜色、精确响应时间与完成时间不出现在公开投影中。

Recall 榜在读取每个候选 run 时重新执行完整性校验：只接受当天创建并完成的 `daily` / `recall-v1` 三轮 run，重新验证确定性题目、轮次规则、模板候选、区域颜色、750ms–5min 响应窗口、模型来源、publication gate、每轮重算分数、总分与 Rank。当前访客未完成当天有效 Daily Recall 时只返回参与人数，`entries`、私密名次和题目/成绩保持锁定；完成后才返回公开行及当前访客私密位置。所有读取响应均为 `private, no-store` 并带 `Vary: Cookie`。

创建分享请求：

```json
{
  "resultId": 42
}
```

服务器验证 `resultId` 属于当前规范会话，将结果 ID、到期时间与 Streak 写入 HMAC 签名令牌。令牌被篡改、过期或原结果被删除后统一返回 404。Daily 结果在 UTC 重置前不返回国家和画作；Practice、Pack 与 Archive 结果允许公开国家和画作，Archive 额外返回历史日期与明确模式标签。若用户已装备服务器验证的 Sticker，分享文案和公开结果页附带该 Sticker；它不改变签名时长或任何权益。公开页面 `/share/:token` 使用 `noindex, nofollow, nocache`。

Recall 创建请求为 `{ "runId": "<uuid>" }`。它使用独立的 `v=2, k=recall` HMAC payload 与 `/share/recall/:token` 页面，token 只含 run UUID 和 Unix 过期秒，不含 session、账户、恢复信息或权益。现有 Draw / Pack / Archive v1 token 不变。Recall 公开页同样 `noindex, nofollow, nocache`、`no-referrer` 且不进入 sitemap 或分析；过期、篡改、删除、损坏、未知来源、Pack 内容过期或 publication-gated 结果统一返回 404。重复 POST 可以产生多个等效签名链接，但不新增分享记录、不改变游戏或权益状态；创建路由只执行正常的会话存在性检查和 `last_seen_at` 刷新，同一个 Share Center 会话缓存第一次返回的 URL。

## 数据模型

`anonymous_sessions` 保存随机 UUID、创建时间、最后访问时间，以及可空的共享公开昵称、规范键、Draw `ranking_visible`、Recall `recall_ranking_visible`、一个已装备 Sticker 的 Pack/flag 键和非负单调 `gallery_revision`。Draw 可见位默认 true、可随时显式退出；Recall 可见位默认 false、须独立 opt-in。两者相互独立；共享昵称的规范键在任一榜公开时保持大小写无关唯一。Draw 未设置昵称时只在响应投影中生成 `Player NNN` 榜内匿名名，不读取账户登录标识、邮箱或会话 ID。Gallery revision 只负责失效 owner 的私密游标，不是公开版本或权益计数。`accounts` 只保存规范 owner session、恢复码 HMAC、末四位提示和时间；`account_sessions` 将一个或多个浏览器会话指向规范 owner，并为 UI 撤销操作保存与 session ID 分离的随机 `device_key`；`account_merge_tokens` 保存短效一次性令牌 HMAC 和聚合预览；`account_merge_audits` 保存规则版本、聚合预览/结果和内部合并引用。`results` 保存 Daily / Practice / Pack / Archive / Challenge / Bounty Draw；只有 Daily、Practice、Pack、Archive 可作为普通 Gallery 和 World Map 来源，`mode="challenge"` 与 `mode="bounty"` 必须在普通 Stats、Ranking、Streak、Map、Gallery、Replay、分享、Challenge、Pack progress、Sticker 和 Trophy projector 中 fail closed。Bounty result 另保存不可伪造的 board/target 与冻结模型来源。可空 `gallery_hidden_at` 只记录可逆 Gallery 展示状态。Gallery 不复制画作，分页 RPC 在数据库完成最新项去重、visibility/筛选和 `created_at DESC, id DESC` 边界后只返回元数据，原始 base64 PNG 仅由单项所有权端点或有界选择导出 RPC 按需读取；Map 不另存可被客户端改写的点亮状态。`archive_unlocks` 保存历史日期、确定性旗帜、幂等请求、结果绑定和完成时间；`recall_runs / recall_rounds` 保存三种模式的服务器 Recall，并通过完成态 Stats 索引和 Daily Recall 排行窗口索引支持当前实时聚合；`build_runs / build_attempts` 保存三种模式的六次 Build 状态、冻结模型来源、Pack 内容版本和终态完成时间，partial index 支持 owner/完成时间稳定扫描。Build Stats 不新增聚合表，避免第二份事实源漂移。`draw_challenges` 保存 digest-only capability、creator/opponent、`challenge_kind`、可空 `parent_challenge_id`、可空 `intended_opponent_session_id`、根 source、冻结模型/评分来源、状态、TTL 和取消原因；每个父局最多一个未取消 child。`draw_challenge_entries` 保存唯一 participant、entry mode、幂等 submission UUID、result binding 与完成时间；Rematch create 只插入 creator 空 entry，intended opponent 的空 entry 只在 explicit accept 原子创建/恢复，双方各自第一次提交 immutable。`play_progress` 汇总总步数、保底步数、Practice 当日额度、Archive 计数和新手状态；`growth_step_events` 以来源键保存幂等判定；`growth_reward_claims` 保存最多三个候选与领取状态；`access_grants` 保存永久 Growth Pack 和到期时间明确的 Bounty 临时 Pack；`pack_progress / pack_trophies / pack_score_events` 保存 Pack 最高分、Sticker、Trophy 和幂等来源。
Event definitions 不进入数据库个人数据模型：`src/lib/events.ts` 的不可变 manifest 是公共内容源，只有 Event key/slug、文案、Pack key、冻结内容版本和时间窗，不含 owner/participant/grant。Live Event access 是每次请求按服务器 UTC 派生的全局 overlay，`access_grants` 仍只保存个人永久 Growth Pack；Event 不创建、撤销或导出 grant。Event Pack 的 Draw/Recall/Build 继续写普通 `mode="pack"` result/run、`pack_progress`、Sticker、Trophy 与既有 Growth source，不新增 Event result mode 或重复账本。账户合并、导出和删除只处理这些既有个人 Pack 事实，公共 Event history 不随账户删除。
`bounty_boards / bounty_board_targets` 按 UTC `date_key` 保存全局不可变三目标及 `daily-bounty-v1` content hash、flag、model version、canonical asset hash、评分版本和 65 分门槛；`bounty_claims` 保存 owner/target/result/request 的唯一显式领取与 `+1/+1/+3` Growth；`bounty_rewards` 保存 3/3 后唯一 terminal pack/`all_owned` 决策。`source_type="bounty"` grant 只持续到 board 的下一 UTC reset，永久 grant 始终优先且不会被到期覆盖。账户合并按 board/target 语义去重，导出只含白名单化私有事实而不含 raw owner/request/source key，全档案删除清除 owner 的 result/claim/reward/grant，但保留公共冻结 board。
`stats_training_goals` 只保存规范 owner、family、scope、1–7 天 target、固定规则版本与时间戳；本周完成天数从 Draw/Recall/Build 的既有事实实时派生，不保存进度计数。主键 `(session_id, family, scope)`、family/scope 组合约束、RLS 与 service-role-only RPC 共同阻止跨 owner 或非法目标写入。

账户合并使用版本化规范规则：目标档案同日 Daily/Archive Draw、Daily Recall 和 Daily Build 为权威记录；源端冲突项和对应重复成长事件移除。非冲突结果迁移，结果上的 `gallery_hidden_at` 原样随行迁移；Pack 最高分取大、Sticker 时间取早、Trophy/授权/Archive 日期取并集；周目标按 `(family, scope)` 保留目标档案冲突项并继承非冲突来源项；pending/claimed 随机结果保持原记录，不再次抽取。Challenge creator/opponent/entry 也迁往规范 owner；若两侧归一为同一 owner，Challenge 变为 `void_self_merge`，其 `sourceType="challenge"` Growth event 从合并账本排除，普通 Daily Growth 不受影响。目标档案的公开设置优先：目标已有昵称时不继承来源；目标昵称为空时可以继承来源昵称及既有 Draw 可见设置，但来源 `recall_ranking_visible` 永不继承，目标自己的 Recall consent 保持原值。合并成功后来源昵称、规范键、Draw/Recall 可见位一并清空或重置，避免旧会话继续公开。成长汇总与周目标进度都由合并后的事实流重算，Archive Key 余额合并余数后进位。只有确认 RPC 成功后才写会话链接，原始浏览器 cookie 继续存在并通过 `resolve_account_session` 解析到规范 owner。Account export 以显式字段包含周目标、两个公开 consent、底层 Build run/attempt 和私密 created/joined Challenge 状态/本人画作，但不导出 token 或 digest；底层普通 Draw result 随行包含 Gallery hidden 状态。全档案删除级联删除结果/画作/hidden 状态、Recall/Build run、attempt/round、周目标、排名 consent，并使所有涉及该 owner 的 Challenge 与 comparison snapshot 失效；另一 participant 的无关普通 result/Growth 不被静默删除。合并、结果迁移或删除使旧 Gallery/Challenge owner projection 失效。

Rematch 链沿用同一 canonical 生命周期：任一节点两位 participant 合并为同一 owner 时相关链 self-void，并排除链上 Challenge Growth；删除根 `sourceResultId` 或任一 owner 使相关 child/comparison 全部失效。Account export 只列 viewer 自己的节点状态与本人画作，不导出 child bearer/digest、对手画作或对手内部 ID。

统计从规范事实表派生：Draw Today 为当前 UTC 日得分，Best 为 Daily 历史最高分，Streak 从当前 UTC 日或仍处于宽限期的前一日向前连续计算；Practice 不增加 Streak。Draw Stats 使用每条结果的 `date_key` 或 `created_at` 归入 UTC 日期；Recall Stats 使用 Daily `date_key` 或 Practice/Pack/Archive `completed_at` 归入 UTC 日期；Build Stats 使用 Daily 的权威 `date_key` 或 Practice/Pack/Archive 的合法 `completed_at`，并在聚合前严格验证模型、Pack/Archive 来源与 attempts。Archive 私密 history 另保留原历史题日，但不得把题日冒充完成日。三者各自实时生成四周期、连续 30 日与当前周，Build 另生成七档尝试分布。Daily Recall Streak 只从通过完成态边界的 Daily `recall-v1` run 派生。Daily Draw 百分位池仍按 `date_key + algorithm_version` 查询，避免不同评分版本的分数直接混排；个人最佳以当前结果是否等于该会话的 Daily 历史 Best 判断。

私密 Recall 深度分析与 Build Stats/历史都不建立新的业务记录或缓存表，而是分别从合并后的规范 `recall_runs / recall_rounds`、`build_runs / build_attempts` 重新派生。Account export 已包含底层记录；确认合并后两个连接浏览器读取同一规范历史，档案删除级联清除底层记录后分析自然为空。

Daily Recall handoff 同样不建立事实表或缓存：它只组合当天既有 Daily Draw result 与 `recall_runs` 状态。账户合并、匿名/档案删除和 UTC 换日无需新增迁移或后台任务，下一次规范 owner 读取即得到新投影；Account export 继续只导出底层 Draw/Recall 事实，不增加 handoff 字段。

## 安全与隐私边界

- 匿名 UUID cookie 为 `HttpOnly`、`SameSite=Lax`，生产环境启用 `Secure`，有效期一年。
- 所有写接口比较 `Origin` 与代理后协议和 Host 组成的完整 origin，拒绝协议或站点不一致的浏览器请求；Practice Skip、Recall、Build、Stats Goal、Growth 领取与 Archive 解锁接口同样受此约束。
- Recovery/rotate/device revoke/merge/export/delete 都执行同源校验；完整恢复码不写库、不写响应日志，恢复码与合并令牌分别加域 HMAC。轮换会原子替换 HMAC/提示并删除全部待确认令牌；设备 API 不输出原始 session ID、指纹、User-Agent 或位置，撤销时重新检查同一账户且拒绝主数据浏览器。合并令牌 10 分钟过期、单次消费且重复确认返回已保存结果。
- Draw 与 Recall 分享创建都执行跨源校验，并使用经过解析的 Host / Forwarded headers 生成外部链接；公开读取不创建匿名会话。
- Event discovery 是独立公共数据面：`GET /api/v1/events` 与 `/active` 使用显式字段白名单和 `Cache-Control: no-store`，不读取/创建匿名会话，不发送 `Set-Cookie` 或 `Vary: Cookie`，任意 visitor cookie 不得改变响应。响应禁止包含 owner/session、grant、claim、Growth、result、drawing、timeline、score、Sticker、Trophy、内部 asset hash 或未发布 flag。
- Event phase/access 不接受客户端时间。`serverNow` 只用于显示基线，客户端以 `performance.now()` 单调推进倒计时；设备时区、`Date.now()`、localStorage、URL 与 drawing timeline 均不能授权 Pack。错误只返回安全的 `EVENT_NOT_STARTED`、`EVENT_ENDED` 或 `EVENT_RUN_EXPIRED` 生命周期文案。
- Event 继续执行 zero-commercialization：访问、预览、倒计时、历史、开始、结束和分享不调用 Growth、概率、保底、Archive、claim/grant 或收藏写路径；合法完成的普通 Pack play 只沿用既有 capped Growth 与 Sticker/Trophy 规则，不增加 bonus、购买、广告、付费墙、虚拟货币、分享要求、invite credit、multiplier 或 boost。
- Bounty success/error JSON 固定为 `Cache-Control: private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`。GET today 可建立普通匿名 session，但不得创建 Bounty board owner row、结果、Growth、claim、reward 或 grant；所有 POST 执行完整同源、严格有界 JSON、规范 owner、UUID 幂等、提交限流、事务锁与服务器 UTC 校验。客户端时间、URL、旧标签页、result ID 或 Pack key 不能证明 target/reward 资格，raw Growth roll 和内部 source keys 不进入客户端。
- Challenge create/accept/entry 都执行完整同源校验；数据库只存并按高熵 token 的分域 SHA-256 digest 做精确索引查找，不把 SQL/Memory 等值查询描述为恒定时间比较。JSON body 通过流式硬字节上限处理带或不带 `Content-Length` 的请求，并严格拒绝过大、非法 UTF-8/JSON；create/entries 不因无 cookie 的非法写入创建匿名会话，合法 accept 先完成只读预览再建立会话。所有 Challenge JSON API 的成功和错误响应（包括会话、解析、校验、限流、冲突、未找到与内部错误）同时返回 `Cache-Control: private, no-store`、在既有 `Vary` 上追加 `Cookie`，并发送 `Referrer-Policy: no-referrer`。
- Challenge create/result 配额在同一事务中先锁定规范 session 再计数；Memory 数据库串行化等价 mutation，服务层按规范 owner 对相同 request single-flight。SQL 写入统一按 UUID 排序锁 session，再锁 Challenge、entry/result；`40P01/40001` 只做有界重试，只有显式 `CHALLENGE_*` 业务异常映射为 4xx，其余数据库/权限故障保留为 500。七天 TTL 只投影未完成邀请过期；已完成 comparison 不因邀请 TTL 消失，但读取仍对冻结修订可解析性和当前 publication/compliance gate fail closed。
- Rematch create 同样执行完整同源、严格 JSON/字节上限、父局 participant authorization 与 canonical owner 校验；无既有 participant cookie 的非法 create 不建立匿名会话。事务先锁 parent，再判断唯一未取消 child；GET/refresh 不写。intended opponent 的 entry 在 accept 前不存在，只预留 owner；explicit accept 才原子创建或恢复空 entry。outsider 返回通用关闭态且不得因 GET 建立会话或获知 country。
- 签名比较使用恒定时间校验；生产环境缺少分享密钥时返回 503，不使用弱默认值。
- Daily Draw → Recall handoff、Recall 分享、Recall Stats、私密深度分析、Build Stats/历史、Daily Recall Ranking、Gallery 整理/导出和 Challenge 的非独立完成动作都不执行成长修复或 Pack 计分；读取/点击 handoff、创建/打开/关闭/接受/绑定/等待/刷新/比较/复制/分享/cancel/expiry/replacement Challenge、创建/打开/复制/下载分享、查看统计/分析/历史/排行、Gallery 浏览/隐藏/恢复/ZIP 及加入/退出公开榜前后，成长步数、概率、保底、Archive Key、claims、访问授权、Sticker 与 Trophy 均保持不变。Rematch 每份合法独立 entry 最多沿用一个现有 capped Practice-family Growth，不存在商业 multiplier、boost 或 invite credit。
- Google Analytics 只有配置合法 `VEXLE_GA_ID` 才加载；`/share`、全部 `/share/**`、`/challenge/**` 与除公开目录 `/party/` 外的嵌套 `/party/**` capability 页面在任何路由数据加载前禁用分析，并只对普通页面发送去除 query/token 的 pathname。
- `/profile/**` 在任何数据加载前禁用分析。`/profile/[profileKey]` document 使用通用客户端 shell、`noindex, nofollow, nocache`、无 canonical/sitemap、no-referrer；公开 Profile JSON 采用 public no-store/no-referrer 且不创建会话，viewer/report/owner JSON 采用 private no-store、Cookie Vary 与 no-referrer。公开字段不得包含绘画、逐局日期、Gallery、关系、Party、恢复信息、内部 ID、Growth、概率、保底或权益。
- Public Profile publish/rename/rotate/unpublish/report 都要求 existing canonical recovery session、完整同源、严格 JSON、UUID payload-bound 幂等和 1,024-byte 上限。key/revision/name/publication 在聚合结束后再次校验以关闭竞态；轮换使旧 key 立即 404，下线使当前 key 立即 404，重新发布只恢复当前 key。Profile Report 复用 Social Safety 的配额/去重/纯文本规则，但明确禁止 Profile 级 Block 和自动处罚。
- Activity GET/POST 只接受 existing canonical recovery profile；GET 无会话时只返回前置状态且不创建 cookie，POST 对无档案、foreign/stale/expired/blocked key 统一 fail closed。两个 endpoint 都使用 `private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`；mutation 要求完整同源、严格 discriminated-union JSON、1,024-byte 硬上限与 UUID payload-bound 幂等。event/read/export 响应不得包含 source ID、token/digest、session/owner、成绩、作品或其他人的恢复身份。
- Zod 校验请求结构；PNG 解码、MIME、大小和尺寸均由服务器复核。
- Replay 时间线在写库前重新校验版本、时间顺序、数量、字节、工具字段和标准化坐标；它不参与服务端评分，也不进入公开分享响应。
- `replay-video-v1` 不新增服务端视频接口：1080×1920 画面和 MediaRecorder Blob 只在浏览器内存在。Daily 完整视频解锁使用服务器返回的 `nextDailyAt`、`calculatedAt` 与客户端单调时钟，编码不改变公开分享 API 的防剧透规则。
- 每匿名会话最多 10 分钟 60 次已保存提交。
- Privacy 页面可删除未连接会话；Account 页面以 `account-export-v2` 导出规范数据（含周目标与 Draw/Recall 两个公开可见位）并删除全部链接会话下的结果、绘画、Replay 时间线、Recall、Build、周目标、两个排行 consent、成长事件、候选、Archive Key、Archive 解锁记录、访问授权、Pack 最佳分、Sticker、Trophy、成长汇总、档案和链接记录。
- `/archive` 与 `/archive/:dateKey` 使用 `noindex, nofollow`，只展示当前 HttpOnly 匿名会话的 Key、解锁和结果；未解锁日期不返回国家。
- 玩家账户收集一个不验证的用户名或邮箱登录标识和密码；密码只保存随机盐的版本化 scrypt 哈希，玩家 OAuth 路由固定返回 404。生产 Web/代理日志净化、合并审计和备份保留期仍需运营方落地。
- `/account` 使用 `noindex, nofollow`，不进入 sitemap；恢复码与内部档案键不输出到可索引 HTML。
- `/stats` 使用 `noindex, nofollow`，展示当前 HttpOnly 匿名会话或规范恢复档案的 Draw、Recall、Build 聚合、私密周目标，以及 Recall/Build 私密历史；三套 Stats 文本和 PNG 分享只在设备端生成净化聚合，目标和单局私密历史都不会进入分享。Stats API 均为 `private, no-store` 并按 Cookie 区分响应，不新增公开 URL、canonical 或 sitemap 项。
- Draw 排行仅在可索引首页的绘图工具台右侧挂载静态 loading shell，hydration 后由私密 API 返回默认公开榜与当前访客的可空本人字段；旧 `/rankings/daily` 固定返回 404，不再提供独立文档或跳转。`/rankings/recall` 继续使用 `noindex, nofollow`。未完成 Draw 时仍可读取默认公开的匿名名/昵称和成绩，但不泄露当天国家、访客成绩或私密名次。Draw 只提供当前 UTC 日榜，按 score、有效完成时间和内部稳定键排序，公开响应最多 100 行，并在 `nextDailyAt` 随 Daily 旗帜切换；Recall 保留独立 Today / 7 Days。自定义公开昵称是可选且独立于登录标识，玩家可明确退出 Draw 榜；排行成功/错误响应统一为 `private, no-store`、`Vary: Cookie` 与 `Referrer-Policy: no-referrer`。
- `/gallery` 使用 `noindex, nofollow` 且不进入 sitemap；Gallery JSON、Hide/Restore、ZIP、480×288 WebP 缩略图与原始 PNG 的成功和错误响应均为 `private, no-store` 与 `Vary: Cookie`。游标签名绑定规范 owner、visibility、筛选、固定快照和 revision；图片/写入/导出都重新验证 canonical ownership，其他 owner 与未知项统一 404。单项签名分享不会把 Gallery 改为公开，隐藏也不撤销用户已主动创建的链接。
- `/challenge/[token]/` document 是完全 cookie-invariant 的 Next.js 16 App Router loading shell。document render 不调用 session/viewer resolver 或 Challenge service，不序列化 state、role、prompt、puzzle、participant、drawing、score、Grade、reference 或 viewer-specific error；`ChallengeExperience` hydration 后才从 Challenge JSON API 获取全部 viewer data。
- Challenge HTML shell 使用 `Cache-Control: private, no-store`、`Referrer-Policy: no-referrer`、`noindex, nofollow, nocache`，无 canonical、无 sitemap、无 analytics。它保留 Next.js 16 自动生成的 `RSC`、`Next-Router-State-Tree`、`Next-Router-Prefetch`、`Next-Router-Segment-Prefetch` 等 `Vary` 成员以及平台传输成员，不覆盖且不追加 `Cookie`；Cookie 维度只属于 viewer-dependent JSON API。token 不进入 metadata、outbound referrer、日志事件参数或额外公开分享载荷，唯一例外是用户主动复制/系统分享的私密 capability URL 本身。
- Rematch waiting/Compare 的复制、手动复制和系统分享只传播当前 child 私密 capability URL/文本摘要，不创建公开 recap、spectator、discovery 或索引面；friend graph、notifications、Party 与实时状态也不由该 endpoint 引入。
- `/map` 是可索引规则落地页并进入 sitemap；个性化点亮从规范结果派生。地图分享只返回聚合数字并在本地生成图片，不返回绘画、逐旗最高分或内部会话键。
- `/events/` 与每个不可变 `/events/[slug]/` 是公开、稳定、可索引页面，具有唯一 title、description、canonical、Open Graph URL、一个 `h1`、可见日期/Pack 内容和 breadcrumb JSON-LD，并进入 sitemap；Event query/filter/countdown 参数不进入 sitemap。首页有意新增一个 `h2` spotlight，但 title、description、canonical、robots、唯一页面级 `h1`、既有 JSON-LD graph 与 favicon 必须保持基线，不能把 Increment 38 误报为“首页可见内容完全未变”。
- `/bounties/` 是可索引的 cookie-invariant client shell：SSR/RSC 不解析 viewer，也不含目标、进度、result/claim ID、Pack choice 或 owner 数据；页面具有唯一 title、description、canonical、Open Graph URL、`h1`、breadcrumb JSON-LD，并在 sitemap 中只出现一次。首页 SEO metadata、唯一 H1、既有 JSON-LD graph、favicon 与内容布局保持 Increment 38 基线。
- Sticker equip 写接口执行同源校验和数据库再次验证；客户端提交未获得 Sticker ID 时不能更改规范资料。账户合并保留目标装备，目标为空时才继承来源。

## 验证

```bash
npm run typecheck
npm test
npm run build
```

Increment 48 已完成完整本地验收：viewer-scoped subject capability、Friend/League eligibility、对称屏蔽、accept 原子阻断、League 匿名化且排名事实稳定、五类举报、Unicode 说明、24 小时去重、20/day 与 100-block 配额、Account Safety/unblock、merge/export/delete、三个 Route Handler、Memory/Supabase adapter、Privacy/Terms 与 `202607190006_social_safety.sql` 均已实现。全量 499/499、typecheck、production build（37 个静态页面）和 diff 通过；1280×900/390×844 真浏览器完成 Friend 与 League report/block/unblock，移动弹窗在视口内、根节点零横向溢出、关键控件至少 44px、console warning/error 为 0，首页 SEO metadata、唯一 H1、JSON-LD、favicon 与正文结构保持基线。真实 Supabase `202607190001`→`202607190006` 编译/回滚、RLS/RPC ACL、双连接 accept/block 与 merge/delete、moderation operations、production smoke 和部署仍是独立门禁。

Increment 49 已完成本地实现与浏览器验收：全部已获得 Sticker 和当前版本 Trophy 均有独立 Share 入口，系统分享/复制/手动回退/本地下载与 1080×1350 卡片已接通；Trophy 拼图固定最多 12 面旗帜但保留真实数量。专项与全量自动化、typecheck、production build（37 个静态页面）和 diff 通过。1280×720 与 390×844 生产构建验证 11 个真实服务器收藏入口、44px 控件、零横向溢出、弹窗完整、两类 PNG 自然尺寸正确且控制台无 warning/error；浏览器发现的嵌套 `.card-body` 级联压缩已通过 direct-child selector 修复。首页 SEO 基线未变。该增量无新 migration，但真实 Supabase/production smoke 与部署仍待完成。

Increment 50 已完成本地实现与封板验收：Public Profile schema/migration、Memory/Supabase adapter、严格公开投影、owner/public/viewer/report Route Handlers、Account 与公开页面、排行/Friend/League 链接、Social Safety Report、账户生命周期、Privacy/Terms 均已接通。`npm run typecheck`、production build（37 个静态页面）和最终 525/525 全量测试通过。1440×1000/390×844 真实浏览器完成 publish→跨用户 report→rotate→旧链接关闭→unpublish→关闭→republish；根节点零横向溢出、可见操作至少 44px、console error 为 0。公开页唯一 H1、`noindex, nofollow, nocache`、无 canonical/analytics；首页 SEO 内容与布局保持 Increment 49 基线。真实 `202607190007_public_profiles.sql` 编译/回滚、RLS/RPC ACL、双连接生命周期/举报竞态、多实例失效、生产 secret、production smoke 与部署仍待完成。

Increment 51 已完成完整本地验收：Friend/Challenge/Rematch/League 权威 source projection、43 字符 event key、30 日/100 条上限、read receipt 与 idempotent mutation receipt、Memory/Supabase adapter、两个 Route Handler、Account Activity UI、merge/export/delete、Privacy/Terms 与 `202607190008_private_activity.sql` 均已接通。Private Activity/Account 专项 9/9、跨 Account/Friend/Challenge/League/Safety/Activity 82/82、最终全量 531/531、typecheck、production build（37 个静态页面）与 `git diff --check` 通过；仓库没有 lint script，因此不声称 lint。1440×1000 与 390×844 生产浏览器完成全新无档案前置、空态、真实 Friend 未读、Refresh、mark-one/open、mark-all、断连错误保留与恢复；桌面 root/Activity 为 1425/1425 与 1118/1118，移动 root/Activity 为 375/375 与 374/374，全部 Activity 操作高 44px，正常流程 console warning/error 为 0。生产 HTTP/SEO 复验确认首页基线完整、Account noindex、匿名 Activity GET 无 Set-Cookie 且 private/no-store/Cookie Vary/no-referrer、匿名 mutation fail closed、私密路由不进 sitemap。真实 `202607190008_private_activity.sql` 编译/回滚、RLS/RPC ACL、read/merge 双连接竞态、跨实例一致性、生产 `VEXLE_ACTIVITY_SECRET`、staging smoke 与部署仍待完成。

Increment 52 已完成完整本地验收：既有 Practice result 复用、最小摘要/详情分层、owner/country/page-size/snapshot/last-tuple 签名游标、同毫秒稳定分页、Memory/Supabase adapter、两个 Route Handler、ResultPanel 时间线、旧结果复看、同旗再练与 `202607190009_practice_attempt_timeline.sql` 均已接通。专项 8/8、兼容回归 64/64、最终全量 539/539、typecheck 与 production build（37 个静态页面）通过；仓库没有 lint script，因此不声称 lint。1280×720 生产浏览器完成九次结果、8/9→9/9、旗帜筛选、详情与旧比较；390×844 复测 document/timeline 为 375/375 与 346/346，Select/操作高 44px，console warning/error 为 0。HTTP 确认 list 200、detail 404/校验错误均为 private/no-store/Cookie Vary/no-referrer，新 API 不进 sitemap，首页 SEO 与 favicon 保持原基线。真实 SQL 编译/回滚、index/RPC ACL、同毫秒/并发分页、merge/delete、生产 `VEXLE_PRACTICE_HISTORY_SECRET`、长历史 P95、staging smoke 与部署仍待完成。

Increment 53 已完成本地实现、专项 5/5、全量 544/544、typecheck、37 静态页 production build 与 1280×720 真实浏览器 fresh→reload/restored 验证。首次截图暴露 score/flag 文本重叠，修复后 score card 为 288/288、document 无横向溢出、主结果操作 44–46px、浏览器日志为空；首页 title/description/index-follow/canonical/H1/JSON-LD/favicon 保持原基线。专项测试覆盖 F–S+ 注册表、Memory insert 校验、保存 Grade 序列化、Stats 保存 Grade、fresh/restored SSR、reduced-motion/RAF cleanup、SQL backfill/immutability/ACL 和 sitemap/首页源码边界。`git diff --check` 通过；仓库没有 lint script，因此不声称 lint。390px 真浏览器与真实 `202607190010` 编译/回滚、回填、旧 RPC、触发器/ACL、双连接竞态、production smoke 和部署仍待完成。

Increment 54 已完成本地只读信任面实现：版本化 Changelog、首页一次性提示、Contact 五类证据清单、本地随机 reference、Footer 入口、严格邮箱/HTTPS 社媒配置与安全外链均已接通。专项 6/6、Event/Community 聚焦 12/12、最终全量 550/550、typecheck、39 静态页 production build 与 `git diff --check` 通过。1280×720 真浏览器确认 Changelog/Contact 唯一 H1、canonical、index/follow、document/main 零横向溢出，本地 reference 和 notice 操作 44px，Dismiss 后刷新保持隐藏；首页 title/description/canonical/robots/H1/JSON-LD/favicon 保持原基线，开发日志没有 warning/error。该增量无 Supabase migration；390px 真浏览器、正式邮箱/社媒运营验证、production HTTP smoke 和部署仍待完成。

Increment 55 已完成本地内容发布底座：Daily 16、Event 3、Pack 12、Bounty eligible 89、Flag model 89、Grade band 8 被同一个 `sha256:25f6fb280a6a2942f4dbbaaea24b453c10f2b46373e94839fcd2bbd4435e6184` 锁定；Draft → Review → Approved → Published、preparer/approver 分离、reject、rollback new Draft、manifest chronology 与 digest drift 均有自动化合同。`npm run content:validate`、Content Release/Analytics 聚焦 9/9、最终全量 557/557、typecheck 与 40 静态页 production build 已通过。1280×720/390×844 真浏览器确认 `/ops/content/` 无横向溢出、唯一 H1、无 canonical/Analytics/写控件，robots 为 `noindex, nofollow, nocache`，日志无 warning/error。该增量无 Supabase migration；真实管理员认证、数据库审批/调度、部署 provenance、production HTTP smoke 与显式部署仍待完成。

Increment 47 已完成完整本地验收：Draw/Recall/Spy completed recap、逐人 consent/withdraw、Host publish/rotate/revoke、digest-only 30 日 capability、公开白名单、1080×1350 本地卡、Privacy/Terms、四个 Route Handler、Memory/Supabase adapter 与 `202607190005_party_recap.sql` 已实现。三模式专项、Party 全套、全量 491/491、typecheck、production build（37 个静态页面）、diff 与首页/Party/Recap SEO 响应回归通过；1280×900/390×844 真浏览器完成私密→全员同意→发布→公开复制/下载→撤回关闭，零横向溢出、控件至少 44px、撤回前 console warning/error 为 0。真实 Supabase `202607190001`→`202607190005` 编译/回滚、RLS/RPC ACL、双连接 publish/withdraw/rotate、清理、payload/RSS/P95、跨实例读取、production smoke 与部署仍是独立门禁。

Increment 46 已完成本地实现、自动化和参与者/移动浏览器验收：API/Memory/Supabase adapter 覆盖 Classics/World/Growth/Event eligibility、Host-only options/configure、严格 poolId、snapshot/digest/no-repeat、Ready reset、过期后 snapshot 继续、round membership、privacy-safe preview/export 与零权益副作用；`202607190004_party_flag_pools.sql` 目前只有静态 migration contract。1280×900 Host 与 390×844 participant 真浏览器验证 Whole World pressed、安全 `89 frozen flags` 摘要、零横向溢出、至少 44px 控件和零 console warning/error；移动邀请页 40px 返回按钮已修为 44px。Spy 四独立会话也已完成 briefing→四 turns→vote→result，角色/nonce/ballot 隔离、移动布局与 console 门禁通过。以上不替代真实 Supabase `202607190001`→`202607190004` 编译/回滚、双连接 entitlement/configure/start/advance、跨实例时间/SSE、1,000 房负载、生产 secret、HTTP/SEO smoke 与部署审批。

Increment 45 已完成本地实现，完整浏览器验收尚未封板：Spy/Party 专项 33/33、全量 473/473、typecheck、production build（37 个静态页面）与 scoped `git diff --check` 通过。API/Memory/Supabase adapter 覆盖精确四人容量、五席配置原子拒绝、四轮角色/区域均衡、viewer-specific briefing、刷新不重放、四 turns/draft/submit/timeout、服务端 PNG alpha 裁剪、投票隐私/幂等/self/deadline、caught/escape Points、提前终局、Growth 一次性、leave/disconnect/close 和 merge/export/delete；`202607190003_party_spy.sql` 的 schema/RPC/ACL 目前由静态 migration contract 验证。1280×900 公共 Party 与 390×844 Spy create/Host 私有房间真浏览器无 document/main 横向溢出，公共/Host 主流程按钮 44px；`/party` SEO 文案只扩展为准确三模式描述，私有 token 仍 `noindex, nofollow, nocache` 且无 canonical。尚缺四独立会话 briefing→四 turns→vote→result 和 console 门禁；以上也不替代真实 Supabase `202607190001`→`202607190004` 编译/回滚、双连接 configure/start/turn/submit/vote、跨实例时间/SSE、1,000 房负载、生产 secret、HTTP/SEO smoke 与部署审批。

Increment 44 已完成本地验收，尚未部署：Recall/Party 专项 21/21、全量 461/461、typecheck、production build 与 scoped `git diff --check` 通过。API/Memory/Supabase adapter 覆盖 create/configure、Host/lobby 权限、Ready 原子重置、prepare/flash/drawing/lock 时间线、viewer-filtered `flashTarget`、pre-start draft/submit 拒绝、刷新不重放、Draw digest 兼容、Growth 一次性和账户生命周期；`202607190002_party_recall_battle.sql` 的 schema/RPC/ACL 由静态迁移合同验证。1280×900 与 390×844 真浏览器均完成 prepare→flash→draw，闪现 reference=1/drawing=0，绘图 reference=0/drawing=1，root 无横向溢出，移动 button/input 不低于 44px，console warning/error 为 0。`/party` 与私有 token SEO 边界未改变，首页 metadata/唯一 H1/JSON-LD/内容布局未修改。以上不替代真实 Supabase `202607190001`→`202607190002` 编译/回滚、双连接 configure/start/advance、跨实例时间/SSE、1,000 房负载、生产 secret、HTTP/SEO smoke 与部署审批。

Increment 43 已完成本地验收，尚未部署：Party 专项 18/18、全量 456/456、typecheck、production build 与 `git diff --check` 全部通过；生产构建包含静态 `/party`、动态 `/party/[token]` 与全部 Party Route Handlers。1280×900 和 390×844 真浏览器覆盖公共 create/join、两位玩家 lobby/Ready/start、active canvas/橡皮擦/提交、断线淘汰、round result 与 completed standings；公共页和主内容无横向溢出，桌面使用 Table、移动使用 List，可见操作不低于 44px，console warning/error 为 0。`/party` 保持公开可索引且进入 sitemap；私有 token 页 noindex/nofollow/noarchive/nosnippet、无 canonical/analytics/sitemap，preview GET 不建会话。以上仅证明 Memory、静态 migration contract 与本地浏览器；真实 Supabase migration/rollback、双连接容量/锁/回执、跨实例 SSE/负载、生产密钥、HTTP/SEO smoke 与显式部署审批仍是独立发布门禁。

Increment 34 已完成本地验收，尚未部署：Challenge/HTTP 专项 27/27、全量 328/328、typecheck、生产 build 与 diff 检查通过；生产构建后的 1280×720/390×844 Chromium 真实指针流程通过，三图 5:3、控件 ≥44px、无横向溢出，console/page error/analytics request 均为 0。document 与 API 的缓存/Vary/no-referrer、第三方无作品/无 cookie、无 cookie 非法 entry 403 不建会话、首页 SEO 不变均有浏览器证据。以上只验证本地 Memory、静态 migration contract 与构建产物；发布前还必须在真实 Supabase staging 依次验证 `004`–`008` 的重放/回滚、RLS/RPC 权限、token hash-at-rest、accept/submit 并发、result+entry 原子性、Growth 幂等、self-merge void、导出/删除和滚动发布兼容。

Increment 35 已完成本地验收，尚未部署：Replay/Challenge/视频专项 23/23、全量 336/336、typecheck、生产 build 与 diff 通过；1280×720 真实流程证明 Replay 先关闭、同一 Challenge 创建器后打开、显式 Create 前无 ready invite，创建后从两入口恢复同一 URL。390×844 最新构建中未完成 end card 不占位，Replay dialog `clientWidth=scrollWidth=344px`、CTA 44px、Challenge 操作 44px、根节点零横向溢出，console warning/error 与 analytics resource 均为 0。首页 SEO 标签和内容顺序不变。本增量无后端迁移，因此不能替代上一段真实 Supabase `004`–`008` 发布门禁。

Increment 36 已完成本地验收、尚未部署：Rematch service/UI/静态 DB 专项 33/33、完整 HTTP API 4/4、迁移契约 12/12、全量 346/346、typecheck、生产 build 与 diff 通过；仓库没有 `lint` script。1280×720 浏览器完成 parent opponent 入口、显式创建/复制、creator fresh draw、waiting、intended opponent 明确 accept/submit、刷新 Compare、child creator 下一轮入口与 parent 稳定恢复同一 child；390×844 下关键控件 44–48px、画布/三图/dialog 单列、根节点无横向溢出，console warning/error 为 0。Challenge HTML 为 private/no-store、no-referrer、noindex、无 canonical/Set-Cookie 且 cookie-invariant；首页生产 HTML 保留既有 title/description、`index, follow`、`https://vexle.net` canonical、唯一 H1、1 个实际 JSON-LD script 与 favicon。真实 Supabase staging 仍必须按顺序联合重放/回滚 `004`–`009`，验证函数编译、RLS/RPC ACL、父局锁、每父局唯一未取消 child、双连接 create 竞态、completed parent 稳定返回、跨父局 requestId 冲突、intended opponent explicit accept 后才创建 entry、任一角色 submit、expired replacement 仅由 explicit create、entry Growth 幂等、self-merge、export/delete 和滚动兼容。

Challenge HTTP 验收必须把 JSON API 与 document 分开：

- create/open/rematches/accept/entries/result 的每个 success/error 分支都断言 `Cache-Control: private, no-store`、`Vary` 含 `Cookie` 且没有覆盖原成员、`Referrer-Policy: no-referrer`。
- 对同一 token 分别使用无 cookie、creator、opponent 与 outsider cookie 请求 HTML document；响应 body 必须相同且只含 loading shell，不包含任何 viewer data，也不得因 document GET 创建、刷新或解析 viewer session。
- HTML 必须是 private/no-store + no-referrer/noindex/no canonical；`Vary` 保留 Next.js 16 RSC/router 成员与平台传输成员且不含 `Cookie`。
- hydration 后再分别请求 JSON API，并验证 creator/opponent/outsider 的字段白名单投影只在客户端 DOM 出现；document source 始终不含这些投影。
- Rematch 矩阵还必须覆盖 parent creator 与 parent opponent 两种创建者角色、创建前/后、intended opponent accept 前不存在 entry、accept 后空 entry、任一方先提交、waiting、双方完成 Compare、child next-round、expired replacement、outsider closed，以及所有非完成动作零权益。

Increment 24 已通过 `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check`，全量测试为 163/163，生产构建完成 28 个静态页面。专项回归覆盖 86 面规范答案全部 100 分、86 条 `flag-model-v2` manifest、78 条历史 v1 manifest、path 全命令集、evenodd/stroke/stencil、`validMask` 评分、缓存调色/scene 隔离、Türkiye/Pakistan/Algeria 真孔洞与官方星形、South Africa Y 几何、South Korea 太极/四卦、第四个 Open Pack、19 模板冻结、Pack 成员覆盖和 247/86 地图口径。桌面与 390×844 生产预览无根节点横向溢出或控制台错误，移动主交互不低于 44px；首页 SEO 运行时标签保持不变，新 Pack 详情已进入 sitemap。真实 Supabase staging 的来源对、Pack 内容版本、并发与历史恢复验证仍未执行，本增量未部署。

Increment 25 已通过 `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check`：全量测试 188/188，生产构建完成 29 个静态页面。专项回归覆盖 `flag-model-v3` 的 89 面 canonical 与 literal manifest、历史 v2 86 面和 v1 78 面精确解析、`flag-scene-v2` 资源上限、Portugal 官方 manifest、Croatia 官方构造派生 scene、Nepal Schedule 1 `validMask` 全链、第五个 Open Pack、247/89 World Map 与 Mexico 授权门禁；异常或历史导入的 Mexico 结果也无法新建/读取公开分享，且不会进入地图点亮聚合。1280×720 桌面和 390×844 移动生产预览均无根节点横向溢出或控制台 warning/error；移动 Draw 画布回流为 330×198，调色板、绘画工具、模式页签与主要操作按钮保持可用，其中主要触控按钮为 44–48px。首页 title、description、canonical、robots、唯一 H1 与 JSON-LD 保持基线；新 Pack 详情具有独立 title、description、canonical、`index, follow` 与唯一 H1，并已进入 sitemap。本轮仅完成本地开发，未部署；真实 Supabase staging 的来源对、Pack 内容版本、并发、历史恢复与新场景资源边界验证仍待执行。

Increment 26 已通过 `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check`：全量测试 198/198，生产构建保持 29 个静态页面并新增动态 `/share/recall/:token` 与两个 Recall 分享 API。测试覆盖 owner/完成态、三轮服务端重算、UTC 重置前字段级净化、重置后安全揭晓、token 篡改/过期/删除、旧 Draw token 兼容、Mexico/过期 Pack fail closed、跨源写保护、本地 1080×1350 PNG、Pack Progress/Trophy/Archive unlock 零权益副作用，以及所有 bearer-token 分享页的分析排除。

真实浏览器完成 Daily Draw → 三轮 Daily Recall → Share Center → 复制链接 → 公开页 → PNG。1280×720 和 390×844 下公开页、三轮列表和 Dialog 均无根节点横向溢出；移动分享按钮与关闭按钮均为 46px，Rank/Streak 正确分行，Dialog 关闭后焦点恢复，控制台无 warning/error。公开页输出 `noindex, nofollow, nocache`、`no-referrer`、静态无剧透社交元数据、无 canonical 且不加载分析；无效 token 返回 HTTP 404。首页 title、description、canonical、robots、唯一 H1、JSON-LD 与 favicon 保持原 SEO 基线。本轮仅本地完成、未部署；真实 Supabase staging 仍需验证查询权限、并发、历史来源和生产密钥。

Increment 27 已完成 Recall 0–450 Stats 与独立 Daily Recall Ranking 的本地实现：`mode=recall` 配合 `recallMode=all|daily|practice|packs` 提供独立量尺、四周期、30 日/本周趋势、Rank 分布、Daily Recall Streak 与本地聚合分享；`/rankings/recall` 提供 Today / 7 Days、完整 run/round 重验证、完成前锁定、共享公开昵称但独立 opt-in，以及随时退出公开榜。迁移 `202607180002_recall_stats_ranking.sql`、账户状态/导出/删除与合并规则已同步；目标档案设置优先，来源 Recall consent 始终重置。Stats、排行读取和 consent 切换都不写 Growth、Pack、Archive 或收藏权益。

Increment 27 已通过 `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check`：全量测试 222/222，生产构建完成 30 个静态页面，并包含新的 Recall Stats、Recall Ranking 及独立 profile API。HTTP 集成覆盖 0–450 Stats、非法子模式、完成前锁定、有效 Daily Recall 解锁、跨源写拒绝、独立 opt-in/opt-out、Draw consent 不受影响和排行页 `noindex`。1280×720 与 390×844 真实浏览器下，Stats 空态、子模式切换、本地分享 Dialog、排行锁定态与隐私设置均无根节点横向溢出或控制台 warning/error；移动主要操作和昵称输入框为 46px，Stats 主操作最低 44px。首页 title、description、canonical、`index, follow`、唯一 H1、单个 JSON-LD 与 favicon 保持原基线，`/stats/` 和 `/rankings/recall/` 为 `noindex, nofollow` 且未进入 sitemap。真实 Supabase staging 仍需执行迁移、索引、RLS/查询权限、并发、历史数据和删除/合并验证，本增量尚未部署。

Increment 28 已完成纯读的 Recall 私密深度分析：`GET /api/v1/stats/recall/analysis` 复用规范 owner 和 All / Daily / Practice / Packs 范围，返回五项概览、逐轮、逐旗、按保存版本 Pack 与稳定快照分页的 run 历史。每个候选 run/round 都执行严格重算并 fail closed；响应与签名游标不公开内部 ID、模板、区域颜色、模型摘要或权益账本，读取也不会补跑 Growth、Pack、Archive 或收藏写入。迁移 `202607180003_recall_deep_analysis.sql` 只增加完成态 partial covering index。

Increment 28 已通过 `npm run typecheck`、`npm run build`、`npm test` 与 `git diff --check`：全量测试 234/234，专项测试 12/12，生产构建仍为 30 个静态页面并包含动态私密分析 API。回归额外锁定签名快照的来源变更失效、所有成功/错误响应的 `private, no-store` / `Vary: Cookie`、超出 JavaScript Date 范围的损坏时间戳 fail closed，以及重试、刷新和分页时的键盘焦点保留。1280×720 与 390×844 真实浏览器覆盖空态、真实三轮 Practice 数据、四个分析页签、历史展开、Enter/Space/方向键/Home/End 和桌面 Table / 移动 List 双投影；浏览器回归发现并修正 daisyUI Stats/List 默认列流导致的移动概览和历史行挤压，修正后根节点无横向溢出、分析页签高度 46px、页签与唯一活动面板的 ARIA 关系完整，控制台无 warning/error。首页 title、description、canonical `https://vexle.net`、`index, follow`、唯一 H1、单个 JSON-LD 与 favicon 保持基线；`/stats/` 继续 `noindex, nofollow` 且不在 sitemap。真实 Supabase staging 的迁移/回滚、PostgREST keyset、普通事务内 `CREATE INDEX` 对写入的锁影响、索引体积/计划、RLS、并发、合并/删除与长历史容量仍是发布前门禁，本增量未部署。

Increment 29 已完成 Classic Build Stats 的本地实现：`mode=build&buildMode=all|daily|practice|packs` 返回 `kind="build"` 的六项核心概览、excluded/legacy 计数、四周期、连续 30 个 UTC 日、本周和七档尝试分布；`GET /api/v1/stats/build/history` 提供严格重算后的字段白名单历史与 HMAC 快照分页。验证支持 v3、可验证的 v2/v1、官方 Daily 日期映射和已注册冻结 Pack manifest；缺少来源证明的旧记录与损坏/未知内容记录分别单列并排除。Share Center 只在本地生成聚合文案和 1080×1350 PNG，支持系统分享、复制、下载和 Clipboard 回退，不创建公开链接或上传图片。账户合并、导出、删除与旧游标失效沿用规范 owner；所有读取与分享均保持零 Growth/Pack/Archive/收藏写入。

Increment 29 最终本地证据：专项测试 23/23、全量测试 260/260、`npm run typecheck`、
`npm run build` 与 `git diff --check` 全部通过；全量中的 HTTP 集成 2/2 覆盖真实 Build
完成、四范围统计/历史、非法筛选私密缓存头、账户边界与权益零写入。生产构建仍完成 30 个
静态页面，并包含动态 `/api/v1/stats/build/history`：

```bash
node --import tsx --test tests/build-stats-analysis.test.ts tests/build-stats-dashboard.test.ts tests/build-stats-db.test.ts tests/build-stats-service.test.ts tests/build-stats-panel.test.ts tests/build-stats-share-card.test.ts tests/build-stats-share-center.test.ts
```

本地运行时 HTML 检查确认首页 title、description、canonical、`index, follow`、唯一 H1、单个
JSON-LD 与 favicon 保持基线；`/stats` 为唯一 H1、`noindex, nofollow` 且不在 sitemap。响应式
契约测试锁定三列 family、scope 单行内部滚动、721–900px 三列概览以及桌面 Table/移动 List
互斥。本轮实时浏览器在访问本地 URL 时被环境安全策略阻止，未绕过策略，因此 1280×720 /
390×844 像素级截图、根节点实际 `scrollWidth` 和控制台验收仍属于发布前门禁。

Increment 30 已在本地消除 Build Stats 单次源读取的混合 MVCC 快照：Supabase adapter 不再先分页读 runs、再分块读 attempts，而是只调用一次版本化 RPC；数据库在同一稳定语句快照内以 owner 和 `snapshotAt` 约束 runs，再由同一 CTE 关联 attempts。adapter 校验响应版本、回显快照、数组/行形状和 attempt 所属 run，异常一律 fail closed；原有 Node 严格重算、legacy/excluded 计数、HMAC owner/filter/page-size/snapshot/source 绑定、字段投影和 Memory DB 语义不变。Build 专项回归现为 28/28，全量 265/265（HTTP 集成 2/2），`npm run typecheck` 与生产构建通过；新增覆盖 RPC 单调用、权限 SQL、异常 payload、无关 owner/scope/active/future 变化不误杀及 scoped attempt 变化失效。

Increment 30 仍未部署。上线前必须在真实 Supabase staging 依次执行 `202607180004_build_stats.sql` 与 `202607180005_build_stats_snapshot_rpc.sql` 的迁移/回滚，测量普通 `CREATE INDEX` 的建索引时长、锁等待与写入影响，并据结果选择维护窗口或经审核的两阶段并发建索引方案；对四范围和大历史分页运行 `EXPLAIN (ANALYZE, BUFFERS)`，确认 partial index 命中、函数仅 `service_role` 可执行、owner 隔离、同毫秒排序，以及并发完成/合并/删除只能观察到完整的前态或后态。当前 history 为保持严格源哈希、精确总数与完整 integrity counters，每页仍会全量传输、重算所选历史并构造单个 JSONB payload，复杂度仍为 O(total)；必须用容量样本建立数据库/网络/Node/API/页面 P95、响应体大小、内存和 `statement_timeout` gate，超标时再设计可重建 revision/摘要，不能把缓存变成第二份事实源。还必须补齐 1280×720、390×844、两级页签、四周期/30 日/七桶、legacy/excluded/空态、多页 Load more、长文本、分享回退、44px 触控、零横向溢出和首页 SEO 不变回归。可配置训练目标、长期同比、生产预聚合/缓存与 Mexico 授权仍保留为后续事项。

Increment 31 已在本地加入 `weekly-active-days-v1`：Draw 的 All/Daily/Practice/Packs/Archive 与 Recall/Build 的 All/Daily/Practice/Packs 各可保存一个 1–7 天目标；dashboard 用同一 `currentWeek` 事实返回进度。共用 `TrainingGoalPanel` 支持精确选择、编辑、移除、达标提示、过量进度封顶、请求取消/作用域防串写、键盘焦点和 live status。目标不进入三套分享、排行或权益判定。

账户生命周期升级为 `account-merge-v2` / `account-export-v2`。Memory 与 Supabase adapter 都按 canonical owner 读取；合并按 `(family, scope)` 目标档案胜出、来源非冲突继承，重复确认幂等；导出只列显式目标字段；匿名/档案删除级联清除。迁移 `202607180006_stats_training_goals.sql` 保留旧 RPC 为不可直调的 definer 内部实现，并用原 RPC 名转发 v2，避免滚动发布期间旧实例生成 v1 preview；已消费 v1 token 仍可读取原幂等结果。待确认 token 受来源会话部分唯一索引约束，preview/commit 统一按 account → token → session 加锁，避免与恢复码轮换或档案删除形成反向锁序。恢复码 HMAC 的 `account-merge-v1` namespace 故意保持不变，不能随展示规则版本升级。

Increment 31 本地验证为专项 44/44、全量 280/280、构建产物 HTTP 集成 2/2；`npm run typecheck`、生产构建与 `git diff --check` 通过。生产构建生成 30 个静态页面并保留私有动态 Goals API；HTTP 回归覆盖严格 PUT、私有成功/错误头、幂等删除、三族 `weeklyGoal` 与 `currentWeek` 一致、账户合并/导出/删除及首页与私密页面 SEO 边界。

Increment 31 仍未部署。发布前除 Increment 30 的索引/RPC/容量门禁外，还必须在真实 Supabase staging 验证 `006` 的正向迁移与回滚、函数重命名和权限 catalog、普通/旧应用 RPC 名兼容、目标 CRUD 的 owner/RLS/并发、旧时间写入不覆盖、合并目标冲突与继承、v1/v2 token 重试、恢复码轮换、export/delete 级联和事务触发器回滚。真实浏览器 1280×720 与 390×844 的目标保存/编辑/移除、焦点、live status、根溢出和控制台，以及首页 SEO 基线不变，仍是发布门禁。长期同比、生产预聚合/缓存、Build 历史 O(total) 容量优化与 Mexico 授权继续保留为后续事项。

Increment 32 已在本地接入 Gallery Visible/Hidden、逐项 Hide/Restore、revision 绑定 cursor v2 与 1–24 张选择 ZIP。Memory 与 Supabase adapter 使用同一 latest-before-visibility、canonical owner、全有或全无和旧游标失效语义；旧 `get_gallery_page` 数据库入口保持 visible-only。ZIP32 Store 工具负责安全路径、UTF-8、CRC32、UTC DOS timestamp 与结构边界，manifest 使用 `gallery-export-v1` 字段白名单。相关实现和自动化回归均属于本地证据，不代表真实数据库或浏览器已经验收，更不代表已上线。

Increment 32 当前本地证据为 Gallery/账户/SQL/ZIP/响应式专项 41/41、全量 297/297、构建产物 HTTP 集成 2/2、`npm run typecheck`、生产 `npm run build` 与 `git diff --check` 全部通过；构建保持 30 个静态页面。最终构建 HTML 已复核首页 SEO 基线与 favicon 不变，`/gallery/` 为 `noindex, nofollow` 且不在 sitemap。响应式专项只锁定断点和 SSR 合同，不替代真实浏览器。

Increment 32 仍未部署。发布前必须在真实 Supabase staging 依次重放/回滚 `004/005/006/007`，重点验证 `202607180007_gallery_visibility_export.sql` 的 SQL 语法、列/约束、trigger、旧函数重命名/visible 包装、page/set/export RPC 权限、RLS、owner 锁、revision 单调性与并发结果新增/删除/迁移/Hide/Restore。还必须验证导出在每张 PNG 3 MiB、PNG 加 manifest 48 MiB 未压缩上界下的数据库 `decode`、JSONB/RPC 与 Node 内存：48 MiB 二进制转 base64 理论上约为 64 MiB 字符数据，尚未计 JSON 转义、对象、Supabase 客户端副本、ZIP 输出和 HTTP 缓冲，因此必须用 staging 容量样本记录数据库内存/超时、RPC payload、Node RSS/峰值、生成耗时、网络传输、`statement_timeout` 与 API P95；超标时应降低同步上限或改为受控流式/异步私有导出，不能直接放宽门槛。

真实浏览器发布门禁同样未完成：1280×720 与 390×844 必须覆盖 Visible/Hidden、筛选、分页、Hide/Restore、旧 cursor 409 后刷新、1/24 项选择、ZIP 成功/失败、Dialog、键盘/读屏/焦点、44px 触控、实际 `scrollWidth` 和控制台。最终生产 build/preview 还要确认首页 title、description、canonical、robots、唯一 H1、JSON-LD、favicon 和 SEO 内容布局未变，`/gallery/` 继续 `noindex, nofollow` 且不进入 sitemap。在真实 Supabase、真实浏览器与最终 SEO 门禁通过前，只能描述为本地实现，不能描述为已上线。

Increment 33 已在本地把 Daily Draw 结果与既有 Daily Recall 状态接通。`GET /api/v1/puzzles/daily` 和 Daily `POST /api/v1/results` 使用同一个纯读 projector 返回 owner/day 绑定的 handoff；Practice、Pack 与 Archive 返回 `null`。结果页只把 available/active 映射为 Continue/Resume，Recall surface 仍自行读取服务器状态并要求 available 用户明确 Start；active run 仍按规范 owner 恢复。该交接没有 migration、账户 schema 或新权益来源。

Increment 33 的本地专项 5/5、全量 303/303、typecheck、production build、diff、移动静态合同与 SEO 基线比对已通过，构建保持 30 个静态页面。自动化覆盖 fresh/active/completed/rollover、Practice/Pack/Archive 隔离、纯读零权益与私密成功/代表性错误缓存头；1280×720 和 390×844 真实浏览器覆盖 Continue/Resume/完成后隐藏、焦点不自动开始、返回 Draw、至少 44px 触控、零横向溢出和零控制台 warning/error。当前仍没有真实 Supabase staging 或生产部署证据；现有 `004`–`007` staging、权限、并发、账户生命周期和 ZIP 容量门禁仍然有效，全部通过前只能描述为本地实现，不能描述为已上线。

Increment 38 的 Event manifest、public service/API、Pack overlay、Draw exact-end 访问预检、Recall/Build 30 分钟可信 run grace、首页/目录/详情与 sitemap 接入已完成本地验收。Event 专项 12/12、Event + Build + Recall + Pack 聚焦回归 32/32、Event UI 6/6、全量 384/384 通过；`npm run typecheck`、production build 与 diff 检查通过，构建生成 34 个静态页面。生产构建后的 Chromium 在 1280×900 与 390×844 验证首页、Event 目录/详情和 Packs：根节点无横向溢出，主要 Event 操作均至少 44px，console warning/error 为 0。公开 Event HTTP 保持 no-store、cookie-invariant、无 Set-Cookie/无 Cookie Vary；Event URLs 和首页可见 `h2` spotlight 是预期新增，首页 metadata、canonical、robots、唯一 `h1`、既有 JSON-LD graph 与 favicon 与增量前基线一致。仓库没有 `lint` script，因此不声称 lint 已验证。

Increment 38 未部署、未在真实 PostgreSQL/Supabase 执行，也没有新增 migration。发布前仍必须按序重放/回滚 `202607180004`–`202607180010`，验证 RLS/RPC ACL、账户合并/导出/删除、Challenge/Rematch/History/Cancel 并发、Gallery ZIP 容量、Pack progress 并发，以及至少两个应用实例共享服务器 UTC 时的 Event 开始/结束边界和 public API/SEO 行为。

Increment 39 已完成本地实现与验收，尚未部署：全量 413/413、focused Bounty 回归、`npm run typecheck`、production build 与 `git diff --check` 通过。1280×900 和 390×844 生产 Chromium 完成 locked → Daily → 三目标 board → 47% 低分保存 → 返回后无需刷新即显示权威最佳分；根节点无横向溢出，主要 target/结果操作至少 44px，console warning/error 为 0。`/bounties` 构建 HTML 对有无 Cookie 字节一致，只输出通用 shell，并通过独立 metadata、canonical/OG、唯一 H1、breadcrumb JSON-LD、sitemap 单项与首页 SEO 基线回归。仓库没有 lint script，因此不声称 lint 已验证。

这些证据只覆盖 Memory DB、静态 migration 契约和本地构建。真实 Supabase/PostgreSQL 仍须顺序重放/回滚 `202607180004`–`202607180011`，验证函数编译、RLS/RPC ACL、双连接 target/reward/permanent-grant/merge/delete 竞态、账户生命周期、至少两应用实例共享 board 与 UTC reset、生产 HTTP/SEO smoke 和部署审批；通过前不得描述为已上线。

Increment 40 的 Growth focused 14/14、全量 420/420、`npm run typecheck` 与 production build 已通过，构建生成 36 个静态页面。HTTP/SEO 验证证明 `/growth` document 对有无任意 Cookie 字节一致，只含通用 H1/loading shell，固定 `noindex, nofollow`、canonical 且不进 sitemap；Growth read/claim 的私密头、同源、512-byte、严格 JSON、session、UUID 和幂等边界均由自动化覆盖。1280×900 初验与修复后的 390×844 生产构建浏览器复检通过：Stats 已由隐式 column flow 改为显式 row flow，document/main/Stats 无横向溢出，主要控件至少 44px，console/page error 与 analytics 请求为 0，HTTP/H1/robots/canonical 合同保持正确。Increment 40 已完成本地验收但尚未部署，也不替代真实 Supabase `004`–`011`、生产 smoke 与审批门禁。

Increment 41 的 Friend Invite 专项 12/12、全量 430/430、`npm run typecheck`、production build 与 `git diff --check` 已通过；构建仍为 36 个静态页面，并新增动态 `/invite/:token` 与四个 Friend Invite API。专项覆盖 recovery requirement、digest-only/idempotent rotate、public-name consent、anonymous explicit accept、self/pair dedupe、completed Challenge/day 聚合、zero-entitlement、merge/export/delete、private/public cache 与 Cookie 边界、strict JSON/byte limits、no analytics/sitemap/canonical，以及 390px 单列 CSS 合同。两个独立浏览器会话完成 create→preview→explicit accept→owner aggregate refresh→rotate/old-link closed；390×844 preview/accepted 无横向溢出，主要控件至少 44px，console/page error 为 0，document 的 HTTP 200、唯一 H1、noindex、无 canonical/analytics、private/no-store 与 no-referrer 均通过。Increment 41 已完成本地验收但尚未部署；真实 Supabase `004`–`012`、secret、SQL/RLS/RPC、双连接竞态、生产 smoke 与部署审批仍是门禁。

Increment 42 增加 `private-league-v1`。`private_leagues` 只保存 capability 的分域 SHA-256 digest，`private_league_members` 以单 owner membership 行表达 owner/member 与 pending/active/left/removed/rejected，`private_league_daily_snapshots` 保存退出边界内的最小 Daily 排名事实，`private_league_mutation_receipts` 提供 requestId 幂等，`private_league_audit_logs` 记录管理动作。最多 25 名 active（含 Owner）和 25 个 pending 的容量检查、Owner 权限、open/approval、approve/reject/remove/leave/close/rotate 都在事务 RPC 内执行；浏览器不直接访问表或函数，RLS 开启且 RPC 只授予 service role。

应用层 `private-league-service.ts` 负责 43 字符 HMAC capability、secret-change fail closed、恢复档案与已审核公开昵称前置、当前算法/已发布模型筛选、Today/7 Days 排行以及有限公共成员资料。公开 preview 不读取或创建会话；显式 join 要求 existing canonical session。现有成员在全局 Ranking opt-out 后仍可进入自己的 League，但不能无公开名称创建/加入新 League。API 成功与错误均不返回 raw session、owner、digest 或内部结果 ID；能力路径固定 private/no-store、no-referrer、X-Robots noindex，Account 个性化响应另有 `Vary: Cookie`。

账户合并将来源 membership、快照、回执与审计规范化到目标 owner，并折叠同 League 重复成员；导出只返回 League 名、状态、策略、角色、成员状态与时间，不含 league/member ID、token 或 digest；删除 Owner 档案会关闭其 League 并为 active 成员生成退出快照，删除普通成员则离开并失效会话访问。League 的所有创建、加入、管理、排行、资料、复制和分享路径都与 Growth、roll、guarantee、Archive、Pack、Sticker、Trophy、Gallery 和 Challenge 写路径隔离。

当前本地证据为 League 专项 12/12、全量 440/440、`npm run typecheck`、production build（36 个静态页面）、`git diff --check`、Route Handler Cookie/同源/响应头回归和静态 migration 契约。独立桌面 owner/member 会话完成 approval request/approve 与 Today/7 Days 排名；另一组 1280×900 owner 和 390×844 member 完成 open invite/join。最终移动实测确认 Table→List、页签/panel、双人排名、零横向溢出、所有交互控件至少 44px、零 console/page error；过程中发现的 40px 邀请动作与 Select 已修复。capability document 的 HTTP 200、唯一 H1、noindex、无 canonical/analytics、private/no-store 与 no-referrer 均通过。真实 Supabase/PostgreSQL 仍必须按顺序重放与回滚 `202607180004`–`202607180013_private_leagues.sql`，验证 SQL/trigger/function 实际编译、RLS/RPC ACL、25/26 active 和 25/26 pending 双连接竞态、requestId 重试、rotate/old-token 失效、merge/delete/close/snapshot 原子性、查询计划与容量；必须配置至少 32 字符的 `VEXLE_LEAGUE_SECRET`，再完成生产 HTTP/SEO smoke 与部署审批。本增量已完成本地验收但尚未部署。

Increment 56 已完成本地 OAuth Account Linking 封板：专项 Account/OAuth/Analytics 21/21、最终全量 566/566、API 集成 6/6、`npm run typecheck`、`npm run content:validate`、40 静态页 production build 与 `git diff --check` 通过。受控本地 provider 完成 Google 首次连接/一次恢复码、退出后返回身份合并、Apple 追加登录与 URL marker 清理；1280×720/390×844 浏览器确认 native review Dialog、内部滚动 merge Table、44px 确认操作、唯一 H1、Account noindex/无 canonical/无 Analytics，以及首页 SEO/favicon/正文基线不变。移动初验发现 Public Profile fieldset/input 456px 内溢出，修复后 document/main/profile/field 均不再横向溢出。

这些证据使用 Memory DB 与假 provider，只证明应用合同，不证明真实 OAuth/Supabase 已可发布。`202607190011_oauth_account_linking.sql` 仍须在 staging 编译/回滚并验证唯一约束、RLS/RPC ACL、删除/merge、同 identity 双连接竞态；还须配置至少 32 字符生产 Account secret、Google/Apple 控制台、正式 callback allowlist、代理日志净化、真实 token/code 重放行为、production HTTP smoke 与部署审批。全部通过前只能描述为本地实现，不能描述为已上线。

## Increment 57：Long-Term Stats Trends 后端投影

`src/lib/long-term-stats-trends.ts` 定义唯一规则版本 `long-term-trends-v1`。输入仅为经过 family service 严格验证并按 scope 过滤后的 `{dateKey, primary, secondary}` 事实；输出固定为 family/scope、量纲说明、覆盖范围、12 个连续 UTC 月、rolling-90 与 year-over-year。日期解析要求严格 `YYYY-MM-DD` 往返一致，未来行和超出量纲的指标 fail closed。所有计算以注入的服务器 `now` 为基线，90 日窗口各自精确 90 天且不重叠，year-over-year 以去年同月可存在的最小日数处理闰日。

Draw 的 primary/secondary 是平均分/最佳分 0–100；Recall 是平均 points/最佳 points 0–450；Build 把每个严格有效完成 run 投影为 win 100/0 和 attempts 1–6，再聚合 solve rate 与平均尝试。`stats-dashboard.ts`、`recall-stats-dashboard.ts`、`build-stats-dashboard.ts` 在既有聚合边界调用同一个 projector，因此 Memory 与 Supabase adapter 无需新增分支、表、RPC 或 migration。`coverage.totalCompleted` 可覆盖全部合法历史，视觉 `months` 始终只返回最近 12 个自然月。

`GET /api/v1/stats/me` 延续既有 canonical owner 与 family/scope 参数校验，并在三种判别式 dashboard 中返回 `longTerm`。成功与所有代表性错误统一使用 `Cache-Control: private, no-store`、`Vary: Cookie`、`Referrer-Policy: no-referrer`；返回不含 session/owner/run/result ID、country、flag、颜色、响应时间、Growth、grant 或 reward。projector 不导入 `@/server`、不 fetch、不读写数据库，也不触发 share、goal、ranking 或 entitlement mutation，是未来预聚合实现必须对齐的重建 oracle。

本地证据为长期趋势/Stats 聚焦 29/29、API 集成 6/6、全量 575/575、`npm run typecheck`、`npm run content:validate`、40 静态页 production build 与 `git diff --check` 全部通过。自动化锁定 12 月顺序、90 日精确边界、闰日同比、Draw/Recall/Build 量纲、非法/未来行排除、空态小于 8KB、family/scope 绑定、SSR 语义、零动作和私有响应头。1280×720 与 390px 浏览器确认三 family 无 document 溢出、移动摘要单列、表格内部滚动和无 warning/error；首页 SEO/favicon/布局未变。

本增量未新增持久化 aggregate，因此也没有 backfill、双写或 drift 风险，但当前请求仍随 owner 合法历史量线性扫描。上线前必须在真实 Supabase staging 记录各 family/scope 的 SQL/网络/Node/API P50/P95、响应体、RSS、statement timeout、合并/删除后重建一致性与查询计划。只有超过预算才进入下一增量设计可重建 revision/预聚合/缓存；该设计必须有全量 backfill、事实 revision、定期 drift 对账、旧/新读路径 shadow compare、故障回退与删除级联，禁止把聚合表变成不可重建的第二事实源。当前功能尚未部署。

## Increment 58：Archive Discovery Explorer 后端投影

`src/lib/archive-discovery.ts` 定义唯一规则版本 `archive-discovery-v1`、支持纪元
`2020-01-01`、默认 30/最大 60 的页大小、三个精选日期，以及严格 UTC 日期/月与 Unicode NFKC
查询归一化。`archive-service.ts` 从服务器 `now` 生成昨日到纪元的精确降序日期；月份和状态先于分页，
国家查询只读取当前 canonical session 已存在 unlock 的日期。锁定日期的 country/flag 不参与比较，也不进入
响应或游标。

Archive 游标 payload 只含版本、最新日期、来源修订、末尾日期、查询摘要和签发时间。签名使用当前
HttpOnly session 作为 HMAC key，并绑定 `archive-discovery-cursor-v1` domain、完整 filter 与 page size；
长度上限 2048、有效期 30 分钟。篡改、跨会话、filter/page-size 变化或过期返回
`INVALID_ARCHIVE_CURSOR`，unlock/result 摘要变化返回 `409 ARCHIVE_CURSOR_STALE`。客户端遇到 stale
只重取第一页，不把两个来源修订的页面混在一起。

`VexleDatabase.listArchiveResultSummaries(sessionId)` 是新增的轻量合同。Supabase 只选择
`id,date_key,created_at`，Memory DB 返回同样字段；筛选与分页完成后才为当页日期加载需要的完整结果。
本轮不新建表、索引、RPC 或 migration。现有 unlock/result、账户合并/导出/删除、Key 消费和分享服务保持
唯一事实源。

`GET /api/v1/archive` 只接受唯一的 `q/month/status/cursor/limit`，拒绝未知或重复参数并限制原始长度；
success/error 及 unlock/detail 路由统一发送 `Cache-Control: private, no-store`、`Vary: Cookie`、
`Referrer-Policy: no-referrer` 和 `X-Robots-Tag: noindex, nofollow`。页面过滤状态不写 URL/storage；读取、
精选和续载没有 entitlement mutation。

本地证据为 Archive 聚焦 23/23、API 集成 6/6、全量 582/582、`npm run typecheck`、
`npm run content:validate`、40 静态页 production build 与 `git diff --check` 全部通过。桌面/390px
浏览器覆盖日期、月份、状态、锁定国家隐私、30→90 自动续载、单列响应式、44px 控件、零 document/main
溢出和零 warning/error；首页 SEO/favicon/布局未改变。上线前仍须用真实 Supabase 大历史验证查询计划、
payload/RSS/P95、午夜 revision、合并/删除竞态和 production smoke；历史 Recall/Build 已分别由 Increment 59/60 另立契约并完成本地实现。

## Increment 59：Historical Archive Recall

历史日期只要已经通过既有 Archive Key 永久解锁，`/archive/[dateKey]/recall/` 就可以创建、恢复或复看唯一的
`mode="archive"` Recall run；不再消费第二把 Key。题目固定复用 `daily:${dateKey}` 的确定性三轮集合，并在创建时
冻结每轮 flag model version、canonical asset hash、模板候选与评分规则。`GET /api/v1/recall/archive/[dateKey]`
是纯读状态投影；创建、开始、选模板和提交前均重新校验规范 owner 与永久 Archive unlock，当前/未来日期、未解锁日期、
错误模式/date/Pack 组合和失效模型一律 fail closed。

Archive Recall 完成后进入私密 Recall All/Archive Stats 与 deep analysis，并可使用既有 Recall Share Center、1080×1350
本地卡片和签名公开分享。历史题没有 Daily 剧透窗口，分享立即揭晓三面旗帜；公开投影仍不返回 session、owner、run ID、
内部颜色存储或权益事实。它明确不增加 Growth、不推进 Recall streak、不进入 Daily Recall Ranking，也不产生 Pack progress、
Sticker、Trophy、Archive Key、概率或保底副作用。账户导出/删除覆盖该历史，账户合并对同日期冲突保留 destination run、
迁移唯一 source 日期；`202607190012_archive_recall.sql` 为 mode/date 约束、每 owner/date 唯一性、摘要读取和 merge RPC 提供
Supabase 合同，并继续只向 `service_role` 开放。

Archive 列表对已解锁日期显示显式 `Play/Review Draw` 与 `Start/Resume/Review Recall`；锁定日期只显示 Unlock/Need a Key，
不泄露 Recall 链接。独立 Recall 路由有 Breadcrumb、唯一 H1、`noindex, nofollow`、无 canonical、no-referrer，并复用共享三轮
闪现、结构选择、区域调色、比较、结果和分享组件。390px 下锁定行按钮占满第 2 行，不再生成隐式第 4 列；未授权直达显示
错误并禁用 46px 启动按钮。

本地证据为 Archive Recall 聚焦 6/6、相关 Event/Archive 回归 18/18、最终全量 588/588、`npm run typecheck`、
`npm run content:validate`、40 静态页 production build 与 `git diff --check` 通过。1280×900 Archive 的 document/main 为
1265/1265 与 1232/1232，锁定行 44px 且零 Recall 链接；390×844 为 375/375、行 374/374、锁定按钮 298×44。
Historical Recall 在桌面和移动端均零横向溢出、唯一 H1、private robots、无 canonical、控制台零 warning/error；首页
title、description、canonical、index/follow、唯一 H1、JSON-LD、favicon 与正文布局保持 Increment 58 基线。

本增量尚未部署。上线前必须在真实 Supabase staging 编译/回滚 `202607190012_archive_recall.sql`，验证 RLS/RPC ACL、
同日期并发创建、unlock 撤销/合并/删除竞态、摘要查询计划与长历史 P95，并完成真实 unlocked 浏览器三轮、production HTTP/SEO
smoke 和显式部署审批。Historical Classic Build 已由 Increment 60 关闭本地功能缺口；两项均未部署。

## Increment 60：Historical Archive Classic Build

已永久解锁的 Archive 日期现在同时投影 Historical Draw、Recall 与 Build 状态。Archive 列表仅在
unlocked 后显示 `Start / Resume / Review Build`；`GET /api/v1/build/archive/:dateKey` 是纯授权读，
只返回安全题目身份和已有唯一 run 或 `null`，不会在页面载入、刷新或 Stats 读取时创建 run、提交
attempt、修复奖励或消费第二枚 Key。显式 Start 才通过既有 `POST /api/v1/build/runs` 的严格 Archive
variant 创建 run；请求只接受 `mode="archive"`、历史日期与可选 UUID，country、flag、puzzle、模型
来源、分数、反馈、时间和权限全部由服务器推导。

`build-service` 每次创建、恢复与 attempt mutation 都重新校验永久 unlock、历史日期、
`mode/date/puzzle` 组合、空 Pack 字段和冻结的 model version/SHA。一个规范 owner/date 最多一个 run；
Memory 单飞、应用幂等与 `build_runs_archive_once` 部分唯一索引共同保证重复/并发创建返回同一事实。
共享 Classic Build 继续使用 19 个结构选择、编号区域调色、最多六次服务器保存反馈、100% 提前胜利
和终态揭晓。完成时写入 `growth_steps_awarded=0`、`growth_reason=archive_no_growth` 与处理时间，且不调用
Growth ledger，不改变 Pack、Sticker、Trophy、Bounty、Ranking、streak、Archive Key、概率或保底。

Build Stats 的合法范围扩展为 `all|daily|practice|packs|archive`。Archive dashboard、30 日、当前周和
长期趋势全部按服务器完成日分桶；私密历史同时保留原历史题日并标记 `Archive · YYYY-MM-DD`。严格
loader 只有在历史 `date_key`、`archive:<date>:<flag>` puzzle identity、空 Pack 字段、模型来源、
attempts、feedback、terminal status 和重算成绩全部一致时才纳入 KPI。Archive scope 不允许保存/编辑/
删除周训练目标，只显示只读活跃日上下文；现有聚合文本/PNG/系统分享继续可用，但不创建单局公开 URL，
也不包含答案、颜色、时间、owner/run ID 或权益信息。

账户摘要、导出与删除通过通用 Build ownership 覆盖 Archive run/attempt；合并预览计数同日期冲突，
commit 以 destination run 为权威，删除 source duplicate attempts/run，仅移动 destination 不存在的日期。
迁移 `202607190013_archive_build.sql` 扩展 mode/date 约束、唯一/查找索引、轻量摘要与
`commit_account_merge_v2` wrapper；浏览器角色不获得新增表/RPC 权限。Archive HTML 是不读取 Cookie、
不序列化 viewer data 的 client shell，使用 private/no-store、no-referrer、noindex/no canonical/no
sitemap/no analytics 并保留 Next.js 16 自有 RSC `Vary`；个性化状态只由 hydration 后的 owner API
返回，JSON success/error 使用 private/no-store、`Vary: Cookie`、no-referrer 与 noindex。

本地验收覆盖锁定直达、显式 Start、重复创建/刷新恢复、六次反馈/提前胜利、零奖励终态、Archive
Stats/history/share、账户 merge/export/delete、1280×900 和 390×844。两个视口均无 document-level
横向溢出，主操作不少于 44px，移动 Stats 表格只在内部滚动，console warning/error 为 0。最终
typecheck、内容发布校验、40 个静态页面 production build、全量自动化与 diff 均通过；首页 title、
description、canonical、index/follow、唯一 H1、JSON-LD、favicon 和正文 section 顺序保持原基线。

本增量未部署。发布前仍须真实执行/回滚 `202607190013_archive_build.sql`，验证 RLS/RPC ACL、
多连接同日期 create/attempt/merge/delete 竞态、长历史查询计划/响应体/P95、生产 OAuth merge 与
production HTTP/SEO smoke；上述证据未完成前不得把本地 Memory DB 结果表述为线上可用。

## Increment 61：Content Release Draft & Deployment Provenance

Increment 55 的六域发布锁现在升级为 `content-snapshot-v2`。Flag 域除公开模型来源外，还将每个已注册
本地 path asset 的 asset/revision/content SHA、权威 HTTPS 来源、publisher、retrieval/source SHA、
license SPDX 或证据 URL、notice、reviewer 与 review date 写入 canonical snapshot。当前 Portugal 官方
SVG 是唯一已审核本地 path asset；manifest、local object、来源、许可、几何、摘要与 review 不是严格
一一对应时，内容校验在计算发布摘要前 fail closed。历史 `content-release-2026-07-19-01` 保持不变，
新 Published 记录 `content-release-2026-07-19-02` 追加到不可变历史，当前摘要为
`sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。

`npm run content:draft -- --id <id> --actor <actor> --created-at <UTC>` 只在当前 canonical snapshot 与最新
Published lock 存在真实 drift 时向 stdout 输出 `content-release-draft-artifact-v1`；干净工作区、重复 ID、
倒退时间或非法内容全部非零退出。命令不写文件、数据库、Cookie、玩家事实或权益。输出冻结 base release、
新摘要、完整 Draft lifecycle 与六域摘要，供 repository review 后人工写入正式 release history。

`content-deployment-provenance-v1` 使用 Ed25519 对 canonical payload 签名，绑定 Published release ID、
content digest、snapshot schema、`preview|staging|production`、40/64 位小写十六进制 source revision、
build ID、非秘密 key ID 与 canonical build UTC。创建命令只从
`VEXLE_CONTENT_PROVENANCE_PRIVATE_KEY` 读取 PKCS8 DER base64url 私钥；验证命令只从独立配置的
`VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY` 读取 SPKI DER base64url 公钥，并要求环境、revision、build、
key、当前 release/digest/schema 与签名全部精确匹配。staging envelope 不能授权 production；私钥字节
不会进入 envelope、stdout、错误、Ops 页面或客户端 bundle。

`/ops/content/` 继续是无身份、无写能力的只读 repository workflow 说明页，只显示当前 release、六域摘要、
Portugal 来源/许可证据、Draft/签名/验证命令和 immutable audit。HTTP 固定 `public, no-store`、
`no-referrer` 与 `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`；HTML 不因 Cookie 改变，不设置
Cookie、不含 form/input/button、canonical、Analytics、签名 envelope 或环境秘密，也不进入 sitemap。

本增量没有 migration，也不改变 Daily、结果、Growth、奖励、授权、排行、Profile、Account 或任何玩家
运行时。聚焦 Content Release 自动化 16/16、其中 provenance 9/9；全量 604/604、typecheck、内容发布
校验、40 个静态页面 production build、HTTP/SEO 与 diff 门禁通过。1280×900 与 390×844 的 Ops 页面
均无 document/main 横向溢出，桌面三列、移动单列、唯一 H1、console warning/error 为 0；首页 title、
description、canonical、robots、唯一 H1、JSON-LD、favicon 与正文顺序保持原基线。

Increment 61 结束时仍未部署；生产 Ed25519 key generation/custody/rotation、CI/CD provider artifact 传递与
审批属于外部运营责任。运营者认证、角色与数据库 Draft review/approval 已由 Increment 62 在本地补齐，私有素材
上传、安全 preview 与独立 visual/licence review 已由 Increment 63 补齐；Increment 64 又补齐 feature-flagged signed schedule、Worker cache/smoke acknowledgement 与生产 rollback orchestration，Increment 66 再补齐 reviewed geometry registration。真实多实例 cache/provider 与生产部署仍属于完整 CMS v2，
不能由本地签名命令替代。

## Increment 62：Authenticated Content Draft Review Workbench

Increment 62 在 repository release/provenance 之上增加第一段可认证、可持久化但不可发布的 CMS v2 流程。
运营身份使用独立 `VEXLE_CONTENT_OPERATOR_SECRET`、`vexle_content_operator_attempt` 与
`vexle_content_operator` Cookie，不复用玩家 `VEXLE_ACCOUNT_SECRET`、`vexle_session`、账户 OAuth ticket、
恢复码或玩家 identity。Google/Apple 均使用 Authorization Code + PKCE S256；attempt 十分钟失效，成功会话使用
32-byte 随机 bearer、仅存 domain-separated SHA-256 digest，并固定八小时失效。callback 只保留所选 provider 和
keyed subject digest，access/refresh token、raw subject、email/name/avatar/profile JSON 均立即丢弃。

运营身份只能通过 `npm run content:operator:provision -- --provider <google|apple> --actor <label> --roles
<comma-list>` 的 service-role 命令建立。raw provider subject 只从 `VEXLE_CONTENT_OPERATOR_SUBJECT` 读取，不能作为
CLI 参数或输出。每个 authenticated read/mutation 都重新解析 session、active 状态和当前 roles；停用或改角色不依赖
旧 Cookie。sign-out 是 same-origin POST，撤销存储 session 后再清 Cookie，GET 不创建运营或玩家记录。

`202607190014_content_operator_workbench.sql` 建立以下 RLS 表，全部撤销 `public`、`anon`、`authenticated`
直接访问，仅允许 service-role 函数：

- `content_operators`：provider subject digest、唯一 actor label、ordered unique roles、active 与审计时间；
- `content_operator_sessions`：仅 session digest、operator、created/expires/revoked 时间；
- `content_release_workflows`：完整 strict Draft artifact、source revision、artifact digest、revision 与当前状态；
- `content_release_workflow_events`：append-only imported/submitted/approved/rejected 事件；
- `content_release_workflow_receipts`：全局 request UUID、meaning digest 与首次响应，保证重试幂等。

服务端 import 必须把 `content-release-draft-artifact-v1` 与当前 Published base 做 exact validation：拒绝 extra key、
非 canonical 时间、错误六域顺序/摘要、stale base、Published artifact、冒充 preparer、duplicate release ID 与非法
40/64 位 source revision。`draft → review` 只允许 preparer/editor；`review → approved` 要求不同 actor 的 reviewer；
`review | approved → rejected` 要求 reviewer 和归一化 10–500 字原因。每个写请求要求 same-origin、严格有界 JSON、
UUID request ID、exact expected revision、transaction/row lock 和一条 append-only event；同 request/meaning 返回首次
结果，换义或 stale revision 返回稳定 409。没有 `approved → published` RPC 或 Route Handler。

HTTP/API 边界如下：

- `GET /api/v1/ops/content/oauth/:provider` 与 `/oauth/callback`：启动独立运营 OAuth，并只为已预配置 active 身份建会话；
- `POST /api/v1/ops/content/signout`：same-origin 撤销当前会话；
- `GET /api/v1/ops/content/workbench`：未登录只返回 provider availability，登录后返回有界 operator 与最新 50 条 workflow；
- `POST /api/v1/ops/content/releases`：editor 导入 exact repository Draft；
- `POST /api/v1/ops/content/releases/:releaseId/transitions`：submit、approve、reject，不接受 publish。

所有成功/错误均为 `private, no-store`、`Vary: Cookie`、no-referrer 与 X-Robots noindex，错误不会区分 unknown、
disabled、stale identity 或 malformed stored subject。响应不返回 subject/session digest、OAuth token、service key、
玩家 identifier、私钥或 deployment envelope。`/ops/content/manage/` 本身仍是 Cookie-invariant client shell；个性化
数据只由 hydration 后的 API 返回。`/ops/content/` 保持 `public, no-store` 的只读发布报告，不被认证逻辑污染。

本地验收为 workbench 聚焦 7/7、全量 611/611、typecheck、六域 content validation、41 个静态页 production
build、HTTP/SEO/Cookie invariance，以及 1280×900、390×844 的 signed-out 与 authenticated Review/Approve 流程。
桌面/移动均无 document/main 溢出，主要控件不少于 44px，console warning/error 为 0；首页 SEO 与正文布局未变。

当前仍未部署，Memory store 也不是生产证据。真实 provider approval、运营身份预配置/撤销演练、secret rotation、
迁移 compile/rollback、双连接 RLS/RPC ACL、session revocation、并发 review/approve/reject、audit retention、proxy-log
脱敏、production HTTP/browser smoke 与显式部署审批仍须在 staging/production 证明。Asset upload 已由下一节
Increment 63 本地关闭；scheduled activation、cache invalidation、deployment invocation 与 production rollback 已由 Increment 64/65
形成 fail-closed 本地编排合同，素材注册已由 Increment 66 补齐；真实 provider、key custody 与部署证明仍是外部门禁。

## Increment 63：Reviewed Content Asset Intake

Increment 63 在既有运营会话与角色上增加第一段私有对象存储流程，但不增加内容注册或发布能力。上传请求要求
`purpose="flag-source-reference"`、UUID request ID、两字母 flag code、3–80 字标题、无路径字符的文件名、严格 MIME、
canonical base64、权威 HTTPS source/publisher/retrieval date 和 licence evidence。raw bytes 上限 1 MiB；PNG 必须匹配
八字节 signature，SVG 必须是 UTF-8 单 root 静态子集并在解码前拒绝任何脚本、样式、外部引用、事件属性、DOCTYPE/
entity 与危险元素。Sharp 再验证单帧、16–4096 尺寸和 16M pixel 上限，并生成不放大的 960×576 内安全 PNG preview。

`src/lib/content-asset-intake.ts` 冻结 `content-asset-intake-v1` record/evidence/event 合同；`src/server/content-asset-
normalization.ts` 计算 source/preview SHA-256；`src/server/content-asset-service.ts` 在昂贵解析前完成 operator/role 认证，
并通过 `ContentAssetStore` 提交 immutable evidence。上传者/editor 可将 draft 提交 review；不同 actor 的 reviewer 只有在
visual/licence 两项均为 true 时才能批准，也可用归一化 10–500 字原因拒绝。approved 只表示素材证据审核通过，仍允许
reviewer 后续 reject；rejected 为终态。每次 mutation 使用 exact revision、UUID receipt、meaning digest 和一条 event。

`202607190015_content_asset_intake.sql` 创建或校准私有 `vexle-content-intake` Storage bucket，并建立：

- `content_asset_intakes`：完整工作流、来源/许可、摘要、尺寸与内部 object keys；
- `content_asset_intake_events`：uploaded/submitted/approved/rejected append-only 事实；
- `content_asset_intake_receipts`：request meaning 与首次响应；
- `content_asset_workbench_v1`、`content_asset_get_v1`、`content_asset_receipt_v1`、`content_asset_preview_v1` 与
  `content_asset_commit_v1`：重新认证 operator/session/role、锁行、校验 evidence/transition 并原子提交的 service-role RPC。

所有表启用 RLS，撤销 `public`/`anon`/`authenticated` 权限。Supabase adapter 只以 service role 写入 source/preview 对象，
preview 或数据库 commit 失败会 best-effort 删除已写对象；object key、bucket 与 raw bytes 不进入 workbench projection。
`GET/POST /api/v1/ops/content/assets`、`POST .../:assetId/transitions` 和 `GET .../:assetId/preview` 使用同一运营 Cookie，
JSON success/error 均 private/no-store、Cookie Vary、no-referrer、noindex；preview 额外设置 `image/png`、inline filename、
CSP sandbox、nosniff 与 digest ETag。仓库不存在 raw/download Route Handler。

本地 Memory 闭环验证 idempotency、request collision、stale revision、独立 reviewer、terminal reject 和 preview-only
读取。素材专项 7/7、内容运营相关 30/30、全量 618/618、typecheck、content validation 与 41 页 production build 通过；
本地 HTTP 验证未登录 asset API 为 401/private，认证 preview 为 private PNG/CSP/nosniff，raw 路径为 404。1280×720 与
390×844 真浏览器完成 upload → submit → reviewer checks → approve；document/main/Card 零横向溢出、控件最小 44px、
console logs 为空。首页 SEO canonical/H1/JSON-LD/favicon 与正文布局保持原基线。

本增量仍未部署，也不以 Memory/静态 SQL 测试替代真实数据库证据。生产前必须证明 bucket lifecycle、malware/content
scanning、限流/大文件滥用、orphan cleanup、retention/deletion、service key/operator secret rotation、migration
compile/rollback、Storage/RLS/RPC ACL、双连接并发、proxy-log redaction、incident audit export、真实 provider 预配置与
production smoke。素材注册、release Draft 关联、scheduled activation、feature flags、cache invalidation、deployment
invocation、production rollback、key custody 和 Mexico authorization 均不在本增量范围；其中 activation/Worker 由 Increment 64/65、
素材注册与真实 snapshot drift 由 Increment 66 在本地补齐，Mexico authorization 仍未满足。

## Increment 64：Controlled Content Activation Orchestration

Increment 64 在 repository Published lock、Ed25519 provenance 与 Publisher 角色之上增加 durable deployment outbox；它不在
浏览器运行 shell、provider SDK、cache flush 或 runtime mutation。`src/lib/content-activation.ts` 冻结
`content-activation-plan-v1`、七个 exact cache tags、十分钟 lease、30 天普通调度/构建年龄、七日 Staging 前置及 24 小时
rollback 调度窗口。签名必须精确绑定当前 Published release、digest、snapshot schema、environment、source revision、build
ID、key ID 与 build UTC；Publisher actor 不能等于 repository approver。

生命周期为 `scheduled → claimed → succeeded|failed` 或 `scheduled → cancelled`。到期 claim 可由新 claim ID reclaim，旧
claim 随即失效；终态不可重开。成功 ack 要求 provider deployment ID、完全相同的 source revision、按固定顺序的
`content-release,daily,events,packs,bounties,flags,grades`、单调 deployment/cache/smoke UTC、精确 Staging/Production origin
与 passed smoke。只有 production success 更新 singleton active pointer；Staging success 只作为同 build 七日内 promotion 证据。

`202607190016_content_activation_orchestration.sql` 建立：

- `content_activation_plans`：完整 signed target、schedule、claim、terminal evidence 与 revision；
- `content_activation_events`：scheduled/claimed/reclaimed/succeeded/failed/cancelled append-only audit；
- `content_activation_receipts`：request meaning 与首次 plan snapshot；
- `content_activation_state`：单一 successful production active pointer；
- service-role-only workbench/get/receipt/worker-get/commit/claim RPC、RLS、单环境 live partial unique index 与
  `FOR UPDATE SKIP LOCKED` due claim。

Browser routes 为 `GET/POST /api/v1/ops/content/activations` 与
`POST /api/v1/ops/content/activations/:planId/transitions`，重新解析 operator session/role、同源 JSON、UUID request、exact
revision 与 meaning digest。Worker routes 为 `POST .../worker/claim` 与 `POST .../worker/:planId/ack`，只接受独立高熵 Bearer
secret，使用 timing-safe digest 比较，不接受运营 Cookie 作为权限。Browser/Worker 都是 private/no-store、no-referrer、
X-Robots noindex；Vary 分别包含 Cookie 或 Authorization。

`/ops/content/manage/` 的 Publisher 区提供环境/本地时间、完整 signed envelope 输入、可选 note、`Schedule signed deployment`、
安全 rollback target/reason 以及 scheduled cancellation。历史只投影 signature algorithm、payload 和 envelope SHA-256；raw
signature、claim ID、worker request ID、session/subject、provider credential 与 worker secret 不进入浏览器。Rollback 创建新的
production plan，锁定当前 active 与更早 succeeded target，复验并复制目标 provenance，不更新任何旧 plan/release 行。

2026-07-20 本地封板证据为 Activation 6/6、内容运营 36/36、全量 624/624、typecheck、`content:validate`、diff 与 41 页
production build 全部通过；该封板点的路由表包含四条 Activation API 且没有 QA-session route；Increment 65 随后新增第五条
private renew route。1280×720 双 Card 与 390×844 单列
均无 document-root 横向溢出，操作最小 44px，取消排期 UI→API 成功且 console warning/error 为 0。匿名 Browser GET 只返回
`authenticated:false` 安全投影；合法结构但无 Bearer 的 Worker claim 返回 401，Cookie/Authorization Vary、private/no-store、
no-referrer 和 X-Robots 均正确。首页 title、description、canonical、robots、唯一 H1、JSON-LD 和 favicon 未改变。当前未部署，
Memory 与静态 SQL 不能替代真实 Postgres 证明；上线前仍须 migration compile/rollback、RLS/RPC ACL、双连接竞态、
KMS/HSM/rotation、CI/CD artifact custody、provider/cache 凭据、真实 staging/production smoke、失败/回滚 drill、日志脱敏与
显式部署审批。素材注册随后由 Increment 66 在本地补齐；Mexico 授权仍未满足。

## Increment 65：Vercel Content Deployment Worker

Increment 65 实现 Increment 64 durable outbox 的第一个 server-only provider consumer。`src/server/content-deployment-worker.ts`
固定 `VERCEL_API_ORIGIN=https://api.vercel.com`，并以注入式 runtime 隔离 fetch、clock、sleep 与 UUID。配置只从 server
environment 读取独立 Worker secret、Vercel token/project/name/team、GitHub numeric repo ID/ref、控制面与 Staging exact root；
所有 identifier、URL 和 timing 都在首个网络请求前严格有界校验。Production origin 固定为 `https://vexle.net/`。

每轮流程为：

1. 向 private control plane claim 一个明确环境的 due plan；`plan:null` 立即 idle，不能触发 Vercel。
2. 在 `/v7/deployments` 按 project、exact signed SHA、environment 和创建窗口查找，并只接受同时匹配
   `vexleActivationPlanId`、`vexleActivationBuildId`、`content-deployment-worker-v1` 的 deployment。零匹配才调用一次
   `/v13/deployments?forceNew=1`；未知 create 响应先按同一键恢复，不能盲目二次创建；多匹配 fail closed。
3. 轮询 `/v13/deployments/:id?withGitRepoInfo=true`。每个响应重验 ID、project、target、safe hostname、exact Git SHA 和
   metadata；只接受 QUEUED/INITIALIZING/BUILDING/READY，ERROR/CANCELED/BLOCKED 为终态失败。
4. 长构建在 lease safety window 内调用 `POST /api/v1/ops/content/activations/worker/:planId/renew`。renew 使用 new UUID、
   exact revision 和 same claim，追加 `lease_renewed`，把 lease 从服务器当前时间延长十分钟。Store interface、Memory、
   Supabase、service 与 `content_activation_commit_v1(p_mode='renew')` 已接通；旧/替换/过期 claim 不能续期。
5. READY 后向 `/v1/edge-cache/invalidate-by-tags` 一次发送七个 ordered tag；Staging target 为 `preview`，Production 为
   `production`。随后对 exact root 做 redirect-error、no-cache、request deadline、256 KiB 上限、fatal UTF-8、200/
   `text/html`/Vexle title/final-URL 检查，并在有界窗口内重试。
6. provider、cache、smoke 全部完成后才用当前 revision/claim ack success；任一前置失败只 ack 稳定 uppercase code 和
   10–500 字安全摘要。claim renew 或 ack 不确定时不伪造终态。

`scripts/run-content-deployment-worker.ts` 对应
`npm run content:deployment:worker -- --environment staging|production [--loop]`。SIGINT/SIGTERM 只阻止下一轮；单行 JSON
日志只包含 rules version、environment、phase、plan ID 与 provider deployment ID，不含 authorization、token、claim ID、
Cookie、签名、provider body、仓库 credential 或 Supabase 配置。`.env.example` 记录所有必填项和有界 timing overrides。

本地证据为 Worker 13/13、Activation + Worker 19/19、全量 637/637、typecheck、Content Release lock validation、
`git diff --check` 与 41 静态页 production build 全部通过；内容摘要仍为
`sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`。本增量没有前端、玩家 mutation、分享、
成长、权益、概率或商业化变更，也没有真实 provider 请求。生产仍须真实 `202607190016` compile/rollback、RLS/RPC grants、
双 Worker renew/reclaim 竞态、Vercel least-privilege credential 与 quota、真实 cache tag 挂载/失效、Staging alias/canary、
日志脱敏、secret rotation、production smoke、rollback incident drill 和显式部署审批。

## Increment 66：Reviewed Content Asset Registration

Increment 66 在 Increment 63 的 approved source intake 与 Increment 61 的 repository release snapshot 之间加入显式、可审核、
不可直接发布的注册边界。`src/lib/content-asset-registration.ts` 冻结 geometry、registration、artifact 与 bundle schema；
`src/lib/flag-assets/path-asset.ts` 让候选结构化几何复用 runtime 的 `flag-scene-v2` compiler/limits。候选只接受固定 300×180、
绝对 `M/L/H/V/C/Q/A/Z` segments、显式 layer/scoring semantics 和 1–512 个 path，不接受 raw SVG、raw path string、远程 URL、
CSS、script、image 或 use。所有来源/许可字段和 source/preview digest 均从 exact approved intake revision 复制，不能由浏览器重写。

`content-asset-registration-v1` 生命周期为 `draft → review → approved|rejected`。preparer 与 reviewer 必须分离，批准前 geometry 和
licence 两项都必须为真。Memory 与 Supabase store 都按 UUID request、request meaning digest、exact registration/source revision、
actor/role、immutable evidence、append-only event 和 receipt 处理；exact replay 在状态推进后仍能恢复首次结果，换义 replay、stale
revision、自批和被撤回 source 全部 fail closed。列表只返回安全 summary，不把 raw geometry 或完整 artifact 回送到普通队列。

私有 routes 为：

- `GET/POST /api/v1/ops/content/registrations`；
- `POST /api/v1/ops/content/registrations/[registrationId]/transitions`；
- `GET /api/v1/ops/content/registrations/[registrationId]/preview`；
- `GET /api/v1/ops/content/registrations/[registrationId]/bundle`。

Browser routes 复用独立运营 Cookie、same-origin mutation、private/no-store、Cookie Vary、no-referrer 与 X-Robots noindex。Preview
只把验证后的 scene 交给 server-side Sharp，返回 sandboxed/nosniff `image/png`；bundle 只允许 approved exact source 下载为
attachment。响应不包含 raw intake、storage key、OAuth subject/profile/session digest、玩家 ID、Ed25519 private material、claim 或
provider credential。`202607200001_content_asset_registration.sql` 建立 registration/event/receipt RLS 表和 service-role-only
workbench/get/receipt/commit RPC；commit 锁 operator/session、exact source intake 和 registration row，并复验事件后缀与不可变证据。

`content-asset-registration-bundle-v1` 同时携带完整 `flag-path-asset-v1`、独立 manifest row 与 canonical artifact digest。
`src/server/content-asset-repository.ts` 和
`npm run content:asset:apply -- --bundle <file> [--apply]` 构成唯一仓库写边界：无 `--apply` 仅验证并打印四个目标路径；显式
apply 才生成 `registered/<assetId>.ts`，更新 `manifest-data.json`、`asset-modules.json` 和 `reviewed-assets.ts`。重复 asset ID、
重复 `(flagCode, revision)`、同旗非递增 revision、artifact/asset/manifest digest 不一致全部拒绝。新 revision 追加而不覆盖旧模块、
旧 manifest 证据或旧 runtime reference。独立 JSON manifest 与静态 import registry 在启动和 release snapshot 构建时再次互相校验。

Repository apply 只使 `content-snapshot-v2.flags.reviewedAssets` 发生真实 drift；之后仍由 `content:draft`、DB review、signed activation
和 Worker 串联。它不更新 Published history、`flagCatalog`、publication gate、deployment plan、active pointer 或玩家状态；Mexico
仍由 SEGOB authorization fail closed。工作台采用 daisyUI Fieldset/File Input/Card/List/Alert/Badge/Button/Checkbox，在 1280px
并列 source/candidate，在 390px 顺序堆叠；两种宽度均无横向溢出、控件 44px、console warning/error 为 0。

本地封板证据为 Registration 8/8、全量 645/645、typecheck、Content Release lock validation、`git diff --check` 和 41 静态页
production build 全部通过；四条新 API 均进入最终路由表。首页 title、description、`https://vexle.net` canonical、robots、唯一 H1、
单个 JSON-LD、favicon 与内容顺序保持原基线；私有工作台保持 noindex、无 canonical/Analytics。内容锁仍为
`sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`，因为测试中的 repository apply 在临时 fixture
执行，当前权威仓库没有未发布漂移。本增量未调用真实 Supabase/Vercel，也没有玩家、分享、成长、权益、概率或商业化变化。

上线仍须真实 migration compile/rollback、RLS/RPC ACL 与双连接 race、operator/provider secret、仓库 code review、Staging
canary、production smoke、rollback incident drill、日志脱敏和显式审批；Mexico authorization 是独立外部门禁。
