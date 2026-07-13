---
name: worklog
description: 每日工作记录与归档。当用户要记录今日工作、汇报进展时触发。自动从 git 提交记录和飞书日历/任务拉取数据，再用手动补充兜底，归档到 Obsidian Daily Notes。无需任何额外参数。
trigger: /worklog
argument-hint: "[内容描述]  例如: /worklog 今天还完成了需求评审"
---

# /worklog — 每日工作记录

调用时自动执行三路数据采集（git + 飞书 + 手动补充），无需手动指定来源。

## 使用方式

```
/worklog                   # 自动采集并记录今日工作（最常用）
/worklog <补充内容>         # 快速追加一条手动记录
/worklog --read            # 只读取今日已有日志，不新增
/worklog --yesterday       # 查看/补充昨日日志
/worklog --source=<tool>    # 标记当前会话由指定工具触发（如 cursor、windsurf 等）
```

## 执行流程

### Step 1 — 确定目标文件

计算今日日期，目标文件路径：

```
$OBSIDIAN_VAULT/$OBSIDIAN_DAILY/YYYY-MM-DD.md
```

`$OBSIDIAN_DAILY` 未设置时默认 `Journal/Daily`。

- 文件已存在 → 追加到对应区块
- 文件不存在 → 用 `references/worklog-template.md` 新建

### Step 2 — 自动采集（并行执行三路）

三路数据**无需用户指定，自动全部尝试**，任何一路失败都静默跳过，不影响整体流程。

---

**路 A：git 提交记录**

在当前工作目录（若是 git 仓库）执行：

```bash
# 今日已提交
git log --since="today 00:00" --oneline --all \
  --author="$(git config user.name)" 2>/dev/null

# 进行中（未提交变更）
git diff --stat HEAD 2>/dev/null
git status --short 2>/dev/null
```

根据 commit message 前缀和变更内容推断工作类型：

| commit 信号 | 类型 | 自动补充问题 |
|-------------|------|------------|
| `fix:` / `bugfix` / 修复 | `[debug]` | 根因是什么？如何验证？ |
| `feat:` / `add` / 实现 | `[dev]` | 是否联调完成？还差什么？ |
| `docs:` / README | `[doc]` | 是否已评审？ |
| `chore:` / `ci:` / deploy | `[ops]` | 是否影响线上？ |
| 有文件变更但 0 commits | `[dev]` 进行中 | 放入「进行中」区块 |

若当前目录非 git 仓库，静默跳过此路。

---

**路 B：飞书日历与任务**

依赖本机 `lark-cli`（官方工具，[larksuite/cli](https://github.com/larksuite/cli)）。

```bash
# 今日日程
lark-cli calendar +agenda --date $(date +%Y-%m-%d)

# 今日已完成任务
lark-cli task +get-my-tasks \
  --completed-after "$(date +%Y-%m-%d) 00:00" \
  --completed-before "$(date +%Y-%m-%d) 23:59"

# 截止今日的未完成任务
lark-cli task +get-my-tasks \
  --due-before "$(date +%Y-%m-%d) 23:59" \
  --not-completed
```

处理规则：
- 日程 RSVP 已接受 且时长 ≥ 15 分钟 → 归类 `[meeting]`
- 全天日程（假期/纪念日等）→ 归类 `[note]`，不计入完成工作
- 已完成任务 → 「今日完成」区块
- 未完成但到期 → 「进行中」或「阻塞」区块

若 `lark-cli` 未安装、未登录、或 API 报错，静默跳过此路，流程继续。

若登录后调用仍报权限不足，重新执行 `lark-cli auth login` 并确认已授权日历和任务读取权限（所需 scope：`calendar:calendar:readonly`、`task:task:readonly`）。

---

**路 C：手动补充**

在展示自动采集结果后询问：

> 「以上是自动采集的内容，还有需要补充的吗？（直接回车跳过）」

若用户调用时已附带描述（如 `/worklog 今天还完成了需求评审`），直接追加，不重复询问。

### Step 3 — 自动分类

根据内容推断类型标签：

| 关键词 | 标签 |
|--------|------|
| 开发、代码、实现、联调 | `[dev]` |
| 评审、review、CR | `[review]` |
| 会议、讨论、沟通 | `[meeting]` |
| 文档、方案、设计 | `[doc]` |
| 排查、修复、bug | `[debug]` |
| 部署、上线、发布 | `[ops]` |
| 规划、拆解、调研 | `[plan]` |

### Step 4 — 来源标记

在日志末尾自动记录：

```
_来源: git(N条) + lark日历(N条) + lark任务(N条) + 手动(N条)_
```

使用 `--source=<tool>` 时追加：

```
_来源: <tool>_
```

### Step 5 — 写入文件

追加到已有文件的对应区块，保留已有内容。

### Step 6 — 输出确认

```
已记录 → Journal/Daily/YYYY-MM-DD.md
数据来源: git(3) · 飞书日历(2) · 飞书任务(1) · 手动(0)

今日完成 (4 条)
  [dev]     feat: 积分扣减接口 + 单测 (git)
  [review]  评审 PR #123 (手动)
  [meeting] Q3 需求评审 10:00-11:00 (飞书日历)
  [ops]     积分服务发布上线 (git)

进行中 (1 条)
  [doc]     技术方案文档，未提交变更 (git diff)
```
