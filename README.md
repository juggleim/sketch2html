# Sketch2HTML

一个不依赖 Sketch App / `sketchtool` 的 CLI，用于将 `.sketch` 文件导出为：

- 每个 artboard 单独页面
- 索引页
- CSS
- PNG / SVG / 字体资源
- 导出报告 `report.json`

## 环境要求

- Node.js 20+
- npm 10+

## 安装依赖

```bash
npm install
```

## 开发命令

```bash
npm test
npm run typecheck
npm run build
```

## CLI 用法

### 分析 Sketch

```bash
node dist/cli.js inspect /path/to/file.sketch
```

输出：

- page 列表
- artboard 列表
- 图层类型统计
- 风险特性统计

### 构建静态产物

```bash
node dist/cli.js build /path/to/file.sketch --out-dir ./dist
```

可选参数：

- `--page <name>`：只导出指定 page
- `--artboard <name>`：只导出指定 artboard
- `--svg-mode <file|inline>`：SVG 输出模式，默认 `file`
- `--vector-png-scale <2|4|8>`：矢量降级 PNG 的倍率档位，默认 `4`

## 输出目录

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

## 当前支持

- 读取 `.sketch` zip 结构
- page / artboard 枚举
- symbol master / symbol instance 展开
- rectangle / text / bitmap / shapeGroup / shapePath
- 纯色、按 Sketch `from/to` 方向映射的线性渐变、边框、阴影、透明度、旋转
- 文本字体族/字重/斜体归一化，例如 `PingFangSC-Semibold -> PingFang SC 600`
- 多段 attributed text 的颜色分段输出，以及从 `points.cornerRadius` 还原圆角
- 小尺寸纯矢量 icon 组会自动合并并栅格化导出为单个 PNG（仅输出 `@2x/@4x/@8x` 档位，默认 `@4x`），避免碎片化 `<img>` 叠加和缩放失真
- 小尺寸 symbol 内单矢量图标会自动降级导出为 PNG（仅输出 `@2x/@4x/@8x` 档位，HTML 默认使用 `@4x`），减少浏览器 SVG 渲染差异带来的毛刺/形变
- PNG / SVG / 字体资源导出
- PNG 默认保持原图导出避免重采样失真；仅当源图恰好匹配 2x 显示尺寸时导出为 `@2x.png`
- `report.json` 增加 `vectorPathOverflow` 检测结果，自动标记 symbol 展开后路径坐标超出 frame 的可疑 vector

## 当前限制

- 目标是高保真静态导出，不是语义化网页重建
- 高级 mask、blur、复杂混合模式和极端文本排版尚未完整覆盖
- 复杂布尔运算和部分多片段 icon 组合仍可能降级为 SVG
- 遇到无法可靠 HTML 化的图层，应优先降级为 SVG
