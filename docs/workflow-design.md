# 个人研发工作流

> 以开发者为中心、从需求进入到经验归档的全生命周期工作流。
> 吸取 Zeus 三级需求分级和质量门禁体系、司南工作流可视化理念，结合个人可迁移 skill 集落地。
>
> 设计原则：**通用可迁移**（不绑定任何公司内网工具）、**分级驱动**（需求复杂度决定流程深度）、**自动优于手动**（数据采集不依赖人工填写）、**渐进式文档**（开发笔记和可评审文档共存）。

---

## 一、需求分级：所有流程的入口

> 借鉴 Zeus 三级分级体系的核心思想：**复杂度决定工作流深度**，而不是每次都走完整流程。

```
┌──────────────────────────────────────────────────────────────┐
│                      需求进入                                │
│         PRD / 需求描述 / 口头说明 / ticket URL               │
└─────────────────────┬────────────────────────────────────────┘
                      │
              自动判断需求等级
                      │
        ┌─────────────┼──────────────┐
        ▼             ▼              ▼
   【简单需求】   【中等需求】   【复杂需求】
   ≤ 1 天         2–5 天         1 周以上
   1 个服务       2–3 个服务     4+ 个服务
   改动范围明确   有跨服务联动   有不可逆决策
        │             │              │
   精简流程       完整流程       完整+并行+门禁
```

### 等级判断标准

| 维度 | 简单 | 中等 | 复杂 |
|------|------|------|------|
| 预估工作量 | ≤ 1 天 | 2–5 天 | 1 周以上 |
| 涉及服务数 | 1 个，已知 | 2–3 个 | 4 个以上 |
| 典型场景 | 加字段/改文案/加配置/删废弃 | 新功能点/改业务流程/接三方 | 跨域大功能/架构重构/多端联动 |
| 是否有不可逆操作 | 否 | 偶有 | 是 |
| 是否需要跨团队对齐 | 否 | 偶有 | 是 |

**如何确定等级**：拿到需求后运行 `/req`（统一入口）或 `/prd-analyze`，AI 根据同一套信号表（高风险数、涉及服务数、核心需求条目、数据迁移、不可逆操作、新增实体数）自动推断等级并说明理由，你确认后进入对应流程。`/req` 与 `/prd-analyze` 共用同一判定逻辑，不会给出矛盾结论。

---

## 二、三种流程变体

> 统一入口是 `/req`：它读需求 → 判等级 → 输出对应路线图 → 逐步引导。下面三张图就是 `/req` 为每个等级生成的路线图。也可以不走 `/req`，手动逐个调用各 skill。

### 简单需求流程

```
/req <需求>                  ← 判定为简单，输出 5 步路线图
      │
/prd-analyze --focus=risk    ← 轻量澄清：核心摘要 + 风险 + 等级确认
      │
      ▼（若有风险升级为中等需求）
/req-worktree create         ← 创建 feat/<req-id> 独立分支和 worktree
      │
/tech-doc --from-prd --depth=brief  ← 轻量方案：背景 + 方案 + 风险（质量门禁，方案确认后才编码）
      │
按方案编码 →（可选 /req-review）
      │
/req-done                    ← 验证合并 + retro + 清理 worktree + worklog
```

**特征**：方案先行同样适用——即便小改动也先出 brief 轻量方案作门禁。区别只在方案深度（brief，不含完整接口/序列图）和跳过 `/req-test`，不在于跳过方案本身。重心在「先想清楚再做完」。

---

### 中等需求流程（默认路径）

```
/req <需求>                ← 判定为中等，输出 5 步路线图
      │
/prd-analyze               ← 完整解读：摘要 + 风险 + 任务拆解 + 接口建议 + 等级确认
      │
/req-worktree create       ← 创建 feat/<req-id> 独立分支和 worktree
      │
/codebase-onboarding       ← 若涉及不熟悉的模块（可选，建议执行）
      │
/tech-doc                  ← 完整技术方案：背景 + 方案 + 接口设计 + DB + 序列图 + 风险
      │                       方案确认后才开始编码（质量门禁 #1）
      │
/req-test                  ← 基于方案设计测试方案（方案先行，测试点锚定方案的风险/接口/边界）
      ▼
编码实施（按模块推进，记录决策偏差）
      │
/req-review                ← 提 MR 前自检：拉 diff + 多 Agent 分维度 CR + MR 自检清单
      │
/req-done                  ← 上线后：验证合并 + 生成 retro + 清理 worktree + worklog
```

**特征**：全量流程，关键节点需要人工确认。方案是质量门禁，通过后才编码。worktree 隔离开发，收尾自动归档。

---

### 复杂需求流程

