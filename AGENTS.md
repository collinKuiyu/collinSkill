# collinSkill — 全局 AI 指令

这是 collinSkill 仓库的全局 AI 指令文件，同时被 Claude Code（CLAUDE.md）和 Codex CLI（AGENTS.md）引用。

## 已安装 Skills

在以下场景主动调用对应 skill：

- **`/note`** — 用户要写笔记、记录想法、整理知识点时
- **`/note-review`** — 用户要整理 Obsidian inbox 或清理未归档笔记时
- **`/prd-analyze`** — 用户给出 PRD 文档、需求描述需要技术分析时
- **`/tech-doc`** — 用户要撰写技术方案、设计文档时
- **`/worklog`** — 用户要记录今日工作、汇报进展时（自动采集 git + 飞书 + 手动）
- **`/lark-worklog`** — 用户要单独查看飞书今日/本周安排时
- **`/weekly`** — 用户要生成周报时（自动采集三路数据）
- **`/standup`** — 用户要准备站会发言时（自动读取昨日 worklog + 飞书）
- **`/note-publish`** — 用户要把 Obsidian 笔记发布/迁移到飞书知识库时（支持单篇、批量、按 tag 过滤）
- **`/codebase-onboarding`** — 用户进入陌生代码库、说「帮我了解这个项目」「生成 CLAUDE.md」时
- **`/req`** — 用户说「来了个需求」「帮我启动需求」「需求开始」时（统一入口：推断等级 → 输出路线图 → 逐步引导）
- **`/req-worktree`** — 用户要创建/切换/清理需求 worktree 时（隔离开发环境）
- **`/req-test`** — 用户要针对技术方案设计测试方案、生成可执行测试骨架时（方案先行，测试点锚定方案的风险/接口/边界，可自运行生成报告）
- **`/req-review`** — 用户提 MR 前自检、或需要辅助评审他人 PR 时（自动拉 diff → 多 Agent 分维度 CR → MR 自检清单）
- **`/req-done`** — 用户说「需求上线了」「收尾归档」时（验证合并 → 生成 retro → 清理 worktree → 记录 worklog → 追加 flow-metrics）
- **`/flow-retro`** — 用户说「流程复盘」「看看流程效果」时，或积累够 5 个需求后（读 flow-metrics.jsonl 算等级判定/风险命中/返工三指标，判断流程健康度）

## 通用约定

- 笔记和文档输出默认使用 Obsidian 兼容的 Markdown（支持 `[[wikilink]]`、frontmatter）
- 文档文件名使用 kebab-case 或 `YYYY-MM-DD` 格式
- 除非明确要求，不主动修改现有文件
- 代码和路径使用 `code block` 展示
