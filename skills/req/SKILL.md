---
name: req
description: 研发工作流统一入口。接收任何形式的需求（PRD 文件、URL、文字描述），自动识别需求等级（简单/中等/复杂），路由到对应流程并逐步引导执行。当用户说「开始做需求」「处理这个需求」「/req」时触发。
trigger: /req
argument-hint: "[需求描述 或 prd路径]  例如: /req 用户头像上传, /req ./prd.md"
---

# /req — 研发工作流统一入口

接收需求，判断等级，路由到对应流程，全程引导。不替代各子 skill，只负责编排和衔接。

## 使用方式

```
/req <需求描述>           # 最常用：直接描述需求，AI 自动分析并路由
/req ./prd.md            # 分析本地 PRD 文件
/req https://...         # 分析在线文档
/req                     # 不带参数，进入交互引导
/req --level=simple      # 强制指定等级，跳过自动判断
/req --level=medium
/req --level=complex
/req --status            # 总览：所有在途需求当前处于哪个阶段（单一面板视图）
```

## 执行流程

### `--status` — 在途需求总览（单一面板）

> 工作流可视化：多需求并行时，一眼看清每个需求处在「写方案 / 编码 / 待评审 / 待归档」哪一步。数据来自 git worktree + Obsidian 产物，不依赖任何外部平台。

**数据采集（三路聚合，任一路失败静默跳过）**：

```bash
# 1. 活跃 worktree（每个对应一个在途需求）
git worktree list --porcelain 2>/dev/null

# 2. 各 worktree 分支的合并状态（复用 req-worktree 的三重判断）
git fetch origin --quiet 2>/dev/null || true
MAIN=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@')
MAIN="${MAIN:-main}"

# 3. Obsidian 产物（判断需求走到哪一步）
#    prd-analysis.md 存在 → 已完成需求分析
#    tech-doc-*.md 存在   → 已完成方案设计
#    retro.md 存在        → 已收尾归档
ls "$OBSIDIAN_VAULT/Projects/"*/*/ 2>/dev/null
```

**阶段推断规则**（按产物和 git 状态组合判断）：

| 阶段 | 判断依据 |
|------|---------|
| 需求分析 | 有 worktree/分支，但无 tech-doc 产物 |
| 方案设计 | 有 tech-doc 产物，分支无 commit 或仅骨架 commit |
| 编码中 | 分支有实质 commit，未合并 |
| 待评审 | 分支有 commit，本地无未提交变更（疑似待提 MR） |
| 待归档 | 分支已合并（或疑似 squash 合并），但无 retro.md |
| 已归档 | retro.md 存在 |

**输出格式**：

```
在途需求总览（共 3 个）
─────────────────────────────────

  user-avatar-upload            [编码中]
    分支：feat/user-avatar-upload（未合并，5 commits）
    产物：prd-analysis ✅  tech-doc ✅  retro —
    未提交：3 个文件
    下一步：完成编码 → /req-review 自检

  order-refactor                [待归档]
    分支：refactor/order-refactor（已合并到 main）
    产物：prd-analysis ✅  tech-doc ✅  retro —
    下一步：/req-done order-refactor 生成 retro 并清理 worktree

  points-expiry                 [方案设计]
    分支：feat/points-expiry（无 commit）
    产物：prd-analysis ✅  tech-doc —  retro —
    下一步：/tech-doc --from-prd 撰写技术方案

─────────────────────────────────
待处理提醒：
  1 个需求待归档（order-refactor）→ 建议尽快 /req-done
```

`--status` 是只读操作，不修改任何文件。执行完直接结束，不进入后续 Step。

---

### Step 1 — 读取需求内容

根据输入类型分别处理：

- **文字描述**：直接进入 Step 2
- **本地文件**：使用 Read 工具读取 `.md` / `.txt` 文件
- **URL**：使用 WebFetch 获取页面正文
- **无参数**：询问用户「请描述需求，或粘贴 PRD 内容：」

### Step 2 — 自动识别需求等级

