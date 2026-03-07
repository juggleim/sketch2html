# Sketch2HTML CLI 设计文档

## 背景

目标是在不依赖 Sketch App 或 `sketchtool` 的前提下，构建一个通用型 CLI，将合法的 `.sketch` 文件转换为可浏览的静态产物：

- 每个 artboard 单独导出为一个 HTML 页面
- 生成公共索引页
- 生成对应的 CSS
- 导出位图与图标资源为 PNG / SVG
- 输出可审计的导出报告

当前输入样本为 `/Users/panyantong/juggle/doc/Juggle-Login.sketch`。对该样本的抽样结果表明，文件主要由 `rectangle`、`group`、`text`、`shapePath`、`shapeGroup`、`symbolInstance`、`bitmap` 组成，没有 blur 和 clipping mask，仅有少量 shadow 与 gradient，适合采用纯解析 `.sketch` 压缩包并混合渲染的路线。

## 目标

- 提供通用型 CLI，支持 `inspect` 与 `build` 两个命令
- 对支持矩阵内的 Sketch 能做到高保真静态导出
- 默认输出 `html + css + assets + report`
- 优先视觉还原，不强求语义化布局

## 非目标

- 不依赖 Sketch 官方渲染器
- 不实现原型跳转、热区交互与响应式布局重排
- 不承诺对所有 Sketch 高级特性做无条件 100% 还原

## 总体方案

采用“解析 + 归一化 + 混合渲染”的编译器式架构：

1. `reader`
   读取 `.sketch` zip，解析 `document.json`、`meta.json`、`pages/*.json`、`images/*`、`fonts/*`
2. `normalizer`
   将 Sketch 原始结构转换为统一中间表示 `IR`
3. `renderer`
   按节点能力选择 `HTML/CSS` 或 `SVG`
4. `emitter`
   输出文件树与静态资源
5. `diagnostics`
   生成导出报告并记录降级项

## 渲染策略

采用混合渲染：

- `group`、可 CSS 化的 `rectangle`、`text` -> `HTML + CSS`
- `bitmap` -> 原始 PNG 复制并以 `<img>` 引用
- `shapePath`、`shapeGroup`、复杂图标、复杂布尔形状 -> `SVG`
- 无法可靠用 CSS 表达的局部节点，整体降级为独立 `SVG fragment`

核心原则：

- 优先 fidelity
- 不能可靠 CSS 化就 SVG 化
- 不能静默降级，必须记录到 `report.json`

## 中间表示

归一化后的节点模型：

- `ArtboardNode`
- `ContainerNode`
- `TextNode`
- `VectorNode`
- `BitmapNode`
- `SymbolNode`

其中 `SymbolNode` 只在解析阶段存在，渲染前必须展开成普通节点。

## Symbol 处理

通过扫描所有 page 建立 `symbolID -> symbolMaster` 索引，渲染前对每个 `symbolInstance`：

- 定位对应 master
- 拷贝 master 图层树
- 应用 `overrideValues`
- 继承实例 frame / style / transform
- 展开为普通节点

## 定位与页面模型

第一版固定采用 artboard 级绝对定位：

- artboard 页面根节点固定宽高
- 根容器 `position: relative`
- 子节点 `position: absolute`
- `left/top/width/height` 直接映射 Sketch frame
- 层级顺序映射为 `z-index`

这样可以最大程度降低通用导出时的布局误差。

## 文本与字体

文本节点支持：

- 单样式文本 -> 单个绝对定位 `div`
- 富文本 -> `div` + 多个 `span`
- 样式映射：`font-family`、`font-size`、`font-weight`、`line-height`、`letter-spacing`、`text-align`、`color`

字体处理：

- 从 `document.json` 的 `fontReferences` 提取字体文件引用
- 导出到 `assets/fonts/`
- 生成 `@font-face`
- 无法精确映射时写入 warning，并提供 fallback font stack

## CLI 命令

### `inspect`

用途：

- 分析文件结构
- 输出 page / artboard 列表
- 输出图层类型统计
- 输出 symbol / 字体 / 风险特性统计
- 给出 fidelity 风险摘要

### `build`

用途：

- 解析并导出静态站点
- 支持按 page / artboard 过滤
- 输出导出摘要与 `report.json`

推荐命令形态：

```bash
sketch2html inspect input.sketch
sketch2html build input.sketch --out-dir dist
sketch2html build input.sketch --page app
sketch2html build input.sketch --artboard "登录-账密登录"
sketch2html build input.sketch --scale 2
sketch2html build input.sketch --svg-mode inline
```

## 输出目录

```text
dist/
  index.html
  report.json
  artboards/
    <artboard>.html
  styles/
    base.css
    tokens.css
    artboard-<artboard>.css
  assets/
    png/
    svg/
    fonts/
```

## 支持矩阵

第一版明确支持：

- page / artboard 枚举
- group 树解析
- symbol master / instance 展开
- rectangle / oval / text / bitmap / shapePath / shapeGroup
- fills：纯色、线性渐变
- borders
- shadows
- opacity
- rotation
- PNG / SVG / 字体导出
- 索引页与 artboard 单页输出
- `report.json`

第一版不承诺完整支持：

- 原型连线与热区
- 自动布局语义还原
- 所有高级混合模式
- 复杂 mask / blur / 极端文本排版边角

## 错误处理

分三级：

- `fatal`
  - 输入文件不存在
  - `.sketch` 结构损坏
  - 关键 JSON 不可解析
  - 指定 page / artboard 不存在
- `warning`
  - 字体缺失
  - 样式部分不支持
  - 节点降级为 SVG
  - override 未识别
- `info`
  - 资源去重
  - 不可见图层被跳过

原则：

- 能继续导出就继续
- 不能伪造成功
- 所有降级项可追溯

## 技术选型

- Runtime：Node.js 20
- 语言：TypeScript
- 测试：Vitest
- CLI：轻量参数解析

选择理由：

- zip / JSON / 文件系统处理成熟
- 生成 HTML / CSS / SVG 成本低
- 后续可扩展到 npm 发布或浏览器回归测试

## 验收标准

- 能对任意合法 `.sketch` 执行 `inspect`
- 能对支持矩阵内的 `.sketch` 执行 `build`
- 能生成索引页与 artboard 页面
- 能导出 PNG / SVG / 字体资源
- 能生成包含降级与告警信息的 `report.json`

## 已知约束

- 当前工作目录不是 git 仓库，因此本阶段只能保存设计与计划文档，不能按技能要求提交 commit
- 无 Sketch App / `sketchtool`，因此架构必须建立在纯 `.sketch` 文件解析之上
