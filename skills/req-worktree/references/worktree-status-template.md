# Worktree 状态输出模板

供 `/req-worktree list` 和 `/req-worktree status` 命令参考的输出格式。

## list 输出格式

```
活跃 Worktrees（共 N 个）
─────────────────────────────────

  [主仓库]  <main-branch>
  路径：<git-root>
  状态：干净 / 有 N 个文件未提交

  <branch-name>
  路径：<worktree-path>
  未提交变更：N 个文件 / 0（干净）
  最近提交：<commit-message>（<relative-time>）
  已合并到 main：是（可清理）/ 否

─────────────────────────────────
可清理的 worktree：N 个
运行 /req-worktree clean --all 批量清理已合并的 worktree
```

## status 输出格式

```
当前 Worktree 状态
─────────────────────────────────

  路径：    <current-path>
  分支：    <current-branch>
  主仓库：  <git-root>（<main-branch>）

  未提交变更（N 个文件）：
    M  <modified-file>
    A  <added-file>
    D  <deleted-file>
    ?  <untracked-file>

  最近提交：<commit-message>（<relative-time>）
```

## 状态标记说明

| 标记 | 含义 |
|------|------|
| `M` | 已修改（tracked） |
| `A` | 新增（已 stage） |
| `D` | 已删除 |
| `?` | 未追踪（untracked） |
| `干净` | 无任何变更 |
