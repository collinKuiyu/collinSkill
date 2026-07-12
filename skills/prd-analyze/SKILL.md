---
name: prd-analyze
description: PRD 技术解读与开发指导。当用户提供需求文档、PRD 链接或需求描述时，提炼面向开发的技术摘要：识别技术风险、拆解任务、给出接口设计建议。
trigger: /prd-analyze
argument-hint: "[prd-path 或内容描述]  例如: /prd-analyze ./prd.md, /prd-analyze 用户积分体系改造"
---

# /prd-analyze — PRD 技术分析

读取 PRD 文档，去掉产品话术，输出开发者真正需要的技术摘要。

## 使用方式

```
/prd-analyze ./prd.md          # 分析本地文件
/prd-analyze                   # 等待用户粘贴 PRD 内容
/prd-analyze --focus=api       # 聚焦接口设计
/prd-analyze --focus=db        # 聚焦数据库设计
/prd-analyze --focus=risk      # 聚焦风险识别
```

## 执行流程

### Step 1 — 读取 PRD

- 若提供文件路径，使用 Read 工具读取
- 若未提供，提示用户粘贴内容
- 若提供 URL，使用 WebFetch 获取

### Step 2 — 提炼核心需求

输出简洁的需求摘要（不超过 10 条），格式：

```markdown
## 核心需求摘要
1. [功能点] 用户可以... → 系统需要...
2. [功能点] ...
```

去掉：UI 描述、用户故事背景、市场分析等非技术内容。
保留：数据流、状态变更、触发条件、业务规则。

### Step 3 — 技术风险识别

参考 `references/prd-checklist.md` 逐项检查，输出风险清单：

```markdown
## 技术风险

### 高风险
- ⚠️ **并发问题**：积分扣减在高并发下存在超扣风险，需分布式锁或乐观锁
- ⚠️ **数据一致性**：跨服务事务（订单 + 积分）需要最终一致性方案

### 中风险
- 🔶 **接口幂等性**：支付回调可能重复，需要幂等设计

### 低风险 / 注意项
- 🔵 **分页边界**：列表接口需明确是否支持深分页
```

### Step 4 — 任务拆解

按前端 / 后端 / 数据库 / 运维分层拆解，输出任务清单：

```markdown
## 开发任务拆解

### 后端
- [ ] 设计并创建 `user_points` 表（DDL）
- [ ] 实现积分查询接口 `GET /api/points/{userId}`
- [ ] 实现积分变更接口 `POST /api/points/change`（含幂等）
- [ ] 消息队列：监听订单完成事件，触发积分发放

### 前端
- [ ] 积分展示组件
- [ ] 积分明细列表（分页）

### 数据库
- [ ] 新增表 `user_points`、`points_record`
- [ ] 索引：`user_id`、`created_at`

### 运维 / 配置
- [ ] Apollo 配置：积分有效期、单次最大发放量
```

### Step 5 — 接口设计建议（可选）

若 `--focus=api` 或用户要求，输出接口草稿：

```markdown
## 接口设计建议

### GET /api/points/{userId}
- 说明：查询用户当前积分
- 返回：`{ total: number, available: number, frozen: number }`

### POST /api/points/change
- 说明：积分变更（发放/扣减）
- 参数：`{ userId, amount, type: "credit"|"debit", bizId, reason }`
- 幂等：以 `bizId` 为幂等键
- 返回：`{ success: boolean, balance: number }`
```

### Step 6 — 输出整合文档

将以上内容合并为一份 Markdown 文档，可直接保存为 Obsidian 笔记。

询问是否保存到 `$OBSIDIAN_VAULT/Projects/<项目名>/prd-analysis.md`。

## 分析原则

- 技术风险优先于功能实现建议
- 优先识别「没说清楚」的需求（边界条件、异常处理）
- 明确标注「需要与产品确认」的模糊点
