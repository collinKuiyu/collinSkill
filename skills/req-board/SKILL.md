---
name: req-board
description: 研发需求全景看板 + 内置 Claude Code 工作台。浏览器里展示在途需求流水、领域库概览、flow-metrics 趋势，中栏可切「文档 / 对话」——对话页默认内置一个 Claude Code agent，在选中需求的 worktree 目录里直接对话与 coding。当用户说「看板」「全景」「req-board」「在途需求可视化」时触发。需 Node.js（对话页额外需本机 claude CLI）。
trigger: /req-board
argument-hint: "[--port=N] [--no-open]  例如: /req-board, /req-board --port=39200"
---

# /req-board — 研发需求全景看板 + 内置 Agent 工作台

把 `/req --status` 的文本面板升级成浏览器里的统一工作台：左栏在途需求流水、中栏选中需求详情（**文档预览 / Claude 对话** 双 tab）、右栏下一步命令 + 领域库概览 + flow-metrics 趋势。选中需求切到「对话」tab，即可在该需求 worktree 目录里直接跟 Claude Code 对话、看文档、看状态——三件事同屏。

**定位**：本 skill 是 collinSkill 中**唯一含可执行资产**（`server.js` + `references/ui.html`）的 skill，属**可选增强**，需要本机装有 Node.js（对话页额外需 `claude` CLI）。它的缺失或不用**不影响其余纯 Markdown skill 的可迁移性**。SKILL.md 本体仍是纯 Markdown 引导。

## 核心机制

- **只读看板（无状态）**：`server.js` 用 Node 内置 http 模块起本地 Web 服务，每次请求实时重读 git + Obsidian 推断需求状态，**不新增任何状态文件、不回写任何看板状态**。
- **内置 Agent 工作台（默认开启）**：对话 tab 通过 `child_process.spawn('claude', …)` 起一个持久的 Claude Code 子进程（stream-json 双向流），SSE 把事件透传到网页，还原原生 CLI 的打字机流式、工具调用卡片、cost 状态条。**零 npm 依赖**——不引 Agent SDK，纯内置模块 + spawn CLI。
- **需求上下文联动**：选中某需求切到对话页，agent 的工作目录（cwd）自动锁定到该需求分支的 worktree，收敛写操作爆炸半径。
- **半交互命令卡片**：右栏「下一步」按钮点击后把对应命令（如 `/tech-doc --from-prd`）复制到剪贴板，回 AI 对话粘贴执行。

## 使用方式

```
/req-board                 # 在当前 git 项目目录启动看板（最常用）
/req-board --port=39200    # 指定端口
/req-board --no-open       # 不自动打开浏览器
```

## 前置条件

- 本机安装 Node.js（`node -v` 可用）。仅此 skill 需要。
- 在**目标 git 项目目录**下启动（决定采集哪个仓库的 worktree）。
- 若要显示领域库概览和 flow-metrics 趋势，需配置 `$OBSIDIAN_VAULT`。
- **对话页额外需本机安装 `claude` CLI**（`command -v claude`）。未装时看板照常显示，只是中栏不出现「对话」tab，其余只读功能不受影响。

## 执行流程

AI 触发本 skill 后，按以下步骤引导启动：

### Step 1 — 探测 Node.js

```bash
command -v node
```

若缺失，告知：
「本看板需要 Node.js（仅此 skill 需要，不影响其他纯 Markdown skill）。未安装 Node 时可用 `/req --status` 获取纯文本速览。」
并停止。

### Step 2 — 探测 Obsidian（不阻断）

```bash
echo "$OBSIDIAN_VAULT"
```

未配置时不阻断，告知：「未配置 `$OBSIDIAN_VAULT`，看板将只显示 git worktree 部分，领域库概览和趋势图留占位。」

### Step 3 — 定位 server.js

server.js 与本 SKILL.md 同目录。安装后的典型路径：

```
~/.claude/skills/req-board/server.js
~/.codex/skills/req-board/server.js
~/.agents/skills/req-board/server.js
```