等级判定统一复用 `/prd-analyze` 的推断逻辑（Step 3.5 的六信号表），避免出现「`/req` 判一个等级、`/prd-analyze` 又判另一个」的矛盾。

**判定信号（与 `/prd-analyze` Step 3.5 完全一致）**：

| 信号 | 简单 | 中等 | 复杂 |
|------|------|------|------|
| 高风险数量 | 0 | 1 | ≥ 2 |
| 涉及服务数 | 1 | 2–3 | ≥ 4 |
| 核心需求条目 | ≤ 3 | 4–7 | ≥ 8 |
| 数据迁移 | 无 | 有（可回滚）| 有（不可回滚）|
| 不可逆操作 | 无 | 有但局部 | 有且影响面广 |
| 新增实体/表 | 0 | 1–2 | ≥ 3 |

**判定逻辑**（与 `/prd-analyze` 相同）：
- 满足任意一个「复杂」列条件 → **复杂**
- 无「复杂」条件，且满足任意一个「中等」列条件 → **中等**
- 否则 → **简单**
- 若信号矛盾，取更高等级，并在理由中说明矛盾项

> **判定时机**：
> - 若本会话已运行过 `/prd-analyze`，直接采用它输出的等级，不重复判定。
> - 若尚未运行，`/req` 基于当前需求内容按上表快速判定一个初步等级；后续 Step 4 中若跑了完整 `/prd-analyze`，以其结果为准（如有出入，提示用户等级已更新）。

若通过 `--level=` 强制指定，跳过自动判断直接进入 Step 3。

输出等级推断，**等待用户确认**：

```
需求等级：中等

推断依据：
  - 涉及 2 个服务（用户服务 + 通知服务）
  - 含业务流程变更（新增头像审核状态机）
  - 无不可逆操作

预计排期：3–7 工作日

确认等级？直接回车继续，或输入「简单」/「复杂」调整：
```

### Step 3 — 生成需求标识（req-id）

从需求描述中提取 req-id，用于分支命名和 Obsidian 目录：

- 提取关键词，转为 kebab-case（2–4 个词）
- 自动判断前缀：新功能 → `feat/`，缺陷修复 → `fix/`，重构 → `refactor/`
- 示例：「用户头像上传」→ `user-avatar-upload`（分支：`feat/user-avatar-upload`）

询问用户确认：

```
需求标识：user-avatar-upload

将用于：
  git 分支：feat/user-avatar-upload
  Obsidian 目录：Projects/<领域>/user-avatar-upload/

确认？直接回车，或输入新标识修改：
```

### Step 4 — 路由到对应流程

根据确认的等级，输出完整执行路线图，并**立即启动第一步**。

---

**简单需求（≤ 1 天）：**

```
进度：0/5

  Step 1/5  /prd-analyze --focus=risk          — 轻量澄清（正在执行）
  Step 2/5  /req-worktree create <req-id>        — 创建独立开发分支
  Step 3/5  /tech-doc --from-prd --depth=brief   — 轻量技术方案（方案确认后才编码）
  Step 4/5  按方案编码 →（可选 /req-review）      — 编码 + 提 MR 前自检
  Step 5/5  /req-done <req-id>                    — 验证收尾归档
```

> **方案先行同样适用简单需求**：即便是小改动，也先出一份 brief 轻量方案（背景+方案+风险三节）作为质量门禁，方案确认后再编码。区别只在方案深度（brief），不在于跳不跳过方案。简单需求不强制 `/req-test`（brief 方案不含完整接口/序列图，编码时自测即可）。

立即对需求内容运行轻量 `/prd-analyze --focus=risk`（输出核心摘要 + 风险 + 等级确认），结束后询问：
「风险扫描完成。发现任何需要升级为中等需求的风险吗？（是/否）」
无需升级则输出 next-steps，引导 `/req-worktree create <req-id>`。

---

**中等需求（2–5 天）：**

