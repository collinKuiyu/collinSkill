# collinSkill

个人可迁移 skill 集，兼容 **Claude Code** 和 **Codex CLI**。

## 包含的 Skills

| Skill | 触发 | 说明 |
|-------|------|------|
| `note` | `/note` | Obsidian 笔记创建与整理（PARA 方法） |
| `note-review` | `/note-review` | 周期性笔记扫描与归档建议 |
| `prd-analyze` | `/prd-analyze` | PRD 解读，输出面向开发的技术摘要 |
| `tech-doc` | `/tech-doc` | 技术方案文档撰写 |
| `worklog` | `/worklog` | 每日工作记录（git + 飞书 + 手动三路来源） |
| `lark-worklog` | `/lark-worklog` | 从飞书日历/任务拉取工作数据 |
| `weekly` | `/weekly` | 汇总 worklog + git + 飞书，生成周报 |
| `standup` | `/standup` | 生成 3 句话站会稿 |

## 推荐配合使用（不内置，单独安装）

### codebase-onboarding（入职新项目必备）

来自 [affaan-m/everything-claude-code](https://github.com/affaan-m/everything-claude-code)（182k+ stars），功能：不读每个文件，先扫描 manifest/README，定位入口点，追核心调用链，生成架构摘要 + 建议 CLAUDE.md。

```bash
# 单独安装
git clone https://github.com/affaan-m/everything-claude-code.git /tmp/ecc
cp -r /tmp/ecc/skills/codebase-onboarding ~/.claude/skills/
```

触发：`/codebase-onboarding`（在新项目根目录执行）

### lark-cli（飞书数据来源依赖）

`/worklog --from-lark` 和 `/lark-worklog` 依赖官方 lark-cli：

```bash
# 参考官方安装指引
# https://github.com/larksuite/cli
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
# 符号链接已是最新，无需重新执行 install.sh
```

## 目录结构

```
collinSkill/
├── README.md
├── install.sh
├── AGENTS.md
└── skills/
    ├── note/               # Obsidian 笔记（PARA + frontmatter）
    ├── note-review/        # 周期性笔记整理
    ├── prd-analyze/        # PRD 技术解读
    ├── tech-doc/           # 技术方案文档
    ├── worklog/            # 每日工作记录（git + 飞书 + 手动）
    ├── lark-worklog/       # 飞书数据拉取层
    ├── weekly/             # 周报生成（三路数据源）
    └── standup/            # 站会稿
```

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

## 贡献与维护

所有 skill 遵循 provider-neutral 原则：
- SKILL.md 不包含任何 Claude / Codex 私有指令
- `allowed-tools` 等工具限制以自然语言描述，而非硬编码
- 兼容性差异通过注释说明
