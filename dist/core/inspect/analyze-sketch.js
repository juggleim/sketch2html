import { readSketchArchive } from '../archive/read-sketch-archive.js';
function increment(counter, key) {
    counter[key] = (counter[key] ?? 0) + 1;
}
function walkLayerTree(layer, layerCounts, riskCounts) {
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
export async function analyzeSketch(filePath) {
    const archive = await readSketchArchive(filePath);
    const layerCounts = {};
    const riskCounts = {
        blur: 0,
        clippingMasks: 0,
        gradients: 0,
        shadows: 0,
        blendModes: 0,
        symbolInstances: 0
    };
    const pages = archive.pages.map((page) => {
        const payload = page.payload;
        const artboardCount = (payload.layers ?? []).filter((layer) => layer._class === 'artboard' || layer._class === 'group').length;
        return {
            id: page.id,
            name: page.name,
            artboardCount
        };
    });
    const artboards = archive.pages.flatMap((page) => {
        const payload = page.payload;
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
//# sourceMappingURL=analyze-sketch.js.map