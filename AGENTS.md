# collinSkill — 全局 AI 指令

这是 collinSkill 仓库的全局 AI 指令文件，同时被 Claude Code（CLAUDE.md）和 Codex CLI（AGENTS.md）引用。

## 已安装 Skills

在以下场景主动调用对应 skill：

- **`/note`** — 用户要写笔记、记录想法、整理知识点时
- **`/note-review`** — 用户要整理 Obsidian inbox 或清理未归档笔记时
- **`/prd-analyze`** — 用户给出 PRD 文档、需求描述需要技术分析时（分析后自动沉淀需求流水到领域库）
- **`/tech-doc`** — 用户要撰写技术方案、设计文档时（方案后自动沉淀业务规则/接口 DB 到领域库）
- **`/worklog`** — 用户要记录今日工作、汇报进展时（自动采集 git + 飞书 + 手动）
- **`/lark-worklog`** — 用户要单独查看飞书今日/本周安排时
- **`/weekly`** — 用户要生成周报时（自动采集三路数据）
- **`/standup`** — 用户要准备站会发言时（自动读取昨日 worklog + 飞书）
- **`/note-publish`** — 用户要把 Obsidian 笔记发布/迁移到飞书知识库时（支持单篇、批量、按 tag 过滤）
- **`/codebase-onboarding`** — 用户进入陌生代码库、说「帮我了解这个项目」「生成 CLAUDE.md」时（摸底后可沉淀技术栈/架构到领域库代码实现轨道，按集群标注）
- **`/req`** — 用户说「来了个需求」「帮我启动需求」「需求开始」时（统一入口：推断等级 → 输出路线图 → 逐步引导）
- **`/req-worktree`** — 用户要创建/切换/清理需求 worktree 时（隔离开发环境）
- **`/req-test`** — 用户要针对技术方案设计测试方案、生成可执行测试骨架时（方案先行，测试点锚定方案的风险/接口/边界，可自运行生成报告）
- **`/req-review`** — 用户提 MR 前自检、或需要辅助评审他人 PR 时（自动拉 diff → 多 Agent 分维度 CR → MR 自检清单）
- **`/req-done`** — 用户说「需求上线了」「收尾归档」时（验证合并 → 生成 retro → 清理 worktree → 记录 worklog → 追加 flow-metrics）
- **`/flow-retro`** — 用户说「流程复盘」「看看流程效果」时，或积累够 5 个需求后（读 flow-metrics.jsonl 算等级判定/风险命中/返工三指标，判断流程健康度）
- **`/req-board`** — 用户说「看板」「全景」「在途需求可视化」时（浏览器全景看板 + 内置 agent 工作台；需 Node.js，对话页额外需 claude CLI，是唯一含可执行资产的 skill，属可选增强）

## 领域知识库（Areas）

三轮分析（prd-analyze / codebase-onboarding / tech-doc）的成果除了落 `Projects/<领域>/<req-id>/`（需求视角、一次性），还会**自动回流**到 `Areas/<领域>/`（领域视角、长期累积），实现同域知识跨需求复用。结构为「一域一目录四文件」：

- `README.md` — 领域画像总览（入口，双链另三个文件）
- `需求流水.md` — 需求迭代流水（来自 prd-analyze）
- `代码实现.md` — 技术栈/架构/接口/DB，按集群分节（来自 codebase-onboarding + tech-doc）
- `业务规则.md` — 状态机/流程/业务规则（来自 tech-doc + prd-analyze）

规范见 `skills/prd-analyze/references/area-kb-spec.md`。与 `/flow-retro` 分工：领域库沉淀「域内积累了什么知识」，flow-retro 复盘「流程本身好不好用」。

## 通用约定

- 笔记和文档输出默认使用 Obsidian 兼容的 Markdown（支持 `[[wikilink]]`、frontmatter）
- 文档文件名使用 kebab-case 或 `YYYY-MM-DD` 格式
- 除非明确要求，不主动修改现有文件
- 代码和路径使用 `code block` 展示