用本 SKILL.md 所在目录拼出 `server.js` 的绝对路径。

> **路径说明**：install.sh 用 `ln -s` 把整个 `skills/req-board/` 目录符号链接到上述位置。Node 对入口模块做 realpath 解析，`server.js` 内部用 `__dirname` 能定位到真实源目录，从而读到同级的 `references/ui.html`；而 `process.cwd()` 是用户当前项目目录，正是采集 git worktree 的地方。两者各司其职，无需额外处理。

### Step 4 — 启动服务

**在用户当前 git 项目目录**执行（cwd 决定采集哪个仓库）：

```bash
node <server.js 绝对路径> [--port=N] [--no-open]
```

- 默认端口 `39100`；被占用（`EADDRINUSE`）时自增 +1 重试，上限 20 次。
- 启动成功后 server.js 会打印实际监听地址 `http://127.0.0.1:<port>`，并尝试自动打开浏览器（`open` / `xdg-open` / `start`，失败静默）。
- `--no-open` 跳过自动打开。

服务为**前台常驻进程**。建议以后台方式启动，便于在同一会话里继续对话；把实际地址告知用户。

### Step 5 — 告知与关闭

- 告知用户访问地址 `http://127.0.0.1:<port>`。
- 关闭：`Ctrl+C`，或结束该后台进程。server.js 在 SIGINT/SIGTERM 里 `server.close()`，关闭后不留任何进程或文件。

## 安全边界

- 服务只绑定 `127.0.0.1`，不对外暴露，无鉴权。仅供本机本人使用。
- 文件预览接口 `/api/file` 仅允许读取 `$OBSIDIAN_VAULT` 和当前 git 仓库根目录白名单前缀下的文件，做了目录穿越防护。
- 看板本体（board / file 接口）全程只读，不修改、不创建任何项目文件。
- **Agent 对话页写权限提示（重点）**：对话页的 Claude 子进程以 `--permission-mode acceptEdits` 启动——headless spawn 模式**没有原生 CLI 那种逐条 y/n 授权**，agent 会**直接读写文件、执行命令**。爆炸半径 = 会话工作目录子树（已用白名单 `resolveAgentCwd` 限定为 gitRoot / worktree / `$OBSIDIAN_VAULT`）。因此：
  - **切勿在多人可达的网络环境启用**（虽绑 127.0.0.1，但同机其他进程/用户可访问）。
  - agent cwd 传入非白名单目录一律 403 拒绝。
  - 关闭 server（Ctrl+C）会连带 kill 所有 agent 子进程，不留残留。

## 与 `/req --status` 的关系

| 能力 | `/req --status` | `/req-board` |
|------|-----------------|--------------|
| 形态 | 纯文本面板 | 浏览器 HTML 看板 |
| 依赖 | 无（纯 Markdown skill 内联 shell） | 需 Node.js |
| 数据 | 在途需求流水 | 全景（流水 + 领域库 + 趋势） |
| 交互 | 只读输出 | 半交互（按钮复制下一步命令） |

两者互补：无 Node 环境或想快速看一眼用 `/req --status`；要可视化全景用 `/req-board`。

## 失败处理规则

- 无 Node → 提示装 Node，降级建议 `/req --status`，停止。
- 无 `claude` CLI → 看板正常启动，中栏不显示「对话」tab（agent 探测接口返回 `available:false`），只读功能不受影响。
- 端口全部占用（20 次自增仍失败）→ 提示手动指定 `--port=`。
- 非 git 目录启动 → 看板正常渲染，在途需求流水区显示空占位。
- `$OBSIDIAN_VAULT` 未配置 → 领域库/趋势区显示占位，不报错。
- agent 会话 cwd 非白名单 → `/api/agent/session` 返回 403。

## 注意事项

- 服务是无状态实时推断：每次刷新页面都重读 git + Obsidian，看到的永远是当前真实状态。
- 看板不回写任何文件，所有推进操作（写方案、建 worktree、归档）都回到 AI 对话执行。
- 数据源任一路失败静默降级为占位，整体服务始终可用。
