---
name: req-test
description: 针对技术方案设计并执行测试方案。以「方案先行」为原则——测试点全部反向锚定技术方案里已识别的风险/接口/边界，不凭空扩展测试面。可生成端到端业务流转的可执行测试骨架，自运行并输出报告。当用户说「设计测试方案」「跑一下测试」「req-test」时触发。
trigger: /req-test
argument-hint: "[feature-name 或 req-id]  例如: /req-test 用户积分体系, /req-test --run"
---

# /req-test — 测试方案设计与执行

**核心原则：方案先行**。测试方案是技术方案的下游产物——测试点从方案里已识别的风险、接口、边界反向推导，不做超出方案范围的发散。它不驱动设计，只验证设计。

## 使用方式

```
/req-test                       # 基于当前会话的 tech-doc / prd-analyze 结果设计测试方案
/req-test <feature>             # 指定功能名，AI 先定位相关方案再设计
/req-test --from-doc=<path>     # 从指定 tech-doc 文件读取方案作为测试点来源
/req-test --scaffold            # 生成可执行测试骨架（端到端业务流转）
/req-test --run                 # 执行已生成的测试骨架，输出报告
/req-test --plan-only           # 只出测试点清单，不生成骨架（默认行为）
```

## 适用范围

| 需求等级 | 是否生成测试方案 |
|----------|----------------|
| 简单 | 跳过（改动集中，编码时自测即可） |
| 中等 | 生成测试点清单（`--plan-only`），可选生成骨架 |
| 复杂 | 生成测试点清单 + 端到端骨架，建议 `--run` 自运行 |

## 执行流程

### Step 1 — 加载技术方案（测试点的唯一来源）

按优先级加载方案上下文，测试点**只能**来自这里，不允许凭空扩展：

1. **命令行参数**：`--from-doc=<path>` 指定的 tech-doc 文件，直接 Read
2. **当前会话**：本会话已运行过 `/tech-doc` 或 `/prd-analyze`，复用其输出
3. **Obsidian**：`$OBSIDIAN_VAULT` 已配置时，按 req-id 查找：
   ```
   $OBSIDIAN_VAULT/Projects/**/<req-id>/tech-doc-*.md
   $OBSIDIAN_VAULT/Projects/**/<req-id>/prd-analysis.md
   ```
4. **无方案**：提示「未找到技术方案。测试方案需要方案作为输入，请先运行 /tech-doc，或用 --from-doc 指定方案文件」，**终止**。

> 找不到方案就停，是这个 skill 的硬约束——没有方案就没有测试点的来源，凭空写测试违背「方案先行」。

### Step 2 — 抽取测试点来源

从加载的方案里，逐项抽取三类锚点（每个测试点必须对应其中之一）：

| 来源 | 从方案哪里抽 |
|------|-----------|
| 风险 | tech-doc「风险与应对」表 / prd-analyze「技术风险」清单 |
| 接口 | tech-doc「接口设计」的每个 endpoint（正常 + 异常返回） |
| 边界 | 方案自检（Step 5.5）标注的空值/零值/极值/并发/幂等场景 |

抽取时列出锚点数量，让用户看到覆盖范围：

```
从方案中抽取测试锚点：
  风险点 3 个（并发超扣 / 回调重复 / 缓存击穿）
  接口 2 个（POST /points/change、GET /points/{userId}）
  边界场景 4 个（余额为负 / 金额为 0 / 并发双请求 / 重复 bizId）
```

### Step 3 — 生成测试点清单

每个测试点必须反向锚定方案位置，禁止出现方案里没提过的测试面：

```markdown
## 测试方案

> 针对技术方案的风险/接口/边界设计。不含实现，供编码阶段对照，也作为 /req-review 的核查依据。

| # | 测试点 | 对应方案位置 | 类型 | 用例要点 | 前置数据 |
|---|--------|------------|------|----------|----------|
| 1 | 积分并发超扣 | 风险表#1 / UserService.change() | 单测 | 两请求并发扣同一账户，断言余额不为负 | 账户余额=10 |
| 2 | 上传文件超限 | 接口 POST /avatar 边界 | 接口测 | 传 >maxSize 文件，断言返回 413 | — |
| 3 | 回调重复入账 | 幂等设计 3.2 | 单测 | 同 bizId 二次到达，断言只入账一次 | 已存在 bizId 记录 |
| 4 | 端到端主流程 | 序列图全链路 | 集成测 | 下单→积分发放→查询余额，断言余额正确增加 | 干净账户 |

类型说明：单测（单个方法/类）/ 接口测（单接口 HTTP）/ 集成测（跨接口业务流转）
```

**约束**：
- 测试点总数应与 Step 2 抽取的锚点数量对应，多出来的要说明理由。
- 简单需求跳过本 skill；中等需求以单测+接口测为主；复杂需求必须含至少 1 条端到端集成测（覆盖方案序列图的完整业务流转）。

### Step 4 — 生成可执行测试骨架（`--scaffold`）

> 不同公司的测试能力不一致（如何调接口、如何造数据、如何清理），因此这里只生成**框架**：业务流转的编排是完整的、可运行的；具体的「调接口」「改数据库」「断言细节」用占位函数留空，由用户后续按公司环境补全。

骨架分三层，语言按项目技术栈自动选择（检测到 Java 用 JUnit，Node 用 Jest/Vitest，Python 用 pytest，Go 用 testing）：

**层 1 — 测试环境编排（可自运行的骨架）**

以端到端业务流转为主线，串起 setup → 执行 → 断言 → 报告 → teardown。以 Python pytest 为例：

