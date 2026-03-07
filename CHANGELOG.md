# Changelog

本项目变更记录遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

### Added

- 新增 `CONTRIBUTING.md`，定义贡献流程、PR 要求与验证标准。
- 新增 `CHANGELOG.md`，统一版本与变更记录格式。
- 新增便携构建脚本 `scripts/build-portable.mjs` 与 `npm run build:portable`。
- 新增 `skills/sketch2html-cli`，用于在 Codex 中复用本工具工作流。

### Changed

- `README.md` 重构为开源友好结构：定位、能力、快速开始、分发与限制分区。
- `symbolInstance` 相关图标渲染链路优化：
  - 支持实例着色透传到内部 vector；
  - 修复实例内同 ID vector 资源覆盖问题；
  - 优化描边矢量视口外扩，减少边缘裁切。

## [0.1.0] - 2026-03-07

### Added

- 初始版本发布。
- 支持 `.sketch` 解析、`inspect/build` 两类命令。
- 导出 artboard 页面、索引页、CSS、PNG/SVG/字体资源与 `report.json`。
- 支持文本、位图、常见矢量图层、符号实例展开与基础样式还原。
