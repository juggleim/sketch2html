---
name: sketch2html-cli
description: 介绍和使用 sketch2html 工具。适用于用户希望了解“这个工具能做什么、不能做什么、怎么安装、怎么导出、怎么分发”时，提供标准化安装与使用命令，并指导完成 .sketch 到 HTML/CSS/资源的导出工作。
---

# Sketch2HTML CLI Skill

## 工具简介

`sketch2html` 是一个不依赖 Sketch App / `sketchtool` 的命令行工具。  
它把 `.sketch` 文件转换为可预览的静态页面产物：

- 每个 artboard 的 HTML 页面
- CSS 样式
- PNG/SVG 图标资源
- 字体资源
- 索引页 `index.html`
- 导出报告 `report.json`

## 能完成的工作

- 分析 Sketch 文件结构（page、artboard、图层风险统计）
- 导出全部画板或指定画板
- 导出 HTML/CSS/PNG/SVG/字体资源
- 生成可分发的便携 CLI（避免目标机器重复安装依赖）

## 不适合的场景

- 语义化前端工程自动生成
- 复杂业务交互逻辑生成
- 100% 覆盖所有 Sketch 高级效果（复杂 mask/blur/布尔运算可能降级）

## 安装

### 方式 1：开发环境安装（推荐）

```bash
npm install
npm run build
```

### 方式 2：构建便携版（分发给他人）

```bash
npm run build:portable
```

生成目录：`release/portable/`  
使用入口：`./release/portable/sketch2html`

## 使用

### 1) 分析输入文件

```bash
node dist/cli.js inspect /path/to/file.sketch
```

### 2) 导出全部画板

```bash
node dist/cli.js build /path/to/file.sketch --out-dir ./dist
```

### 3) 导出指定 page / artboard

```bash
node dist/cli.js build /path/to/file.sketch --page "<page-name>" --artboard "<artboard-name-or-id>" --out-dir ./dist
```

### 4) 提升矢量降级图标清晰度

```bash
node dist/cli.js build /path/to/file.sketch --out-dir ./dist --vector-png-scale 8
```

## 常用参数

- `--out-dir <dir>`: 输出目录
- `--page <name>`: 只导出指定 page
- `--artboard <name|id>`: 只导出指定画板
- `--svg-mode <file|inline>`: SVG 输出模式（默认 `file`）
- `--vector-png-scale <2|4|8>`: 小矢量降级 PNG 倍率（默认 `4`）

## 输出结构

```text
dist/
  index.html
  report.json
  artboards/
  styles/
  assets/
    png/
    svg/
    fonts/
```

## 典型任务

- “把这个 `.sketch` 导出成可预览页面包”
- “只导出登录页这个 artboard”
- “检查某个图标导出后为什么发虚/失真”
- “打一个别人机器直接可运行的 CLI 包”
