# 领域知识库规范（area-kb-spec）

> 本规范被 `/prd-analyze`、`/codebase-onboarding`、`/tech-doc` 三个 skill 共同引用。
> 目的：把「需求视角」的一次性产物（`Projects/<领域>/<req-id>/`）回流沉淀成「领域视角」的长期知识（`Areas/<领域>/`），做同域第 N 个需求时能取回前面积累的认知。

## 一、领域库结构（一域一目录四文件）

```
$OBSIDIAN_VAULT/Areas/<领域>/
  README.md      — 领域画像总览（入口）
  需求流水.md     — 需求迭代流水（来自 prd-analyze）
  代码实现.md     — 代码实现分析（来自 codebase-onboarding + tech-doc）
  业务规则.md     — 业务规则与流程（来自 tech-doc + prd 业务规则）
```

三条轨道 ↔ 三轮分析的对应：

| 轨道文件 | 数据来源 skill | 沉淀什么 |
|---------|---------------|---------|
| 需求流水.md | `/prd-analyze` | 每个需求一行：日期 / req-id / 摘要 / 等级 / 关键风险 + 回链 Projects |
| 代码实现.md | `/codebase-onboarding`（仓库级）+ `/tech-doc`（接口/DB） | 按集群/仓库分节的技术栈、架构、关键接口、DB 设计、工程化约定 |
| 业务规则.md | `/tech-doc`（Mermaid）+ `/prd-analyze`（业务规则） | 核心状态机、关键流程图、业务规则条目、边界与约束 |

README 通过 Obsidian 双链 `[[需求流水]]` `[[代码实现]]` `[[业务规则]]` 串起另三个文件。

## 二、领域名确定逻辑（三个 skill 共用）

按优先级：

1. **本会话已确定过领域** → 直接复用，不重复问。
2. **`$OBSIDIAN_VAULT/Projects/` 下已有该 req-id 目录** → 取其父目录名作为领域。
   ```bash
   ls -d "$OBSIDIAN_VAULT/Projects/"*/"<req-id>"/ 2>/dev/null | awk -F/ '{print $(NF-1)}'
   ```
3. **`$OBSIDIAN_VAULT/Areas/` 下已有领域目录** → 列出供用户选择或新建。
4. **都没有** → 询问用户：
   ```
   本次沉淀归属哪个领域？（用于 Areas/<领域>/，例如：火种后台、订单系统）
   ```
   codebase-onboarding 独立摸底时，此问可跳过（跳过则不沉淀）。

## 三、降级与失败处理（沿用现有静默风格）

- `$OBSIDIAN_VAULT` 未配置 → **静默跳过沉淀**，不报错、不阻断主流程。
- 写入失败（权限/路径）→ 把待写内容输出到终端，提示手动保存，不阻断。
- 领域未能确定且用户跳过 → 不沉淀，维持现状（只输出分析结果）。

## 四、自动写 + 告知

沉淀是**自动执行**的（无需二次确认），但写完必须在输出末尾明确告知落点：

```
已沉淀到领域库：
  Areas/火种后台/需求流水.md（新增 1 条需求记录：user-avatar-upload）
  Areas/火种后台/README.md（首次创建领域画像骨架）
```

事后用户可在 Obsidian 里手改。

## 五、增量写入规则（append / merge，不是每次重写）

四个文件都是**长期累积**的，写入时：

- **首次**：领域目录不存在 → 创建目录 + 四个文件的骨架（见第六节模板）。
- **追加**：新记录追加到对应小节末尾（如需求流水按时间倒序，新的插最前）。
- **合并**：同一主题已存在（同一集群的技术栈、同一状态机）→ **就地更新**该小节，不要堆叠重复内容。判断依据是标题/键（集群名、状态机名、req-id）。
- 修改任何文件后更新其 frontmatter 的 `updated` 字段。

创建目录：

```bash
AREA_DIR="$OBSIDIAN_VAULT/Areas/<领域>"
mkdir -p "$AREA_DIR"
```

## 六、四文件骨架模板

### README.md

```markdown
---
title: "<领域> — 领域画像"
type: area
tags: [area, <领域>]
created: "<YYYY-MM-DD>"
updated: "<YYYY-MM-DD>"
---

# <领域>

> 一句话定位：<这个领域负责什么>

## 涉及集群 / 仓库
- <集群名>（repo: <remote 或路径>）

## 核心实体
- <实体>：<一句话>

## 三条轨道
- [[需求流水]] — 需求迭代记录
- [[代码实现]] — 技术栈与实现分析
- [[业务规则]] — 状态机与业务规则

## 关联需求（Projects）
- [[Projects/<领域>/<req-id>/prd-analysis|<req-id>]]（<YYYY-MM-DD>）
```

### 需求流水.md

```markdown
---
title: "<领域> — 需求流水"
type: area-track
tags: [area, <领域>, requirements]
updated: "<YYYY-MM-DD>"
---

# <领域> · 需求流水

> 按时间倒序，每个需求一条。来源：/prd-analyze

## <YYYY-MM-DD> · <req-id> · 【<等级>】
- **摘要**：<一句话需求摘要>
- **关键风险**：<高/中风险要点，逗号分隔>
- **产物**：[[Projects/<领域>/<req-id>/prd-analysis|需求分析]]
```

### 代码实现.md

```markdown
---
title: "<领域> — 代码实现"
type: area-track
tags: [area, <领域>, code]
updated: "<YYYY-MM-DD>"
---

# <领域> · 代码实现

> 按集群/仓库分节。来源：/codebase-onboarding（架构摸底）+ /tech-doc（接口/DB 设计）
> 一个领域可能横跨多个集群，每个集群独立一节。

## 集群：<名称> (repo: <remote 或路径>)

### 技术栈
- <语言/框架/DB/构建工具>

### 架构模式
- <单体/微服务/分层，数据流概述>

### 关键入口
- <路由/handler/主类位置>

### 关键接口（随需求累积）
- `<METHOD> <path>` — <说明>（来自 <req-id>）

### DB 设计（随需求累积）
- `<表名>` — <字段/索引要点>（来自 <req-id>）

### 工程化约定
- <命名/错误处理/测试/git 约定>
```

### 业务规则.md

````markdown
---
title: "<领域> — 业务规则"
type: area-track
tags: [area, <领域>, business]
updated: "<YYYY-MM-DD>"
---

# <领域> · 业务规则与流程

> 来源：/tech-doc（Mermaid 状态机/流程图）+ /prd-analyze（业务规则）

## 核心状态机

### <状态机名>（来自 <req-id>）
```mermaid
<状态图>
```

## 关键流程

### <流程名>（来自 <req-id>）
```mermaid
<时序/流程图>
```

## 业务规则条目
- **<规则名>**：<规则内容>（来自 <req-id>）

## 边界与约束
- <边界条件、并发、幂等等约束>
````
