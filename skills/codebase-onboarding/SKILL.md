---
name: codebase-onboarding
description: 分析陌生代码库，生成结构化 onboarding 指南（架构图、关键入口、约定规范、starter CLAUDE.md）。入职新项目、首次在已有仓库配置 Claude Code、或用户说「帮我了解这个代码库」时触发。
trigger: /codebase-onboarding
metadata:
  origin: ECC
  upstream: https://github.com/affaan-m/everything-claude-code
---

# /codebase-onboarding — 代码库快速上手

系统性分析陌生代码库，输出结构化 onboarding 指南。不读每一个文件，而是通过侦察 + 架构映射快速定位关键路径。

## 触发时机

- 第一次在项目中使用 Claude Code
- 加入新团队或新仓库
- 用户说「帮我了解这个代码库」「给我讲讲这个项目」
- 用户要求生成 CLAUDE.md
- 用户说「onboard 我」「走我过一遍这个 repo」

## 执行流程

### Phase 1 — 侦察（多 agent 并行执行，不读全文）

使用 Glob 和 Grep，**不** 对每个文件执行 Read。下面 6 项相互独立，**优先派多个 Explore subagent 并行侦察**，各自返回精简结论，避免大量文件内容涌入主上下文。

**多 agent 编排（推荐）**：将 6 项按关联度分成 2-3 组，一条消息内并发派发 Explore agent：

```
Agent A（技术栈组）：并行完成第 1、2 项 —— 包管理文件 + 框架指纹，返回：语言/框架/主要依赖
Agent B（结构组）：  并行完成第 3、4 项 —— 入口文件 + 目录结构快照，返回：入口位置 + 顶层目录用途
Agent C（工程化组）：并行完成第 5、6 项 —— 配置工具链 + 测试结构，返回：构建/CI/测试约定
```

> 每个 Explore agent 只返回结论（几十行摘要），不回传原始文件内容。主会话拿到三组摘要后进入 Phase 2，上下文窗口不被侦察噪音占满。仓库很小（顶层文件 < 30）时可跳过多 agent，主会话直接 Glob/Grep 更快。

**侦察检查项（无论单/多 agent 都要覆盖这 6 项）**：

**1. 包管理文件检测**
```
package.json, go.mod, Cargo.toml, pyproject.toml, pom.xml,
build.gradle, Gemfile, composer.json, mix.exs, pubspec.yaml
```

**2. 框架指纹识别**
```
next.config.*, nuxt.config.*, angular.json, vite.config.*,
django settings, flask app factory, fastapi main,
rails config, spring boot main
```

**3. 入口文件定位**
```
main.*, index.*, app.*, server.*, cmd/, src/main/
```

**4. 目录结构快照**（只看前 2 层，忽略噪音）

忽略：`node_modules/`, `vendor/`, `.git/`, `dist/`, `build/`, `__pycache__/`, `.next/`

**5. 配置与工具链检测**
```
.eslintrc*, .prettierrc*, tsconfig.json, Makefile, Dockerfile,
docker-compose*, .github/workflows/, .env.example, CI configs
```

**6. 测试结构检测**
```
tests/, test/, __tests__/, *_test.go, *.spec.ts, *.test.js,
pytest.ini, jest.config.*, vitest.config.*
```

### Phase 2 — 架构映射

从侦察数据中识别：

**技术栈**
- 语言和版本约束
- 框架和主要依赖库
- 数据库和 ORM
- 构建工具和打包器
- CI/CD 平台

**架构模式**
- 单体 / 单仓多包 / 微服务 / Serverless
- 前后端分离 or 全栈
- API 风格：REST / GraphQL / gRPC / tRPC

**关键目录映射**
顶层目录与其用途的对应关系。

**数据流追踪**
追踪一次请求从入口到响应的完整路径：
- 请求从哪里进入？（路由、handler、controller）
- 如何校验？（middleware、schema、guard）
- 业务逻辑在哪里？（service、model、use case）
- 如何到达数据库？（ORM、原生查询、repository）

### Phase 3 — 约定检测

识别代码库中已有的规范：

**命名约定**
- 文件命名：kebab-case / camelCase / PascalCase / snake_case
- 组件/类命名规律
- 测试文件命名：`*.test.ts` / `*.spec.ts` / `*_test.go`

**代码模式**
- 错误处理风格：try/catch / Result 类型 / 错误码
- 依赖注入 or 直接导入
- 状态管理方式
- 异步模式：callback / promise / async-await / channel

