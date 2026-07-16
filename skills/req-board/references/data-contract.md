# req-board 数据契约

本文档描述 `server.js` 对外暴露的 HTTP 接口 JSON/SSE 契约，以及阶段推断规则。前端 `ui.html` 依此消费。所有接口绑定 `127.0.0.1`，无鉴权，仅供本机使用。

## 只读看板接口

### `GET /`

返回 `references/ui.html`（Content-Type: text/html）。

### `GET /api/board`

一次性返回全景 JSON，无状态实时重算（每次请求重读 git + Obsidian）。异常兜底返回空结构，绝不 500。

```jsonc
{
  "generatedAt": "2026-07-16T07:58:00.000Z",  // ISO 时间戳
  "cwd": "/path/to/project",                   // 采集目录（server 启动时的 process.cwd()）
  "obsidian": true,                            // 是否配置了 $OBSIDIAN_VAULT
  "agentAvailable": true,                      // 本机 claude CLI 是否可用（决定前端显隐对话 tab）
  "pipeline": [ /* 见下 */ ],                   // 在途需求流水
  "areas": [ /* 见下 */ ],                      // 领域库概览
  "metrics": [ /* flow-metrics.jsonl 逐行对象 */ ],
  "worktreePaths": {                           // branch → worktree 绝对路径（agent 锁 cwd 用）
    "feat/points-expiry": "/path/.worktrees/points-expiry"
  }
}
```

**pipeline[] 元素**：

```jsonc
{
  "reqId": "points-expiry",       // 裸 req-id（去 feat//fix//refactor/ 前缀）
  "name": "积分过期提醒",           // 取自 prd-analysis frontmatter title，缺省=reqId
  "domain": "积分中心",            // Projects/<领域>/ 目录名
  "date": "2026-07-15",           // prd frontmatter date
  "branch": "feat/points-expiry", // 分支名，无 worktree 时 null
  "stage": "需求分析",             // 六阶段之一（见下）
  "next": "/tech-doc --from-prd", // 建议下一步命令，已归档=null
  "merged": "no",                 // ff/squash/log/no，无 worktree=null
  "dirty": 0,                     // 未提交文件数
  "commitsAhead": 0,              // 相对 origin/MAIN 领先 commit 数
  "lastCommit": "feat: ... (2 小时前)",
  "hasPrd": true, "hasTechDoc": false, "hasRetro": false,
  "files": { "prd": "/abs/prd-analysis.md", "techDoc": null, "retro": null },
  "docs": [ { "name": "prd-analysis.md", "path": "/abs/..." } ]  // 目录下全部 .md
}
```

**areas[] 元素**：`{ domain, hasReadme, hasReqFlow, hasCode, hasRules }`（各布尔表示 Areas/<领域>/ 下四件套是否齐备）。

### `GET /api/file?path=<abs>`

文件预览。`path` 必须落在 `$OBSIDIAN_VAULT` 或当前 git 仓库根目录白名单前缀内（`resolveAllowed` 做 resolve 后 startsWith 校验，防目录穿越），否则 403。

```jsonc
{ "path": "/abs/file.md", "content": "…", "truncated": false }  // 超 200KB 截断
```

## Agent 对话接口

对话页通过下述接口驱动一个持久 `claude` CLI 子进程（`child_process.spawn`，`--permission-mode acceptEdits`）。所有接口零 npm 依赖，纯 Node 内置模块。未装 `claude` CLI 时 `probe` 返回 `available:false`，前端不渲染「对话」tab，其余只读功能不受影响。

### `GET /api/agent/probe`

探测本机 `claude` CLI 是否可用（`execFileSync('claude',['--version'])` 结果缓存）。前端据此显隐对话 tab。

```jsonc
{ "available": true }
```

### `POST /api/agent/session`

开一个会话：校验 cwd 白名单后 spawn 持久 claude 子进程。

**请求体**：`{ "cwd": "/abs/worktree" }`（`cwd` 可空，空则回落 gitRoot）。

