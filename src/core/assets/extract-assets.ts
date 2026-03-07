import { basename, extname } from 'node:path';

import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';

import type { SketchArchive } from '../archive/types.js';
import type { ArtboardNode, BitmapNode, ContainerNode, IrNode, VectorNode } from '../normalize/ir-types.js';
import { renderSvgGroupNode, renderSvgNode } from '../render/render-svg.js';

export interface OutputAsset {
  kind: 'png' | 'svg' | 'font';
  sourceRef: string;
  outputPath: string;
  content: Buffer;
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function walkNodes(node: IrNode, visit: (child: IrNode) => void): void {
  visit(node);

  if (node.kind === 'container' || node.kind === 'artboard' || node.kind === 'symbol') {
    for (const child of node.children) {
      walkNodes(child, visit);
    }
  }
}

function createAssetPath(
  prefix: 'png' | 'svg' | 'fonts',
  sourceRef: string,
  suffix = ''
): string {
  const extension = extname(sourceRef) || `.${prefix === 'fonts' ? 'ttf' : prefix}`;
  const fileName = basename(sourceRef, extension);
  return `${prefix}/${toSlug(fileName)}${suffix}${extension}`;
}

export function extractBitmapAssets(
  archive: SketchArchive<unknown, unknown, unknown, unknown>,
  artboards: ArtboardNode[]
): OutputAsset[] {
  const refs = new Map<string, { maxWidth: number; maxHeight: number }>();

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
      const source = PNG.sync.read(entry);
      const canExport2x = source.width === targetWidth && source.height === targetHeight;

      if (canExport2x) {
        return [
          {
            kind: 'png' as const,
            sourceRef: ref,
            outputPath: createAssetPath('png', ref, '@2x'),
            content: Buffer.from(entry)
          }
        ];
      }
    }

    return [
      {
        kind: 'png' as const,
        sourceRef: ref,
        outputPath: createAssetPath('png', ref),
        content: Buffer.from(entry)
      }
    ];
  });
}

export function extractVectorAssets(artboards: ArtboardNode[]): {
  assets: OutputAsset[];
  nodeAssetPaths: Record<string, string>;
  nodeAssetSrcSets: Record<string, string>;
  groupAssetPaths: Record<string, string>;
  groupAssetSrcSets: Record<string, string>;
} {
  const assets: OutputAsset[] = [];
  const nodeAssetPaths: Record<string, string> = {};
  const nodeAssetSrcSets: Record<string, string> = {};
  const groupAssetPaths: Record<string, string> = {};
  const groupAssetSrcSets: Record<string, string> = {};
  const groupedVectorIds = new Set<string>();
  const shouldRasterizeSingleVector = (node: VectorNode): boolean =>
    node.fromSymbolInstance === true &&
    node.frame.width <= 24 &&
    node.frame.height <= 24;

  const isMergeableVectorGroup = (node: IrNode): node is ContainerNode =>
    node.kind === 'container' &&
    node.children.length >= 2 &&
    node.children.every((child) => child.kind === 'vector' && child.pathData.length > 0) &&
    node.frame.width <= 48 &&
    node.frame.height <= 48;

  for (const artboard of artboards) {
    walkNodes(artboard, (node) => {
      if (isMergeableVectorGroup(node)) {
        const exported = createSvgGroupAssets(node);
        assets.push(exported.base, exported.retina);
        groupAssetPaths[node.id] = exported.base.outputPath;
        if (node.frame.width > 24 || node.frame.height > 24) {
          groupAssetSrcSets[node.id] = `${exported.retina.outputPath} 2x`;
        }

        for (const child of node.children) {
          if (child.kind === 'vector') {
            groupedVectorIds.add(child.id);
          }
        }
        return;
      }

      if (node.kind !== 'vector' || node.pathData.length === 0) {
        return;
      }

      if (groupedVectorIds.has(node.id)) {
        return;
      }

      if (shouldRasterizeSingleVector(node)) {
        const rasterized = createVectorPngAssets(node);
        assets.push(rasterized.base, rasterized.retina);
        nodeAssetPaths[node.id] = rasterized.base.outputPath;
        nodeAssetSrcSets[node.id] = `${rasterized.retina.outputPath} 2x`;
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
    nodeAssetSrcSets,
    groupAssetPaths,
    groupAssetSrcSets
  };
}

export function createSvgAsset(node: VectorNode): OutputAsset {
  const sourceRef = `vector-${node.name}-${node.id}.svg`;
  return {
    kind: 'svg',
    sourceRef,
    outputPath: createAssetPath('svg', sourceRef),
    content: Buffer.from(renderSvgNode(node), 'utf8')
  };
}

function renderVectorPng(node: VectorNode, scale: number): Buffer {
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

export function createVectorPngAssets(node: VectorNode): {
  base: OutputAsset;
  retina: OutputAsset;
} {
  const sourceRef = `vector-${node.name}-${node.id}.png`;
  const base: OutputAsset = {
    kind: 'png',
    sourceRef,
    outputPath: createAssetPath('png', sourceRef),
    content: renderVectorPng(node, 1)
  };
  const retina: OutputAsset = {
    kind: 'png',
    sourceRef,
    outputPath: createAssetPath('png', sourceRef, '@2x'),
    content: renderVectorPng(node, 2)
  };

  return {
    base,
    retina
  };
}

function renderGroupPng(node: ContainerNode, scale: number): Buffer {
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

export function createSvgGroupAssets(node: ContainerNode): {
  base: OutputAsset;
  retina: OutputAsset;
} {
  const sourceRef = `vector-group-${node.name}-${node.id}.png`;

  const base: OutputAsset = {
    kind: 'png',
    sourceRef,
    outputPath: createAssetPath('png', sourceRef),
    content: renderGroupPng(node, 1)
  };
  const retina: OutputAsset = {
    kind: 'png',
    sourceRef,
    outputPath: createAssetPath('png', sourceRef, '@2x'),
    content: renderGroupPng(node, 2)
  };

  return {
    base,
    retina
  };
}

export function extractFontAssets(
  archive: SketchArchive<unknown, unknown, unknown, unknown>
): OutputAsset[] {
  return archive.fontEntries.flatMap((ref) => {
    const entry = archive.entries.get(ref);

    if (!entry) {
      return [];
    }

    return [
      {
        kind: 'font' as const,
        sourceRef: ref,
        outputPath: createAssetPath('fonts', ref),
        content: Buffer.from(entry)
      }
    ];
  });
}