**Git 约定**
- 分支命名（从最近分支推断）
- Commit message 风格（从最近提交推断）
- PR 工作流（squash / merge / rebase）

若 git 历史不足或仓库为空，跳过此节并标注「Git 历史不足，无法推断」。

### Phase 4 — 生成 Onboarding Artifacts

生成两份产物：

#### 产物 1：Onboarding 指南

包含以下章节的 Markdown 文档（目标：2 分钟内可浏览完）：

- **概览**（2-3 句话）
- **技术栈**（表格：层级 / 技术 / 版本）
- **架构说明**
- **关键入口**
- **目录结构**
- **请求生命周期**
- **约定规范**
- **常用命令**（dev / test / lint / build）
- **快速索引**（「想找 xxx，看 yyy 目录/文件」）

#### 产物 2：Starter CLAUDE.md

基于检测到的约定生成项目专属 CLAUDE.md。

若项目已有 CLAUDE.md，**先读取再增强**，保留已有的项目专属指令，明确标注新增和修改的内容。

章节：Tech Stack / Code Style / Testing / Build & Run / Project Structure / Conventions

**长度限制：不超过 100 行。**

### Phase 5 — 沉淀到领域库（可选）

> 架构摸底的成果（技术栈、架构模式、关键入口、工程化约定）是**仓库级、可跨需求复用**的知识。若只留在本次会话，下个同域需求又得重新摸一遍。这一步把它回流到 `Areas/<领域>/代码实现.md`。规范见 `../prd-analyze/references/area-kb-spec.md`。

**触发条件**（区别于 prd-analyze/tech-doc 的强制沉淀，onboarding 常独立摸底，故按上下文决定）：

- **有领域上下文**（本次由 `/req` 或 `/prd-analyze` 带入了领域）→ 自动沉淀到该领域。
- **无领域上下文**（纯独立摸代码库）→ 询问一次：
  ```
  这次架构摸底归到哪个领域？（用于 Areas/<领域>/代码实现.md，回车跳过则只输出不落库）
  ```
  用户跳过 → 维持现状，只输出 Phase 4 产物，不写领域库。

**写入内容**（追加到 `代码实现.md` 对应集群节）：

1. **必标注集群/仓库**——从 git remote 或目录名取，节标题格式固定：
   ```bash
   REPO=$(git remote get-url origin 2>/dev/null || basename "$(git rev-parse --show-toplevel 2>/dev/null || pwd)")
   ```
   ```markdown
   ## 集群：<名称> (repo: <REPO>)
   ```
   > 一个领域可横跨多集群，务必分节标注，避免不同集群的技术栈混在一起。
2. 将 Phase 2/3 的结论填入该集群节的：技术栈 / 架构模式 / 关键入口 / 工程化约定。
3. **合并规则**（见 area-kb-spec 第五节）：该集群节已存在 → 就地更新，不新增重复节；接口/DB 这类随需求累积的条目由 tech-doc 后续追加。

**降级**：`$OBSIDIAN_VAULT` 未配置 → 静默跳过。

写完告知落点：

```
已沉淀到领域库：
  Areas/<领域>/代码实现.md（集群：<名称>，<新建 / 更新>技术栈与架构）
```

## 最佳实践

1. **不读全量文件** — 侦察阶段只用 Glob 和 Grep，只对有歧义的信号用 Read 做精准读取
2. **信任代码而非配置** — 若框架从 config 检测到但代码中用的是另一套，以代码为准
3. **不覆盖已有 CLAUDE.md** — 已有时只做增强，标注新旧内容
4. **保持简洁** — 指南要可扫读，细节属于代码本身
5. **标注不确定项** — 无法确定的约定直接说「未检测到明确约定」，不猜测

## 反模式

- 生成超过 100 行的 CLAUDE.md
- 列出所有依赖（只列影响编码方式的核心依赖）
- 描述显而易见的目录名称
- 抄写 README

## 示例

```
用户：帮我了解这个项目
→ 执行完整 4 阶段流程 → 输出 Onboarding 指南 + Starter CLAUDE.md

用户：给这个项目生成一个 CLAUDE.md
→ Phase 1-3，只生成 CLAUDE.md

用户：更新项目的 CLAUDE.md
→ 先读取已有 CLAUDE.md → Phase 1-3 → 合并新发现
```
