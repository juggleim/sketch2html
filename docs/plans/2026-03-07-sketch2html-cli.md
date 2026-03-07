# Sketch2HTML CLI Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 构建一个通用型 CLI，在不依赖 Sketch App 的前提下，将 `.sketch` 文件导出为 HTML、CSS、PNG/SVG 资源与导出报告。

**Architecture:** 使用 Reader / Normalizer / Renderer / Emitter / Diagnostics 五层结构。先将 `.sketch` zip 解析为内部对象模型，再归一化到 IR，最后按“HTML/CSS + SVG 混合渲染”输出静态页面与资源。

**Tech Stack:** Node.js 20、TypeScript、Vitest、npm

---

> 当前目录不是 git 仓库，本计划中的 `git add` / `git commit` 步骤仅在仓库初始化后执行；在当前环境中可先跳过提交动作。

### Task 1: 初始化 CLI 工程骨架

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/cli.ts`
- Create: `src/index.ts`
- Create: `tests/cli/smoke.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/index';

describe('CLI smoke', () => {
  it('shows available commands when called without args', async () => {
    const result = await runCli([]);
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain('inspect');
    expect(result.stdout).toContain('build');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/cli/smoke.test.ts`
Expected: FAIL with module or symbol not found errors because CLI entrypoint does not exist yet.

**Step 3: Write minimal implementation**

- 创建 `package.json`，包含 `build`、`test`、`dev`、`typecheck` 脚本
- 创建 TypeScript 与 Vitest 配置
- 在 `src/index.ts` 暴露 `runCli(argv)`，无参数时返回帮助文本
- 在 `src/cli.ts` 调用 `runCli(process.argv.slice(2))`

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/cli/smoke.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts src/cli.ts src/index.ts tests/cli/smoke.test.ts
git commit -m "feat: scaffold sketch2html cli"
```

### Task 2: 建立测试用 Sketch fixture 生成器与 zip reader

**Files:**
- Create: `src/core/archive/read-sketch-archive.ts`
- Create: `src/core/archive/types.ts`
- Create: `tests/fixtures/create-test-sketch.ts`
- Create: `tests/archive/read-sketch-archive.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { createTestSketch } from '../fixtures/create-test-sketch';
import { readSketchArchive } from '../../src/core/archive/read-sketch-archive';

describe('readSketchArchive', () => {
  it('reads document, meta and page payloads from a sketch zip', async () => {
    const input = await createTestSketch();
    const archive = await readSketchArchive(input.filePath);

    expect(archive.document.currentPageIndex).toBe(0);
    expect(archive.pages).toHaveLength(1);
    expect(archive.meta.version).toBeDefined();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/archive/read-sketch-archive.test.ts`
Expected: FAIL because archive reader and fixture generator do not exist.

**Step 3: Write minimal implementation**

- 使用 zip 库读取 `.sketch`
- 解析 `document.json`、`meta.json`、`pages/*.json`
- `createTestSketch()` 生成最小合法 `.sketch` fixture，避免把大文件提交进仓库

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/archive/read-sketch-archive.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/archive/read-sketch-archive.ts src/core/archive/types.ts tests/fixtures/create-test-sketch.ts tests/archive/read-sketch-archive.test.ts
git commit -m "feat: read sketch archives"
```

### Task 3: 实现 `inspect` 的基础文件分析

**Files:**
- Create: `src/core/inspect/analyze-sketch.ts`
- Create: `src/commands/inspect.ts`
- Create: `tests/inspect/analyze-sketch.test.ts`
- Modify: `src/index.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { createTestSketch } from '../fixtures/create-test-sketch';
import { analyzeSketch } from '../../src/core/inspect/analyze-sketch';

describe('analyzeSketch', () => {
  it('summarizes pages, artboards and layer counts', async () => {
    const input = await createTestSketch();
    const report = await analyzeSketch(input.filePath);

    expect(report.pages).toHaveLength(1);
    expect(report.artboards[0].name).toBe('Demo Artboard');
    expect(report.layerCounts.text).toBe(1);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/inspect/analyze-sketch.test.ts`
Expected: FAIL because analyzer does not exist.

**Step 3: Write minimal implementation**

- 基于 archive reader 统计 page、artboard、图层类型
- 计算风险特性计数
- 在 `inspect` 命令中打印摘要文本
- 在 `src/index.ts` 接入 `inspect <input>`

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/inspect/analyze-sketch.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/inspect/analyze-sketch.ts src/commands/inspect.ts src/index.ts tests/inspect/analyze-sketch.test.ts
git commit -m "feat: add inspect command"
```

### Task 4: 建立 symbol 索引与 IR 归一化

**Files:**
- Create: `src/core/model/sketch-types.ts`
- Create: `src/core/normalize/ir-types.ts`
- Create: `src/core/normalize/build-symbol-index.ts`
- Create: `src/core/normalize/normalize-artboard.ts`
- Create: `tests/normalize/normalize-artboard.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { createTestSketch } from '../fixtures/create-test-sketch';
import { readSketchArchive } from '../../src/core/archive/read-sketch-archive';
import { normalizeArtboard } from '../../src/core/normalize/normalize-artboard';

describe('normalizeArtboard', () => {
  it('expands symbol instances into renderable IR nodes', async () => {
    const input = await createTestSketch({ withSymbol: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');

    expect(ir.children.some((node) => node.kind === 'text')).toBe(true);
    expect(ir.children.some((node) => node.kind === 'symbol')).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/normalize/normalize-artboard.test.ts`
Expected: FAIL because IR normalizer does not exist.

**Step 3: Write minimal implementation**

- 定义最小 Sketch 类型与 IR 类型
- 构建 `symbolID -> symbolMaster` 索引
- 将 artboard 归一化为 `ArtboardNode`
- 在归一化阶段展开 symbol instance

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/normalize/normalize-artboard.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/model/sketch-types.ts src/core/normalize/ir-types.ts src/core/normalize/build-symbol-index.ts src/core/normalize/normalize-artboard.ts tests/normalize/normalize-artboard.test.ts
git commit -m "feat: normalize artboards into ir"
```

### Task 5: 实现文本与容器的 HTML/CSS 渲染

**Files:**
- Create: `src/core/render/render-html.ts`
- Create: `src/core/render/render-css.ts`
- Create: `tests/render/render-html.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { renderArtboardHtml } from '../../src/core/render/render-html';
import { demoArtboardIr } from '../fixtures/create-test-sketch';

describe('renderArtboardHtml', () => {
  it('renders absolute positioned html for text and containers', () => {
    const rendered = renderArtboardHtml(demoArtboardIr());

    expect(rendered.html).toContain('position: relative');
    expect(rendered.html).toContain('Demo Title');
    expect(rendered.css).toContain('.artboard-root');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/render/render-html.test.ts`
Expected: FAIL because renderers do not exist.

**Step 3: Write minimal implementation**

- 生成 artboard HTML 骨架
- 将 `ContainerNode` 与 `TextNode` 渲染为绝对定位 DOM
- 生成公共 CSS 与 artboard 专属 CSS
- 支持颜色、边框、圆角、透明度、阴影、线性渐变、文本样式

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/render/render-html.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/render/render-html.ts src/core/render/render-css.ts tests/render/render-html.test.ts
git commit -m "feat: render html and css"
```

### Task 6: 实现 SVG 与位图资源导出

**Files:**
- Create: `src/core/render/render-svg.ts`
- Create: `src/core/assets/extract-assets.ts`
- Create: `tests/render/render-svg.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { createVectorIrNode } from '../fixtures/create-test-sketch';
import { renderSvgNode } from '../../src/core/render/render-svg';

describe('renderSvgNode', () => {
  it('renders shape paths as svg markup', () => {
    const svg = renderSvgNode(createVectorIrNode());

    expect(svg).toContain('<svg');
    expect(svg).toContain('<path');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/render/render-svg.test.ts`
Expected: FAIL because SVG renderer does not exist.

**Step 3: Write minimal implementation**

- 将 `VectorNode` 渲染为独立 SVG 字符串
- 提取位图资源到 `assets/png/`
- 输出 SVG 图标到 `assets/svg/`
- 实现资源去重与稳定命名

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/render/render-svg.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/render/render-svg.ts src/core/assets/extract-assets.ts tests/render/render-svg.test.ts
git commit -m "feat: export svg and bitmap assets"
```

### Task 7: 实现 `build` 命令与静态目录输出

**Files:**
- Create: `src/core/emit/write-output.ts`
- Create: `src/core/report/build-report.ts`
- Create: `src/commands/build.ts`
- Create: `tests/build/build-command.test.ts`
- Modify: `src/index.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestSketch } from '../fixtures/create-test-sketch';
import { runCli } from '../../src/index';

describe('build command', () => {
  it('writes pages, styles, assets and report files', async () => {
    const input = await createTestSketch({ withBitmap: true, withVector: true });
    const outDir = mkdtempSync(join(tmpdir(), 'sketch2html-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);
    expect(result.writtenFiles).toContain('index.html');
    expect(result.writtenFiles).toContain('report.json');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/build/build-command.test.ts`
Expected: FAIL because build command and output writer do not exist.

**Step 3: Write minimal implementation**

- 组合 archive reader、normalizer、renderers、asset extractor
- 生成 `index.html`
- 生成 `artboards/*.html`
- 生成 `styles/*.css`
- 生成 `assets/png`、`assets/svg`、`assets/fonts`
- 生成 `report.json`

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/build/build-command.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/emit/write-output.ts src/core/report/build-report.ts src/commands/build.ts src/index.ts tests/build/build-command.test.ts
git commit -m "feat: add build command"
```

### Task 8: 增加真实样本验收与文档

**Files:**
- Create: `README.md`
- Create: `tests/acceptance/juggle-login.test.ts`

**Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { runCli } from '../../src/index';

const fixture = '/Users/panyantong/juggle/doc/Juggle-Login.sketch';

describe('Juggle Login acceptance', () => {
  it('builds the provided sketch sample when the file exists', async () => {
    if (!existsSync(fixture)) return;

    const result = await runCli(['inspect', fixture]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('app');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- tests/acceptance/juggle-login.test.ts`
Expected: FAIL because inspect/build output format is not complete enough yet.

**Step 3: Write minimal implementation**

- 补足 `inspect` 与 `build` 的终端摘要
- 在 `README.md` 中写清安装、命令、输出目录、已知限制
- 保证真实样本能产出至少 6 个业务 artboard 页面

**Step 4: Run test to verify it passes**

Run: `npm test -- tests/acceptance/juggle-login.test.ts`
Expected: PASS when sample file exists.

**Step 5: Commit**

```bash
git add README.md tests/acceptance/juggle-login.test.ts
git commit -m "docs: document sketch2html usage"
```

### Final Verification

**Run the full suite**

Run: `npm test`
Expected: PASS

**Run type checking**

Run: `npm run typecheck`
Expected: PASS

**Run real sample build**

Run: `node dist/cli.js build /Users/panyantong/juggle/doc/Juggle-Login.sketch --out-dir ./dist-sample`
Expected: 生成 `index.html`、`artboards/`、`styles/`、`assets/`、`report.json`
