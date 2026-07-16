# Vexle 后端交付说明

## 当前范围

当前后端覆盖已完成前端所需的全部功能：UTC 每日题、随机练习题、服务端权威评分、每日结果幂等、刷新恢复、Today/Best/Streak 统计、匿名数据删除和健康检查。Build、Packs、账户、地图、画廊、排行榜与 Party 属于 PRD 后续阶段，当前前端也没有对应入口。

## 架构与运行

- Next.js 16 Route Handlers 同时承载网页和 `/api/v1` API。
- Supabase Postgres 通过服务端 `@supabase/supabase-js` 客户端持久化；浏览器不会收到数据库密钥。
- 生产环境必须配置 `SUPABASE_URL` 与 `SUPABASE_SECRET_KEY`（兼容旧名 `SUPABASE_SERVICE_ROLE_KEY`）。
- 数据库结构位于 `supabase/migrations/202607160001_vexle_schema.sql`，RLS 已开启，`anon` 与 `authenticated` 角色没有表访问权限。
- 测试通过 `VEXLE_USE_MEMORY_DB=1` 使用进程内数据库，不依赖本地 SQLite 或远程 Supabase。
- 本地开发：`npm run dev`；生产验证：`npm run build && npm start`。

## API 契约

| Method | Path | 作用 |
|---|---|---|
| GET | `/api/v1/health` | 返回服务与数据库状态 |
| GET | `/api/v1/puzzles/daily` | 获取 UTC 日题、已完成结果与统计 |
| GET | `/api/v1/puzzles/practice?exclude=ie` | 获取练习题，可排除当前国旗 |
| POST | `/api/v1/results` | 上传 PNG，服务器校验、评分并保存 |
| GET | `/api/v1/stats/me` | 获取匿名会话的统计 |
| DELETE | `/api/v1/data` | 删除当前会话全部结果并清 cookie |

提交结果请求：

```json
{
  "puzzleId": "daily:2026-07-16:ie",
  "mode": "daily",
  "drawingDataUrl": "data:image/png;base64,..."
}
```

客户端不得提交或决定 `score`、`flagCode` 与 `algorithmVersion`。服务器由 `puzzleId` 解析合法题目，接受不超过 3 MB 且尺寸精确为 900×540 的 PNG，再使用 `pixel-distance-v1` 计算整数分。Daily 的同一会话/日期只保存一条，重复提交返回已保存结果。

## 数据模型

`anonymous_sessions` 保存随机 UUID、创建时间和最后访问时间。`results` 保存会话、题目、UTC 日期、模式、国旗、0–100 分、算法版本、PNG Base64 与创建时间；部分唯一索引保证每个会话每天最多一条 Daily 结果。

统计从结果表派生：Today 为当前 UTC 日得分，Best 为 Daily 历史最高分，Streak 从当前 UTC 日向前连续计算；Practice 不增加 Streak。

## 安全与隐私边界

- 匿名 UUID cookie 为 `HttpOnly`、`SameSite=Lax`，生产环境启用 `Secure`，有效期一年。
- POST/DELETE 比较 `Origin` 与代理后的 Host，拒绝跨站浏览器写请求。
- Zod 校验请求结构；PNG 解码、MIME、大小和尺寸均由服务器复核。
- 每匿名会话最多 10 分钟 60 次已保存提交。
- Privacy 页面可删除会话下的结果、绘画与会话记录。
- 当前不收集账户姓名、邮箱、密码或付款资料；生产 Web/代理日志与备份保留期仍需运营方落地。

## 验证

```bash
npm run typecheck
npm test
npm run build
```

测试覆盖精确国旗 100 分、空白画布基准分、畸形 PNG、Daily 幂等/恢复、过期题、Practice、统计、匿名 cookie、跨源拒绝与数据删除。浏览器端到端已验证 Reveal、刷新恢复、Practice 换题、Privacy 删除和无控制台错误。
