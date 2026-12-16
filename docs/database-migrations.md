# 数据库迁移台账

本页是 `migrations/*.sql` 的顺序、校验和、应用与回滚演练的唯一所有者。区域部署预检只检查迁移关系是否存在；本页负责“哪个文件以什么内容应用过”。

## 文件契约

- 文件名必须为 `NNN-kebab-case.sql`，从 `001` 连续编号，不得跳号或重复。
- 每个文件必须以 `BEGIN;` 开头、以 `COMMIT;` 结尾；台账在执行时再包一层事务，把迁移正文和台账行一起提交。
- 已应用文件不得修改。需要变更时新增更高版本迁移；修改旧文件会被校验和比较拒绝。
- 迁移不得包含 `DROP DATABASE` 或 `DROP SCHEMA`；删除数据或结构必须走单独审查的后续迁移。
- `schema_migration` 保存 `version`、`name`、`checksum` 和 `applied_at`，是数据库侧的事实来源。

## 命令

```bash
pnpm migrations:check
pnpm migrations:apply -- --dry-run
```

- `migrations:check` 不连接数据库，校验 7 个现有文件并写入 `.next/migration-ledger-report.json`。`verify:delivery` 与 PR CI `quality`（`verify:ci`）会运行该命令。
- `migrations:apply -- --dry-run` 在配置 `DATABASE_URL` 时读取 `schema_migration` 并列出待应用版本；未配置时只列出全部文件，不执行写操作。
- `pnpm migrations:apply -- --apply` 创建/读取台账，使用 PostgreSQL advisory lock 串行执行待应用迁移；失败迁移整体回滚，不写台账。
- `NODE_ENV=production` 下执行 apply 必须额外加 `--allow-production`。
- 已存在的数据库如果表结构已具备但尚无台账，可在核对文件校验和后使用 `--apply --baseline-through <n>` 记录 1..n 为已应用，不执行 SQL；该操作不可代替真实建表验证。

## 回滚与演练

迁移为 forward-only：应用后只允许新增修复迁移。回滚演练使用应用前备份或快照恢复隔离数据库，不修改已应用文件：

1. 记录目标版本、校验和、备份或快照编号。
2. 在隔离库执行 `--apply`，确认受保护 readiness 返回 200。
3. 从备份恢复隔离库，重跑 readiness 与代表查询，确认版本和台账一致。
4. 把结果、执行人、日期和脱敏证据追加到本页；同一记录填入 [Staging 安全演练证据](staging-security-evidence.md) 并运行 `pnpm security:verify-drill`，失败或证据不完整时保持候选 No-Go。

## 当前状态

| 项目            | 状态                                 |
| --------------- | ------------------------------------ |
| 文件校验        | 7 个迁移通过 `pnpm migrations:check` |
| 本地 dry-run    | 列出 1–7；未连接数据库               |
| 本地 apply      | 未执行（当前环境无数据库）           |
| 真实 staging    | 未执行（需要区域数据库与备份权限）   |
| 回滚演练        | 未执行（需要隔离库或快照恢复权限）   |
| 演练证据门禁    | 本地 `security:verify-drill` 已实现  |
| 生产 apply 权限 | 需要独立区域密钥与人工审批           |

本地校验和 dry-run 只证明文件契约，不证明真实数据库已应用、可恢复或可回滚。
