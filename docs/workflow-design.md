# 个人研发工作流设计文档

> **定位**：基于转转 Zeus（Agent-first 研发引擎）和 Compass（司南）工作流，
> 结合个人 collinSkill 知识管理体系，构建一套从需求进入到代码归档的完整个人研发工作流。
>
> **受众**：个人开发者，适用于转转或同类公司研发场景，可随团队迁移。

---

## 一、整体架构

### 1.1 三层组合

```
┌─────────────────────────────────────────────────────────┐
│  Compass / 司南（工作流运行时 · 可视化看板）            │
│  负责：需求可视化、HITL 确认点、任务流状态跟踪          │
├─────────────────────────────────────────────────────────┤
│  Zeus-core（Agent-first 研发引擎）                      │
│  负责：需求 → 方案 → 代码 → 测试 → 归档 全链路自动化   │
├─────────────────────────────────────────────────────────┤
│  collinSkill（个人知识与工作管理）                      │
│  负责：工作记录、周报、笔记沉淀、文档撰写              │
└─────────────────────────────────────────────────────────┘
```

### 1.2 数据流向

```
飞书需求 / TAPD          → Zeus req-init     → 需求工作区
需求工作区               → Zeus req-plan     → 技术方案文档
技术方案 + 代码库        → Zeus req-impl     → Worktree 代码变更
代码变更                 → Zeus req-test/sonar → 质量验证
质量通过                 → Zeus req-done     → 合并归档
────────────────────────────────────────────────────
全程工作记录             → collinSkill worklog → Obsidian Daily Notes
周维度汇总               → collinSkill weekly  → 周报（三路来源）
新项目接手               → collinSkill codebase-onboarding → 架构摘要
```

---

## 二、工作流能力清单

### 2.1 需求理解阶段

| 能力 | 工具/Skill | 说明 |
|------|------------|------|
| 初始化需求工作区 | `zeus /req-init` | 从 TAPD/飞书/大神拉取 PRD，创建标准目录结构 |
| PRD 质量检查 | `zeus /req-prd-check` | 识别 PRD 模糊点，输出待确认问题清单 |
| PRD 草稿生成 | `zeus /req-prd-draft` | 用一句话或 BRD 驱动 AI 生成结构化 PRD |
| PRD 内容探索 | `zeus /req-prd-explore` | 深度阅读 PRD，提炼技术关键词和约束 |
| 飞书需求拉取 | `lark-worklog（自动）` | worklog/standup 自动从飞书日历/任务拉取今日安排 |
| PRD 技术分析 | `collinSkill /prd-analyze` | 去掉产品话术，输出面向开发的技术摘要 + 风险清单 |

### 2.2 技术方案阶段

| 能力 | 工具/Skill | 说明 |
|------|------------|------|
| 生成技术方案 | `zeus /req-plan` | 分析影响范围，生成 `plan.md` + 各服务 `{service}-impl.md` |
| 轻量方案（小需求） | `zeus /req-plan --light` | 跳过深度 spec 阅读，快速出方案 |
| 方案文档撰写 | `collinSkill /tech-doc` | 标准模板：背景/对比/接口/数据库/风险/上线计划 |
| 方案沉淀到笔记 | `collinSkill /note` | 将技术方案归档到 Obsidian Resources 或 Projects |
| 代码库快速理解 | `collinSkill /codebase-onboarding` | 入职新项目/服务时：4 阶段扫描 → 架构摘要 + CLAUDE.md |

### 2.3 代码实施阶段

| 能力 | 工具/Skill | 说明 |
|------|------------|------|
| 初始化 Worktree | `zeus /req-worktree` | 为每个服务创建独立 git worktree，主干代码只读 |
| 代码实施 | `zeus /req-impl` | 严格按 `{service}-impl.md` 步骤逐步执行，每步标记 ✅ |
| 代码实施（指定服务） | `zeus /req-impl <service>` | 只实施指定服务，适合多服务需求分批推进 |
| 提交代码 | `zeus /req-commit` | 生成规范 commit message，暂存到 worktree 分支 |
| 推送代码 | `zeus /req-push` | 推送 worktree 分支到远端，自动创建 MR |
| 代码评审 | `zeus /req-review` | 对当前变更做质量自评，输出评审建议 |

### 2.4 测试与质量阶段

| 能力 | 工具/Skill | 说明 |
|------|------------|------|
| 测试计划 | `zeus /req-test-plan` | 基于需求和方案，生成测试用例矩阵 |
| 测试代码生成 | `zeus /req-test-gen` | 生成单元测试 / 接口测试代码 |
| Sonar 扫描 | `zeus /req-sonar` | 触发 Sonar 静态分析，处理扫描结果 |
| Bug 修复 | `zeus /req-bug` | 基于 bug 描述，定位根因并修复 |
| 热修复 | `zeus /req-hotfix` | 线上紧急问题快速修复流程 |

