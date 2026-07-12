# collinSkill

个人可迁移 skill 集，兼容 **Claude Code** 和 **Codex CLI**。

## 包含的 Skills

| Skill | 触发 | 说明 |
|-------|------|------|
| `note` | `/note` | Obsidian 笔记创建与整理（PARA 方法） |
| `note-review` | `/note-review` | 周期性笔记扫描与归档建议 |
| `prd-analyze` | `/prd-analyze` | PRD 解读，输出面向开发的技术摘要 |
| `tech-doc` | `/tech-doc` | 技术方案文档撰写 |
| `worklog` | `/worklog` | 每日工作记录，归档到 Obsidian Daily Notes |
| `weekly` | `/weekly` | 读取本周 worklog，生成周报 |
| `standup` | `/standup` | 生成 3 句话站会稿 |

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
./install.sh   # 符号链接会自动更新，无需重新执行
```

## 目录结构

```
collinSkill/
├── README.md
├── install.sh
├── AGENTS.md               # 全局 AI 指令（Claude CLAUDE.md 同步链接到此）
└── skills/
    ├── note/
    │   ├── SKILL.md
    │   └── references/
    │       ├── para-guide.md
    │       └── frontmatter-template.md
    ├── note-review/
    │   └── SKILL.md
    ├── prd-analyze/
    │   ├── SKILL.md
    │   └── references/
    │       └── prd-checklist.md
    ├── tech-doc/
    │   ├── SKILL.md
    │   └── references/
    │       └── tech-doc-template.md
    ├── worklog/
    │   ├── SKILL.md
    │   └── references/
    │       └── worklog-template.md
    ├── weekly/
    │   └── SKILL.md
    └── standup/
        └── SKILL.md
```

## 配置

安装后在 `~/.env.collinskill`（或直接修改 shell profile）中设置：

```bash
# Obsidian vault 根目录
export OBSIDIAN_VAULT="$HOME/Documents/ObsidianVault"

# 周报/日报归档目录（相对于 vault 根目录）
export OBSIDIAN_DAILY="Journal/Daily"
export OBSIDIAN_WEEKLY="Journal/Weekly"
```

## 贡献与维护

所有 skill 遵循 provider-neutral 原则：
- SKILL.md 不包含任何 Claude / Codex 私有指令
- `allowed-tools` 等工具限制以自然语言描述，而非硬编码
- 兼容性差异通过注释说明
