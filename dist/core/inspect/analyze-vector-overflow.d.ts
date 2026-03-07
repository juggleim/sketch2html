import type { ArtboardNode } from '../normalize/ir-types.js';
interface PathBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}
export interface VectorPathOverflowItem {
    artboardId: string;
    artboardName: string;
    nodeId: string;
    nodeName: string;
    frame: {
        width: number;
        height: number;
    };
    bounds: PathBounds;
    overflow: {
        left: number;
        top: number;
        right: number;
        bottom: number;
    };
    occurrences: number;
}
export interface VectorPathOverflowReport {
    checkedVectors: number;
    overflowCount: number;
    items: VectorPathOverflowItem[];
}
export declare function analyzeVectorPathOverflow(artboards: ArtboardNode[]): VectorPathOverflowReport;
export {};
