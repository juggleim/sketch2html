import { readSketchArchive } from '../archive/read-sketch-archive.js';

interface SketchStyle {
  blur?: {
    isEnabled?: boolean;
  };
  fills?: Array<{
    isEnabled?: boolean;
    fillType?: number;
  }>;
  shadows?: Array<{
    isEnabled?: boolean;
  }>;
  contextSettings?: {
    blendMode?: number;
  };
}

interface SketchFrame {
  width?: number;
  height?: number;
}

interface SketchLayer {
  _class?: string;
  do_objectID?: string;
  name?: string;
  frame?: SketchFrame;
  style?: SketchStyle;
  hasClippingMask?: boolean;
  layers?: SketchLayer[];
}

interface SketchPagePayload {
  do_objectID?: string;
  name?: string;
  layers?: SketchLayer[];
}

export interface SketchAnalysis {
  pages: Array<{
    id: string;
    name: string;
    artboardCount: number;
  }>;
  artboards: Array<{
    id: string;
    pageId: string;
    pageName: string;
    name: string;
    width: number;
    height: number;
  }>;
  layerCounts: Record<string, number>;
  riskCounts: {
    blur: number;
    clippingMasks: number;
    gradients: number;
    shadows: number;
    blendModes: number;
    symbolInstances: number;
  };
}

function increment(counter: Record<string, number>, key: string): void {
  counter[key] = (counter[key] ?? 0) + 1;
}

function walkLayerTree(
  layer: SketchLayer,
  layerCounts: Record<string, number>,
  riskCounts: SketchAnalysis['riskCounts']
): void {
  const layerClass = layer._class ?? 'unknown';
  increment(layerCounts, layerClass);

  if (layer.style?.blur?.isEnabled) {
    riskCounts.blur += 1;
  }

  if (layer.hasClippingMask) {
    riskCounts.clippingMasks += 1;
  }

  for (const fill of layer.style?.fills ?? []) {
    if (fill.isEnabled && fill.fillType === 1) {
      riskCounts.gradients += 1;
    }
  }

  for (const shadow of layer.style?.shadows ?? []) {
    if (shadow.isEnabled) {
      riskCounts.shadows += 1;
    }
  }

  const blendMode = layer.style?.contextSettings?.blendMode;
  if (typeof blendMode === 'number' && blendMode !== 0) {
    riskCounts.blendModes += 1;
  }

  if (layerClass === 'symbolInstance') {
    riskCounts.symbolInstances += 1;
  }

  for (const child of layer.layers ?? []) {
    walkLayerTree(child, layerCounts, riskCounts);
  }
}

export async function analyzeSketch(filePath: string): Promise<SketchAnalysis> {
  const archive = await readSketchArchive(filePath);
  const layerCounts: Record<string, number> = {};
  const riskCounts: SketchAnalysis['riskCounts'] = {
    blur: 0,
    clippingMasks: 0,
    gradients: 0,
    shadows: 0,
    blendModes: 0,
    symbolInstances: 0
  };

  const pages = archive.pages.map((page) => {
    const payload = page.payload as SketchPagePayload;
    const artboardCount = (payload.layers ?? []).filter(
      (layer) => layer._class === 'artboard' || layer._class === 'group'
    ).length;

    return {
      id: page.id,
      name: page.name,
      artboardCount
    };
  });

  const artboards = archive.pages.flatMap((page) => {
    const payload = page.payload as SketchPagePayload;

    return (payload.layers ?? []).flatMap((layer) => {
      if (layer._class !== 'artboard' && layer._class !== 'group') {
        walkLayerTree(layer, layerCounts, riskCounts);
        return [];
      }

      walkLayerTree(layer, layerCounts, riskCounts);

      return [
        {
          id: layer.do_objectID ?? layer.name ?? 'unknown-artboard',
          pageId: page.id,
          pageName: page.name,
          name: layer.name ?? 'Untitled Canvas',
          width: layer.frame?.width ?? 0,
          height: layer.frame?.height ?? 0
        }
      ];
    });
  });

  return {
    pages,
    artboards,
    layerCounts,
    riskCounts
  };
}
