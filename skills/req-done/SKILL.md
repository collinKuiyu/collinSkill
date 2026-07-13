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

### Step 2 — 解析分支名并验证合并状态

**Step 2a — 解析实际分支名**

req-id 可能对应 `feat/` / `fix/` / `refactor/` 任一前缀，且分支可能已在合并后被删除。按顺序解析：

```bash
git fetch origin --quiet 2>/dev/null || true

# 在本地和远端所有分支中查找匹配 req-id 的分支（覆盖 feat/fix/refactor）
BRANCH=$(git branch -a --format='%(refname:short)' 2>/dev/null \
  | grep -E "(^|/)(feat|fix|refactor)/<req-id>$" | head -1)

# 若已被删除，BRANCH 为空，后续统计走 merge commit 兜底（Step 3）
```

**Step 2b — 验证合并（三重判断，兼容 squash/rebase）**

`git branch --merged` 无法识别 squash/rebase merge（分支 commit hash 全变）。三种方式依次判断：

```bash
# 方式 1：标准合并（fast-forward / merge commit）
git branch -a --merged "origin/$MAIN" 2>/dev/null | grep -E "(feat|fix|refactor)/<req-id>$"

# 方式 2：squash/rebase —— 分支改动是否已全落到 origin/MAIN
[ -n "$BRANCH" ] && git cherry "origin/$MAIN" "$BRANCH" 2>/dev/null | grep -c '^+'
#   输出 0 → 改动已全部落地（疑似 squash 合并）

# 方式 3：在 origin/MAIN 历史中按 req-id 查 merge commit / squash commit
git log "origin/$MAIN" --oneline 2>/dev/null | grep -i "<req-id>" | head -3
```

任一命中即视为已合并。若 `--skip-verify` 未指定且三种方式都未找到证据：

```
分支 <req-id>（feat/fix/refactor）未检测到已合并到 main。

可能原因：
  - 代码尚未合并（请先合并再运行 /req-done）
  - 分支已被远端删除且用 squash 合并，历史中无 req-id 关键字（可加 --skip-verify 跳过验证）
  - req-id 不正确（请确认分支名）

是否强制继续？（输入 yes 继续，回车取消）：
```

**Step 2c — 记录合并时间 `merged_at`**

```bash
# 优先：merge commit 时间戳
MERGE_HASH=$(git log "origin/$MAIN" --oneline 2>/dev/null | grep -i "<req-id>" | head -1 | awk '{print $1}')
[ -n "$MERGE_HASH" ] && git show "$MERGE_HASH" --format="%ci" -s 2>/dev/null

# 兜底（squash 无 req-id 关键字）：询问用户或留空标注「未能自动检测」
```

### Step 3 — 收集需求数据

并行收集以下数据：

**A. git 统计**

分两种情况——分支仍存在（用 `$BRANCH`），或已删除只剩 merge commit（用 `$MERGE_HASH`）：

```bash
# 情况 1：分支仍存在（Step 2a 解析到 $BRANCH）
if [ -n "$BRANCH" ]; then
  MERGE_BASE=$(git merge-base "origin/$MAIN" "$BRANCH" 2>/dev/null)
  git log "$MERGE_BASE..$BRANCH" --oneline 2>/dev/null                 # commit 列表
  git diff "$MERGE_BASE" "$BRANCH" --stat 2>/dev/null                  # 文件变更

# 情况 2：分支已删除，但找到了 merge commit（$MERGE_HASH）
elif [ -n "$MERGE_HASH" ]; then
  # merge commit 的差异 = 本次合并引入的全部改动
  git show "$MERGE_HASH" --stat --oneline 2>/dev/null
  git log "$MERGE_HASH^1..$MERGE_HASH^2" --oneline 2>/dev/null || true # 若是真 merge

# 情况 3：都没有 → 统计不可用，retro 中标注「git 数据未能自动采集」
fi
```

收集：
- commit 数量
- 变更文件数（新增/修改/删除各多少）
- 净增行数（insertions / deletions）
- 若三种情况都失败 → retro 数据摘要写「未能自动采集」，不阻断后续流程

**B. 开发周期**

按优先级推算开始日期：

