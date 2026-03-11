import type { SketchArchive } from '../archive/types.js';
import type { ArtboardNode } from './ir-types.js';
export declare function normalizeArtboard(archive: SketchArchive<unknown, unknown, unknown, unknown>, artboardNameOrId: string): ArtboardNode;
export declare function normalizeCanvas(archive: SketchArchive<unknown, unknown, unknown, unknown>, canvasNameOrId: string): ArtboardNode;
