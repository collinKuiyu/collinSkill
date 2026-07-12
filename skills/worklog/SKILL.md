---
name: worklog
description: 每日工作记录与归档。当用户要记录今日工作、汇报进展、整理当天任务时触发。自动结构化输入，归档到 Obsidian Daily Notes，并支持 Hermes 来源标记。
trigger: /worklog
argument-hint: "[内容描述]  例如: /worklog 今天完成了积分接口开发，评审了 2 个 PR"
---

# /worklog — 每日工作记录

将今天做的事情结构化，写入 Obsidian Daily Notes。

## 使用方式

```
/worklog                     # 交互式填写今日工作
/worklog <简单描述>           # 快速追加一条记录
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

### Step 2 — 收集工作内容

**若用户提供了描述**：直接分类到对应区块（完成/进行中/阻塞/计划）。

**若无参数**：依次询问：
1. 今天完成了什么？（可多条，用换行分隔）
2. 还有哪些进行中？
3. 有什么阻塞？（没有则跳过）
4. 明天计划做什么？
5. 有什么随记或想法？（可选）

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

### Step 4 — Hermes 来源标记

若使用 `--source=hermes` 或当前会话是代码开发后调用：

在记录末尾添加：
```
_来源: hermes_
```

同时在「今日完成」中注入当前会话的主要工作摘要（若可获取上下文）。

### Step 5 — 写入文件

将结构化内容写入对应日期的文件。

若文件已存在，**追加到对应区块**，不覆盖已有内容：
- 在「今日完成」区块末尾追加
- 保留已有格式

### Step 6 — 输出确认

```
已记录到 Journal/Daily/YYYY-MM-DD.md

今日完成 (3 条):
  [dev] 完成积分扣减接口 + 单测
  [review] 评审 PR #123
  [meeting] Q3 需求评审会议

进行中 (1 条):
  [doc] 技术方案文档（预计明天完成）
```

## 周统计

执行 `/worklog --week` 可查看本周每日记录摘要，为 `/weekly` 周报生成准备数据。
