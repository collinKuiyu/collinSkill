---
name: req-worktree
description: 需求 git worktree 管理。为每个需求创建独立分支和 worktree，实现并行需求隔离开发。支持创建、列出、切换、状态查看、清理操作。在 /req 路由后或用户需要切换需求时触发。
trigger: /req-worktree
argument-hint: "<子命令> [需求标识]  例如: /req-worktree create user-avatar-upload, /req-worktree list, /req-worktree clean feat/user-avatar"
---

# /req-worktree — 需求 Worktree 管理

为每个需求创建独立 git worktree，隔离开发环境，支持多需求并行，合并后一键清理。

## 使用方式

```
/req-worktree create <req-id>     # 创建需求 worktree（最常用）
/req-worktree list                # 列出当前所有活跃 worktree
/req-worktree status              # 显示当前 worktree 状态
/req-worktree switch <req-id>     # 切换到指定需求的 worktree
/req-worktree clean <req-id>      # 清理已合并需求的 worktree
/req-worktree clean --all         # 清理全部已合并的 worktree（需二次确认）
```

## 路径约定

```
$GIT_ROOT/
├── .worktrees/                   ← worktree 根目录（建议加入 .gitignore）
│   ├── user-avatar-upload/       ← feat/user-avatar-upload 的 worktree
│   └── order-refactor/           ← feat/order-refactor 的 worktree
└── ...（主仓库文件）
```

分支命名规则：
- 新功能 → `feat/<req-id>`
- 缺陷修复 → `fix/<req-id>`
- 重构 → `refactor/<req-id>`

## 执行流程

### Step 1 — 确认 git 仓库

所有子命令执行前先验证环境：

```bash
GIT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
```

若当前目录不是 git 仓库，停止并提示：
「当前目录不在 git 仓库中，请在项目目录下执行此命令。」

---

### create — 创建需求 Worktree

**Step 2a — 确定分支类型和名称**

若 req-id 已包含前缀（如 `feat/user-avatar`），直接使用。
否则询问用户确认分支前缀，默认推荐 `feat/`：

```
分支名：feat/user-avatar-upload
路径：$GIT_ROOT/.worktrees/user-avatar-upload/

确认？（回车继续 / 输入 fix 改为 fix/user-avatar-upload）：
```

**Step 2b — 确认 main 分支名**

```bash
git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@'
```

若无法检测，依次尝试 `main`、`master`，并告知用户。

**Step 2c — 检查分支是否已存在**

```bash
git branch --list "feat/<req-id>"
git branch -r --list "origin/feat/<req-id>"
```

- 若本地分支已存在 → 询问：「分支已存在，是否直接创建 worktree 挂载到已有分支？（是/否）」
- 若远端分支已存在 → 询问：「远端分支已存在，是否基于远端创建 worktree？（是/否）」
- 若均不存在 → 基于 main 新建

**Step 2d — 创建 worktree**

```bash
# 确保 .worktrees 目录存在
mkdir -p "$GIT_ROOT/.worktrees"

# 新建分支并创建 worktree
git worktree add "$GIT_ROOT/.worktrees/<req-id>" -b "feat/<req-id>"

# 若挂载已有分支
git worktree add "$GIT_ROOT/.worktrees/<req-id>" "feat/<req-id>"
```

**Step 2e — .gitignore 检查**

```bash
grep -q "\.worktrees" "$GIT_ROOT/.gitignore" 2>/dev/null || echo "missing"
```

若 `.worktrees/` 未在 .gitignore 中，提示（不自动写入）：
「建议将 `.worktrees/` 加入 .gitignore，避免 worktree 目录被意外追踪。」

**Step 2f — 输出确认**

```
Worktree 创建成功

  需求标识：user-avatar-upload
  分支：    feat/user-avatar-upload
  路径：    /path/to/project/.worktrees/user-avatar-upload/

进入 worktree：
  cd /path/to/project/.worktrees/user-avatar-upload/

─────────────────────────────────
下一步（主路径）：
  进入 worktree 目录，运行 /tech-doc --from-prd 撰写技术方案

分支路径：
  若跳过技术方案，直接开始编码（简单需求适用）

完成后：/req-done user-avatar-upload 验证合并并归档
─────────────────────────────────
```

---

### list — 列出所有 Worktree

```bash
git worktree list --porcelain
```

格式化输出（参考 `references/worktree-status-template.md`）：

```
活跃 Worktrees（共 3 个）
─────────────────────────────────

  [主仓库]  main
  路径：/path/to/project
  状态：干净

  feat/user-avatar-upload
  路径：/path/to/project/.worktrees/user-avatar-upload
  未提交变更：3 个文件
  最近提交：feat: add avatar upload API（2小时前）
  已合并到 main：否

  feat/order-refactor
  路径：/path/to/project/.worktrees/order-refactor
  未提交变更：0
  最近提交：refactor: extract order state machine（昨天）
  已合并到 main：是（可清理）
```

