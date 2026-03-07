import type { SketchArchive } from '../archive/types.js';
import type { ArtboardNode, ContainerNode, VectorNode } from '../normalize/ir-types.js';
export interface OutputAsset {
    kind: 'png' | 'svg' | 'font';
    sourceRef: string;
    outputPath: string;
    content: Buffer;
}
interface ExtractVectorAssetOptions {
    rasterScale?: number;
}
export declare function extractBitmapAssets(archive: SketchArchive<unknown, unknown, unknown, unknown>, artboards: ArtboardNode[]): OutputAsset[];
export declare function extractVectorAssets(artboards: ArtboardNode[], options?: ExtractVectorAssetOptions): {
    assets: OutputAsset[];
    nodeAssetPaths: Record<string, string>;
    groupAssetPaths: Record<string, string>;
};
export declare function createSvgAsset(node: VectorNode): OutputAsset;
export declare function createVectorPngAsset(node: VectorNode, rasterScale?: number): OutputAsset;
export declare function createSvgGroupAsset(node: ContainerNode, rasterScale?: number): OutputAsset;
export declare function extractFontAssets(archive: SketchArchive<unknown, unknown, unknown, unknown>): OutputAsset[];
export {};