```
/req <需求>                ← 判定为复杂，输出 6 步路线图
      │
/codebase-onboarding       ← 必须执行，多 Agent 并行侦察，建立涉及服务的架构底座
      │
/prd-analyze               ← 完整解读 + 多 Agent 分维度风险评审 + PRD 边界确认（和 PM 对齐）
      │
/req-worktree create       ← 创建独立分支和 worktree
      │
/tech-doc --depth=full --brainstorm  ← 头脑风暴发散 + 完整方案 + 多方案对比 + 不可逆操作标注
      │                       方案评审通过后才编码（质量门禁 #1）
      │
/req-test --scaffold       ← 测试方案 + 端到端可执行骨架（覆盖方案序列图全链路）
      ▼
分模块编码（各模块相对独立时并行推进）
      │
/req-review --multi-agent  ← 4 维度多 Agent CR：产品诉求 + 上线隐患 + 架构设计 + 安全质量
      │
/req-done                  ← 上线后：验证合并 + retro + 清理 worktree + worklog
```

**特征**：全量流程 + 架构扫描前置 + 多重质量门禁 + 阶段性验证 + worktree 隔离 + retro 沉淀。

---

## 三、各阶段能力详解

### Phase 1 — 需求理解

**目标**：在开始写代码前，对需求形成清晰的技术视角，识别风险和模糊点。

**触发**：拿到 PRD 文档、需求链接、或需求描述后立即执行。

#### 能力

**`/prd-analyze`** — PRD 技术解读

| 项 | 内容 |
|----|------|
| 输入 | PRD 文件路径 / URL / 直接粘贴内容 |
| 输出 | 核心需求摘要 + 技术风险清单（高/中/低）+ 开发任务拆解（前端/后端/DB/运维）+ 接口设计建议 + **需求等级建议** |
| 侧重 | 识别「PRD 没说清楚」的边界条件和异常场景；自动推断需求等级 |
| 保存 | 可选保存到 `$OBSIDIAN_VAULT/Projects/<项目名>/prd-analysis.md` |

```
/prd-analyze                  # 完整分析，自动推断需求等级
/prd-analyze --focus=risk     # 只看技术风险（简单需求快速模式）
/prd-analyze --focus=api      # 只看接口设计
```

> **借鉴 Zeus**：Zeus req-prd-check 的「PRD 质量门禁」理念——让 AI 识别 PRD 中的歧义和边界漏洞，而不是直接开写。区别在于：Zeus 有 TAPD 自动拉取，这里靠手动传入，但分析逻辑一致。

---

### Phase 2 — 代码理解

**目标**：在动手之前，精准定位涉及的模块，避免因不了解现有实现导致重复造轮子或引入冲突。

**两个场景**（自动判断，不需要手动区分）：

| 场景 | 触发时机 | 输出 |
|------|---------|------|
| 接手新项目 | 首次进入仓库 | 全局架构摘要 + Starter CLAUDE.md |
| 每次需求前 | 复杂/中等需求中涉及不熟悉的模块 | 局部调用链 + 影响范围分析 |

#### 能力

**`/codebase-onboarding`** — 代码库快速上手

| 项 | 内容 |
|----|------|
| 触发时机 | 进入新项目 / 用户说「帮我了解这个项目」 |
| 工作方式 | 4 阶段：侦察（并行扫描，不读全量文件）→ 架构映射 → 约定检测 → 生成产物 |
| 输出 | Onboarding 指南（2 分钟可读完）+ Starter CLAUDE.md（≤ 100 行） |
| 核心原则 | 信任代码胜于 config；不覆盖已有 CLAUDE.md，只做增强 |

> **借鉴 Zeus**：Zeus project-scan 的「服务规范化扫描」理念——不是读每个文件，而是通过侦察建立结构认知。Zeus 的 spec 产物（service.yaml / api-contracts.md / data-models.md）对应这里的 CLAUDE.md + Onboarding 指南，只是 Zeus 更系统、面向团队共享，这里面向个人快速上手。

---

### Phase 3 — 方案设计

**目标**：形成可执行的技术方案。根据需求等级，输出对应深度的产物。

| 需求等级 | 方案深度 | 产物 |
|----------|---------|------|
| 简单 | `brief` | 轻量方案文档：背景+方案+风险（方案门禁不跳过，只是最轻） |
| 中等 | `standard`（默认） | 完整方案文档：背景+方案+接口+DB+序列图+风险 |
| 复杂 | `full` | 完整方案 + 多方案对比 + 不可逆操作标注 |

**所有等级都先出方案再编码**，区别只在深度。简单需求的 brief 方案也是编码前的质量门禁。

#### 能力

**`/tech-doc`** — 技术方案文档撰写

| 项 | 内容 |
|----|------|
| 输入 | 功能名称 / 当前会话中的 `/prd-analyze` 结果 |
| 深度 | `brief`（背景+方案+风险）/ `standard`（完整模板）/ `full`（含详细方案对比） |
| 自动生成 | 接口草稿（RESTful）、DB 表结构（含索引/注释）、Mermaid 序列图 |
| 风险输出 | 引用 `/prd-analyze` 结果或重新分析 |
| 保存 | `$OBSIDIAN_VAULT/Projects/<项目名>/tech-doc-<feature>.md` |

