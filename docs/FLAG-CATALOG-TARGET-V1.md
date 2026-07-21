# Vexle 90 面旗帜目录目标 v1

- 状态：本地开发基线
- 目录版本：`flag-catalog-target-v1`
- 当前完成：89 / 90
- 当前评分：`spatial-colour-v4`，明细版本 `score-breakdown-v3`
- 当前规范模型：`flag-model-v3`（89 面 literal SHA-256 manifest）；历史 `flag-model-v2` 的 86 面与 `flag-model-v1` 的 78 面 manifest 继续精确解析；统一场景编译器：`flag-scene-v2`
- Recall / Build 模板集：`flag-template-set-v1`，冻结 19 个已发布模板 ID 与语义
- Daily 历史池：`DAILY_FLAG_CODES_V1`，保持 16 面与原顺序不变
- 内容边界：零商业化；分享不产生进度；Pack、Sticker、Trophy 与访问权益只由有效游玩获得

## 1. 目的

此前主 PRD 只有“约 90 面”和“58 面、剩余 32 面”的数量目标，没有命名清单，因此无法逐旗验收。本文件冻结第一版 90 面目标，作为目录扩容、地图口径、Pack 分配、视觉审核和版本兼容的共同依据。

`complete` 表示模型已经包含当前玩法需要识别的主要颜色、比例、结构与关键符号，不表示替代政府发布的官方矢量资产。任何旗帜进入目录前都必须通过人工视觉复核、共享 SVG/Canvas/评分模型回归和移动端检查。

## 2. 当前已实现 89 面

### 既有 58 面

`fr de it be ie nl at ua pl jp bd se fi dk cz ng no is ch jm gb bs ps sd mg bj ae kw cl tt tz cg pg pa br ro td ml gn ci hu ru bg ee lt lv lu sl ga am id mc mu th cr bw gm pw`

### Increment 21 新增 12 面

| 代码 | 国家 | 结构 | 关键固定层 | Pack |
|---|---|---|---|---|
| `ca` | Canada | 加权竖三条 `[1,2,1]` | 枫叶 | World Symbols |
| `in` | India | 横三条 | Ashoka Chakra 环、24 辐条与轮心 | World Symbols |
| `ar` | Argentina | 横三条 | 五月太阳 | World Symbols |
| `es` | Spain | 加权横三条 `[1,2,1]` | 盾徽识别层 | World Symbols |
| `co` | Colombia | 加权横三条 `[2,1,1]` | 无 | World Symbols |
| `gh` | Ghana | 横三条 | 黑色五角星 | World Symbols |
| `sn` | Senegal | 竖三条 | 绿色五角星 | World Symbols |
| `cm` | Cameroon | 竖三条 | 黄色五角星 | World Symbols |
| `il` | Israel | 加权横五条 `[3,1,4,1,3]` | 大卫星描边 | World Symbols |
| `sg` | Singapore | 横二条 | 新月与五星 | World Symbols |
| `ph` | Philippines | 上下色带与左三角 | 太阳与三星 | World Symbols |
| `do` | Dominican Republic | 四分区 | 白十字与中央盾徽识别层 | World Symbols |

### Increment 22 新增 8 面（原 Wave A）

| 代码 | 国家 | 结构 | 关键固定层 | Pack |
|---|---|---|---|---|
| `ye` | Yemen | 横三条 | 无 | Bands & Stars |
| `bo` | Bolivia | 横三条 | 无 | Bands & Stars |
| `pe` | Peru | 竖三条，采用无国徽民用版本 | 无 | Bands & Stars |
| `bf` | Burkina Faso | 横二条 | 黄色五角星 | Bands & Stars |
| `jo` | Jordan | 三横条与左三角 | 白色七角星 | Bands & Stars |
| `ne` | Niger | 横三条 | 橙色圆盘 | Bands & Stars |
| `la` | Laos | 加权横三条 `[1,2,1]` | 白色圆盘 | Bands & Stars |
| `mm` | Myanmar | 横三条 | 白色五角星 | Bands & Stars |

### Increment 24 新增 8 面（原 Wave B 与部分 Wave C）