1. 读取 `$OBSIDIAN_VAULT/Projects/**/<req-id>/prd-analysis.md` 的 frontmatter `date` 字段
2. 读取本分支最早 commit 的时间（用 Step 2a 解析的 `$BRANCH`，兼容 feat/fix/refactor；分支已删则用 `$MERGE_BASE`）：
   ```bash
   [ -n "$BRANCH" ] && git log "$BRANCH" --reverse --format="%ci" | head -1 2>/dev/null
   # 分支已删除：以分叉点后第一个 commit 时间近似
   [ -z "$BRANCH" ] && [ -n "$MERGE_HASH" ] && git show "$MERGE_HASH^2" --format="%ci" -s 2>/dev/null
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
- 分支：`<BRANCH>`（feat/fix/refactor 之一，取 Step 2a 解析结果）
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
4. 询问是否删除本地分支（用 Step 2a 解析的 `$BRANCH`，兼容 feat/fix/refactor）：
   ```bash
   git branch -d "$BRANCH"   # 安全删除（标准合并才成功）
   # squash/rebase 合并的分支 -d 会失败（git 认为未合并），
   # 已在 Step 2 确认合并的前提下，询问用户是否 -D 强制删除
   ```

> **注意**：清理前确认当前不在待删 worktree 内（否则 `git worktree remove` 失败）。`$GIT_ROOT` 应为主仓库根目录，若当前在 worktree 内，用 `git worktree list --porcelain | head -1` 取主仓库路径。

**若 worktree 不存在**：静默跳过，输出「worktree 不存在，跳过清理」。

### Step 7 — 追加 worklog

向今日 worklog 追加一条记录（复用 worklog skill 的写入逻辑）：

```
[ops] 需求 <req-id> 收尾归档：retro 已写入，worktree 已清理
```

若今日 worklog 文件不存在，自动创建。

### Step 7.5 — 追加流程监控日志（flow-metrics）

> 每个需求收尾时，往一个**单独的日志文件**追加一行结构化 metrics。这个文件是流程效果分析的唯一数据源，`/flow-retro` 读它算指标。req-done 是每个需求的唯一出口，是天然的记录锚点。

**日志路径**（按优先级）：

```bash
# 优先写入 Obsidian（跨工作仓库集中记录）
METRICS="$OBSIDIAN_VAULT/Journal/flow-metrics.jsonl"
# 未配置 Obsidian 时降级到当前仓库
[ -z "$OBSIDIAN_VAULT" ] && METRICS="$GIT_ROOT/.claude/flow-metrics.jsonl"
mkdir -p "$(dirname "$METRICS")"
```

**采集字段**（大部分本 skill 前面步骤已收集，缺失填 `null`，不阻断）：

| 字段 | 来源 | 说明 |
|------|------|------|
| `req_id` | Step 2a | 需求标识 |
| `domain` | Step 3D | 归档领域 |
| `level` | prd-analysis.md 或询问用户 | 简单/中等/复杂 |
| `predicted_days` | 由 level 映射：简单=1 / 中等=3 / 复杂=7 | 预估耗时（等级中位数） |
| `actual_days` | Step 3B 开发周期 | 实际工作日 |
| `commits` `files` `insertions` `deletions` | Step 3A git 统计 | 规模，采集失败填 null |
| `risks_high` `risks_mid` `risks_low` | 读 prd-analysis.md 风险清单计数 | 事前识别的风险数 |
| `pitfalls` | 读 retro.md「踩坑记录」实际条目数（排除 _待补充_） | 事后真实踩坑数 |
| `cr_high` `cr_mid` `cr_low` | 读 req-review 产物或会话记录，无则 null | CR 拦下的问题数 |
| `fix_commits` | `git log "$MERGE_BASE..$BRANCH" --oneline \| grep -ic '^[a-f0-9]* fix'` | 本需求内 fix commit 数 |
| `merged_at` | Step 2c | 合并时间 |
| `logged_at` | 当前时间 | 记录时间 |

**写入**（追加一行 JSON，用 Write/Edit 以追加方式写，不覆盖已有内容）：

```json
{"req_id":"user-avatar-upload","domain":"用户中心","level":"中等","predicted_days":3,"actual_days":5,"commits":8,"files":23,"insertions":1240,"deletions":88,"risks_high":2,"risks_mid":1,"risks_low":1,"pitfalls":3,"cr_high":2,"cr_mid":1,"cr_low":1,"fix_commits":2,"merged_at":"2026-07-13T15:32:00+08:00","logged_at":"2026-07-13T16:00:00+08:00"}
```

> 采集不到的字段填 `null` 而非跳过整行——保证每个需求都有一条记录，缺字段不影响其他字段的分析。写入失败（权限/路径）时输出该行 JSON 到终端，提示手动补录，不阻断收尾流程。

**计数提示**：写入后统计日志总行数，若为 5 的倍数，提示：
```
已积累 <N> 个需求的流程数据（本文件共 <N> 行）。
建议运行 /flow-retro 复盘最近一轮，看等级判定/风险命中/返工三项指标趋势。
```

## 输出示例

```
需求收尾归档完成 — user-avatar-upload
─────────────────────────────────

  验证合并   合并时间：2026-07-13 15:32（commit abc1234）
  数据收集   8 commits · 23 个文件 · +1240/-88 行 · 6 工作日
  retro      已写入：$OBSIDIAN_VAULT/Projects/用户中心/user-avatar-upload/retro.md
  worktree   已清理：.worktrees/user-avatar-upload/，本地分支已删除
  worklog    已追加到今日日志
  metrics    已追加到 Journal/flow-metrics.jsonl（第 5 行，可跑 /flow-retro 复盘）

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
- flow-metrics 写入失败 → 输出该行 JSON 到终端，提示手动补录，不阻断收尾

## 注意事项

- worktree 清理是不可逆操作，有未提交内容时始终询问确认
- retro 文档中的 `[自动生成，请确认]` 内容仅作参考，需人工审阅
- `--dry-run` 模式会输出完整 retro 预览，但不写入任何文件，也不追加 flow-metrics
- flow-metrics.jsonl 一行一个需求，采集不到的字段填 `null`，保证每个需求都有记录
