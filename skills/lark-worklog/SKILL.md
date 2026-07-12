---
name: lark-worklog
description: 从飞书（Lark）拉取今日或本周的日历日程和任务，生成结构化工作摘要。作为 /worklog 和 /weekly 的飞书数据层，也可独立使用。当用户说「从飞书拉一下今天的工作」「飞书上今天有什么安排」时触发。
trigger: /lark-worklog
argument-hint: "[today|week|YYYY-MM-DD]  例如: /lark-worklog, /lark-worklog week"
---

# /lark-worklog — 飞书工作数据拉取

从飞书日历和飞书任务拉取工作数据，输出结构化摘要，供 `/worklog` 和 `/weekly` 消费，也可独立使用。

## 前置要求

本 skill 依赖 `lark-cli`（larksuite 官方 CLI 工具）。

**检查安装**：
```bash
lark-cli --version
```

若未安装，参考官方仓库：[larksuite/cli](https://github.com/larksuite/cli)

**检查登录状态**：
```bash
lark-cli auth status
```

若未登录，先执行：
```bash
lark-cli auth login
```

> 完整的 lark-cli 认证和权限规则请参考本机 `lark-shared` skill（路径：`~/.claude/skills/lark-shared/SKILL.md` 或 `~/.codex/skills/lark-shared/SKILL.md`）。

## 使用方式

```
/lark-worklog             # 拉取今日数据（默认）
/lark-worklog week        # 拉取本周数据
/lark-worklog 2026-07-12  # 拉取指定日期数据
/lark-worklog --tasks-only    # 仅拉取任务
/lark-worklog --calendar-only # 仅拉取日历
```

## 执行流程

### Step 1 — 确定时间范围

| 参数 | 时间范围 |
|------|----------|
| 无参数 / `today` | 今日 00:00 – 23:59 |
| `week` | 本周周一 – 今天 |
| `YYYY-MM-DD` | 指定日期当天 |

### Step 2 — 拉取飞书日历日程

```bash
lark-cli calendar +agenda --date <目标日期>
# 或周模式：
lark-cli calendar +agenda --start <周一> --end <今天>
```

过滤规则：
- 只保留 RSVP 状态为「已接受」的日程
- 过滤掉持续时间 < 15 分钟的碎片提醒（如生日提醒）
- 全天日程单独列出，标注 `[全天]`

输出格式：

```
📅 日历日程 (N 条)
  10:00-11:00  Q3 需求评审会议  [会议]
  14:00-14:30  1on1 与 TL     [会议]
  全天          端午节假期       [全天]
```

### Step 3 — 拉取飞书任务

**今日已完成的任务**：
```bash
lark-cli task +get-my-tasks --completed-after <今日00:00> --completed-before <今日23:59>
```

**截止今日的未完成任务**：
```bash
lark-cli task +get-my-tasks --due-before <今日23:59> --not-completed
```

输出格式：

```
✅ 今日完成任务 (N 条)
  [task] 完成积分接口开发 (完成于 16:30)
  [task] 更新技术方案文档

⏳ 未完成 / 待处理 (N 条)
  [task] 联调支付回调接口 (截止今日)
  [task] CR 评审 PR #456
```

### Step 4 — 输出汇总

将日历和任务合并，按时间顺序排列：

```
=== 飞书工作摘要 — YYYY-MM-DD ===

📅 日程
  10:00-11:00  Q3 需求评审会议
  14:00-14:30  1on1

✅ 完成任务
  [task] 完成积分接口开发
  [task] 更新技术方案文档

⏳ 进行中 / 待处理
  [task] 联调支付回调接口

工作时长估算: 约 X 小时（基于日历日程）
```

### Step 5 — 提供给上游 skill

输出结构化 Markdown，供 `/worklog` 和 `/weekly` 直接引用：

```markdown
<!-- lark-worklog-data: YYYY-MM-DD -->
- [meeting] Q3 需求评审会议 10:00-11:00
- [meeting] 1on1 14:00-14:30
- [task] 完成积分接口开发
- [task] 更新技术方案文档
<!-- lark-worklog-end -->
```

## 注意事项

- 飞书 API 有频率限制，不要短时间内多次调用
- 任务的人员字段（assignee）会调用通讯录解析为真实姓名
- 时间格式统一为本地时区，不使用 UTC
- 若调用返回权限不足，按 `lark-shared` 的指引添加对应 scope