```
/tech-doc                      # 交互式引导，AI 根据需求等级自动选择深度
/tech-doc --from-prd           # 基于当前会话 PRD 分析结果自动生成
/tech-doc --depth=full         # 强制完整深度（复杂需求用）
```

> **借鉴 Zeus**：Zeus req-plan 的分级激活逻辑——复杂需求激活所有质量检查和多方案对比。这里用 `--depth` 参数实现分级控制：简单需求用最轻的 brief 深度，但方案门禁本身不跳过（所有等级都先出方案再编码），差异体现在深度而非有无。
>
> **与 Zeus 的差异**：Zeus 的 req-plan 依赖 team workspace 里的 spec 目录（服务规范），方案生成时会直接引用已扫描的 service.yaml 和 api-contracts.md。这里的 `/tech-doc` 在生成方案前先通过 Grep/Glob 定位相关代码，是「即时扫描」而非「持久化规范库」——换项目时无需维护 spec，代价是每次方案前需要重新扫描。

---

### Phase 4 — 编码实施

**目标**：按方案逐模块推进，随手记录关键决策，避免事后追溯。

#### 开发环境隔离（中等/复杂需求推荐）

**`/req-worktree`** — 为每个需求创建独立 git worktree，多需求并行时互不干扰。

| 项 | 内容 |
|----|------|
| 路径约定 | `$GIT_ROOT/.worktrees/<req-id>/`（建议加入 .gitignore） |
| 分支命名 | `feat/` / `fix/` / `refactor/` + req-id，从需求性质自动推断 |
| 子命令 | create / list / status / switch / clean / clean --all |
| 安全清理 | clean 前做三重合并判断（兼容 squash/rebase）+ 未提交变更检查，均需确认 |

```
/req-worktree create <req-id>   # 创建独立分支和 worktree
/req-worktree list              # 列出所有活跃 worktree 及合并状态
/req-worktree clean <req-id>    # 合并后清理（安全检查后执行）
```

> worktree 共享同一个 `.git` 目录，创建快、不复制整个仓库。合并检测兼容 squash merge，不会把已上线的分支误判为未合并。

#### 工作方式

```
每个模块完成后：
  → 在对话中标记 ✅，记录与方案的偏差（若有）

遇到方案外的情况：
  → 立即记录，纳入当日 worklog 的「决策记录」区块

代码提交前：
  → 检查是否符合项目约定（命名/格式/测试覆盖）
  → commit message 遵循 Conventional Commits
```

#### 简单需求 vs 复杂需求的编码节奏

| 等级 | 方式 | 特点 |
|------|------|------|
| 简单 | 主进程串行，一气呵成 | 改动集中，不拆子任务 |
| 中等 | 按服务/模块顺序推进 | 有联动但规模可控 |
| 复杂 | 分模块相对独立推进 | AI 协助追踪各模块状态和接口契约 |

> **借鉴 Zeus**：Zeus req-impl-v2 的「subagent 并行 + L0 独立验证」理念——AI 在编码阶段维护各模块接口契约，确保拼接时没有静默的参数不一致。这里不开 subagent，但同样要求在方案中明确接口约定，编码时对照验证。

本阶段直接使用 AI 对话进行编码，不依赖独立 skill。`/worklog` 在编码结束时记录当日工作。

---

### Phase 5 — 验证上线

**目标**：代码合并前的质量确认，以及上线后的状态跟踪。

#### 能力

**`/req-test`** — 测试方案设计（方案先行）

| 项 | 内容 |
|----|------|
| 输入 | 当前会话的 tech-doc / prd-analyze 结果 / `--from-doc=<path>` |
| 核心原则 | **方案先行**：测试点全部反向锚定技术方案里已识别的风险/接口/边界，不凭空扩展测试面 |
| 产物 | 测试点清单（每点锚定方案位置）+ 可选端到端可执行骨架 + 自运行报告 |
| 骨架设计 | 业务流转编排完整可运行；「调接口/改库/清理」等环境适配层留 `[待补全]`，跨公司迁移只改这一层 |
| 适用等级 | 简单跳过；中等出清单；复杂出清单 + 端到端骨架 |

```
/req-test                      # 基于会话方案设计测试点清单
/req-test --scaffold           # 生成端到端可执行测试骨架
/req-test --run                # 执行骨架并生成 test-report.md
```

> `/req-test` 不驱动设计、不强制先写测试——它在 `/tech-doc` 之后运行，是技术方案的下游产物。找不到方案会终止，因为没有方案就没有测试点的来源。

---

**`/req-review`** — 代码评审辅助（提 MR 前多 Agent CR）

