---
name: req-review
description: 需求代码评审辅助。自动拉取当前分支 diff，识别风险点、遗漏的边界条件，输出结构化评审意见和 MR 自检清单。在提 MR 前自检，或收到他人 PR 时辅助评审。
trigger: /req-review
argument-hint: "[范围]  例如: /req-review, /req-review HEAD~3..HEAD, /req-review --against=main"
---

# /req-review — 代码评审辅助

自动拉取 diff，对照需求上下文，输出结构化风险清单和 MR 自检清单。辅助判断，不强制阻断。

## 使用方式

```
/req-review                         # 自动检测当前分支 vs main（最常用，提 MR 前自检）
/req-review HEAD~3..HEAD            # 指定 commit 范围
/req-review --against=main          # 显式指定对比基准分支
/req-review --prd=./prd.md          # 提供 PRD 文件，做需求覆盖度检查
/req-review --multi-agent           # 强制启用 4 维度多 Agent 并行 CR（小改动也想深审时用）
/req-review --single                # 强制单 Agent（跳过多 Agent，主会话直接审）
/req-review --checklist-only        # 只输出自检清单，不做代码分析
```

## 执行流程

### Step 1 — 获取 Diff

确认当前在 git 仓库中：

```bash
git rev-parse --show-toplevel 2>/dev/null
git branch --show-current 2>/dev/null
```

先确定对比基准并同步远端，避免用过期的本地 main 导致 diff 失真：

```bash
git fetch origin --quiet 2>/dev/null || true
# 探测主分支名
BASE=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@')
BASE="${BASE:-main}"
# 优先用 origin/<base>（最新），本地 base 可能落后
BASE_REF="origin/$BASE"
git rev-parse --verify "$BASE_REF" >/dev/null 2>&1 || BASE_REF="$BASE"  # 无远端时退回本地
```

根据参数获取 diff：

```bash
# 默认：当前分支 vs 基准（三点 diff，只看分叉后的变更）
git diff "$BASE_REF...HEAD" --stat
git diff "$BASE_REF...HEAD"

# 指定范围（--against=<branch> 时 BASE_REF 换成对应分支）
git diff <range> --stat && git diff <range>

# 同时获取 commit 列表和变更文件
git log "$BASE_REF..HEAD" --oneline
git diff "$BASE_REF...HEAD" --name-only
```

> `origin/main` 优先于本地 `main`：本地 main 常落后于远端，直接 `git diff main...HEAD` 会把别人已合并、你本地还没拉的改动误算进本次 diff。

若 diff 为空，提示：「当前分支与 $BASE_REF 无差异，请确认目标分支或范围是否正确。」

若 diff 超过 800 行，提示：
「变更较大（>800 行），分析可能不够全面，建议分批提交后再 review。是否继续全量分析？（是/否）」

### Step 2 — 加载需求上下文（可选）

按优先级尝试加载，任一路成功即停止：

1. **命令行参数**：`--prd=<path>` 提供了 PRD 文件，直接读取
2. **当前会话**：检查是否有 `/prd-analyze` 或 `/req` 的分析结果
3. **Obsidian**：若 `$OBSIDIAN_VAULT` 已配置，根据当前分支名推断 req-id，尝试读取：
   ```
   $OBSIDIAN_VAULT/Projects/**/<req-id>/prd-analysis.md
   ```
4. **无上下文**：跳过需求覆盖度检查，仅做通用代码质量检查，并说明

### Step 3 — 变更概览

```markdown
## 变更概览

| 维度 | 内容 |
|------|------|
| 当前分支 | feat/user-avatar-upload |
| 对比基准 | main |
| 变更文件 | 8 个（5 新增，3 修改） |
| 变更行数 | +320 / -45 |
| Commits | 4 个 |
| 涉及模块 | UserService, AvatarController, UploadUtil |
```

### Step 4 — 多 Agent 并行 CR（复杂/大改动推荐）

