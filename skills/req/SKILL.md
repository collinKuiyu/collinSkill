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
```

## 执行流程

### Step 1 — 读取需求内容

根据输入类型分别处理：

- **文字描述**：直接进入 Step 2
- **本地文件**：使用 Read 工具读取 `.md` / `.txt` 文件
- **URL**：使用 WebFetch 获取页面正文
- **无参数**：询问用户「请描述需求，或粘贴 PRD 内容：」

### Step 2 — 自动识别需求等级

基于需求内容，对以下 5 个维度打分，推断等级。

| 维度 | 简单（1分） | 中等（2分） | 复杂（3分） |
|------|------------|------------|------------|
| 预估工作量 | ≤ 1 天 | 2–5 天 | 1 周以上 |
| 涉及服务数 | 1 个，已知 | 2–3 个 | 4 个以上 |
| 改动性质 | 加字段/改文案/加配置 | 新功能/改业务流程 | 架构重构/跨域大功能 |
| 是否有不可逆操作 | 否 | 偶有（可回滚）| 是（数据迁移/字段删除） |
| 是否需要跨团队对齐 | 否 | 偶有 | 是 |

**判定规则**：
- 总分 5–7 → **简单**
- 总分 8–11 → **中等**
- 总分 12–15 → **复杂**
- 任意维度打 3 分（复杂列）→ 直接升级为**复杂**，不管总分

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
进度：0/3

  Step 1/3  风险快扫（正在执行）
  Step 2/3  直接编码
  Step 3/3  /worklog 日终记录
```

立即对需求内容运行风险快扫（等同于 `/prd-analyze --focus=risk`），输出结果后询问：
「风险扫描完成。发现任何需要升级为中等需求的风险吗？（是/否）」

---

**中等需求（2–5 天）：**

```
进度：0/5

  Step 1/5  /prd-analyze         — 完整技术解读（正在执行）
  Step 2/5  /req-worktree create  — 创建独立开发分支
  Step 3/5  /tech-doc             — 技术方案（方案通过后开始编码）
  Step 4/5  编码实施
  Step 5/5  /req-done             — 验证收尾归档
```

立即运行完整 `/prd-analyze`，结束后输出 next-steps。

---

**复杂需求（1 周以上）：**

```
进度：0/6

  Step 1/6  /codebase-onboarding  — 代码库架构摸底（正在执行）
  Step 2/6  /prd-analyze          — 完整分析 + PRD 边界确认
  Step 3/6  /req-worktree create   — 创建独立开发分支
  Step 4/6  /tech-doc --depth=full — 完整方案（方案评审通过后编码）
  Step 5/6  编码实施（分模块推进）
  Step 6/6  /req-done              — 验证收尾归档
```

立即运行 `/codebase-onboarding`，结束后输出 next-steps。

### Step 5 — Next-steps 三段式

每个步骤完成后，输出固定格式的进度提示：

```
─────────────────────────────────
进度：Step 2/5 完成

已完成：PRD 技术解读
  需求等级确认：中等
  关键风险：3 项（并发控制、幂等性、缓存一致性）
  产物：$OBSIDIAN_VAULT/Projects/用户中心/user-avatar-upload/prd-analysis.md

下一步（主路径）：
  /req-worktree create user-avatar-upload
  → 在当前 git 仓库创建 feat/user-avatar-upload 分支和 worktree

分支路径（可选）：
  若暂不需要 worktree，直接运行：/tech-doc --from-prd
  若需要先对齐 PRD，补充：/prd-analyze --focus=api

迷路了？：/req --level=medium 重新查看完整路线图
─────────────────────────────────
```

### Step 6 — 断点续接

若用户在会话中已执行过某些步骤，重新运行 `/req` 时询问：

```
检测到本会话中已完成：
  ✅ /prd-analyze（需求等级：中等，产物已保存）
  ✅ /req-worktree create user-avatar-upload

从 Step 3/5 继续（/tech-doc）？还是从头开始？
```

## 失败处理规则

- PRD 文件读取失败 → 提示粘贴内容，不中断
- 等级判断信号不足 → 默认推断「中等」，告知原因
- 用户拒绝确认等级 → 重新询问，提供「简单/中等/复杂」三个选项
- 子步骤失败 → 记录失败原因，询问是否重试或跳过

## 注意事项

- `/req` 是编排入口，不替代子 skill，只负责路由和引导
- 需求标识一旦确认，后续所有产物（分支名、Obsidian 目录）保持一致
- 简单需求可以不创建 worktree，直接在主分支编码
- 若用户中途改变需求等级，只影响后续步骤，已完成的步骤保持不变
