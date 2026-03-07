import type { ArtboardNode } from '../normalize/ir-types.js';
export interface RenderedArtboard {
    html: string;
    css: string;
}
export interface RenderHtmlOptions {
    bitmapSources?: Record<string, string>;
    inlineSvg?: boolean;
    vectorGroupSources?: Record<string, string>;
    vectorGroupSrcSets?: Record<string, string>;
    vectorSources?: Record<string, string>;
    vectorSrcSets?: Record<string, string>;
}
export declare function renderArtboardHtml(artboard: ArtboardNode, options?: RenderHtmlOptions): RenderedArtboard;