| 项 | 内容 |
|----|------|
| 输入 | 无参数（默认当前分支 vs `origin/main`）/ 指定 commit 范围 / `--against=<branch>` / `--prd=<path>` / `--multi-agent` |
| 工作方式 | fetch → 拉三点 diff → 变更概览 → 多 Agent 分维度 CR → 汇总风险 → 需求覆盖度核查 → MR 自检清单 |
| 多 Agent CR | 4 个独立 reviewer 并行：①产品诉求满足度 ②上线隐患 ③架构与设计合理性 ④安全与代码质量 |
| 风险分级 | 高（建议修复后再提）/ 中（建议处理）/ 低（可选优化），辅助判断不强制阻断 |
| 需求覆盖度 | 有 prd-analysis.md 上下文时，对照任务拆解逐项核查；无上下文则跳过 |
| 可选输出 | MR 描述草稿（需人工核实后使用） |

```
/req-review                    # 当前分支 vs origin/main，diff 大/复杂时自动派多 Agent
/req-review --multi-agent      # 强制 4 维度多 Agent 并行 CR
/req-review --prd=./prd.md     # 附带 PRD，做需求覆盖度检查
```

> `/req-review` 用 `origin/main`（fetch 后）而非本地 `main` 作对比基准，避免本地落后导致 diff 把他人已合并改动误算进来。多 Agent CR 各 reviewer **独立评审**，避免自我确认；小改动主会话单审更快。

#### 自检清单（根据需求等级裁剪，`/req-review` 自动生成）

```
代码完成后：
  □ 单元测试覆盖核心逻辑（中等/复杂必须；简单可选）
  □ 接口测试通过（联调验证）
  □ 对照 PRD 中的边界条件和异常场景逐项确认
  □ 安全项：权限控制、输入校验、敏感字段脱敏
  □ 对照 /prd-analyze 的风险清单，逐项确认已处理

提 MR 前：
  □ commit message 规范（Conventional Commits）
  □ 关联需求/issue 链接
  □ 描述清楚「改了什么」和「为什么这么改」
  □ 新增/变更接口已更新 API 文档或注释

上线后：
  □ 运行 /req-done 记录上线状态并归档（见 Phase 6）
  □ 若有线上异常，记录到 worklog 的「阻塞」区块
```

> **借鉴 Zeus**：Zeus 的「质量门禁」分级——复杂需求有 Sonar 扫描和测试方案强制要求，简单需求可跳过*测试方案*（但方案文档门禁所有等级都保留）。这里用 `/req-review` 的风险分级（高/中/低）+「可选/建议/必须」标注实现同样的分级门禁效果，不依赖平台工具。

---

### Phase 6 — 归档沉淀

**目标**：将工作过程转化为可被检索的知识，而不是让它随会话消失。

这是整个工作流中**唯一每日必须执行**的阶段，其他阶段按需触发。

#### 日常节奏

```
每天开始（可选）：
  /standup
  → 自动读取昨日 worklog + 飞书昨日日历
  → 自动拉取今日飞书日程 + 待办任务
  → 输出 3 句话站会稿

每天结束（必须）：
  /worklog
  → 自动采集：git log（今日提交）+ 飞书日历（今日会议）+ 飞书任务（已完成）
  → 手动补充：方案决策、踩坑记录、明日计划
  → 写入 Obsidian Daily Notes

每周结束：
  /weekly
  → 自动三路采集（Obsidian worklog + git log + 飞书本周数据）
  → 汇总生成周报（完成工作 / 下周计划 / 阻塞风险 / 本周数据）
  → 写入 Obsidian Weekly Notes
```

#### 需求收尾归档（每个需求上线后执行一次）

**`/req-done`** — 需求收尾归档，是本工作流的 retro 生成器。

| 项 | 内容 |
|----|------|
| 输入 | req-id（裸标识或完整分支名） |
| 工作方式 | 验证合并（三重判断，兼容 squash/rebase）→ 收集 git 数据 → 生成 retro → 写入 Obsidian → 清理 worktree → 追加 worklog |
| retro 内容 | 基本信息 + 数据摘要 + 需求背景 + 技术决策 + 踩坑记录 + 改进点 + 关联文档 |
| 自动生成部分 | 用 `> [自动生成，请确认]` 标注，需人工审阅补充 |
| 归档位置 | `$OBSIDIAN_VAULT/Projects/<领域>/<req-id>/retro.md` |

```
/req-done <req-id>              # 标准收尾
/req-done <req-id> --dry-run    # 预览 retro，不写文件
/req-done <req-id> --skip-clean # 跳过 worktree 清理
```

> `/req-done` 的合并验证兼容 squash / rebase merge：不只用 `git branch --merged`（squash 后会误判为未合并），还会用 `git cherry` 和 merge commit 关键字兜底判断。

#### 经验沉淀（按需）

