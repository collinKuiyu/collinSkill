---
name: worklog
description: 每日工作记录与归档。当用户要记录今日工作、汇报进展、整理当天任务时触发。支持从 git 提交、飞书日历/任务自动提取，也支持手动输入，归档到 Obsidian Daily Notes。
trigger: /worklog
argument-hint: "[内容描述]  例如: /worklog 今天完成了积分接口开发，评审了 2 个 PR"
---

# /worklog — 每日工作记录

将今天做的事情结构化，写入 Obsidian Daily Notes。支持三种数据来源：git 历史、飞书日历/任务、手动输入。

## 使用方式

```
/worklog                     # 交互式填写（自动尝试拉取 git + 飞书数据）
/worklog <简单描述>           # 快速追加一条记录
/worklog --from-git          # 仅从 git 提交记录提取今日工作
/worklog --from-lark         # 仅从飞书日历 + 任务提取今日工作
/worklog --source=hermes     # 标记来源为 Hermes（代码开发会话后）
/worklog --read              # 读取今日已有的工作日志
/worklog --yesterday         # 查看/补充昨日日志
```

## 执行流程

### Step 1 — 确定目标文件

计算今日日期，确定目标文件路径：

```bash
$OBSIDIAN_VAULT/$OBSIDIAN_DAILY/$(date +%Y-%m-%d).md
```

若 `$OBSIDIAN_DAILY` 未设置，默认 `Journal/Daily`。

检查文件是否已存在：
- 存在 → 追加到已有文件的对应区块
- 不存在 → 使用 `references/worklog-template.md` 创建新文件

### Step 2A — 从 Git 提取工作内容（`--from-git` 或默认模式）

**关键原则（来自 daily-log-skill）**：Git commits 只反映 10–30% 的实际工作，uncommitted changes 同样重要。

执行以下命令获取今日代码活动：

```bash
# 今日提交记录
git log --since="$(date +%Y-%m-%d) 00:00" --until="$(date +%Y-%m-%d) 23:59" \
  --oneline --all --author="$(git config user.name)" 2>/dev/null

# 未提交的变更（进行中的工作）
git diff --stat HEAD 2>/dev/null
git status --short 2>/dev/null

# 今日修改的文件
git diff --name-only "@{$(date +%Y-%m-%d) 00:00}" HEAD 2>/dev/null
```

根据 commits 和变更内容，自动推断工作类型：

| 信号 | 推断类型 |
|------|----------|
| `fix:`, `bugfix`, 修复类关键词 | `[debug]` — 补充问：根因是什么？如何验证修复？ |
| `feat:`, `add`, `implement` | `[dev]` — 补充问：功能是否联调？还差什么？ |
| `docs:`, `README` | `[doc]` — 补充问：文档是否评审？ |
| `test:`, `spec` | `[dev]` — 无需补充问 |
| `chore:`, `ci:`, `deploy` | `[ops]` — 补充问：是否影响线上？ |
| 文件大量变更但 0 commits | 进行中工作 → 放入「进行中」区块 |

若当前目录不是 git 仓库，跳过此步骤。

### Step 2B — 从飞书拉取工作内容（`--from-lark` 或默认模式）

依赖本机已安装的 `lark-cli`。若未安装则跳过并提示。

**拉取今日日历日程**（调用 lark-calendar skill）：

```bash
lark-cli calendar +agenda --date today
```

提取今日已完成/进行中的会议和日程，归类为 `[meeting]`。

**拉取我的飞书任务**（调用 lark-task skill）：

```bash
lark-cli task +get-my-tasks --due today --completed today
```

- 今日已完成的任务 → 「今日完成」
- 截止今日但未完成 → 「进行中」或「阻塞」

**注意**：调用飞书前需确认 `lark-cli` 已完成 `auth login`，否则跳过并提示。

### Step 2C — 手动补充

在自动提取后，询问用户：

> 「以上是从 git 和飞书自动提取的内容，还有哪些工作需要补充？」

**若无参数且 git / 飞书均无数据**：退回到交互式填写：
1. 今天完成了什么？
2. 还有哪些进行中？
3. 有什么阻塞？
4. 明天计划做什么？

### Step 3 — 自动分类

根据描述内容，自动推断类型标签：

| 关键词 | 类型标签 |
|--------|----------|
| 开发、代码、实现、联调 | `[dev]` |
| 评审、review、CR | `[review]` |
| 会议、讨论、沟通 | `[meeting]` |
| 文档、方案、设计 | `[doc]` |
| 排查、修复、bug | `[debug]` |
| 部署、上线、发布 | `[ops]` |
| 规划、拆解、调研 | `[plan]` |

### Step 4 — 来源标记

在记录末尾自动标注数据来源：

```
_来源: git + lark + manual_   # 三路来源
_来源: hermes_                 # --source=hermes 时
_来源: manual_                 # 纯手动输入
```

### Step 5 — 写入文件

将结构化内容写入对应日期的文件。

若文件已存在，**追加到对应区块**，不覆盖已有内容：
- 在「今日完成」区块末尾追加
- 保留已有格式

### Step 6 — 输出确认

```
已记录到 Journal/Daily/YYYY-MM-DD.md
数据来源: git(3条) + lark日历(2条会议) + lark任务(1条) + 手动补充(1条)

今日完成 (4 条):
  [dev] feat: 完成积分扣减接口 + 单测 (git commit)
  [review] 评审 PR #123 (手动)
  [meeting] Q3 需求评审会议 10:00-11:00 (飞书日历)
  [ops] 积分服务发布上线 (git commit)

进行中 (1 条):
  [doc] 技术方案文档（未提交，有改动）
```

## 周统计

执行 `/worklog --week` 可查看本周每日记录摘要，为 `/weekly` 周报生成准备数据。