> 一个人（或一个主会话）自己审自己写的代码，视角容易固化。借鉴多 Agent 评审：一条消息内**并发派多个独立 reviewer subagent**，每个只盯一个维度深挖，各自独立得出结论，再由主会话汇总。独立性是关键——避免相互印证式的「自我确认」。

**触发条件**：
- diff > 200 行，或涉及 ≥ 3 个模块，或需求等级为复杂 → 建议派多 Agent
- 小改动（< 200 行，单模块）→ 主会话单独审即可，跳过多 Agent，直接进 Step 4.5

**四维度并行 CR（每个维度一个 subagent，独立评审）**：

| Agent | 维度 | 评审重点 | 输入 |
|-------|------|---------|------|
| Agent 1 | **产品诉求满足度** | 实现是否覆盖 PRD/需求全部功能点，有无遗漏分支、偏离原意 | diff + prd-analysis.md / 需求上下文 |
| Agent 2 | **上线隐患** | 并发/幂等/数据迁移/兼容性/降级/回滚，会不会上线炸 | diff + 变更文件 |
| Agent 3 | **架构与设计合理性** | 分层是否清晰、有无重复造轮子、是否违背现有约定、可维护性 | diff + 相关模块现有代码 |
| Agent 4 | **安全与代码质量** | 认证鉴权、输入校验、敏感字段脱敏、日志、异常处理 | diff |

**派发要求**：
- 每个 subagent 用「有罪推定」基调深挖，只返回结论清单（风险项 + 位置 + 建议），不回传 diff 原文
- 四个 agent 在**同一条消息内并发**派发，不要串行
- 有 `zzfe:code-reviewer` / `zzfe:fe-independent-reviewer` / `zzfe:security-reviewer` 等专用 review agent 时优先使用，否则用 general-purpose subagent

**主会话汇总**：收到四份结论后，去重、按优先级合并到 Step 4.5 的统一风险清单，标注每项来自哪个维度。相互冲突的结论（如 Agent 3 说设计 OK、Agent 2 说有隐患）保留并提示用户人工裁决。

### Step 4.5 — 风险识别汇总

对 diff 进行多维度分析（单 Agent 模式）或汇总 Step 4 各 reviewer 结论（多 Agent 模式），输出分级风险清单：

```markdown
## 潜在风险

### 高优先级（建议修复后再提 MR）
- ⚠️ **文件大小未校验** `[上线隐患]`
  `UploadUtil.java:45` — upload() 未检查文件大小上限，可能被滥用
  建议：添加文件大小校验（业务上限在配置中心/配置文件中读取）

- ⚠️ **并发竞争** `[上线隐患]`
  `UserService.java:123` — updateAvatar() 直接覆盖，多请求并发时可能出现竞争
  建议：添加乐观锁版本号，或在业务层限频

### 中优先级（建议处理，不阻断）
- 🔶 **错误码格式不统一** `[架构设计]`
  `AvatarController.java:78` — 新接口返回 `{"error": "..."}` 与项目其他接口格式不一致
  建议：统一使用项目通用响应格式

- 🔶 **需求点疑似遗漏** `[产品诉求]`
  PRD 提到「上传后刷新 CDN」，diff 中未见对应实现，请确认是否在其他分支或已确认不需要

### 低优先级（可选优化）
- 🔵 **关键操作缺少日志** `[安全质量]`
  `deleteOldAvatar()` 无任何日志，排查线上问题时困难
  建议：添加 INFO 日志记录操作结果和入参（注意脱敏）
```

**风险识别关注点**（按类型检查）：

| 类型 | 检查点 |
|------|--------|
| 安全 | 接口是否有认证鉴权、输入是否校验、敏感字段是否脱敏 |
| 并发 | 共享资源是否加锁、缓存是否有竞争、状态更新是否原子 |
| 幂等 | 写操作是否幂等、重复请求是否安全 |
| 边界 | 空值/零值/极值是否处理、分页是否有上限 |
| 错误处理 | 异常是否捕获、外部调用是否有超时/降级 |
| 日志 | 关键节点（入口/出口/外部调用/异常）是否有日志 |
| 兼容性 | 接口变更是否向后兼容、字段是否有默认值 |