```
本次需求中有超出 retro 范围、值得沉淀为通用知识的技术点：
  /note → 归档到 Obsidian Resources（技术知识）或 Areas（持续关注的领域）

需要把笔记发布到飞书知识库（与团队共享）：
  /note-publish → 单篇/批量推送，自动转换格式

需要把 Inbox 里的散记整理归档：
  /note-review → 扫描 Inbox，建议 PARA 归档位置，找出孤立笔记
```

> **借鉴 Zeus**：Zeus 的「需求 retro」（req-done 生成回顾文档）理念——把每次需求的决策和偏差系统化记录。这里由 `/req-done` 直接对应实现（生成 retro + 清理 worktree + 追加 worklog），`/worklog` 承接日常过程记录，`/note` 承接超出单需求范围的经验提炼。区别在于不依赖 TAPD 需求 ID，用 req-id + Obsidian 目录组织。

---

## 四、需求分级对应的流程完整对照

> 借鉴 Zeus `zeus-flow-by-complexity.md` 的对照表格式，清楚看出每个步骤在哪个等级被激活。

```
步骤                          简单        中等        复杂
─────────────────────────────────────────────────────────
/req 入口判级                  ✅          ✅          ✅
/prd-analyze                  --risk 快扫  完整分析    完整+多Agent评审
/codebase-onboarding          可选         推荐        必须（多Agent侦察）
/req-worktree create          可选         推荐        必须
/tech-doc 头脑风暴(--brainstorm) 跳过        可选        建议
/tech-doc 技术方案             跳过         standard    full
  方案包含：背景+目标           —           ✅          ✅
  方案包含：接口设计            —           ✅          ✅
  方案包含：DB 设计             —           ✅          ✅
  方案包含：多方案对比          —           —           ✅
  方案包含：不可逆操作标注      —           —           ✅
  方案包含：影响面分析          —           —           ✅
方案人工确认                   跳过         建议        必须（质量门禁#1）
/req-test 测试方案             跳过         清单        清单+端到端骨架
编码实施                       串行，快     按模块顺序  分模块并行推进
/req-review 提 MR 前自检       简短(单Agent) 完整        完整+多Agent CR
/req-done 收尾归档 + retro     追加一条     完整 retro  完整 retro+上线状态
/note 经验沉淀                 可选         可选         建议
─────────────────────────────────────────────────────────
```

---

## 五、Skill 速查表

| Skill | 触发 | 阶段 | 说明 |
|-------|------|------|------|
| `req` | `/req` | 全流程入口 | 统一入口：判等级 → 输出路线图 → 逐步引导；`--status` 查在途需求总览 |
| `prd-analyze` | `/prd-analyze` | Phase 1 | PRD 技术解读，自动推断需求等级 |
| `codebase-onboarding` | `/codebase-onboarding` | Phase 2 | 代码库快速上手，4 阶段扫描 |
| `tech-doc` | `/tech-doc` | Phase 3 | 技术方案文档，支持 brief/standard/full |
| `req-worktree` | `/req-worktree` | Phase 4 | git worktree 管理，隔离并行开发 |
| `req-test` | `/req-test` | Phase 5 | 测试方案设计（方案先行）+ 可执行骨架 + 自运行报告 |
| `req-review` | `/req-review` | Phase 5 | 代码评审辅助，多 Agent 分维度 CR + MR 自检清单 |
| `req-done` | `/req-done` | Phase 6 | 需求收尾归档，生成 retro + 清理 worktree + 追加 flow-metrics |
| `flow-retro` | `/flow-retro` | 元层/监控 | 流程效果复盘，读 flow-metrics 算等级判定/风险命中/返工三指标 |
| `worklog` | `/worklog` | Phase 6 | 日终工作记录，三路自动采集 |
| `standup` | `/standup` | Phase 6 | 站会稿，自动读昨日数据 |
| `weekly` | `/weekly` | Phase 6 | 周报，三路自动汇总 |
| `note` | `/note` | Phase 6 | 知识笔记，PARA 分类 |
| `note-review` | `/note-review` | Phase 6 | 笔记整理，扫描 Inbox |
| `note-publish` | `/note-publish` | Phase 6 | Obsidian 笔记推送到飞书知识库 |
| `req-board` | `/req-board` | 元层/可视化 | 研发需求全景看板 + 内置 agent 工作台（唯一含可执行资产，需 Node.js，可选增强） |

---

## 六、与 Zeus / 司南的设计异同

### 借鉴的核心理念

