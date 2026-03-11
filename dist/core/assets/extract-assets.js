import { basename, extname } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';
import { renderSvgGroupNode, renderSvgNode } from '../render/render-svg.js';
function normalizeRasterScale(rawScale) {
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
function walkNodes(node, visit) {
    visit(node);
    if (node.kind === 'container' || node.kind === 'artboard' || node.kind === 'symbol') {
        for (const child of node.children) {
            walkNodes(child, visit);
        }
    }
}
function createAssetPath(prefix, sourceRef, suffix = '') {
    const extension = extname(sourceRef) || `.${prefix === 'fonts' ? 'ttf' : prefix}`;
    const fileName = basename(sourceRef, extension);
    return `${prefix}/${toSlug(fileName)}${suffix}${extension}`;
}
export function extractBitmapAssets(archive, artboards) {
    const refs = new Map();
    for (const artboard of artboards) {
        walkNodes(artboard, (node) => {
            if (node.kind === 'bitmap') {
                const current = refs.get(node.imageRef) ?? { maxWidth: 0, maxHeight: 0 };
                current.maxWidth = Math.max(current.maxWidth, Math.ceil(node.frame.width));
                current.maxHeight = Math.max(current.maxHeight, Math.ceil(node.frame.height));
                refs.set(node.imageRef, current);
            }
        });
    }
    return [...refs.entries()].flatMap(([ref, usage]) => {
        const entry = archive.entries.get(ref);
        if (!entry) {
            return [];
        }
        const extension = extname(ref).toLowerCase();
        const targetWidth = usage.maxWidth * 2;
        const targetHeight = usage.maxHeight * 2;
        if (extension === '.png') {
            try {
                const source = PNG.sync.read(entry);
                const canExport2x = source.width === targetWidth && source.height === targetHeight;
                if (canExport2x) {
                    return [
                        {
                            kind: 'png',
                            sourceRef: ref,
                            outputPath: createAssetPath('png', ref, '@2x'),
                            content: Buffer.from(entry)
                        }
                    ];
                }
            }
            catch {
                // Some Sketch exports contain non-standard PNG streams.
                // Fall back to raw export instead of failing the entire build.
            }
        }
        return [
            {
                kind: 'png',
                sourceRef: ref,
                outputPath: createAssetPath('png', ref),
                content: Buffer.from(entry)
            }
        ];
    });
}
export function extractVectorAssets(artboards, options = {}) {
    const rasterScale = normalizeRasterScale(options.rasterScale);
    const assets = [];
    const nodeAssetPaths = {};
    const groupAssetPaths = {};
    const groupedVectorIds = new Set();
    const shouldRasterizeSingleVector = (node) => {
        const width = node.frame.width;
        const height = node.frame.height;
        if (width <= 0 || height <= 0) {
            return false;
        }
        const isSmallIcon = width <= 32 && height <= 32;
        if (!isSmallIcon) {
            return false;
        }
        return node.fromSymbolInstance === true || node.name === 'Union';
    };
    const isVisuallyEmptyContainer = (node) => node.kind === 'container' &&
        node.children.length === 0 &&
        node.style.fills.length === 0 &&
        node.style.borders.length === 0 &&
        node.style.shadows.length === 0 &&
        node.style.borderRadius <= 0;
    const isMergeableVectorGroup = (node) => node.kind === 'container' &&
        node.children.length >= 2 &&
        node.frame.width > 0 &&
        node.frame.height > 0 &&
        node.frame.width <= 64 &&
        node.frame.height <= 64 &&
        node.children.filter((child) => child.kind === 'vector' && child.pathData.length > 0).length >= 2 &&
        node.children.every((child) => (child.kind === 'vector' && child.pathData.length > 0) || isVisuallyEmptyContainer(child));
    for (const artboard of artboards) {
        walkNodes(artboard, (node) => {
            if (isMergeableVectorGroup(node)) {
                try {
                    const asset = createSvgGroupAsset(node, rasterScale);
                    assets.push(asset);
                    groupAssetPaths[node.id] = asset.outputPath;
                    for (const child of node.children) {
                        if (child.kind === 'vector') {
                            groupedVectorIds.add(child.id);
                        }
                    }
                    return;
                }
                catch {
                    // Fallback to per-vector export when group rasterization fails.
                }
            }
            if (node.kind !== 'vector' || node.pathData.length === 0) {
                return;
            }
            if (groupedVectorIds.has(node.id)) {
                return;
            }
            if (shouldRasterizeSingleVector(node)) {
                try {
                    const asset = createVectorPngAsset(node, rasterScale);
                    assets.push(asset);
                    nodeAssetPaths[node.id] = asset.outputPath;
                }
                catch {
                    const asset = createSvgAsset(node);
                    assets.push(asset);
                    nodeAssetPaths[node.id] = asset.outputPath;
                }
                return;
            }
            const asset = createSvgAsset(node);
            assets.push(asset);
            nodeAssetPaths[node.id] = asset.outputPath;
        });
    }
    return {
        assets,
        nodeAssetPaths,
        groupAssetPaths
    };
}
export function createSvgAsset(node) {
    const sourceRef = `vector-${node.name}-${node.id}.svg`;
    return {
        kind: 'svg',
        sourceRef,
        outputPath: createAssetPath('svg', sourceRef),
        content: Buffer.from(renderSvgNode(node), 'utf8')
    };
}
function renderVectorPng(node, scale) {
    const png = new Resvg(renderSvgNode(node), {
        fitTo: {
            mode: 'zoom',
            value: scale
        }
    })
        .render()
        .asPng();
    return Buffer.from(png);
}
export function createVectorPngAsset(node, rasterScale = 4) {
    const scale = normalizeRasterScale(Math.round(rasterScale));
    const sourceRef = `vector-${node.name}-${node.id}.png`;
    return {
        kind: 'png',
        sourceRef,
        outputPath: createAssetPath('png', sourceRef, `@${scale}x`),
        content: renderVectorPng(node, scale)
    };
}
function renderGroupPng(node, scale) {
    const svgMarkup = renderSvgGroupNode(node);
    const png = new Resvg(svgMarkup, {
        fitTo: {
            mode: 'zoom',
            value: scale
        }
    })
        .render()
        .asPng();
    return Buffer.from(png);
}
export function createSvgGroupAsset(node, rasterScale = 4) {
    const scale = normalizeRasterScale(Math.round(rasterScale));
    const sourceRef = `vector-group-${node.name}-${node.id}.png`;
    return {
        kind: 'png',
        sourceRef,
        outputPath: createAssetPath('png', sourceRef, `@${scale}x`),
        content: renderGroupPng(node, scale)
    };
}
export function extractFontAssets(archive) {
    return archive.fontEntries.flatMap((ref) => {
        const entry = archive.entries.get(ref);
        if (!entry) {
            return [];
        }
        return [
            {
                kind: 'font',
                sourceRef: ref,
                outputPath: createAssetPath('fonts', ref),
                content: Buffer.from(entry)
            }
        ];
    });
}
//# sourceMappingURL=extract-assets.js.map