### 2.5 收尾与归档阶段

| 能力 | 工具/Skill | 说明 |
|------|------------|------|
| 需求收尾 | `zeus /req-done` | 验证合并状态 → 清理 worktree → 归档需求（需二次确认） |
| 工作记录归档 | `collinSkill /worklog` | 自动采集 git + 飞书 + 手动，写入 Obsidian Daily Notes |
| 周报生成 | `collinSkill /weekly` | 三路自动采集（worklog + git log + 飞书），汇总生成周报 |
| 站会准备 | `collinSkill /standup` | 自动读昨日 worklog + 飞书，生成 30 秒站会稿 |
| 知识沉淀 | `collinSkill /note` | 将本次需求的技术决策、踩坑经验归档到 Obsidian |

### 2.6 项目扫描与基线建立

| 能力 | 工具/Skill | 说明 |
|------|------------|------|
| 单项目扫描 | `zeus /project-scan` | 全自动扫描单个服务，建立 spec 基线（api/model/mq/业务逻辑） |
| 系统级扫描 | `zeus /system-scan` | 跨服务业务串联，建立系统级调用和数据流视图 |
| 扫描更新 | `zeus /zeus-batch-scan` | 批量扫描多个服务，增量更新 spec 文档 |

---

## 三、标准工作流（完整需求）

适用于：功能迭代、新功能、多服务联动需求。

```
① 需求进入
   ├─ 有 TAPD ID        → /req-init <TAPD_ID>
   ├─ 只有飞书链接       → /req-init（自动从飞书拉取）
   └─ 无正式需求         → /req-prd-draft → /req-prd-check → /req-init

② 需求理解
   ├─ /prd-analyze      → 输出技术摘要 + 风险清单（个人视角）
   └─ /req-prd-check    → 输出待确认问题清单（发给 PM 对齐）

③ 技术方案
   ├─ /req-plan         → plan.md + {service}-impl.md
   └─ /tech-doc         → 可选：输出可用于评审的完整方案文档

④ 代码实施
   ├─ /req-worktree     → 初始化各服务 worktree
   ├─ /req-impl         → 按步骤实施代码
   ├─ /req-review       → 代码自评
   └─ /req-commit       → 规范提交

⑤ 测试与质量
   ├─ /req-test-plan    → 测试矩阵
   ├─ /req-test-gen     → 生成测试代码
   ├─ /req-sonar        → Sonar 扫描
   └─ /req-bug          → 修复问题

⑥ 上线与归档
   ├─ /req-push         → 推送 + 创建 MR
   ├─ /req-done         → 合并确认 + worktree 清理（手动触发 + 二次确认）
   ├─ /worklog          → 今日工作记录（自动采集三路）
   └─ /note             → 沉淀技术决策和踩坑经验
```

---

## 四、轻量工作流（小需求 / 文案 / 配置变更）

适用于：文案修改、开关配置、轻量样式调整、单点 bug 修复。

```
① 需求进入
   └─ /req-init + Compass 轻量模式（跳过完整 PRD 审查）

② 快速方案
   └─ /req-plan --light（跳过深度 spec 阅读）

③ 直接实施
   ├─ /req-impl
   └─ /req-commit

④ 快速归档
   ├─ /req-push → MR
   ├─ /req-done
   └─ /worklog（追加一条记录）
```

---

## 五、新项目接手工作流

适用于：入职新公司/团队、接手存量服务、开始参与新项目。

```
① 代码库理解
   └─ /codebase-onboarding  → 架构摘要 + Starter CLAUDE.md
      （4 阶段：侦察 → 架构映射 → 约定检测 → 产出 onboarding 指南）

② 服务基线建立
   ├─ /project-scan <repo>  → 建立单服务 spec（api/model/mq/业务逻辑）
   └─ /system-scan          → 跨服务调用关系和业务串联

③ 知识沉淀
   ├─ /note                 → 记录架构理解、关键设计决策
   └─ /tech-doc             → 可选：输出服务说明文档
```

---

## 六、日常工作节奏

### 晨间（每日开始）

```
/standup
  → 自动读取昨日 worklog + 飞书昨日日历
  → 拉取今日飞书日程 + 待办任务
  → 输出 3 句话站会稿
```

### 日中（开发过程中）

```
开发过程中：
  Zeus 负责代码实施全流程（worktree → impl → commit → push）
  Compass 看板跟踪需求进度和确认点

遇到卡点时：
  /req-correction   → 方案纠正（偏差修正）
  /req-bug          → bug 定位与修复
```

### 日终（收工前）

