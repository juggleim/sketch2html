# Sketch2HTML

一个**不依赖 Sketch App / `sketchtool`** 的 CLI。  
输入 `.sketch`，输出可预览、可交付的静态页面包（HTML + CSS + PNG/SVG/字体 + 报告）。

## 项目定位

- 目标：高保真还原设计稿视觉效果，便于交付评审、切图核对、前端对照开发。
- 非目标：自动生成语义化业务页面或可维护组件工程。

## 核心能力

- 解析 `.sketch` ZIP 结构，枚举 page / artboard
- 每个 artboard 输出独立 HTML 页面 + 公共索引页
- 导出 CSS、PNG/SVG 字体资源、`report.json`
- 支持 `symbolMaster / symbolInstance` 展开与缩放
- 支持常见图层：`rectangle` / `text` / `bitmap` / `shapeGroup` / `shapePath`
- 支持样式：纯色、线性渐变、边框、阴影、透明度、旋转、圆角
- 富文本分段颜色输出（attributed string）
- 小图标自动降级栅格化（`@2x/@4x/@8x`），默认使用 `@4x`
- `report.json` 内置矢量越界检测（`vectorPathOverflow`）

## 快速开始

### 1. 环境

- Node.js 20+
- npm 10+

### 2. 安装

```bash
npm install
```

### 3. 构建

```bash
npm run build
```

### 4. 分析 Sketch

```bash
node dist/cli.js inspect /path/to/file.sketch
```

输出包含：
- page / artboard 列表
- 图层类型统计
- 风险特性统计（blur、mask、blendMode、symbolInstance 等）

### 5. 导出静态产物

```bash
node dist/cli.js build /path/to/file.sketch --out-dir ./dist
```

常用参数：

- `--page <name>`：仅导出指定 page
- `--artboard <name|id>`：仅导出指定 artboard
- `--svg-mode <file|inline>`：SVG 输出方式，默认 `file`
- `--vector-png-scale <2|4|8>`：矢量降级 PNG 倍率，默认 `4`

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

## 便携分发（推荐开源发布方式）

只复制 `dist/` 到其他目录会缺少运行时依赖（例如 `@resvg/resvg-js`）。  
请使用便携构建命令：

```bash
npm run build:portable
```

默认输出 `release/portable/`，包含：

- `dist/`（编译产物）
- `node_modules/`（仅生产依赖）
- 启动脚本 `sketch2html`

运行：

```bash
./release/portable/sketch2html build /path/to/file.sketch --out-dir ./dist
```

## 设计与还原策略

- 小尺寸复杂 icon 优先栅格化，降低浏览器 SVG 抗锯齿差异
- symbol 实例支持样式着色透传，避免图标色偏
- 对描边型矢量做视口外扩，减少边缘裁切
- 对文本 font descriptor 做家族/字重/斜体归一化

## 已知限制

- 高保真静态导出优先，不保证语义化结构
- 高级 mask、复杂 blur、极端排版仍有覆盖盲区
- 复杂布尔运算图形在部分场景会降级为位图或 SVG

## 开发

```bash
npm run typecheck
npm test
npm run build
```

## License

[MIT](./LICENSE)

## 社区与协作

- 贡献说明：`CONTRIBUTING.md`
- 版本变更：`CHANGELOG.md`
