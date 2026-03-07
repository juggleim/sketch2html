import type { SketchArchive } from '../archive/types.js';
import type { SketchLayer, SketchPage } from '../model/sketch-types.js';

function walkLayers(layers: SketchLayer[], visit: (layer: SketchLayer) => void): void {
  for (const layer of layers) {
    visit(layer);

    if (Array.isArray(layer.layers) && layer.layers.length > 0) {
      walkLayers(layer.layers, visit);
    }
  }
}

export function buildSymbolIndex(
  archive: SketchArchive<unknown, unknown, unknown, unknown>
): Map<string, SketchLayer> {
  const index = new Map<string, SketchLayer>();

  for (const page of archive.pages) {
    const payload = page.payload as SketchPage;

    walkLayers(payload.layers ?? [], (layer) => {
      if (layer._class === 'symbolMaster' && typeof layer.symbolID === 'string') {
        index.set(layer.symbolID, layer);
      }
    });
  }

  return index;
}
