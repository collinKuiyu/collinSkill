# Obsidian Frontmatter 模板

## 通用笔记

```yaml
---
title: "笔记标题"
date: "YYYY-MM-DD"
tags: [tag1, tag2]
type: note
status: draft        # draft | active | done | archived
source: ""           # 来源 URL 或书名（可选）
---
```

## 项目笔记

```yaml
---
title: "项目名称"
date: "YYYY-MM-DD"
due: "YYYY-MM-DD"    # 截止日期
tags: [project, <领域>]
type: project
status: active       # active | paused | done
priority: medium     # high | medium | low
---
```

## 技术文档

```yaml
---
title: "技术主题"
date: "YYYY-MM-DD"
tags: [tech, <技术栈>]
type: tech-note
status: active
language: ""         # 编程语言（可选）
---
```

## 日记 / 工作日志

```yaml
---
date: "YYYY-MM-DD"
tags: [journal, daily]
type: journal
mood: ""             # 可选
---
```

## 周报

```yaml
---
week: "YYYY-WXX"     # 例如 2026-W28
date_start: "YYYY-MM-DD"
date_end: "YYYY-MM-DD"
tags: [journal, weekly]
type: weekly-report
---
```

## 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `title` | string | 笔记标题，用于 Obsidian 搜索 |
| `date` | YYYY-MM-DD | 创建日期 |
| `tags` | array | 标签，用于分类和过滤 |
| `type` | string | 笔记类型，方便 Dataview 查询 |
| `status` | string | 当前状态 |
| `source` | string | 来源（可选） |