| 来源 | 借鉴点 | 在本工作流的体现 |
|------|--------|----------------|
| Zeus | 三级需求分级，复杂度决定流程深度 | `/prd-analyze` 自动推断等级，流程按等级裁剪 |
| Zeus | PRD 质量门禁（先检查 PRD 再编码） | Phase 1 强制执行，中等/复杂需求的方案是质量门禁 |
| Zeus | 方案自检（Step 6.5）防止方案漏洞 | `/tech-doc` 输出时内置风险检查和边界条件核对 |
| Zeus | project-scan 建立服务规范底座 | `/codebase-onboarding` 承担同等职责，以 CLAUDE.md 落地 |
| Zeus | req-done retro 沉淀需求经验 | `/req-done` 直接对应：验证合并 + 生成 retro + 清理 worktree + 追加 worklog |
| Zeus | 需求隔离开发（分支/工作区） | `/req-worktree` 用 git worktree 实现多需求并行隔离，合并后一键清理 |
| Zeus | req-review 提交前质量把关 | `/req-review` 拉 diff 做风险分级 + 需求覆盖度 + MR 自检清单 |
| 司南 | 工作流可视化，聚合多个数据源到单一面板 | `/standup` / `/worklog` / `/weekly` 聚合多路数据输出单一文档；`/req-board` 更进一步——浏览器全景看板把在途流水/领域库/趋势聚合到单页，并升级为「AI 运行态」闭环：内置 agent 可在选中需求的 worktree 里直接驱动 coding，不再是纯只读文档聚合 |
| 司南 | HITL（Human-in-the-Loop）决策卡点 | 方案确认、复杂需求的 PRD 边界确认，都是人工卡点 |
| Superpowers | 头脑风暴门禁（编码前强制发散） | `/tech-doc --brainstorm`：方案设计前先发散，一次一问，给 2-3 个候选方案再收敛。默认关闭，复杂/心里没底时开 |
| Superpowers | TDD（测试驱动） | **改造为「方案先行」**：`/req-test` 不驱动设计、不强制先写 bad case，而是在方案定稿后针对方案的风险/接口/边界设计测试点，避免过度侧重测试而忽略方案本身 |
| Superpowers | subagent 并行 | **只用于研究/评审，不用于编码**：`/codebase-onboarding` 多 Agent 并行侦察、`/prd-analyze` 多 Agent 分维度评审、`/req-review` 4 维度独立 CR；行编码仍串行 |

### 刻意不引入的 Zeus 能力

| Zeus 能力 | 不引入的原因 |
|-----------|-------------|
| team.yaml 团队配置 + 多团队 workspace | 个人工作流不需要团队隔离，换公司直接用新仓库 |
| TAPD MCP 自动拉取需求 | 公司内网工具，不可迁移；改用手动传入 PRD |
| spec/ 持久化服务规范库 | 维护成本高；用 CLAUDE.md 按需生成替代 |
| subagent 并行**编码**（req-impl-v2） | 个人项目改动规模有限，串行足够；并行拼接的接口契约风险大于收益。注意：subagent 用于**研究/评审**（onboarding 侦察、PRD 评审、CR）是引入的，只有行编码不并行 |
| Sonar 扫描集成 | 公司平台依赖，不可迁移 |
| zeus-release / plugin marketplace | 团队协作能力，个人工作流不需要 |

---

## 七、通用性说明

这套工作流**不依赖任何公司内网工具**。

| 数据来源 | 依赖 | 失败处理 |
|----------|------|----------|
| git 提交记录 | 本地 git | 非 git 仓库时静默跳过 |
| 飞书日历/任务 | lark-cli（官方开源） | 未安装/未登录时静默跳过 |
| 个人知识库 | Obsidian + 环境变量 | 未配置时只输出内容，不写文件 |
| PRD 文档 | 文件路径 / URL / 粘贴 | 三种方式任选 |

**换公司时**：
- 飞书 → 其他协作工具：修改 lark-worklog skill 中的数据拉取命令
- TAPD → Jira/Linear：不影响，/prd-analyze 只读文档内容
- 公司代码库：/codebase-onboarding 无依赖，换仓库立即可用

---

## 八、环境准备

```bash
# 1. 安装 collinSkill
git clone https://github.com/collinKuiyu/collinSkill.git ~/collinSkill
cd ~/collinSkill && ./install.sh

# 2. 配置 Obsidian vault（写入 ~/.zshrc 或 ~/.bashrc）
export OBSIDIAN_VAULT="$HOME/Documents/ObsidianVault"
export OBSIDIAN_DAILY="Journal/Daily"
export OBSIDIAN_WEEKLY="Journal/Weekly"

# 3. 初始化 vault 目录结构
mkdir -p "$OBSIDIAN_VAULT"/{Projects,Areas,Resources,Archive,Journal/{Daily,Weekly},Inbox}

# 4. 可选：安装 lark-cli（飞书数据来源）
# 参考 https://github.com/larksuite/cli
lark-cli auth login
```

---

## 九、全链路实操走查（照着敲一遍）

> 以一个中等需求「用户头像上传」为例，串起从需求进入到归档的每一步。你不需要记命令，`/req` 每步都会把下一条完整命令喂给你；下面是把整条链路摊开看的样子。

