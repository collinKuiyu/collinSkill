---
name: req-done
description: 需求收尾归档。需求代码合并上线后，验证合并状态、收集本次数据、生成 retro 文档写入 Obsidian、清理 worktree、追加 worklog。当用户说「需求上线了」「收尾归档」「req-done」时触发。
trigger: /req-done
argument-hint: "<req-id>  例如: /req-done user-avatar-upload, /req-done feat/order-refactor"
---

# /req-done — 需求收尾归档

需求合并上线后的标准收尾流程：验证合并 → 收集数据 → 生成 retro → 写入 Obsidian → 清理 worktree → 记录 worklog。

## 使用方式

```
/req-done <req-id>               # 标准收尾（最常用）
/req-done <req-id> --dry-run     # 预览 retro 内容，不写入任何文件
/req-done <req-id> --skip-clean  # 跳过 worktree 清理（worktree 已手动清理时用）
/req-done <req-id> --skip-verify # 跳过合并验证（确认已合并时加速执行）
```

`req-id` 支持以下格式：
- 裸标识：`user-avatar-upload`（自动补全 `feat/` 或 `fix/` 前缀后查找）
- 完整分支名：`feat/user-avatar-upload`、`fix/login-crash`

## 前置条件

- 当前目录在 git 仓库中
- 代码已合并到主分支（默认 `main`）
- 若需写入 Obsidian，`$OBSIDIAN_VAULT` 环境变量已配置

## 执行流程

### Step 1 — 确认 git 仓库和主分支

```bash
GIT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
MAIN=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@')
# 若失败，依次尝试 main / master
```

### Step 2 — 验证合并状态

**目标**：确认 `feat/<req-id>` 已合并到主分支，避免误操作清理未合并的分支。

```bash
git fetch origin --quiet 2>/dev/null || true

# 方式 1：检查分支是否在已合并列表中
git branch -r --merged "origin/$MAIN" 2>/dev/null | grep "<req-id>"

# 方式 2：检查本地分支
git branch --merged "$MAIN" 2>/dev/null | grep "<req-id>"
```

若 `--skip-verify` 未指定且未找到合并证据：

```
分支 feat/<req-id> 未检测到已合并到 main。

可能原因：
  - 代码尚未合并（请先合并再运行 /req-done）
  - 分支已被远端删除但合并记录仍在（可加 --skip-verify 跳过验证）
  - req-id 不正确（请确认分支名）

是否强制继续？（输入 yes 继续，回车取消）：
```

记录合并时间 `merged_at`（从 merge commit 时间戳提取）：

```bash
git log "$MAIN" --merges --oneline | grep "<req-id>" | head -1
git show <merge-hash> --format="%ci" -s
```

### Step 3 — 收集需求数据

并行收集以下数据：

**A. git 统计**

```bash
# 找到本分支与 main 的分叉点
MERGE_BASE=$(git merge-base "$MAIN" "feat/<req-id>" 2>/dev/null)

# 统计本分支的所有 commits
git log "$MERGE_BASE..feat/<req-id>" --oneline 2>/dev/null \
  || git log "$MERGE_BASE..origin/feat/<req-id>" --oneline 2>/dev/null

# 统计文件变更
git diff "$MERGE_BASE" "feat/<req-id>" --stat 2>/dev/null \
  || git diff "$MERGE_BASE" "origin/feat/<req-id>" --stat 2>/dev/null
```

收集：
- commit 数量
- 变更文件数（新增/修改/删除各多少）
- 净增行数（insertions / deletions）

**B. 开发周期**

按优先级推算开始日期：

1. 读取 `$OBSIDIAN_VAULT/Projects/**/<req-id>/prd-analysis.md` 的 frontmatter `date` 字段
2. 读取本分支最早 commit 的时间：
   ```bash
   git log "feat/<req-id>" --reverse --format="%ci" | head -1 2>/dev/null
   ```
3. 以上均无时，询问用户：「这个需求大约从什么时候开始开发？（格式 YYYY-MM-DD，回车跳过）」

耗时 = 合并日期 − 开始日期（工作日，排除周末）。

**C. 已有文档引用**

检查 Obsidian 中是否已有相关文档：

```bash
ls "$OBSIDIAN_VAULT/Projects/"*"/<req-id>/" 2>/dev/null
```

找到时列出文件名，供 retro 中的关联文档节使用。

**D. 确定领域**

按优先级确定 Obsidian 归档领域：

1. 若 `$OBSIDIAN_VAULT/Projects/` 下已有 `<req-id>` 目录，取其父目录名
2. 若无，询问用户：
   ```
   请输入领域名（用于归档路径，例如：用户中心、订单系统）：
   ```

### Step 4 — 生成 retro 文档

基于收集的数据生成结构化 retro，自动生成的推断内容用 `> [自动生成，请确认]` 标注。