```python
# test_req_<req-id>.py — 自动生成的测试骨架
# 业务流转编排完整可运行；标注 [待补全] 的函数需按公司测试环境实现

import json
from datetime import datetime

# ============ [待补全] 环境适配层 ============
# 不同公司实现不同：如何调接口、如何读写数据库、如何清理数据
def call_api(method: str, path: str, payload: dict = None) -> dict:
    """[待补全] 调用被测接口。替换为公司实际的 HTTP client / RPC 调用"""
    raise NotImplementedError("请按公司环境实现接口调用")

def db_prepare(sql: str):
    """[待补全] 造前置数据。替换为公司实际的 DB 连接"""
    raise NotImplementedError("请按公司环境实现数据准备")

def db_cleanup(keys: list):
    """[待补全] 清理测试数据"""
    raise NotImplementedError("请按公司环境实现数据清理")
# ============================================
```

**层 2 — 测试用例（按 Step 3 清单逐条生成，含完整业务流转）**

```python
# ---- 测试点 4：端到端主流程（对应序列图全链路）----
def test_e2e_order_to_points():
    # setup：造干净账户
    db_prepare("INSERT INTO account(user_id, balance) VALUES (1001, 0)")
    try:
        # 业务流转：下单 → 触发积分发放 → 查询余额
        order = call_api("POST", "/api/order", {"userId": 1001, "amount": 100})
        assert order["success"], "下单应成功"

        # [待补全] 若积分为异步发放，此处等待 MQ 消费完成
        change = call_api("POST", "/api/points/change",
                          {"userId": 1001, "amount": 10, "bizId": order["orderId"]})
        assert change["success"]

        balance = call_api("GET", f"/api/points/1001")
        assert balance["total"] == 10, f"余额应为 10，实际 {balance['total']}"
    finally:
        db_cleanup([1001])
```

**层 3 — 报告收集（自运行后自动生成）**

pytest 用 conftest.py hook 收集结果，或独立 runner 汇总：

```python
# conftest.py — 自动收集结果并生成 Markdown 报告
import pytest, json
from datetime import datetime

_results = []

def pytest_runtest_logreport(report):
    if report.when == "call":
        _results.append({"name": report.nodeid, "outcome": report.outcome,
                         "duration": round(report.duration, 3)})

def pytest_sessionfinish(session, exitstatus):
    _write_report(_results)

def _write_report(results):
    passed = sum(1 for r in results if r["outcome"] == "passed")
    lines = [f"# 测试报告 — {datetime.now():%Y-%m-%d %H:%M}", "",
             f"总计 {len(results)} · 通过 {passed} · 失败 {len(results)-passed}", "",
             "| 测试点 | 结果 | 耗时(s) |", "|------|------|------|"]
    for r in results:
        icon = "✅" if r["outcome"] == "passed" else "❌"
        lines.append(f"| {r['name']} | {icon} {r['outcome']} | {r['duration']} |")
    open("test-report.md", "w").write("\n".join(lines))
```

> Java(JUnit)/Node(Jest)/Go(testing) 的骨架结构一致——环境适配层留 `[待补全]`，用例层业务流转完整，报告层用各框架的 listener/reporter 机制。生成时按检测到的技术栈套用对应模板。

### Step 5 — 执行测试（`--run`）

前置检查：环境适配层的 `[待补全]` 函数是否已实现。

```bash
# 若仍有 NotImplementedError → 提示先补全环境适配层，不强行运行
grep -rn "待补全\|NotImplementedError\|not implemented" <测试目录>
```

未补全时提示：
```
测试骨架的环境适配层尚未补全（3 处 [待补全]）：
  call_api / db_prepare / db_cleanup
请按公司测试环境实现后再运行 /req-test --run。
现在可先查看测试点清单，或运行 --scaffold 重新生成骨架。
```

已补全则执行对应命令（按技术栈）：

```bash
pytest test_req_<req-id>.py -v      # Python
mvn test -Dtest=ReqXxxTest          # Java
npm test -- test_req_<req-id>       # Node
go test ./... -run TestReqXxx       # Go
```

执行后读取生成的 `test-report.md`，在会话中展示摘要。

### Step 6 — 输出与归档

```
─────────────────────────────────
测试方案 — <req-id>

  测试点：4 个（来自方案 3 风险 + 2 接口 + 4 边界）
  骨架：test_req_<req-id>.py（环境适配层含 3 处 [待补全]）
  报告：test-report.md（--run 后生成）

下一步（主路径）：
  1. 补全骨架中 3 处 [待补全] 环境适配函数
  2. /req-test --run 执行并生成报告

分支路径：
  只需清单不跑测试：测试点清单已可交给 /req-review 做覆盖度核查
─────────────────────────────────
```

询问是否将测试点清单保存到：
```
$OBSIDIAN_VAULT/Projects/<领域>/<req-id>/test-plan.md
```

## 失败处理规则

- 无技术方案上下文 → 终止（测试点无来源），提示先跑 /tech-doc
- 简单需求 → 提示「简单需求用 brief 方案 + 编码时自测，跳过正式测试方案」，可强制继续
- 技术栈无法识别 → 询问目标语言，或生成语言无关的伪代码骨架
- `--run` 时环境适配层未补全 → 不强行运行，提示补全占位函数

## 注意事项

- **测试点只来自方案**：不允许出现方案里没识别过的测试面，这是「方案先行」的落地约束
- **骨架是框架不是成品**：环境适配层（调接口/改库/清理）故意留空，跨公司迁移时只改这一层
- **不强制先写测试**：本 skill 在 tech-doc 之后运行，验证方案而非驱动方案
- 报告文件 `test-report.md` 属于临时产物，归档时只保留 `test-plan.md`