**cwd 白名单**：`resolveAgentCwd` 收集 gitRoot + `$OBSIDIAN_VAULT` + 全部 worktree 路径，对传入 cwd 做 resolve 后 `=== base || startsWith(base+sep)` 校验。

**响应**：

```jsonc
{ "key": "a1b2c3", "cwd": "/abs/worktree" }  // 成功，key 为会话标识
```

| 状态码 | 场景 |
|--------|------|
| 200 | 成功，返回 `{key, cwd}` |
| 400 | 请求体非法 JSON |
| 403 | cwd 不在白名单内（爆炸半径防护） |
| 500 | spawn 失败 |
| 503 | 本机未装 claude CLI |

### `GET /api/agent/stream?key=<key>`

**SSE**（`Content-Type: text/event-stream`）。把该会话子进程 stdout 的 stream-json 逐行解析后透传给浏览器。key 不存在返回 404。

- **帧格式**：`data: <单行 stream-json>\n\n`。首帧发 `retry: 2000\n\n`（断线重连间隔）。
- **透传事件**（原样转发 claude 事件，前端消费）：
  - `system/init` — 含 `session_id`、`cwd`、`model`、`tools`、`permissionMode`（server 侧记 `session_id`）。
  - `stream_event` — 内含 `content_block_delta.delta.text`（打字机逐字）、`content_block_delta.delta.partial_json`（工具入参逐步拼接）、`message_delta`（`stop_reason` + usage）等。
  - `assistant` — 整条消息（text 块 + tool_use 块，含 tool id/name/input）。
  - `user` — 内含 `tool_result`（工具执行结果回填）。
  - `result/success` — 最终结果文本 + `duration_ms` + `total_cost_usd` + `usage`。
- **折叠事件**：`system/hook_started|hook_response|hook_progress` 为噪声，server 侧丢弃不转发。
- **心跳**：每 20s 发注释帧 `: hb\n\n` 防中间层断流。
- **附加帧**（server 自造，非 claude 原生）：
  - `{ "type": "stderr", "text": "…" }` — 子进程 stderr。
  - `{ "type": "closed", "code": <exitCode> }` — 子进程退出。
  - `{ "type": "fatal", "text": "…" }` — spawn 层错误。

### `POST /api/agent/input`

喂下一轮输入到同一会话子进程 stdin（多轮对话，无需重启进程）。

**请求体**：`{ "key": "a1b2c3", "text": "列出当前目录" }`。写入 stdin 的格式为 `{"type":"user","message":{"role":"user","content":[{"type":"text","text":"…"}]}}\n`。

**响应**：`{ "ok": true }`（会话不存在 404，`ok:false` 表示进程已关或 stdin 不可写）。

### `POST /api/agent/stop`

结束会话：`child.kill()` 并从会话 Map 移除。

**请求体**：`{ "key": "a1b2c3" }`。**响应**：`{ "ok": true }`（幂等，key 不存在也返回 ok）。页面卸载时前端用 `navigator.sendBeacon` 调用。

## 阶段推断规则（`inferStage`）

`pipeline[].stage` / `next` 无状态实时推断，输入为 git worktree 状态 + Obsidian 产物文件（prd/techDoc/retro）。判定优先级自上而下，命中即返回：

| 判定条件 | stage | next |
|----------|-------|------|
| 有 retro 文件 | 已归档 | `null` |
| 分支已合并（merged ∈ ff/squash/log）且无 retro | 待归档 | `/req-done <reqId>` |
| 有 techDoc + commitsAhead>0 + dirty=0 | 待评审 | `/req-review` |
| 有 techDoc + commitsAhead>0 + dirty>0 | 编码中 | `/req-review` |
| 有 techDoc 但无 commit（或无 worktree） | 方案设计 | `/req-test` |
| 有 prd、无 techDoc | 需求分析 | `/tech-doc --from-prd` |
| 仅有 worktree/分支、commitsAhead>0 | 编码中 | `/req-review` |
| 仅有 worktree/分支、无 commit | 需求分析 | `/prd-analyze` |
| 无任何产物、无 worktree（兜底） | 需求分析 | `/prd-analyze` |