```markdown
---
title: "Retro — <req-id>"
date: "<YYYY-MM-DD>"
tags: [retro, <领域>]
type: retro
req-id: <req-id>
---

# Retro — <req-id>

## 基本信息

| 字段 | 内容 |
|------|------|
| 需求标识 | <req-id> |
| 需求名称 | <从 prd-analysis.md 或 commit message 提取> |
| 合并日期 | YYYY-MM-DD |
| 开始日期 | YYYY-MM-DD |
| 实际耗时 | N 工作日 |

---

## 数据摘要

| 指标 | 数值 |
|------|------|
| Commits | N 个 |
| 变更文件 | N 个（新增 N / 修改 N / 删除 N）|
| 净增代码行 | +N / -N |
| 开发周期 | N 工作日 |

---

## 需求背景

> [自动生成，请确认]
> <从 prd-analysis.md 中的「核心需求摘要」提取前 3 条，或基于 commit message 归纳，2-4 句>

---

## 技术决策记录

> 记录本次需求中做出的关键技术决策及理由。

> [自动生成，请确认]
> <从 tech-doc 的「方案设计」节提取，或从 refactor/chore commit 推断>

1. **决策**：
   **理由**：
   **结果**：

---

## 踩坑记录

> 开发过程中遇到的问题、非预期情况、花时间较多的点。
> （以下来自 fix:/revert: commit 自动识别，请补充细节）

> [自动生成，请确认]
- **坑 1**：（现象 → 原因 → 解法）
- _待补充_

---

## 下次可改进的点

- [ ] _待补充_
- [ ] _待补充_

---

## 关联文档

<从已找到的文件列表生成，格式为 [[wikilink]]>
- PRD 分析：[[<req-id>/prd-analysis]]
- 技术方案：[[<req-id>/tech-doc-<feature>]]  （若存在）
- 分支：`feat/<req-id>`
- 合并时间：<merged_at>
```

### Step 5 — 写入 Obsidian

目标路径：

```
$OBSIDIAN_VAULT/Projects/<领域>/<req-id>/retro.md
```

若 `$OBSIDIAN_VAULT` 未设置，输出内容到终端，并提示：
「OBSIDIAN_VAULT 未配置，以上内容未写入文件。可将其手动保存，或配置环境变量后重新运行。」

若文件已存在，询问：「retro.md 已存在，是否覆盖？（是/否）」

若目录不存在，自动创建：

```bash
mkdir -p "$OBSIDIAN_VAULT/Projects/<领域>/<req-id>"
```

### Step 6 — 清理 worktree

若 `--skip-clean` 未指定，检查 worktree 是否存在：

```bash
git worktree list | grep "<req-id>"
```

**若 worktree 存在**：

1. 检查未提交变更：
   ```bash
   git -C "$GIT_ROOT/.worktrees/<req-id>" status --short 2>/dev/null
   ```
2. 若有未提交变更 → 警告并等待确认：
   「worktree 中有未提交变更（N 个文件），清理将丢失这些修改。确认删除？（是/否）」
3. 执行清理：
   ```bash
   git worktree remove "$GIT_ROOT/.worktrees/<req-id>" [--force]
   ```
4. 询问是否删除本地分支：
   ```bash
   git branch -d "feat/<req-id>"  # 安全删除（已合并才能成功）
   ```

**若 worktree 不存在**：静默跳过，输出「worktree 不存在，跳过清理」。

### Step 7 — 追加 worklog

向今日 worklog 追加一条记录（复用 worklog skill 的写入逻辑）：

```
[ops] 需求 <req-id> 收尾归档：retro 已写入，worktree 已清理
```

若今日 worklog 文件不存在，自动创建。

## 输出示例

```
需求收尾归档完成 — user-avatar-upload
─────────────────────────────────

  验证合并   合并时间：2026-07-13 15:32（commit abc1234）
  数据收集   8 commits · 23 个文件 · +1240/-88 行 · 6 工作日
  retro      已写入：$OBSIDIAN_VAULT/Projects/用户中心/user-avatar-upload/retro.md
  worktree   已清理：.worktrees/user-avatar-upload/，本地分支已删除
  worklog    已追加到今日日志

注意：retro 中有 3 处 [自动生成，请确认] 内容需要人工补充：
  技术决策记录（第 2 条空着）
  踩坑记录（细节未填写）
  下次可改进的点（2 条待填写）

打开文件完善：
  $OBSIDIAN_VAULT/Projects/用户中心/user-avatar-upload/retro.md
```

## 失败处理规则

- 未合并且用户不强制继续 → 终止，不执行后续操作
- Obsidian 写入失败（权限/路径问题）→ 输出内容到终端，提示手动保存
- worktree 清理失败（有未提交变更且用户拒绝）→ 跳过清理，记录到输出中
- worklog 追加失败 → 跳过，不影响主流程

## 注意事项

- worktree 清理是不可逆操作，有未提交内容时始终询问确认
- retro 文档中的 `[自动生成，请确认]` 内容仅作参考，需人工审阅
- `--dry-run` 模式会输出完整 retro 预览，但不写入任何文件，适合提前检查格式