```
/worklog
  → 自动采集：git log（今日提交）+ 飞书日历（今日会议）+ 飞书任务（已完成）
  → 手动补充：会议结论、技术决策、明日计划
  → 写入 Obsidian Daily Notes
```

### 周终（周五）

```
/weekly
  → 自动三路采集：Obsidian worklog（5天）+ git log（本周）+ 飞书（本周日历/任务）
  → 汇总生成周报（开发工作 / 协作 / 文档 / 本周数据）
  → 写入 Obsidian Weekly Notes
  → 可选：输出飞书纯文本版本
```

---

## 七、工具依赖清单

| 工具 | 安装方式 | 用途 |
|------|----------|------|
| **Compass CLI** | `npm install -g @zz-cycle/ai-compass` | 工作流运行时、可视化看板 |
| **Zeus-core plugin** | `compass plugin install claude` | Claude Code 接入 Zeus 工作流 |
| **lark-cli（官方）** | 参考 larksuite/cli | 飞书日历/任务/文档 数据拉取 |
| **Obsidian** | obsidian.md | 个人知识库（worklog / 笔记 / 周报 存储） |
| **collinSkill** | `./install.sh`（本仓库） | 个人 skill 集：worklog/weekly/standup/note/tech-doc/codebase-onboarding |

### 环境变量

```bash
# Obsidian vault 路径（collinSkill 全部 skill 依赖）
export OBSIDIAN_VAULT="$HOME/Documents/ObsidianVault"
export OBSIDIAN_DAILY="Journal/Daily"
export OBSIDIAN_WEEKLY="Journal/Weekly"
```

---

## 八、数据存储结构

```
~/
├── CompassWork/                     # Compass 工作目录
│   ├── config.json
│   ├── tasks/
│   │   └── {TAPD_ID}-{title}/       # 需求过程文件
│   └── services.json

├── {team-workspace}/                # Zeus 团队工作区（每团队一个 git 仓库）
│   ├── code/                        # 源码镜像（只读）
│   │   ├── {service-a}/
│   │   └── {service-b}/
│   ├── requirements/                # 需求工作区
│   │   └── {TAPD_ID}-{title}/
│   │       ├── README.md
│   │       ├── prd.md
│   │       ├── plan.md
│   │       ├── {service}-impl.md
│   │       └── worktrees.yaml
│   ├── spec/                        # 服务 spec（project-scan 产物）
│   │   └── domain/{域}/{服务}/
│   │       ├── service.yaml
│   │       ├── api-contracts.md
│   │       ├── data-models.md
│   │       └── business-notes.md
│   └── team.yaml                    # 团队配置

└── Documents/ObsidianVault/         # 个人知识库（collinSkill 目标目录）
    ├── Journal/
    │   ├── Daily/YYYY-MM-DD.md      # worklog 归档
    │   └── Weekly/YYYY-WXX.md       # 周报归档
    ├── Projects/{项目名}/
    │   ├── prd-analysis.md          # /prd-analyze 产物
    │   └── tech-doc-*.md            # /tech-doc 产物
    ├── Resources/技术/               # /note 沉淀的技术笔记
    └── Inbox/                        # 未整理临时存放
```

---

## 九、能力边界与分工

| 维度 | Zeus | Compass | collinSkill |
|------|------|---------|-------------|
| 需求驱动 | ✅ TAPD/大神/飞书 自动拉取 | ✅ 可视化看板展示 | ❌ |
| 代码实施 | ✅ 全自动，worktree 隔离 | ✅ 流程监控 | ❌ |
| 测试生成 | ✅ 自动生成单测/接口测试 | ❌ | ❌ |
| 工作记录 | ❌ | ❌ | ✅ 三路自动采集 |
| 周报生成 | ❌ | ❌ | ✅ worklog+git+飞书 |
| 站会稿 | ❌ | ❌ | ✅ 自动汇总 |
| 知识笔记 | ❌ | ❌ | ✅ PARA 方法 |
| 技术文档 | 方案文档（prd/plan/impl） | ❌ | ✅ 可评审的技术方案 |
| 新项目上手 | ✅ project-scan（服务视角） | ❌ | ✅ codebase-onboarding（开发者视角） |
| 公司外通用性 | ❌ 转转内网依赖 | ❌ 转转内网依赖 | ✅ 完全通用 |

---

## 十、待完善事项

- [ ] **Compass × collinSkill 联动**：Compass 任务完成后自动触发 `/worklog` 记录（通过 hook 或脚本实现）
- [ ] **Zeus req-done 后自动触发 /note**：将本次需求的技术决策自动归档到 Obsidian
- [ ] **跨公司迁移方案**：collinSkill 部分完全通用，Zeus/Compass 在新公司需要替换为等价工具后重新映射
- [ ] **lark-worklog 数据源对接**：确认 lark-cli 在当前账号下的权限和可拉取的数据范围
