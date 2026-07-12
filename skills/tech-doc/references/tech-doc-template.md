# 技术方案文档模板

## 文档信息

| 字段 | 内容 |
|------|------|
| 文档标题 | |
| 作者 | |
| 创建日期 | YYYY-MM-DD |
| 最后更新 | YYYY-MM-DD |
| 评审状态 | 草稿 / 待评审 / 已通过 |
| 相关需求 | |

---

## 1. 背景与目标

### 1.1 背景

> 描述现状和问题，为什么需要做这件事。
> 例如：当前积分系统与订单系统强耦合，导致...

### 1.2 目标

- 目标 1
- 目标 2

### 1.3 非目标（Out of Scope）

- 不解决 xxx 问题（留到下期）

---

## 2. 方案设计

### 2.1 整体架构

> 用文字或 Mermaid 图描述整体架构

```mermaid
graph TD
    A[客户端] --> B[API Gateway]
    B --> C[业务服务]
    C --> D[(数据库)]
    C --> E[消息队列]
```

### 2.2 方案对比（可选）

> 当有多个技术方案时填写

| 方案 | 优点 | 缺点 | 推荐度 |
|------|------|------|--------|
| 方案 A | | | ★★★★☆ |
| 方案 B | | | ★★★☆☆ |

**最终选择：方案 A**

理由：

### 2.3 关键设计决策

> 列出重要的设计决策，说明理由

1. **决策 1**：选择 X 而非 Y，因为...
2. **决策 2**：...

---

## 3. 详细设计

### 3.1 数据库设计

```sql
CREATE TABLE `user_points` (
  `id`         BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id`    BIGINT       NOT NULL                COMMENT '用户 ID',
  `total`      INT          NOT NULL DEFAULT 0      COMMENT '总积分',
  `available`  INT          NOT NULL DEFAULT 0      COMMENT '可用积分',
  `frozen`     INT          NOT NULL DEFAULT 0      COMMENT '冻结积分',
  `version`    INT          NOT NULL DEFAULT 0      COMMENT '乐观锁版本号',
  `created_at` DATETIME     NOT NULL                COMMENT '创建时间',
  `updated_at` DATETIME     NOT NULL                COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_id` (`user_id`)
) COMMENT='用户积分账户';
```

### 3.2 接口设计

#### GET /api/v1/points/{userId}

- **说明**：查询用户积分
- **权限**：需要登录（当前用户）
- **返回**：
```json
{
  "code": 0,
  "data": {
    "userId": 123,
    "total": 1000,
    "available": 800,
    "frozen": 200
  }
}
```

#### POST /api/v1/points/change

- **说明**：积分变更（发放/扣减）
- **权限**：内部服务调用
- **参数**：
```json
{
  "userId": 123,
  "amount": 100,
  "type": "credit",
  "bizId": "ORDER_20260712_001",
  "reason": "订单完成奖励"
}
```
- **幂等**：以 `bizId` 为幂等键，重复请求返回原结果
- **返回**：
```json
{
  "code": 0,
  "data": { "balance": 900 }
}
```

### 3.3 核心流程

> 用 Mermaid 序列图描述关键业务流程

```mermaid
sequenceDiagram
    participant C as 调用方
    participant S as 积分服务
    participant DB as 数据库
    participant MQ as 消息队列

    C->>+S: POST /api/v1/points/change
    S->>S: 幂等检查（bizId）
    S->>+DB: SELECT ... FOR UPDATE
    DB-->>-S: 当前积分
    S->>S: 校验余额是否充足
    S->>DB: UPDATE points + INSERT record
    S->>MQ: 发布积分变更事件
    S-->>-C: 返回新余额
```

---

## 4. 非功能需求

### 4.1 性能目标

| 指标 | 目标值 |
|------|--------|
| 查询接口 TP99 | < 50ms |
| 写接口 TP99 | < 200ms |
| 日最大调用量 | 100万次 |

### 4.2 缓存策略

- 积分查询：Redis 缓存，TTL 60s，写后删除

### 4.3 监控与告警

- 接口错误率 > 1% 告警
- 积分余额异常变更（单次 > N 积分）告警

---

## 5. 风险与应对

| 风险 | 概率 | 影响 | 应对措施 |
|------|------|------|----------|
| | 中 | 高 | |

---

## 6. 上线计划

### 6.1 任务清单

- [ ] 数据库 DDL 评审
- [ ] 代码开发
- [ ] 单元测试 + 接口测试
- [ ] 压测
- [ ] 灰度上线

### 6.2 回滚方案

> 描述如何回滚，是否需要数据回滚

---

## 7. 待讨论问题

> 留给评审会讨论的问题

1. 积分有效期的计算方式？
2. 是否需要支持积分转让？