### 中等需求：一条命令启动，逐步引导

```
你：/req 用户头像上传，支持 jpg/png，替换旧头像

AI：判定为【中等】需求（涉及 2 服务 / 无不可逆操作），确认？
    → 回车确认，AI 生成 req-id: user-avatar-upload，输出 6 步路线图，
      并立即执行 Step 1（/prd-analyze）

Step 1  /prd-analyze
    → 输出：核心需求 + 风险清单 + 等级确认 + 任务拆解 + 接口建议
    → 产物：Projects/用户中心/user-avatar-upload/prd-analysis.md
    → next-step 提示：直接复制 /req-worktree create user-avatar-upload

Step 2  /req-worktree create user-avatar-upload
    → 创建 feat/user-avatar-upload 分支 + .worktrees/user-avatar-upload/
    → next-step 提示：/tech-doc --from-prd

Step 3  /tech-doc --from-prd
    → 基于 prd-analysis 生成方案：背景+方案+接口+DB+序列图+风险
    → Step 5.5 方案自检 → Step 5.6 无（standard 深度）
    → 方案确认后才编码（质量门禁 #1）
    → next-step 提示：/req-test

Step 4  /req-test
    → 从方案抽取测试锚点（风险/接口/边界），输出测试点清单
    → 产物：test-plan.md（测试点全部锚定方案位置）
    → next-step 提示：进 worktree 编码，完成后 /req-review

Step 5  编码实施 → /req-review
    → diff > 200 行或复杂时自动派 4 维度多 Agent CR
    → 输出分级风险清单 + 需求覆盖度 + MR 自检清单
    → 修复高优先级风险后重跑确认，再提 MR

Step 6  /req-done user-avatar-upload
    → 验证合并（三重判断）→ 收集数据 → 生成 retro → 清理 worktree → 追加 worklog
    → 产物：Projects/用户中心/user-avatar-upload/retro.md
```

### 复杂需求：多出的环节

复杂需求在上面基础上，前置 `/codebase-onboarding`（多 Agent 侦察），方案阶段加 `--brainstorm` 和 `--depth=full`，测试出端到端骨架，CR 强制多 Agent：

```
/req <复杂需求>
  → /codebase-onboarding            多 Agent 并行侦察，建架构底座
  → /prd-analyze                    多 Agent 分维度评审 + PRD 边界和 PM 对齐
  → /req-worktree create <req-id>
  → /tech-doc --depth=full --brainstorm   先发散 2-3 方案再收敛，出完整方案
  → /req-test --scaffold            端到端可执行骨架（补全环境适配层后 --run）
  → 分模块编码 → /req-review --multi-agent   4 维度独立 CR
  → /req-done <req-id>
```

### 简单需求：轻量五步

```
/req <简单需求>
  → /prd-analyze --focus=risk        轻量澄清（摘要+风险+等级确认），无升级则
  → /req-worktree create <req-id>     建独立分支
  → /tech-doc --from-prd --depth=brief  轻量方案（门禁，确认后编码）
  → 按方案编码
  → /req-done <req-id>                验证归档
```

> 简单需求也「方案先行」，只是方案用最轻的 brief 深度、跳过 /req-test。

### 可选能力「什么时候开」速查

> 这几个参数默认不开，记不住也没关系——`/req` 会在对应等级自动带上。手动使用时参照下表：

| 能力 | 命令 | 什么时候开 |
|------|------|----------|
| 头脑风暴 | `/tech-doc --brainstorm` | 一个需求有多种做法、心里没底时。默认关，复杂需求 `/req` 自动带 |
| 端到端测试骨架 | `/req-test --scaffold` | 需求有完整业务流转、想自运行验证时。复杂需求推荐 |
| 执行测试 | `/req-test --run` | 骨架的 `[待补全]` 环境适配层补全后 |
| 多 Agent CR | `/req-review --multi-agent` | diff 大 / 跨多模块 / 想深审时。>200 行自动触发 |
| 强制单 Agent | `/req-review --single` | 小改动想跳过多 Agent、主会话快审时 |
| 在途需求总览 | `/req --status` | 多需求并行，想一眼看清每个走到哪一步时（只读，不改文件） |

---

## 十、流程自监控：如何判断这套流程的效果与迭代路径

> 这套流程是个人设计的，没有团队平台出报表——监控靠**流程自身沉淀的结构化数据**反推。核心思路：不看「用了几次 skill」，而看**事前预测和事后现实的差距**，差距缩小 = 流程在变准。

### 监控闭环

```
每个需求走完 /req-done
   └─ 自动追加一行 metrics 到 flow-metrics.jsonl（单独的监控日志文件）
      字段：等级 / 预估耗时 / 实际耗时 / 规模 / 事前风险数 / 实际踩坑数 / CR风险数 / fix数
   └─ 每满 5 行提示：该跑 /flow-retro 复盘了

需要复盘时（手动 or 被提示）
   └─ /flow-retro 读 flow-metrics.jsonl，算三项核心指标 → 出健康报告
   └─ 报告归档到 Journal/flow-retro-<日期>.md，供跨轮次趋势对比
```

