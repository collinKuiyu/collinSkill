---
name: tech-doc
description: 技术方案文档撰写。当用户需要写技术设计文档、方案评审文档、架构设计文档时触发。基于标准模板，引导补全关键信息，输出可直接用于评审的 Markdown 文档。
trigger: /tech-doc
argument-hint: "[feature-name]  例如: /tech-doc 用户积分体系, /tech-doc 订单状态机重构"
---

# /tech-doc — 技术方案文档

引导撰写结构化技术方案，输出可用于评审的 Markdown 文档。

## 使用方式

```
/tech-doc <功能名称>               # 新建技术方案（默认 standard 深度）
/tech-doc <功能名称> --depth=full  # 完整版：含多方案对比、不可逆操作标注、影响面分析
/tech-doc --from-prd               # 基于当前对话中的 PRD 分析结果生成
/tech-doc --template only          # 只输出空白模板
```

## 执行流程

### Step 1 — 收集基本信息

若未提供功能名称，询问：

1. 功能名称 / 文档标题
2. 背景：解决什么问题，为什么现在做
3. 技术栈（若在项目上下文中可自动检测）

若当前对话中已有 `/prd-analyze` 的分析结果，自动复用。

### Step 2 — 选择文档深度

| 选项 | 适用场景 | 包含章节 |
|------|----------|----------|
| `brief` | 小改动 / 快速决策 | 背景、方案、风险 |
| `standard`（默认）| 普通需求 | 完整模板 |
| `full` | 大型系统 / 架构变更 / 方案分歧 | 完整模板 + 多方案对比 + 不可逆操作标注 + 影响面分析 |

若当前对话中有 `/prd-analyze` 输出的需求等级，自动建议对应深度（不强制）：
- 简单 → 建议 `brief`
- 中等 → 建议 `standard`
- 复杂 → 建议 `full`

### Step 3 — 填充模板

参考 `references/tech-doc-template.md`，逐节填充内容。

`full` 深度在 `standard` 全部章节基础上，额外增加三节（插入在「方案设计」和「详细设计」之间）：
详见 `references/tech-doc-full-extra.md`。

对于有多个可选方案的部分（如「方案选型」），主动给出 2-3 个对比选项，分析优劣。

### Step 4 — 自动补全技术细节

根据功能描述，自动推导并草拟：

- **接口设计**：RESTful API 草稿（路径、方法、参数、返回值）
- **数据库设计**：关键表结构（字段名、类型、索引、注释）
- **关键流程图**：用 Mermaid 语法生成

示例流程图：

```mermaid
sequenceDiagram
    Client->>+API: POST /api/points/change
    API->>+DB: 查询当前积分（加锁）
    DB-->>-API: 返回余额
    API->>DB: 更新积分 + 写入变更记录
    API->>MQ: 发布积分变更事件
    API-->>-Client: 返回新余额
```

### Step 5 — 风险与降级

输出技术风险清单（引用 prd-analyze 结果 或 重新分析）：

```markdown
## 风险与应对

| 风险 | 概率 | 影响 | 应对措施 |
|------|------|------|----------|
| 积分超扣 | 中 | 高 | 乐观锁 + 余额校验 |
| 外部支付回调超时 | 低 | 中 | 异步队列 + 重试机制 |
```

### Step 6 — 输出文档

完整输出 Markdown 文档。

询问是否保存到：`$OBSIDIAN_VAULT/Projects/<项目名>/tech-doc-<feature>.md`

## 输出规范

- 标题使用 `# H1`，章节使用 `## H2`，细节用 `### H3`
- 表格用于对比和清单
- 代码块标注语言类型（`sql`, `json`, `mermaid`）
- 避免泛泛而谈，每个章节都要有具体内容
