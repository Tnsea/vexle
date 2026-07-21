# Packs / Sticker Book 组件规格

- Version: per Pack（既有 Packs 为 `pack-content-v2`，`World Symbols`、`Bands & Stars`、`Curves & Constellations` 与 `Heraldry & Shapes` 各自从 `pack-content-v1` 开始）
- Scope: Pack 列表、详情、访问控制、Draw/Recall/Build、Sticker、Trophy、分享与匿名恢复
- Source of truth: `src/lib/packs.ts`、`src/lib/flag-catalog.ts`、`src/lib/flag-templates.ts`、`src/server/pack-service.ts`、`src/types/api.ts`、`supabase/migrations/202607170009_pack_content_v2.sql`

## 1. 用户路径

1. 用户从 Header、Footer、成长面板或结果页进入 `/packs/`。
2. 列表首先显示 Open Packs，再显示 Growth Collection；搜索同时匹配 Pack 名称、描述与内含国家。
3. Open Pack 可直接打开；Growth Pack 详情始终可读，但只有服务器返回 `unlocked` 才显示玩法按钮。
4. 详情展示 Pack 故事、国家、结构数量/家族、三条规则、访问状态、Sticker Book、最佳分、下一面旗帜和 Trophy。
5. 用户进入同一个 Pack 工作区，可在 Draw、Recall、Build 三个标签间切换。
6. 任一模式由服务器评分；单旗首次达到 85 分获得 Sticker，所有旗帜获得 Sticker 后获得 Trophy。
7. 用户关闭工作区后，详情重新读取服务器进度。下一次进入默认选择下一面尚未获得 Sticker 的旗帜；全部完成后按顺序循环复习。

## 2. 内容与访问

- 当前内容为 5 个 Open Pack 和 7 个 Growth Packs，共用冻结为 `flag-template-set-v1` 的 19 个结构模板和 89 面完整游戏模型旗帜。
- `PuzzleResponse.puzzle.modelDetail` 继续区分 `complete` 与 `structural`，但当前 89 面全部为 `complete`。Increment 21 的 12 面集中在 `World Symbols`，Increment 22 原 Wave A 的 8 面集中在 `Bands & Stars`，Increment 24 的 `cn/us/za/tr/pk/ma/dz/kr` 集中在 `Curves & Constellations`，Increment 25 的 `pt/hr/np` 按固定顺序集中在 `open-heraldry-and-shapes` / `Heraldry & Shapes`；未来若新增未完成模型，三种玩法仍必须显示结构学习提示。
- 卡片最多预览 8 个国家并显示剩余数量，搜索仍匹配 Pack 内全部国家；详情展示完整清单。
- Open Pack 的 `accessStatus` 为 `open`，无需授权记录。
- Growth Pack 只有存在未撤销且未过期的 `access_grants` 时为 `unlocked`；否则为 `locked`。
- 列表和详情可向锁定用户展示内容说明、国家和成长路径，但 Draw API、Recall run 和 Build run 必须返回 `403 PACK_LOCKED`。
- 前端按钮、URL 参数、本地状态和 Pack key 都不能授予权限。
- 分享、邀请、活动开放与其他外部动作不是访问或概率输入；个人权益只来自有效游玩、里程碑、服务器概率或 12 步保底。活动只能面向所有用户临时开放免费内容。

## 3. 三种玩法

### Draw

- Puzzle ID 为 `pack:<packKey>:<position>:<flagCode>`。
- 结果保存 `mode=pack`、`packKey`、`packPosition`、创建时的 Pack 内容版本、当前 `flag-model-v3` 来源对，使用 `spatial-colour-v4` 与私密绘图时间线；历史 `flag-model-v2` 与 `flag-model-v1` 结果分别按冻结的 86 面和 78 面原 manifest 解析且不重算。
- 结果页展示 Pack 名称、当前 Sticker 数、Trophy、新/下一面旗帜、分享与 Replay。

### Recall

- 三轮沿用 `recall-v1` 的 2.6 / 2.1 / 1.7 秒和 ×1 / ×1.5 / ×2。
- 每轮从 `flag-template-set-v1` 冻结的 19 个模板中生成确定性的 6 个候选：正确结构、同家族优先的干扰项和跨家族补足项；正确答案位置不得固定。
- 所有目标旗帜只来自当前 Pack；创建 run 时重新校验访问权限，并冻结 Pack 内容版本及每轮模型来源。任一版本不可解析时活动 run 返回 409，不能换用当前内容继续。
- 每轮 accuracy 独立写入对应旗帜的 Pack 进度；同一轮来源键幂等。

### Build

- 沿用 `classic-build-v1` 六次反馈、前五次不泄露答案、100 分提前胜利和第六次揭晓。
- `flag-template-set-v1` 的 19 个模板按 Bands、Crosses、Focus、Split & combine 家族筛选；模板、SVG 区域、像素几何、评分和无障碍标签读取同一数据源。
- run 保存 `packKey`、创建时的 Pack 内容版本和目标旗模型来源；任一版本不可解析时活动 run 返回 409，不能换用当前内容继续。
- 完成后用最后一次/最高有效服务端分数更新对应旗帜 Pack 进度；attempt UUID 与 Pack 来源都幂等。
- Pack Build 已进入独立 Build Stats 的 `buildMode=packs`。统计读取保存的 Pack 内容版本、
  不重新要求当前访问权，并严格重算每次 attempt；它不会混入通用 `mode=packs` 的 Pack Draw。

