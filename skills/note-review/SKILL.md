---
name: note-review
description: 周期性 Obsidian 笔记整理。扫描 Inbox 中未归档的笔记，推荐 PARA 归档位置，找出孤立笔记并建议链接。当用户要整理笔记、清理 Inbox 或做知识库维护时触发。
trigger: /note-review
---

# /note-review — 笔记整理与归档

扫描 Obsidian vault 的 Inbox，逐一分析未归档笔记，给出整理建议。

## 使用方式

```
/note-review           # 扫描 Inbox 目录
/note-review --all     # 扫描全部笔记（含已归档，用于找孤立节点）
```

## 执行流程

### Step 1 — 定位 vault

读取环境变量 `$OBSIDIAN_VAULT`，若未设置则询问 vault 路径。

目标扫描目录：
- `$OBSIDIAN_VAULT/Inbox/` — 主要扫描目标
- `$OBSIDIAN_VAULT/` 根目录下的散落 `.md` 文件

### Step 2 — 扫描未归档笔记

列出所有 `.md` 文件，筛选出满足以下任一条件的笔记：
- 位于 `Inbox/` 目录
- frontmatter 中 `status: draft` 或无 `status` 字段
- 创建时间超过 7 天但仍在根目录

输出扫描摘要：
```
发现 X 篇待整理笔记
```

### Step 3 — 逐篇分析

对每篇笔记，提取：
1. **标题** / 文件名
2. **内容摘要**（前 200 字）
3. **已有 tags**

然后给出：

| 笔记 | 建议分类 | 建议目录 | 理由 |
|------|----------|----------|------|
| xxx.md | Resources | `Resources/技术/` | 是参考资料，无截止日期 |
| yyy.md | Projects | `Projects/重构计划/` | 含任务清单和目标 |

### Step 4 — 孤立笔记检测

在 `--all` 模式下，找出：
- 没有任何 `[[wikilink]]` 指向它的笔记（孤立节点）
- 没有对外链接的笔记（孤立源）

对每篇孤立笔记，建议可以链接的相关笔记（基于标题 + tag 相似度判断）。

### Step 5 — 输出整理方案

生成一份整理清单：

```markdown
## 笔记整理清单 — YYYY-MM-DD

### 待归档（X 篇）
- [ ] `Inbox/foo.md` → `Resources/技术/foo.md`
- [ ] `Inbox/bar.md` → `Projects/Q3计划/bar.md`

### 建议补充链接
- `foo.md` 建议添加 [[分布式系统]] [[CAP定理]]
- `bar.md` 建议添加 [[Q3目标]]

### 可归档至 Archive（已完成/过期）
- [ ] `Projects/旧项目/` → `Archive/Projects/旧项目/`
```

### Step 6 — 执行确认

逐项询问用户是否执行，或一次性批量确认。
执行时使用 Bash 的 `mv` 命令移动文件。

## 注意事项

- 移动文件前检查目标目录是否存在，不存在则先创建
- 移动后不修改笔记内部的 `[[wikilink]]`（Obsidian 自带文件移动重命名功能）
- 所有操作前输出「将要执行」的命令，让用户可以预览