| 代码 | 国家 | 结构 | 关键固定层 | Pack |
|---|---|---|---|---|
| `cn` | China | 单色底 | 一大四小旋转星群 | Curves & Constellations |
| `us` | United States | 13 条带与 canton | 50 星重复场 | Curves & Constellations |
| `tr` | Türkiye | 单色底 | 镂空新月与星 | Curves & Constellations |
| `pk` | Pakistan | hoist band 与主色区 | 旋转新月与星 | Curves & Constellations |
| `ma` | Morocco | 单色底 | 连续五芒星描边路径 | Curves & Constellations |
| `dz` | Algeria | 竖二条 | even-odd 新月与星 | Curves & Constellations |
| `za` | South Africa | 多重边框与复合几何 | path / stencil 组合 | Curves & Constellations |
| `kr` | South Korea | 单色底 | Taegeuk 曲线与四组卦线 | Curves & Constellations |

### Increment 25 新增 3 面

| 代码 | 国家 | 结构 | 关键固定层 / 有效区域 | Pack |
|---|---|---|---|---|
| `pt` | Portugal | 竖二色底 | 葡萄牙总统府官方 SVG 经审核、规范化并由 manifest 固定的国徽 path 资产 | Heraldry & Shapes |
| `hr` | Croatia | 横三条 | 依据官方法律构造的主盾与五枚冠盾 scene | Heraldry & Shapes |
| `np` | Nepal | 非矩形双三角旗 | Schedule 1 构造与 `validMask` 贯通显示、交互、评分、Replay 和分享 | Heraldry & Shapes |

当前 89 个代码都存在于 247 实体 World Map 中，均为 `playable`。Increment 21 的 12 面进入 Open Pack `open-world-symbols`，Increment 22 的 8 面进入 `open-bands-and-stars`，Increment 24 的 8 面进入 `open-curves-and-constellations`，Increment 25 的 `pt/hr/np` 按固定顺序进入第五个 Open Pack `open-heraldry-and-shapes`；四个增量包都从独立 `pack-content-v1` 开始。连同 `open-flag-foundations`，当前共有 5 个 Open Pack；既有 Foundations 与 7 个 Growth Pack 继续使用 `pack-content-v2`，不移动成员、不重排位置、不降级已有 Sticker 或 Trophy。Recall / Build 继续使用冻结的 `flag-template-set-v1`，目录扩容不改变历史 run 的候选模板或模板含义。

## 3. 冻结的剩余 1 面

### Wave C：待权威授权的本地资产，1 面

| 代码 | 国家 | 新能力 |
|---|---|---|
| `mx` | Mexico | SEGOB 授权程序 `SEGOB-2019-069-037-A` 尚未满足；继续 fail closed，不进入公开目录 |

目录目标变更必须新建 `flag-catalog-target-v2`，不能静默替换本清单。

## 4. 模板兼容边界

竞品显示的 19 个模板与本地现有 19 个 ID 不是同一集合。本地仍缺竞品语义中的 `vertical-2`、`solid`、simple Nordic、disc-on-3-stripes 和 diagonal-thirds；本地额外拥有 saltire、bordered-saltire、hoist-band-3、quartered 与 diamond。

不能删除或重定义现有模板 ID，因为历史 Recall/Build run 与现有旗帜仍依赖它们。后续应以新增 ID 的方式补齐语义，并在 `recall-v2` / `classic-build-v2` 中冻结候选集合；旧 run 继续按旧规则恢复。

## 5. 逐旗验收字段

每面旗帜的内容记录至少应具有：

- `code`、`country`、`flagVariant` 与 `mapEntityCode`
- `templateId`、区域颜色、`regionWeights` 与固定图形/资产 ID
- `modelDetail`、模型版本、来源链接、审核日期与审核人
- Pack key、Pack 内容版本、Pack 内稳定位置与 Daily eligibility
- Canvas、SVG、命中测试和评分黄金图结果

当前这些字段仍直接分布在 TypeScript 目录与本文件中。正式 CMS 接入前，应迁移为经过 schema 校验、可审计回滚的版本化内容 manifest。

## 6. 不可破坏的兼容规则

