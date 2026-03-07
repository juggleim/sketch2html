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
export declare function analyzeSketch(filePath: string): Promise<SketchAnalysis>;
