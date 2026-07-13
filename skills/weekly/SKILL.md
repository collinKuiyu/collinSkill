---
name: weekly
description: 周报生成。自动从 Obsidian worklog、git 提交记录、飞书日历/任务三路数据源汇总本周工作，生成周报。当用户要写周报、汇报本周工作时触发。无需手动指定数据来源。
trigger: /weekly
argument-hint: "[week]  例如: /weekly, /weekly 2026-W28"
---

# /weekly — 周报生成

自动执行三路数据采集（Obsidian worklog + git log + 飞书），汇总生成周报，无需手动指定来源。

## 使用方式

```
/weekly              # 生成本周周报（自动三路采集）
/weekly 2026-W28     # 生成指定周周报
/weekly --draft      # 只输出草稿，不写文件
```

## 执行流程

### Step 1 — 确定周期范围

计算本周（或指定周）的起止日期：
- 默认：本周周一 → 今天
- `YYYY-WXX` 格式：`2026-W28` → `2026-07-06` 至 `2026-07-12`

### Step 2 — 三路并行采集（自动，无需用户操作）

三路数据**全部自动执行**，任何一路失败静默跳过，不阻断流程。

---

**路 A：Obsidian worklog**

遍历日期范围，读取每天的日志文件：

```
$OBSIDIAN_VAULT/$OBSIDIAN_DAILY/YYYY-MM-DD.md
```

提取「今日完成」和「进行中」区块。某天文件缺失则标注「无记录」，继续遍历。

---

**路 B：git 提交记录**

在当前工作目录（若是 git 仓库）执行：

```bash
git log \
  --since="<周一> 00:00" \
  --until="<今天> 23:59" \
  --oneline --all \
  --author="$(git config user.name)"
```

将 commits 按类型归组（feat/fix/docs/chore），与 worklog 内容**交叉对比**：

| 情况 | 处理方式 |
|------|----------|
| git 有 commit，worklog 无记录 | 自动补充到对应日期的「完成」 |
| worklog 有记录，git 无 commit | 保留原样（可能是会议/规划工作） |
| 两边都有 | 用 worklog 描述（更详细），附注 commit SHA |

若当前目录非 git 仓库，静默跳过。

---

**路 C：飞书日历与任务**

```bash
# 本周日程（已接受，时长 ≥ 15 分钟）
lark-cli calendar +agenda \
  --start <周一日期> --end <今天日期>

# 本周已完成任务
lark-cli task +get-my-tasks \
  --completed-after "<周一> 00:00" \
  --completed-before "<今天> 23:59"
```

飞书数据用于补充 worklog 未覆盖的会议和任务，归类为 `[meeting]` / `[task]`。

若 `lark-cli` 未安装或未登录，静默跳过。

### Step 3 — 三源合并去重

合并规则：
1. 同一日期同一事项（描述相似度高）→ 去重，保留最详细的版本
2. 会议类（飞书日历）单独分组，不与代码工作合并
3. 按类型标签分组汇总

| 分组 | 来源标签 |
|------|----------|
| 开发工作 | `[dev]` `[debug]` `[ops]` |
| 协作与评审 | `[review]` `[meeting]` |
| 文档与规划 | `[doc]` `[plan]` |
| 飞书任务 | `[task]` |

### Step 4 — 生成周报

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
- 修复 yyy 线上问题，定位根因为缓存穿透

### 协作
- Q3 需求评审会议（周二 10:00，60 分钟）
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
| worklog 覆盖天数 | N/5 天 | Obsidian |
```

### Step 5 — 写入文件

询问是否写入：`$OBSIDIAN_VAULT/$OBSIDIAN_WEEKLY/YYYY-WXX.md`

目录不存在时自动创建。

### Step 6 — 飞书推送（可选）

若用户要求，输出纯文本版本，方便复制到飞书群或邮件。

## 输出质量原则

- 条目要具体，不写「完成开发工作」等空话
- 相同项目的多日记录合并为一条
- 下周计划要可度量
- commit message 和飞书任务标题通常简短，需适当展开说明
