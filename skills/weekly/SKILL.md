---
name: weekly
description: 周报生成。从多数据源（Obsidian worklog、git 提交记录、飞书日历/任务）汇总本周工作，生成周报。当用户要写周报、汇报本周工作时触发。
trigger: /weekly
argument-hint: "[week]  例如: /weekly, /weekly 2026-W28"
---

# /weekly — 周报生成

从 Obsidian worklog、git 提交、飞书日历/任务三路数据源汇总本周工作，生成周报。

## 使用方式

```
/weekly              # 生成本周周报（自动聚合三路数据源）
/weekly 2026-W28     # 生成指定周的周报
/weekly --draft      # 只生成草稿，不写文件
/weekly --lark-only  # 仅基于飞书数据生成
/weekly --git-only   # 仅基于 git 数据生成
```

## 执行流程

### Step 1 — 确定周期范围

计算本周（或指定周）的起止日期：
- 默认：周一到今天（若今天不是周五，则到今天）
- `week` 参数格式：`YYYY-WXX`（ISO 8601 周）

示例：`2026-W28` → `2026-07-06` 至 `2026-07-12`

### Step 2 — 数据源 A：读取 Obsidian worklog

遍历日期范围，读取每天的日志文件：

```
$OBSIDIAN_VAULT/$OBSIDIAN_DAILY/YYYY-MM-DD.md
```

提取各文件中的「今日完成」区块内容。若某天文件不存在，标注「无记录」并继续。

### Step 3 — 数据源 B：git 提交记录

在当前目录（若是 git 仓库）执行：

```bash
git log \
  --since="<周一> 00:00" \
  --until="<今天> 23:59" \
  --oneline \
  --all \
  --author="$(git config user.name)"
```

将 commits 按类型分组（feat/fix/docs/chore 等），作为对 worklog 的**交叉验证和补充**：
- worklog 有记录但 git 无 commit → 可能是会议/规划类工作，正常
- git 有 commit 但 worklog 无记录 → 补充到对应日期的「完成」里
- 两边都有 → 优先使用 worklog 的描述（更完整），git commit 作为附注

若当前目录非 git 仓库，跳过此步骤。

### Step 4 — 数据源 C：飞书日历与任务

依赖本机已安装的 `lark-cli`（调用 lark-calendar 和 lark-task skill）。

**拉取本周日历日程**：

```bash
lark-cli calendar +agenda --start <周一日期> --end <周末日期>
```

过滤出：
- 已参加的会议（RSVP 已接受）
- 持续 30 分钟以上的日程（过滤掉碎片提醒）

**拉取本周已完成任务**：

```bash
lark-cli task +get-my-tasks --completed-after <周一> --completed-before <今天>
```

将飞书数据归类为 `[meeting]`（日历）和 `[task]`（任务），补充到 worklog 未覆盖的部分。

若 `lark-cli` 未安装或未完成 auth，跳过此步骤并提示。

### Step 5 — 三源合并去重

将三路数据合并，规则：
1. 相同日期的同一事项（git commit + worklog 描述相似）→ 合并为一条
2. 会议类（飞书日历）独立列出，不与代码工作合并
3. 保留最完整的描述，删除重复

按类型分组后汇总：

| 分组 | 来源标签 |
|------|----------|
| 开发工作 | `[dev]`, `[debug]`, `[ops]` |
| 协作与评审 | `[review]`, `[meeting]` |
| 文档与规划 | `[doc]`, `[plan]` |
| 任务完成 | `[task]`（来自飞书） |

### Step 6 — 生成周报

输出标准周报格式：

```markdown
---
week: "YYYY-WXX"
date_start: "YYYY-MM-DD"
date_end: "YYYY-MM-DD"
tags: [journal, weekly]
type: weekly-report
---

# YYYY 第XX周 工作周报

## 本周完成

### 开发
- 完成 xxx 功能开发并上线（周二～周四）
- 修复 yyy 线上问题，定位根因为 zz

### 协作
- 参与 Q3 需求评审会议（周二，60 分钟，输出会议纪要）
- 评审 3 个 PR（涉及积分、订单模块）

### 文档
- 完成积分体系技术方案文档，通过评审

## 下周计划

- [ ] 完成积分消费接口联调
- [ ] 输出 xxx 排查总结文档

## 阻塞 / 风险

- ⚠️ xxx 依赖 yyy 团队接口，预计下周初才能提供

## 本周数据

| 指标 | 数量 | 来源 |
|------|------|------|
| git commits | N | git log |
| 参加会议 | N 场 | 飞书日历 |
| 完成任务 | N 条 | 飞书任务 |
```

### Step 7 — 写入文件

询问是否写入：`$OBSIDIAN_VAULT/$OBSIDIAN_WEEKLY/YYYY-WXX.md`

若目录不存在，自动创建。

### Step 8 — 飞书推送（可选）

若用户要求，格式化为纯文本，可直接复制到飞书群或邮件：

```
本周完成：
• 完成积分接口开发并上线
• 修复xxx线上问题
• 参与需求评审会议 x 场
...
```

## 输出质量原则

- 条目要具体，不写「完成开发工作」这样的空话
- 相同项目的多日记录合并，避免列表过长
- 下周计划要可度量（「完成xxx联调」而非「推进开发」）
- git commit message 和飞书任务标题通常较简短，需适当展开解释