### 三项核心指标

| 指标 | 算法 | 反映什么 |
|------|------|---------|
| **等级判定准确率** | 实际耗时是否落在 `/req` 判定等级的区间内 | 流程的校准度。系统性偏差 → 六信号表阈值要调 |
| **风险命中率** | 事前识别的中高风险数 vs retro 实际踩坑数 | 事前分析的有效性。太低=过度保守浪费 token，漏网多=分析有盲区 |
| **返工率** | fix commit 占比 + CR 高优先级风险拦截效果 | 质量门禁是否真的起作用 |

### 监控数据源：flow-metrics.jsonl

- **路径**：`$OBSIDIAN_VAULT/Journal/flow-metrics.jsonl`，未配 Obsidian 降级到仓库 `.claude/flow-metrics.jsonl`
- **写入方**：只有 `/req-done`（每个需求唯一出口，天然锚点），一行一个需求
- **读取方**：只有 `/flow-retro`（只读分析，不改日志）
- **缺失字段填 `null`**：保证每个需求都有记录，采集失败不阻断收尾

### 迭代路径判断原则

**看趋势，不看单点**——一个需求超时可能是需求本身的问题，连续两轮同类指标恶化才是流程问题。

| 观察到 | 该动哪里 |
|--------|---------|
| 等级判定准确率逐轮上升 | 阈值微调即可，不用大改 |
| 风险命中率稳定、无新类型踩坑 | prd-checklist 可以冻结 |
| 返工率下降 | CR 维度保持 |
| 某指标连续两轮恶化 | 重点改对应 skill 的**根因**，别打补丁 |
| 所有指标平稳良好 | 流程进入稳态，停止折腾，专注做需求 |

> **反模式**：因单次异常数据就大改流程。改流程遵循「连续两轮恶化才动，且改根因不打补丁」。

## 十一、领域知识沉淀层：把一次性分析变成长期资产

### 解决什么问题

前面的流程是「需求视角」：三轮分析（需求分析 / 现状代码分析 / 业务流程分析）的成果全落在 `Projects/<领域>/<req-id>/` 这个**一次性目录**里。需求做完，知识跟着目录封存。做同域第 N 个需求时，前 N-1 次积累的领域认知取不回来，代码库还要重新摸底。

领域沉淀层补一条 `Projects → Areas` 的**知识回流通道**：把可复用的知识按领域累积到 `Areas/<领域>/`，与 Projects 并存。

### 三条轨道 ↔ 三轮分析

| 领域轨道文件 | 数据来源 | 沉淀什么 |
|-------------|---------|---------|
| `需求流水.md` | `/prd-analyze` | 每个需求一条：日期/req-id/摘要/等级/关键风险 + 回链 Projects |
| `代码实现.md` | `/codebase-onboarding` + `/tech-doc` | 按集群分节的技术栈/架构/关键接口/DB 设计/工程化约定 |
| `业务规则.md` | `/tech-doc` + `/prd-analyze` | 核心状态机、关键流程图（Mermaid）、业务规则条目、边界约束 |

外加 `README.md` 作领域画像入口，双链串起另三个文件。结构为「一域一目录四文件」，规范见 `skills/prd-analyze/references/area-kb-spec.md`。

### 回流通道图

```
                    ┌─ /prd-analyze ─────→ 需求流水.md
Projects/<领域>/    ├─ /codebase-onboarding → 代码实现.md（按集群标注）
  <req-id>/  ───────┤                        ↑
（需求视角，一次性）  └─ /tech-doc ──────────→ 代码实现.md（接口/DB）
                                            └→ 业务规则.md（状态机/流程/规则）

                         Areas/<领域>/（领域视角，跨需求长期累积）
```

### 三个关键设计

1. **自动写 + 告知**：每轮分析结束自动增量写入领域库（append/merge，不重写），末尾明确告知落点。无需二次确认，事后可在 Obsidian 手改。
2. **一领域可横跨多集群**：`代码实现.md` 按 `## 集群：<名称> (repo: xxx)` 分节，同一领域的不同仓库互不混淆。
3. **降级静默**：`$OBSIDIAN_VAULT` 未配置则静默跳过沉淀，不阻断主流程——保持 provider-neutral 与跨机器可迁移。

### 与 flow-retro（第十节）的分工

两者都是「元层」，但视角正交，不重叠：

| 层 | 回答的问题 | 数据 |
|----|-----------|------|
| 领域沉淀层（本节） | **域内积累了什么知识** | Areas/<领域>/ 四文件 |
| 流程监控层（第十节） | **流程本身好不好用** | Journal/flow-metrics.jsonl |

