---
name: note-publish
description: 将 Obsidian 笔记推送到飞书知识库。支持单篇和批量推送，自动转换 frontmatter 和 wikilink，目标知识库节点每次手动指定。
trigger: /note-publish
argument-hint: "[文件路径 | 目录路径 | --tag <标签>] --target <飞书知识库节点>"
---

# /note-publish — Obsidian 笔记迁移到飞书知识库

将本地 Obsidian 笔记推送到飞书知识库（Wiki），自动处理格式转换。

## 使用方式

```
/note-publish <文件路径>                          # 推送单篇笔记
/note-publish <目录路径>                          # 批量推送目录下所有 .md 文件
/note-publish --tag <标签>                        # 批量推送带指定 tag 的笔记
```

每次执行时，AI 会询问目标飞书知识库节点（若未在命令中提供）。

## 前置依赖

- `lark-cli` 已安装并完成 `lark-cli auth login`
- 环境变量 `OBSIDIAN_VAULT` 已配置（批量模式和 wikilink 解析时需要）

## 执行流程

### Step 1 — 确认推送目标

若用户未指定目标节点，询问：
- 目标知识库名称（如「技术文档」「团队 Wiki」）
- 目标父节点标题或 URL（如「后端/中间件」）

通过以下命令查询飞书知识库列表：
```bash
lark-cli wiki +list-spaces
```

查询指定知识库下的节点树：
```bash
lark-cli wiki +list-nodes --space-id <space_id>
```

### Step 2 — 收集待推送文件

**单篇模式**
直接读取指定的 `.md` 文件。

**目录模式**
扫描目录下的所有 `.md` 文件：
```bash
find "<目录路径>" -name "*.md" -type f
```
输出文件列表，询问用户确认（超过 5 篇时必须确认）。

**Tag 过滤模式**
在 `$OBSIDIAN_VAULT` 下搜索 frontmatter 中包含指定 tag 的文件：
```bash
grep -rl "tags:.*<标签>" "$OBSIDIAN_VAULT" --include="*.md"
```
或匹配列表格式的 tag：
```bash
grep -rl "- <标签>" "$OBSIDIAN_VAULT" --include="*.md"
```

### Step 3 — 内容转换

对每篇笔记执行以下转换，**转换在内存中进行，不修改本地文件**：

#### 3.1 提取 frontmatter

读取 YAML frontmatter（`---` 包裹部分），提取以下字段用于飞书文档属性：

| Obsidian frontmatter | 飞书对应 |
|----------------------|---------|
| `title`              | 文档标题 |
| `tags`               | 文档标签（逗号分隔） |
| `date`               | 创建时间备注 |
| `status`             | 文档描述（如「草稿」「已发布」） |
| 其他字段             | 追加到文档末尾的「元数据」折叠块 |

frontmatter 本体从推送内容中移除，不展示在飞书文档正文中。

#### 3.2 转换 [[wikilink]]

对正文中的每个 `[[wikilink]]` 执行以下步骤：

1. 提取链接名称（`[[页面名]]` → `页面名`，`[[页面名|别名]]` → 别名显示、页面名查询）
2. 在飞书知识库中按标题搜索同名节点：
   ```bash
   lark-cli wiki +search --space-id <space_id> --query "<页面名>"
   ```
3. 若找到匹配节点，转换为飞书内部链接 `[页面名](飞书节点URL)`
4. 若未找到，降级为普通文本（保留页面名，去掉 `[[]]`），并在转换报告中标注「未解析的 wikilink」

#### 3.3 保留 Markdown 结构

以下 Markdown 元素直接保留，飞书 Wiki 支持标准 Markdown：
- 标题（`#` 到 `######`）
- 有序/无序列表
- 代码块（含语言标注）
- 表格
- 加粗、斜体、行内代码
- 普通超链接 `[text](url)`
- 引用块 `>`
- 分割线 `---`

**Obsidian 特有语法处理**：
- `![[图片]]` — 若图片在本地，提示用户需手动上传；替换为 `[图片: <文件名>]` 占位
- `==高亮==` — 转换为 `**高亮**`（飞书不支持高亮语法）
- `~~删除线~~` — 保留（飞书支持）
- `^块引用锚点` — 移除（飞书不支持）

### Step 4 — 推送到飞书

逐篇推送：

```bash
# 在目标节点下创建新文档
lark-cli wiki +create-node \
  --space-id <space_id> \
  --parent-node-token <parent_token> \
  --title "<文档标题>" \
  --content "<转换后的 Markdown 内容>"
```

若目标节点下已存在同名文档，询问用户：
- **覆盖**：更新现有文档内容
- **重命名**：追加日期后缀创建新文档（如 `文档名-2024-01-15`）
- **跳过**：保留现有文档，不推送

### Step 5 — 输出推送报告

```markdown
## 推送报告

- 目标知识库：<知识库名称>
- 目标节点：<父节点路径>
- 推送时间：YYYY-MM-DD HH:mm

| 文件 | 状态 | 飞书链接 | 备注 |
|------|------|---------|------|
| note-a.md | ✅ 成功 | [链接](url) | |
| note-b.md | ✅ 成功 | [链接](url) | 2 个 wikilink 未解析 |
| note-c.md | ⚠️ 跳过 | — | 同名文档已存在 |
| note-d.md | ❌ 失败 | — | lark-cli 返回权限错误 |

**未解析的 wikilink 清单**（需手动处理）：
- `note-b.md` 中的 `[[架构设计]]`：飞书知识库中未找到同名页面
```

## 失败处理

- `lark-cli` 未安装 → 终止并提示安装命令：`lark-cli auth login`
- 单篇推送失败 → 记录到报告，继续推送下一篇，不中断批量流程
- 权限错误 → 提示检查飞书机器人权限（需要「查看、编辑和管理知识库」权限）
- 网络超时 → 标记为失败，提示重试该篇

## 注意事项

- 本 skill **只上传内容，不修改本地文件**，Obsidian vault 中的原始笔记保持不变
- 图片附件不自动上传，需手动处理（飞书 Wiki API 图片上传较复杂）
- 首次使用建议先推送 1 篇测试，确认格式和目标节点无误后再批量推送
