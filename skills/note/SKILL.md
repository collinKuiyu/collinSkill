---
name: note
description: Obsidian 笔记创建与整理。当用户要写笔记、记录想法、归纳知识点、整理学习内容时触发。支持按 PARA 方法决定存放位置，自动生成 frontmatter 和双向链接建议。
trigger: /note
argument-hint: "[topic]  例如: /note 分布式锁原理, /note 周会记录"
---

# /note — Obsidian 笔记创建

根据用户输入，创建一篇格式规范、结构清晰的 Obsidian 笔记。

## 使用方式

```
/note [主题或内容描述]
/note                    # 不带参数时，询问笔记主题
```

## 执行流程

### Step 1 — 获取主题

若用户未提供主题，询问：「这篇笔记想记录什么？」

从用户输入中提取：
- **主题**（用于文件名）
- **类型**（见下方 PARA 分类）
- **关键词**（用于 tags）

### Step 2 — PARA 分类决策

根据主题判断存放位置，参考 `references/para-guide.md`：

| 类型 | 目录 | 判断依据 |
|------|------|----------|
| Projects | `Projects/` | 有明确截止日期的活跃任务 |
| Areas | `Areas/` | 持续维护的责任领域（技术栈、健康等） |
| Resources | `Resources/` | 未来可能有用的参考资料、知识沉淀 |
| Archive | `Archive/` | 已完成或暂停的内容 |
| Daily | `Journal/Daily/YYYY-MM-DD.md` | 日记/当日记录 |

当分类不确定时，输出分析并让用户确认。

### Step 3 — 生成 frontmatter

参考 `references/frontmatter-template.md` 生成，必填字段：

```yaml
---
title: "<笔记标题>"
date: "<YYYY-MM-DD>"
tags: [<关键词列表>]
type: <note|project|area|resource|journal>
status: <draft|active|done>
---
```

### Step 4 — 生成正文结构

根据笔记类型选择骨架：

**知识型笔记（Resources/Areas）**
```markdown
## 核心概念

## 关键要点

## 示例 / 案例

## 延伸阅读

## 关联笔记
[[相关笔记1]] · [[相关笔记2]]
```

**项目型笔记（Projects）**
```markdown
## 目标

## 背景 / 动机

## 任务清单
- [ ] 
- [ ] 

## 进展记录

## 相关资源
```

**日记型笔记（Journal/Daily）**
```markdown
## 今日完成

## 进行中

## 明日计划

## 想法 / 随记
```

### Step 5 — 双向链接建议

根据主题，建议 2-4 个可能的 `[[wikilink]]`，格式：

```
建议添加以下关联：
- [[<相关主题1>]] — 原因说明
- [[<相关主题2>]] — 原因说明
```

### Step 6 — 输出

1. 输出完整的 Markdown 笔记内容（包含 frontmatter）
2. 给出建议的文件保存路径：`$OBSIDIAN_VAULT/<分类>/<文件名>.md`
3. 询问是否直接写入文件（需要 `$OBSIDIAN_VAULT` 环境变量已配置）

## 文件写入

若用户确认写入，使用 Write 工具将笔记写到：

```bash
$OBSIDIAN_VAULT/<PARA分类>/<YYYY-MM-DD>-<slug>.md
```

文件名规则：日期前缀 + kebab-case 主题，例如 `2026-07-12-distributed-lock.md`。
