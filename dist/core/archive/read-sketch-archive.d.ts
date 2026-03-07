import type { SketchArchive } from './types.js';
interface JsonFileReference {
    _ref?: string;
}
interface SketchDocument {
    currentPageIndex?: number;
    pages?: JsonFileReference[];
}
interface SketchMeta {
    version?: number;
    pagesAndArtboards?: Record<string, {
        name?: string;
    }>;
}
export declare function readSketchArchive(filePath: string): Promise<SketchArchive<SketchDocument, SketchMeta>>;
export {};