对已合并的 worktree 附加提示：「可运行 `/req-worktree clean order-refactor` 清理」

---

### status — 显示当前 Worktree 状态

```bash
GIT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
CURRENT=$(git rev-parse --show-toplevel 2>/dev/null)
git branch --show-current 2>/dev/null
git status --short 2>/dev/null
git log -1 --oneline 2>/dev/null
```

输出：

```
当前 Worktree 状态
─────────────────────────────────

  路径：    /path/to/project/.worktrees/user-avatar-upload
  分支：    feat/user-avatar-upload
  主仓库：  /path/to/project（main）

  未提交变更（5 个文件）：
    M  src/service/UserService.java
    M  src/controller/AvatarController.java
    A  src/util/UploadUtil.java
    A  src/util/UploadUtil_test.java
    ?  tmp/

  最近提交：feat: add avatar upload endpoint（30分钟前）
```

若当前目录是主仓库（非 worktree），标注「当前在主仓库」。

---

### switch — 切换到指定 Worktree

```bash
git worktree list --porcelain | grep -B2 "<req-id>" | grep "^worktree"
```

输出切换命令（AI 无法直接切换 shell，给出命令让用户执行）：

```
切换到需求 user-avatar-upload：

  cd /path/to/project/.worktrees/user-avatar-upload

当前状态：
  分支：feat/user-avatar-upload
  未提交变更：3 个文件
  最近提交：feat: add avatar upload API（2小时前）
```

若 req-id 对应的 worktree 不存在，提示：
「未找到 user-avatar-upload 的 worktree，是否创建？运行 /req-worktree create user-avatar-upload」

---

### clean — 清理 Worktree

**Step 2a — 安全检查**

```bash
# 检查是否已合并
git branch --merged main 2>/dev/null | grep "feat/<req-id>"
git log main.."feat/<req-id>" --oneline 2>/dev/null | wc -l

# 检查未提交变更
git -C "$GIT_ROOT/.worktrees/<req-id>" status --porcelain 2>/dev/null
```

根据检查结果：

| 情况 | 处理方式 |
|------|----------|
| 已合并 + 无未提交 | 直接清理，无需确认 |
| 已合并 + 有未提交 | 警告并等待确认 |
| 未合并 + 无未提交 | 警告「分支未合并」并等待确认 |
| 未合并 + 有未提交 | 双重警告，强调不可逆，等待确认 |

**Step 2b — 执行清理**

```bash
# 移除 worktree 挂载
git worktree remove "$GIT_ROOT/.worktrees/<req-id>" [--force]

# 询问是否删除本地分支
git branch -d "feat/<req-id>"    # 安全删除（只删已合并的）
git branch -D "feat/<req-id>"    # 强制删除（用户确认后）
```

输出：

```
Worktree 清理完成

  已移除路径：/path/to/project/.worktrees/user-avatar-upload/
  已删除分支：feat/user-avatar-upload

─────────────────────────────────
下一步：
  若未执行 /req-done 归档，建议运行：/req-done user-avatar-upload
─────────────────────────────────
```

**clean --all — 批量清理**

先列出所有已合并的 worktree：

```bash
for wt in $(git worktree list --porcelain | grep "^worktree" | grep ".worktrees" | awk '{print $2}'); do
  branch=$(git -C "$wt" branch --show-current 2>/dev/null)
  merged=$(git branch --merged main | grep "$branch")
  if [ -n "$merged" ]; then echo "$wt ($branch)"; fi
done
```

输出预览并等待二次确认：

```
以下 worktree 已合并到 main，将被清理：

  - .worktrees/order-refactor/（feat/order-refactor）
  - .worktrees/hotfix-login/（fix/hotfix-login）

确认清理全部？（输入 yes 确认）：
```

## 失败处理规则

- 非 git 仓库 → 立即报错，不继续执行
- 分支冲突 → 询问用户选择：挂载已有分支 / 换一个 req-id / 终止
- `.worktrees/<req-id>` 已存在但不是 worktree → 警告，需要用户手动处理后重试
- `git worktree remove` 报错（有未提交变更）→ 列出变更文件，等待用户确认 `--force`
- `git branch -d` 报错（未合并）→ 提示用户先合并，或确认是否 `-D` 强制删除

## 注意事项

- `.worktrees/` 建议加入 `.gitignore`，本命令只提示，不自动写入
- 多个 worktree 共享同一个 `.git` 目录，不会复制整个仓库，创建速度很快
- worktree 中的改动完全独立，不影响主仓库的工作区
- `git worktree remove` 只删除目录挂载，不删除分支；本命令会额外询问是否删除分支