1. 不修改 `DAILY_FLAG_CODES_V1`；未来扩池必须新增 UTC 生效日和独立锚点。
2. 既有 Pack 的 key、flag code 和位置保持稳定；新增成员只可尾部追加。
3. 不以全局版本号连带升级未改动 Pack；每个 Pack 独立保存 `contentVersion`。
4. `spatial-colour-v4` 冻结 core 与 semantic 双层评分、四套权重和 `structural | key-emblem | decorative` 语义；修改目标、采样、匹配或权重必须再升级算法版本。
5. Draw、Recall、Classic Build、Archive unlock 与 Pack 进度写入模型版本和 canonical SHA-256；进行中的未知版本不得静默回退到当前模型。2026-07-19 起的新 Daily 排行只接受完整且匹配当日旗帜的模型来源对。
6. 分享、查看、搜索、下载或邀请都不增加成长步数、概率、保底、Archive Key、Sticker、Trophy 或 Pack 权益。

## 7. 图形与评分引擎状态

本地 Increment 23–25 已补齐：

- fixed scene 支持 `group`、`repeat` 和可组合平移、旋转、缩放、原点变换；Canvas、SVG、命中测试与 canonical hash 共用同一编译结果。
- fixed primitive 支持 `colorRef=region-N`，Build 改色后固定层与可编辑区域共用同一颜色来源。
- 每个编译图元具有稳定 `scoringGroup` 与 `structural | key-emblem | decorative`；装饰层不进入分母，结构层占 20%，关键徽记最大占 11%。
- semantic 层按图形边界自适应采样，并使用带颜色忠实度的确定性一对一 precision/recall 匹配；单个像素不能重复命中多个目标点。
- `flag-scene-v2` 的 path 使用结构化绝对命令 `M/L/H/V/C/Q/A/Z`，支持 `nonzero | evenodd` 填充、可配置 stroke 端点/连接方式，以及 `clip | mask | valid-mask` stencil；Canvas、SVG、命中测试、边界和 canonical source 读取同一编译几何，并以 512 个展开符号、8,192 个聚合路径点和单个 compound path 2,048 段为可测上限。
- Portugal 的葡萄牙总统府官方 SVG 已经过清洗与人工审核，以本地结构化 path、来源 URL、内容摘要、许可说明和复核日期写入严格 manifest；运行时不加载远程或原始 SVG。Croatia 的主盾与五枚冠盾由官方法律构造派生 scene，不依赖未经授权的位图近似。
- Nepal 已按 Schedule 1 构造发布，版本化 `validMask` 贯通 SVG/Canvas 显示、指针命中、Fill/形状交互、服务端评分分母、Replay、PNG/视频与公开分享；旗形外区域保持透明、不可交互且不计分。
- 89 面规范模型已冻结为 `flag-model-v3` SHA-256 manifest；`flag-model-v2` 的 86 面与 `flag-model-v1` 的 78 面历史 manifest 保留精确解析，未知版本、未知摘要和不完整来源对不允许回退到当前资产。
- `flag-template-set-v1` 的 19 个模板保持不变。为避免在本增量原地改写模板，同色或重复区域仍使用临时兼容映射；后续若要把这些区域表达为新模板语义，必须发布新的模板集和玩法规则版本。
- Increment 24 权威构造复核已把 Türkiye/Pakistan/Algeria 新月改为真正孔洞，并冻结三者星形、South Africa Y 与 South Korea 太极/四卦的坐标级检查点；163/163 全量测试、86 面 canonical 满分、v1/v2 manifest、TypeScript 与 28 页生产构建均通过。桌面与 390px 新 Pack/Draw 生产预览无根节点横向溢出或控制台错误。

剩余目录补齐前仍需：

- 完成 Mexico 的 SEGOB 授权程序 `SEGOB-2019-069-037-A`、来源审核、许可记录、内容 manifest 与可回滚发布；授权完成前 `mx` 必须继续 fail closed，公开目录、Pack、模型 manifest 与分享入口均不得包含它。
- 500 张人工黄金集、真实 Canvas/SVG/评分三方像素审计和影子评分校准。

这些剩余缺口不阻止当前 89 面的本地体验；最后 1 面 Mexico 只能在授权、权威资产与黄金回归全部落地后进入可玩目录。本轮只完成本地开发与文档收口，未部署。
