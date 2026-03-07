function walkLayers(layers, visit) {
    for (const layer of layers) {
        visit(layer);
        if (Array.isArray(layer.layers) && layer.layers.length > 0) {
            walkLayers(layer.layers, visit);
        }
    }
}
export function buildSymbolIndex(archive) {
    const index = new Map();
    for (const page of archive.pages) {
        const payload = page.payload;
        walkLayers(payload.layers ?? [], (layer) => {
            if (layer._class === 'symbolMaster' && typeof layer.symbolID === 'string') {
                index.set(layer.symbolID, layer);
            }
        });
    }
    return index;
}
//# sourceMappingURL=build-symbol-index.js.map