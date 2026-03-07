# 贡献指南

感谢你为 `sketch2html` 做贡献。

## 基本原则

- 优先保证导出结果的视觉还原度和稳定性。
- 变更要可验证：代码改动必须附带测试或明确的回归验证步骤。
- 不做隐式行为变更：CLI 参数语义变更必须更新文档。

## 开始之前

1. Fork 仓库并创建功能分支。
2. 安装依赖：`npm install`
3. 本地验证：
   `npm run typecheck`
   `npm test`
   `npm run build`

## 分支与提交建议

- 分支命名：
  - `feat/<topic>`
  - `fix/<topic>`
  - `docs/<topic>`
- 提交信息建议使用 Conventional Commits：
  - `feat: ...`
  - `fix: ...`
  - `docs: ...`
  - `test: ...`
  - `refactor: ...`

## Pull Request 要求

提交 PR 前请确认：

- 代码通过 `typecheck/test/build`。
- 新增或修改行为有对应测试覆盖（单测或验收测试）。
- `README.md`、`CHANGELOG.md` 已同步更新（如果影响用户使用）。
- PR 描述包含：
  - 变更动机
  - 主要改动
  - 验证方式
  - 风险与兼容性影响

## Issue 提交流程

建议在 Issue 中提供以下信息：

- 输入 `.sketch` 文件版本信息（可脱敏）。
- 复现命令（完整 CLI 命令）。
- 期望结果与实际结果对比截图。
- 导出产物中的相关文件路径（如 `artboards/*.html`、`styles/*.css`、`report.json`）。

## 文档与测试约定

- 文档优先中文，命令示例保持可复制执行。
- 涉及渲染策略变更时，优先补充：
  - `tests/normalize/*`
  - `tests/render/*`
  - `tests/build/*`

## 安全与合规

- 请勿提交私有设计稿、敏感资源或密钥。
- 如发现安全问题，请不要公开提 Issue，先私下联系维护者。