```
进度：0/6

  Step 1/6  /prd-analyze                      — 完整技术解读（正在执行）
  Step 2/6  /req-worktree create <req-id>       — 创建独立开发分支
  Step 3/6  /tech-doc --from-prd               — 技术方案（方案通过后开始编码）
  Step 4/6  /req-test                          — 基于方案设计测试方案
  Step 5/6  编码实施 → /req-review              — 编码 + 提 MR 前自检
  Step 6/6  /req-done <req-id>                  — 验证收尾归档
```

立即运行完整 `/prd-analyze`，结束后输出 next-steps。

---

**复杂需求（1 周以上）：**

```
进度：0/7

  Step 1/7  /codebase-onboarding             — 代码库架构摸底，多 Agent 并行侦察（正在执行）
  Step 2/7  /prd-analyze                      — 完整分析（多 Agent 评审）+ PRD 边界确认
  Step 3/7  /req-worktree create <req-id>       — 创建独立开发分支
  Step 4/7  /tech-doc --depth=full --brainstorm — 头脑风暴发散 + 完整方案（评审通过后编码）
  Step 5/7  /req-test --scaffold              — 测试方案 + 端到端可执行骨架
  Step 6/7  编码实施（分模块）→ /req-review --multi-agent  — 4 维度多 Agent CR
  Step 7/7  /req-done <req-id>                  — 验证收尾归档
```

立即运行 `/codebase-onboarding`，结束后输出 next-steps。

### Step 5 — Next-steps 三段式

每个步骤完成后，输出固定格式的进度提示。

> **核心要求（用户大概率记不住命令）**：每一步的「下一步」必须给出**可直接复制粘贴的完整命令**，连参数（如 `--from-prd` / `--depth=full` / `--multi-agent` / `<req-id>` 实际值）都填好，并在命令下方用一句话说明它会做什么。绝不能只写 skill 名让用户自己回忆参数。

```
─────────────────────────────────
进度：Step 1/6 完成

已完成：PRD 技术解读
  需求等级确认：中等
  关键风险：3 项（并发控制、幂等性、缓存一致性）
  产物：$OBSIDIAN_VAULT/Projects/用户中心/user-avatar-upload/prd-analysis.md

下一步（主路径）——直接复制运行：
  /req-worktree create user-avatar-upload
  → 在当前 git 仓库创建 feat/user-avatar-upload 分支和 worktree

之后依次会引导你：
  /tech-doc --from-prd          → 基于本次分析写技术方案
  /req-test                     → 基于方案设计测试方案
  /req-review                   → 提 MR 前多维度自检
  /req-done user-avatar-upload  → 上线后收尾归档

分支路径（可选）：
  暂不需要 worktree？直接 /tech-doc --from-prd 在主分支写方案
  需要先对齐 PRD 接口？补充 /prd-analyze --focus=api

迷路了？：/req --level=medium 重新查看完整路线图
─────────────────────────────────
```

**每步都要照此格式**：主路径给出下一条完整命令 + 一句话解释，并附上「之后依次会引导你」的剩余命令预览，让用户始终看得到全貌、不必记忆参数。

### Step 6 — 断点续接

若用户在会话中已执行过某些步骤，重新运行 `/req` 时询问：

```
检测到本会话中已完成：
  ✅ /prd-analyze（需求等级：中等，产物已保存）
  ✅ /req-worktree create user-avatar-upload

从 Step 3/6 继续（/tech-doc --from-prd）？还是从头开始？
```

## 失败处理规则

- PRD 文件读取失败 → 提示粘贴内容，不中断
- 等级判断信号不足 → 默认推断「中等」，告知原因
- 用户拒绝确认等级 → 重新询问，提供「简单/中等/复杂」三个选项
- 子步骤失败 → 记录失败原因，询问是否重试或跳过

## 注意事项

- `/req` 是编排入口，不替代子 skill，只负责路由和引导
- 需求标识一旦确认，后续所有产物（分支名、Obsidian 目录）保持一致
- 所有等级（含简单）都遵循「方案先行」：PRD 澄清后先出技术方案、建 worktree，方案确认后再编码。简单需求的区别仅在方案深度（brief）和跳过 req-test，不在于跳过方案本身
- 若用户中途改变需求等级，只影响后续步骤，已完成的步骤保持不变
