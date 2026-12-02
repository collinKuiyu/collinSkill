# collinSkill

个人可迁移 skill 集，兼容 **Claude Code** 和 **Codex CLI**。

## 包含的 Skills

| Skill | 触发 | 说明 |
|-------|------|------|
| `note` | `/note` | Obsidian 笔记创建与整理（PARA 方法） |
| `note-review` | `/note-review` | 周期性笔记扫描与归档建议 |
| `speak-human` | “说人话”／“翻译 GPT 语” | 把开发黑话和抽象文档讲成具体行为，保留条件、字段和验证范围 |
| `prd-analyze` | `/prd-analyze` | PRD 解读，输出技术摘要 + 需求等级推断 + 沉淀需求流水到领域库 |
| `tech-doc` | `/tech-doc` | 技术方案文档（brief/standard/full）+ 沉淀业务规则/接口到领域库 |
| `codebase-onboarding` | `/codebase-onboarding` | 分析陌生代码库，生成架构指南 + CLAUDE.md + 沉淀技术栈到领域库 |
| `worklog` | `/worklog` | 每日工作记录（自动采集 git + 飞书 + 手动） |
| `lark-worklog` | `/lark-worklog` | 从飞书日历/任务拉取工作数据 |
| `weekly` | `/weekly` | 周报生成（自动三路数据源：worklog + git + 飞书） |
| `standup` | `/standup` | 站会稿（自动读取昨日 worklog + 飞书日历） |
| `note-publish` | `/note-publish` | 将 Obsidian 笔记推送到飞书知识库（支持单篇/批量/tag 过滤） |
| `req` | `/req` | 研发需求统一入口：推断等级 → 输出路线图 → 逐步引导完成开发全流程 |
| `req-worktree` | `/req-worktree` | git worktree 管理：create/list/status/switch/clean |
| `req-test` | `/req-test` | 针对技术方案设计测试方案（方案先行）+ 生成可执行测试骨架 + 自运行报告 |
| `req-review` | `/req-review` | 代码评审辅助：拉 diff → 多 Agent 分维度 CR → MR 自检清单 |
| `req-done` | `/req-done` | 需求收尾归档：验证合并 → 生成 retro → 清理 worktree → 记录 worklog → 追加 flow-metrics |
| `flow-retro` | `/flow-retro` | 流程效果复盘：读 flow-metrics 日志算等级判定/风险命中/返工三指标 |
| `req-board` | `/req-board` | 研发需求全景看板 + 内置 Claude Code agent 工作台（唯一含可执行资产，需 Node.js；对话页额外需 claude CLI） |

## 推荐配合使用（不内置，单独安装）

### lark-cli（飞书数据来源依赖）

`/worklog`、`/standup`、`/weekly` 的飞书数据来源依赖官方 lark-cli，任何一路失败会静默跳过，不影响主流程：

```bash
# 参考官方安装指引：https://github.com/larksuite/cli
lark-cli auth login  # 安装后登录一次
```

## 快速安装

```bash
git clone https://github.com/collinKuiyu/collinSkill.git ~/collinSkill
cd ~/collinSkill
./install.sh
```

安装脚本会自动检测当前环境，将 skills 链接到正确位置：

- Claude Code → `~/.claude/skills/<name>`
- Codex CLI → `~/.codex/skills/<name>` 或 `~/.agents/skills/<name>`

## 更新

```bash
cd ~/collinSkill
git pull
# 新增技能后，再执行 ./install.sh 建立链接
```

## 目录结构

```
collinSkill/
├── README.md
├── install.sh
├── AGENTS.md
└── skills/
    ├── note/                   # Obsidian 笔记（PARA + frontmatter）
    ├── note-review/            # 周期性笔记整理
    ├── speak-human/            # GPT 语解释、技术文档改写与细节核对
    ├── note-publish/           # Obsidian 笔记迁移到飞书知识库
    ├── prd-analyze/            # PRD 技术解读 + 需求等级推断
    ├── tech-doc/               # 技术方案文档（brief/standard/full）
    ├── codebase-onboarding/    # 陌生代码库快速上手（基于 ECC）
    ├── worklog/                # 每日工作记录（自动三路采集）
    ├── lark-worklog/           # 飞书数据拉取层
    ├── weekly/                 # 周报生成（自动三路数据源）
    ├── standup/                # 站会稿（自动读取昨日数据）
    ├── req/                    # 研发需求统一入口（等级推断 + 流程路由）
    ├── req-worktree/           # git worktree 管理（隔离开发环境）
    ├── req-test/               # 测试方案设计（方案先行）+ 可执行骨架
    ├── req-review/             # 代码评审辅助（多 Agent 分维度 CR + MR 清单）
    ├── req-done/               # 需求收尾归档（retro + worktree 清理 + flow-metrics）
    ├── flow-retro/             # 流程效果复盘（读 flow-metrics 算三指标）
    └── req-board/              # 需求全景看板 + 内置 agent 工作台（唯一可执行资产，需 Node.js）
```

### Obsidian vault 产物布局

```
$OBSIDIAN_VAULT/
├── Projects/<领域>/<req-id>/   # 需求视角（一次性）：prd-analysis / tech-doc / retro
├── Areas/<领域>/               # 领域视角（长期累积）：三轮分析自动回流
│   ├── README.md               #   领域画像总览（入口，双链另三个文件）
│   ├── 需求流水.md              #   需求迭代流水 ← prd-analyze
│   ├── 代码实现.md              #   技术栈/架构/接口/DB，按集群分节 ← codebase-onboarding + tech-doc
│   └── 业务规则.md              #   状态机/流程/业务规则 ← tech-doc + prd-analyze
└── Journal/
    ├── flow-metrics.jsonl       # 流程监控日志（req-done 写，flow-retro 读）
    ├── Daily/ / Weekly/         # 日报 / 周报
    └── flow-retro-<date>.md     # 流程复盘报告
```

> 领域库规范见 `skills/prd-analyze/references/area-kb-spec.md`。

## 配置

```bash
# 添加到 ~/.zshrc 或 ~/.bashrc

# Obsidian vault 根目录
export OBSIDIAN_VAULT="$HOME/Documents/ObsidianVault"

# 日报/周报归档目录（相对于 vault 根目录）
export OBSIDIAN_DAILY="Journal/Daily"
export OBSIDIAN_WEEKLY="Journal/Weekly"
```

## 数据流

```
飞书日历/任务
    ↓ lark-worklog
    ↓
git log ──────→ worklog → Obsidian Daily Notes
    ↓               ↓
手动输入         weekly → Obsidian Weekly Notes
                    ↓
                standup（读昨日 worklog）
```

领域知识回流（需求视角 → 领域视角）：

```
prd-analyze ────────→ Projects/<领域>/<req-id>/  ┐
codebase-onboarding ─→（需求视角，一次性）       │ 自动回流
tech-doc ───────────→                            ┘
                                                  ↓
                    Areas/<领域>/{README, 需求流水, 代码实现, 业务规则}.md
                    （领域视角，跨需求长期累积）
```

## 贡献与维护

所有 skill 遵循 provider-neutral 原则：
- SKILL.md 不包含任何 Claude / Codex 私有指令
- `allowed-tools` 等工具限制以自然语言描述，而非硬编码
- 兼容性差异通过注释说明
