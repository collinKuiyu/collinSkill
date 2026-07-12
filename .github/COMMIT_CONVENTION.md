# collinSkill — Git 提交规范

本仓库遵循 Conventional Commits 规范。

提交格式：`<type>(<scope>): <subject>`

type 可选：
- `feat` — 新增 skill 或新功能
- `fix` — 修复 skill 逻辑问题
- `docs` — 文档更新
- `refactor` — skill 重构（不改变行为）
- `chore` — 构建/脚本/配置变更

scope 为 skill 名称，例如：`note`, `worklog`, `prd-analyze`

示例：
- `feat(note): 新增 PARA 分类决策树`
- `fix(worklog): 修复追加模式覆盖已有内容的问题`
- `docs(prd-analyze): 补充 PRD 风险检查清单`