## 4. Sticker 与 Trophy

- Sticker 阈值固定为 85，来自服务器常量 `PACK_STICKER_SCORE`。
- `bestScore` 只会上升；低分重玩不能覆盖已有最高分。
- `stickerEarnedAt` 只在首次达标时写入，重复达标不改变首次时间。
- `pack_score_events.source_key` 全局唯一，网络重试返回原事件结果。
- Pack 内获得全部 Sticker 后写入唯一 `(session_id, pack_key, content_version)` Trophy。
- 扩容不会删除旧 Sticker 或旧版 Trophy。内容版本按 Pack 独立：未改动 Pack 保持 v2；全新 `World Symbols`、`Bands & Stars`、`Curves & Constellations` 与 `Heraldry & Shapes` 分别从 v1 开始。只有某个既有 Pack 的成员变化时才升级该 Pack，旧 Trophy 以 `legacyTrophyEarned` 保留。
- 同一分数来源不能为其他匿名会话复用。

## 5. 分享

- Pack Draw 保留系统分享、复制文本、30 天签名链接、PNG 和本地 Replay。
- Pack Recall 与 Pack Build 分别保留各自的完成态/聚合分享；Build Stats 分享仅使用
  Packs 范围的完成数、胜率、尝试与 30 日聚合，不公开国家、结构、颜色或逐次反馈。
- Pack 不是 Daily 防剧透内容：公开分享可以展示国家、用户画作和正确旗帜。
- Pack 文案必须标明 Pack 模式和 85% Sticker 目标，不能标为 Practice。
- 分享本身不增加成长步数、不改变概率、不授予访问权。

## 6. 数据与删除

- `results.pack_key / pack_position` 保存 Pack Draw 来源。
- `recall_runs.pack_key` 与 `build_runs.pack_key` 保存 Pack run 来源。
- Build Stats/历史按保存的 `pack_key + pack_content_version + position + flag_code` 解析，
  不重新打开 Pack；该组合必须命中已注册冻结 manifest，未知版本或错位记录 fail closed，
  旧 manifest 必须在 live Pack 升版或移除前保留，不能由当前成员表代替。
- `pack_progress` 保存最高分、首次 Sticker 时间、最新玩法与最新来源。
- `pack_trophies` 按内容版本保存全册完成时间。
- `pack_score_events` 保存来源幂等、内容版本和本次是否新授予 Sticker/Trophy。
- 删除匿名会话必须级联删除 Pack Draw、Pack run、授权、进度、事件和 Trophy，并清除 cookie。

## 7. UI 与响应式

- 桌面列表为三列；中等宽度两列；小屏一列。
- 390px 目标下页面不得产生根横向滚动；详情规则和 Sticker 列表降为单列；Draw/Recall/Build 三个标签均可见且可触摸；搜索框和卡片主操作至少 44px 高。
- 每页只有一个 H1。Packs 列表和详情分别拥有唯一 title、description 与 canonical。
- 搜索框、进度条、访问状态、玩法标签、按钮、锁定提示和结果进度都必须具有可读名称或状态。

## 8. 当前缺口

- Live Events、Coming Soon、活动倒计时、Pack 大目录折叠和 CMS。
- 当前已完成 `flag-template-set-v1` 的 19 个结构模板和 89 面完整游戏模型旗帜；`flag-catalog-target-v1` 冻结的 90 面目标只缺 `mx`。Portugal 使用葡萄牙总统府官方 manifest path，Croatia 使用官方构造派生 scene，Nepal Schedule 1 `validMask` 已贯通显示、交互、评分、Replay 与分享。Mexico 因 SEGOB 授权程序 `SEGOB-2019-069-037-A` 尚未满足而继续 fail closed，公开目录与所有 Pack 均不含 `mx`。
- 既有 Pack 的 `pack-content-v2` 不随目录或评分扩容而改写；`World Symbols`、`Bands & Stars`、`Curves & Constellations` 与 `Heraldry & Shapes` 使用各自独立的 v1。旗帜清单、Sticker、Trophy 和既有进度保持原内容版本，Draw 使用 `spatial-colour-v4`，三玩法均按 run/题目创建时保存的模型与 Pack 内容版本结算。
- Recall / Build 仍绑定 `flag-template-set-v1` 的 19 个模板；Increment 24 对同色或重复区域采用临时兼容映射，没有原地改变模板 ID、候选集合或历史 run 语义。
- Sticker 装备、全局 Sticker/Trophy Collection、World Map 与 Gallery 已由 Increment 17 接入，并统一消费 canonical session。
- Pack Recall/Build 的独立 Stats 已完成；OAuth 仍待配置，恢复码轮换和单设备撤销已由
  Account Increment 接入。