### Step 5 — 需求覆盖度检查（有上下文时）

若成功加载需求上下文，对照 prd-analysis.md 中的「开发任务拆解」逐项核查：

```markdown
## 需求覆盖度

基于 prd-analysis.md 的任务拆解：

- [x] 头像上传接口（POST /api/user/avatar）— 已实现
- [x] 文件格式校验（jpg/png/gif）— 已实现
- [x] 单元测试：UserService 上传路径 — 已覆盖
- [ ] ⚠️ 旧头像删除逻辑 — diff 中未找到，请确认（是否在另一个服务？）
- [ ] 🔵 头像 CDN 刷新 — PRD 中提到但 diff 未见，是否已确认不需要？
```

若无上下文，跳过此节并说明：「未找到需求上下文，跳过需求覆盖度检查。可通过 --prd=<path> 指定 PRD 文件。」

### Step 6 — MR 自检清单

输出可直接用于提 MR 的自检清单：

```markdown
## MR 提交自检清单

### 功能
- [x] 核心功能已实现并本地自测通过
- [ ] ⚠️ 边界条件：文件过大（需补充校验）
- [x] 异常场景：网络超时返回合适的错误码

### 代码
- [x] commit message 符合 Conventional Commits
- [x] 无调试代码（console.log / System.out.println）
- [x] 新接口有注释说明

### 安全
- [x] 接口有登录态校验
- [ ] ⚠️ 文件大小限制（需添加）
- [x] 文件类型白名单校验

### 测试
- [x] 单元测试覆盖核心上传逻辑
- [ ] 边界条件测试（文件过大/类型非法）— 建议补充

### 上线注意
- [ ] 确认依赖的外部配置项（如最大文件大小）已在测试环境验证
```

### Step 7 — MR 描述草稿（可选）

询问：「是否生成 MR 描述草稿？（是/否）」

若是，基于变更概览自动生成：

```markdown
## MR 描述草稿

**标题**：feat: 用户头像上传功能

**变更说明**
实现用户头像上传功能，支持 jpg/png/gif 格式，接口校验文件类型并自动替换旧头像。

**变更范围**
- UserService：新增头像更新方法，含旧头像清理逻辑
- AvatarController：新增上传接口 POST /api/user/avatar
- UploadUtil：封装文件上传工具方法

**自测**
- 本地联调通过
- 单元测试：UserServiceTest 覆盖正常上传路径

**注意**
- 最大文件大小通过配置项 avatarUpload.maxSizeMB 控制，上线前确认已配置
```

### Step 8 — 总结

```
─────────────────────────────────
评审完成 — feat/user-avatar-upload（4 维度多 Agent CR）

  高优先级风险：2 项（上线隐患 2）
  中优先级风险：2 项（架构设计 1 / 产品诉求 1）
  低优先级建议：1 项（安全质量 1）

下一步（主路径）：
  修复高优先级风险后，重新运行 /req-review 确认

分支路径：
  若已确认风险可接受，直接提 MR（附上方生成的自检清单）

上线后：
  运行 /req-done <req-id> 完成需求收尾和归档
─────────────────────────────────
```

## 失败处理规则

- 非 git 仓库 → 提示并停止
- diff 为空 → 提示当前分支无变更，建议确认分支名
- PRD 文件读取失败 → 跳过需求覆盖度检查，说明原因，继续其他分析
- diff 过大（>800 行）→ 询问用户是否继续全量分析

## 注意事项

- 风险识别是辅助判断，不强制阻断 MR 提交，最终决策权在开发者
- 高优先级风险是建议，不是硬性要求
- 自动生成的 MR 描述草稿需人工核实后使用，不要直接复制
- 无需求上下文时，只做通用代码质量检查
- 多 Agent CR 的各 reviewer 必须**独立评审**，不共享彼此结论，避免相互印证式的自我确认；小改动无需派 Agent，主会话单审更快
