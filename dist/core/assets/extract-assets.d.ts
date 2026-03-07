import type { SketchArchive } from '../archive/types.js';
import type { ArtboardNode, ContainerNode, VectorNode } from '../normalize/ir-types.js';
export interface OutputAsset {
    kind: 'png' | 'svg' | 'font';
    sourceRef: string;
    outputPath: string;
    content: Buffer;
}
export declare function extractBitmapAssets(archive: SketchArchive<unknown, unknown, unknown, unknown>, artboards: ArtboardNode[]): OutputAsset[];
export declare function extractVectorAssets(artboards: ArtboardNode[]): {
    assets: OutputAsset[];
    nodeAssetPaths: Record<string, string>;
    nodeAssetSrcSets: Record<string, string>;
    groupAssetPaths: Record<string, string>;
    groupAssetSrcSets: Record<string, string>;
};
export declare function createSvgAsset(node: VectorNode): OutputAsset;
export declare function createVectorPngAssets(node: VectorNode): {
    base: OutputAsset;
    retina: OutputAsset;
};
export declare function createSvgGroupAssets(node: ContainerNode): {
    base: OutputAsset;
    retina: OutputAsset;
};
export declare function extractFontAssets(archive: SketchArchive<unknown, unknown, unknown, unknown>): OutputAsset[];
