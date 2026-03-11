import { resolve } from 'node:path';
import { extractBitmapAssets, extractFontAssets, extractVectorAssets } from '../core/assets/extract-assets.js';
import { readSketchArchive } from '../core/archive/read-sketch-archive.js';
import { writeOutputFiles } from '../core/emit/write-output.js';
import { normalizeFontDescriptor } from '../core/fonts/normalize-font-descriptor.js';
import { analyzeVectorPathOverflow } from '../core/inspect/analyze-vector-overflow.js';
import { normalizeCanvas } from '../core/normalize/normalize-artboard.js';
import { buildReport } from '../core/report/build-report.js';
import { renderArtboardHtml } from '../core/render/render-html.js';
function normalizeVectorPngScale(rawScale) {
    if (rawScale === 2 || rawScale === 4 || rawScale === 8) {
        return rawScale;
    }
    return 4;
}
function toSlug(value) {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
function parseBuildArgs(args) {
    let inputPath = null;
    const options = {
        outDir: resolve(process.cwd(), 'dist'),
        svgMode: 'file',
        vectorPngScale: 4
    };
    for (let index = 0; index < args.length; index += 1) {
        const value = args[index];
        if (!value) {
            continue;
        }
        if (!value.startsWith('--') && inputPath === null) {
            inputPath = value;
            continue;
        }
        if (value === '--out-dir') {
            options.outDir = resolve(args[index + 1] ?? 'dist');
            index += 1;
            continue;
        }
        if (value === '--page') {
            options.page = args[index + 1];
            index += 1;
            continue;
        }
        if (value === '--artboard') {
            options.artboard = args[index + 1];
            index += 1;
            continue;
        }
        if (value === '--svg-mode') {
            const svgMode = args[index + 1];
            if (svgMode === 'inline' || svgMode === 'file') {
                options.svgMode = svgMode;
            }
            index += 1;
            continue;
        }
        if (value === '--vector-png-scale') {
            const parsed = Number.parseInt(args[index + 1] ?? '', 10);
            if (Number.isFinite(parsed)) {
                options.vectorPngScale = normalizeVectorPngScale(parsed);
            }
            index += 1;
        }
    }
    return { inputPath, options };
}
function getSelectedArtboards(archive, options) {
    return archive.pages.flatMap((page) => {
        if (options.page && options.page !== page.name && options.page !== page.id) {
            return [];
        }
        const payload = page.payload;
        return (payload.layers ?? []).flatMap((layer) => {
            if (layer._class !== 'artboard' && layer._class !== 'group') {
                return [];
            }
            const id = layer.do_objectID ?? '';
            const name = layer.name ?? id;
            if (options.artboard && options.artboard !== name && options.artboard !== id) {
                return [];
            }
            return [
                {
                    id,
                    name,
                    pageName: page.name
                }
            ];
        });
    });
}
function makeUniqueFileName(usedNames, name, fallbackId, extension) {
    const base = toSlug(name) || toSlug(fallbackId) || 'artboard';
    let candidate = `${base}${extension}`;
    if (!usedNames.has(candidate)) {
        usedNames.add(candidate);
        return candidate;
    }
    candidate = `${base}-${toSlug(fallbackId).slice(0, 8)}${extension}`;
    usedNames.add(candidate);
    return candidate;
}
function buildFontFaceCss(archive, assetPaths) {
    const document = archive.document;
    const blockMap = new Map();
    for (const reference of document.fontReferences ?? []) {
        const sourceRef = reference.fontData?._ref;
        if (!sourceRef || !assetPaths[sourceRef]) {
            continue;
        }
        const names = [
            ...(reference.postscriptNames ?? []),
            ...(reference.fontFamilyName ? [reference.fontFamilyName] : [])
        ].filter((value, index, list) => Boolean(value) && list.indexOf(value) === index);
        for (const name of names) {
            const normalized = normalizeFontDescriptor(name, reference.fontFamilyName);
            const key = [
                normalized.family,
                normalized.weight,
                normalized.style,
                assetPaths[sourceRef]
            ].join(':');
            if (blockMap.has(key)) {
                continue;
            }
            blockMap.set(key, `@font-face {
  font-family: "${normalized.family}";
  src: url("${assetPaths[sourceRef]}");
  font-style: ${normalized.style};
  font-weight: ${normalized.weight};
}`);
        }
    }
    return [...blockMap.values()].join('\n\n');
}
function createBaseCss(fontFaceCss) {
    const parts = [
        fontFaceCss,
        `body {
  margin: 0;
  min-height: 100vh;
  background: #f3f4f6;
  color: #111827;
  font-family: sans-serif;
}`,
        `.page-shell {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 24px;
}`,
        `.index-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 32px 24px 64px;
}`,
        `.index-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}`,
        `.index-card {
  display: block;
  padding: 16px;
  border-radius: 16px;
  background: #ffffff;
  color: inherit;
  text-decoration: none;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
}`
    ].filter(Boolean);
    return `${parts.join('\n\n')}\n`;
}
function createTokensCss() {
    return `:root {\n  color-scheme: light;\n}\n`;
}
function createArtboardDocument(title, cssFileName, body) {
    return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <link rel="stylesheet" href="../styles/base.css" />
    <link rel="stylesheet" href="../styles/tokens.css" />
    <link rel="stylesheet" href="../styles/${cssFileName}" />
  </head>
  <body>
    <main class="page-shell">
      ${body}
    </main>
  </body>
</html>
`;
}
function createIndexDocument(artboards) {
    const cards = artboards
        .map((artboard) => `<a class="index-card" href="./artboards/${artboard.fileName}">
  <strong>${artboard.name}</strong>
  <div>${artboard.pageName}</div>
</a>`)
        .join('\n');
    return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sketch2HTML Export</title>
    <link rel="stylesheet" href="./styles/base.css" />
    <link rel="stylesheet" href="./styles/tokens.css" />
  </head>
  <body>
    <main class="index-page">
      <h1>Sketch2HTML Export</h1>
      <div class="index-grid">
        ${cards}
      </div>
    </main>
  </body>
</html>
`;
}
function namespaceNode(node, prefix) {
    const namespacedId = `${prefix}__${node.id}`;
    if (node.kind === 'container' || node.kind === 'symbol' || node.kind === 'artboard') {
        return {
            ...node,
            id: namespacedId,
            children: node.children.map((child) => namespaceNode(child, prefix))
        };
    }
    return {
        ...node,
        id: namespacedId
    };
}
function namespaceArtboardNodes(artboard) {
    const prefix = toSlug(artboard.id || artboard.name || 'canvas');
    return {
        ...artboard,
        children: artboard.children.map((child) => namespaceNode(child, prefix))
    };
}
export async function runBuildCommand(args) {
    const { inputPath, options } = parseBuildArgs(args);
    if (!inputPath) {
        return {
            exitCode: 1,
            stdout: '',
            stderr: 'Usage: sketch2html build <input.sketch> [--out-dir <dir>] [--page <name>] [--artboard <name>] [--svg-mode file|inline] [--vector-png-scale <2|4|8>=4]'
        };
    }
    try {
        const archive = await readSketchArchive(inputPath);
        const selectedArtboards = getSelectedArtboards(archive, options);
        if (selectedArtboards.length === 0) {
            return {
                exitCode: 1,
                stdout: '',
                stderr: 'No artboards matched the current filters'
            };
        }
        const artboards = selectedArtboards.map((artboard) => namespaceArtboardNodes(normalizeCanvas(archive, artboard.id || artboard.name)));
        const vectorPathOverflow = analyzeVectorPathOverflow(artboards);
        const bitmapAssets = extractBitmapAssets(archive, artboards);
        const vectorAssets = options.svgMode === 'file'
            ? extractVectorAssets(artboards, { rasterScale: options.vectorPngScale })
            : { assets: [], nodeAssetPaths: {}, groupAssetPaths: {} };
        const fontAssets = extractFontAssets(archive);
        const allAssets = [...bitmapAssets, ...vectorAssets.assets, ...fontAssets];
        const bitmapPathMap = Object.fromEntries(bitmapAssets.map((asset) => [asset.sourceRef, `../assets/${asset.outputPath}`]));
        const vectorPathMap = Object.fromEntries(Object.entries(vectorAssets.nodeAssetPaths).map(([nodeId, outputPath]) => [
            nodeId,
            `../assets/${outputPath}`
        ]));
        const vectorGroupPathMap = Object.fromEntries(Object.entries(vectorAssets.groupAssetPaths).map(([nodeId, outputPath]) => [
            nodeId,
            `../assets/${outputPath}`
        ]));
        const fontPathMap = Object.fromEntries(fontAssets.map((asset) => [asset.sourceRef, `../assets/${asset.outputPath}`]));
        const usedHtmlNames = new Set();
        const files = [];
        const exportedArtboards = [];
        files.push({
            path: 'styles/base.css',
            content: createBaseCss(buildFontFaceCss(archive, fontPathMap))
        });
        files.push({
            path: 'styles/tokens.css',
            content: createTokensCss()
        });
        for (let index = 0; index < artboards.length; index += 1) {
            const artboard = artboards[index];
            const selected = selectedArtboards[index];
            const htmlFileName = makeUniqueFileName(usedHtmlNames, artboard.name, artboard.id, '.html');
            const cssFileName = `artboard-${htmlFileName.replace(/\.html$/, '.css')}`;
            const rendered = renderArtboardHtml(artboard, {
                bitmapSources: bitmapPathMap,
                vectorSources: vectorPathMap,
                vectorGroupSources: vectorGroupPathMap,
                inlineSvg: options.svgMode === 'inline'
            });
            files.push({
                path: `artboards/${htmlFileName}`,
                content: createArtboardDocument(artboard.name, cssFileName, rendered.html)
            });
            files.push({
                path: `styles/${cssFileName}`,
                content: rendered.css
            });
            exportedArtboards.push({
                name: artboard.name,
                pageName: selected.pageName,
                fileName: htmlFileName
            });
        }
        for (const asset of allAssets) {
            files.push({
                path: `assets/${asset.outputPath}`,
                content: asset.content
            });
        }
        files.push({
            path: 'index.html',
            content: createIndexDocument(exportedArtboards)
        });
        const warnings = vectorPathOverflow.items.map((item) => {
            const format = (value) => value.toFixed(3);
            return [
                '[vector-path-overflow]',
                `${item.artboardName}(${item.artboardId})`,
                `${item.nodeName}(${item.nodeId})`,
                `frame=${format(item.frame.width)}x${format(item.frame.height)}`,
                `overflow={left:${format(item.overflow.left)},top:${format(item.overflow.top)},right:${format(item.overflow.right)},bottom:${format(item.overflow.bottom)}}`,
                `occurrences=${item.occurrences}`
            ].join(' ');
        });
        const report = buildReport(inputPath, {
            pageCount: archive.pages.length,
            artboardCount: artboards.length,
            assets: {
                png: allAssets.filter((asset) => asset.kind === 'png').length,
                svg: allAssets.filter((asset) => asset.kind === 'svg').length,
                font: allAssets.filter((asset) => asset.kind === 'font').length
            },
            vectorPathOverflow,
            warnings
        });
        files.push({
            path: 'report.json',
            content: `${JSON.stringify(report, null, 2)}\n`
        });
        const writtenFiles = await writeOutputFiles(options.outDir, files);
        const stdout = [
            `Built ${artboards.length} artboards`,
            `Output: ${options.outDir}`,
            `Assets: ${allAssets.filter((asset) => asset.kind === 'png').length} png, ${allAssets.filter((asset) => asset.kind === 'svg').length} svg, ${allAssets.filter((asset) => asset.kind === 'font').length} font`
        ].join('\n');
        return {
            exitCode: 0,
            stdout,
            stderr: '',
            writtenFiles
        };
    }
    catch (error) {
        return {
            exitCode: 1,
            stdout: '',
            stderr: error instanceof Error ? error.message : 'Build failed'
        };
    }
}
//# sourceMappingURL=build.js.map