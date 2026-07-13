#!/usr/bin/env bash
# install.sh — collinSkill 一键安装脚本
# 将 skills/ 下每个子目录符号链接到对应 AI 工具的 skills 目录

set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")" && pwd)"
SKILLS_SRC="$REPO_DIR/skills"

# 颜色输出
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[collinSkill]${NC} $*"; }
success() { echo -e "${GREEN}[collinSkill]${NC} $*"; }
warn()    { echo -e "${YELLOW}[collinSkill]${NC} $*"; }

# 检测并链接到指定目录
link_skills() {
  local target_dir="$1"
  local label="$2"

  if [ ! -d "$target_dir" ]; then
    mkdir -p "$target_dir"
    info "创建目录: $target_dir"
  fi

  local count=0
  for skill_path in "$SKILLS_SRC"/*/; do
    [ -d "$skill_path" ] || continue
    skill_name="$(basename "$skill_path")"
    link_path="$target_dir/$skill_name"

    # 已存在且是正确的符号链接，跳过
    if [ -L "$link_path" ] && [ "$(readlink "$link_path")" = "$skill_path" ]; then
      continue
    fi

    # 已存在但指向不同位置，更新
    if [ -L "$link_path" ]; then
      rm "$link_path"
      warn "更新链接: $skill_name"
    fi

    ln -s "$skill_path" "$link_path"
    count=$((count + 1))
  done

  # 清理死链：指向本仓库 skills/ 但源目录已删除/改名的残留链接
  # 只处理归属本仓库的链接（readlink 前缀匹配），绝不动用户手动安装的其他 skill
  local pruned=0
  for link_path in "$target_dir"/*; do
    [ -L "$link_path" ] || continue
    local dest
    dest="$(readlink "$link_path")"
    case "$dest" in
      "$SKILLS_SRC"/*)
        if [ ! -d "$dest" ]; then
          rm "$link_path"
          warn "清理死链: $(basename "$link_path")（源已删除）"
          pruned=$((pruned + 1))
        fi
        ;;
    esac
  done

  if [ "$count" -gt 0 ]; then
    success "[$label] 链接 $count 个 skill"
  else
    info "[$label] 所有 skill 已是最新"
  fi
  if [ "$pruned" -gt 0 ]; then
    info "[$label] 清理 $pruned 个失效链接"
  fi
}

info "开始安装 collinSkill..."
echo ""

# Claude Code
CLAUDE_SKILLS="$HOME/.claude/skills"
if [ -d "$HOME/.claude" ]; then
  link_skills "$CLAUDE_SKILLS" "Claude Code"
else
  warn "未检测到 Claude Code (~/.claude)，跳过"
fi

# Codex CLI (新版路径)
CODEX_SKILLS="$HOME/.codex/skills"
if [ -d "$HOME/.codex" ]; then
  link_skills "$CODEX_SKILLS" "Codex CLI"
else
  warn "未检测到 Codex CLI (~/.codex)，跳过"
fi

# .agents 通用路径（部分工具使用）
AGENTS_SKILLS="$HOME/.agents/skills"
if [ -d "$HOME/.agents" ]; then
  link_skills "$AGENTS_SKILLS" ".agents"
else
  warn "未检测到 .agents 目录，跳过"
fi

echo ""

# 链接 AGENTS.md
AGENTS_MD="$REPO_DIR/AGENTS.md"
if [ -f "$AGENTS_MD" ]; then
  # Claude Code CLAUDE.md
  if [ -d "$HOME/.claude" ]; then
    claude_md="$HOME/.claude/CLAUDE.md"
    if [ ! -L "$claude_md" ] && [ ! -f "$claude_md" ]; then
      ln -s "$AGENTS_MD" "$claude_md"
      success "[Claude Code] 链接 AGENTS.md → CLAUDE.md"
    else
      info "[Claude Code] CLAUDE.md 已存在，跳过（请手动决定是否替换）"
    fi
  fi

  # Codex AGENTS.md
  if [ -d "$HOME/.codex" ]; then
    codex_agents="$HOME/.codex/AGENTS.md"
    if [ ! -L "$codex_agents" ] && [ ! -f "$codex_agents" ]; then
      ln -s "$AGENTS_MD" "$codex_agents"
      success "[Codex CLI] 链接 AGENTS.md"
    else
      info "[Codex CLI] AGENTS.md 已存在，跳过"
    fi
  fi
fi

echo ""
success "安装完成！"
info "设置 Obsidian vault 路径（添加到 ~/.zshrc 或 ~/.bashrc）："
echo ""
echo '  export OBSIDIAN_VAULT="$HOME/Documents/ObsidianVault"'
echo '  export OBSIDIAN_DAILY="Journal/Daily"'
echo '  export OBSIDIAN_WEEKLY="Journal/Weekly"'
echo ""
