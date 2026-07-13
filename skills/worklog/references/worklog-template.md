# WorkLog 日志模板

```markdown
---
date: "YYYY-MM-DD"
tags: [journal, daily, worklog]
type: journal
week: "YYYY-WXX"
---

# YYYY-MM-DD 工作日志

## 今日完成

- 

## 进行中

- 

## 阻塞 / 待决策

- 

## 明日计划

- 

## 随记 / 想法

> 

---
_工时: _ 小时 | _来源: manual / git / lark / standup_
```

## 字段说明

| 字段 | 说明 |
|------|------|
| `date` | ISO 8601 日期 |
| `week` | 所属周，格式 `YYYY-WXX`，方便周报聚合 |
| `来源` | 记录是手动输入、git 自动采集、lark 自动采集还是站会总结生成 |

## 事项格式建议

每条事项的推荐格式：

```
- [类型] 描述 (关联项目/工单)
```

类型标签：
- `[dev]` — 代码开发
- `[review]` — 代码评审
- `[meeting]` — 会议
- `[doc]` — 文档撰写
- `[debug]` — 问题排查
- `[ops]` — 运维操作
- `[plan]` — 规划设计
```
