import type { SketchArchive } from '../archive/types.js';
import type { SketchLayer } from '../model/sketch-types.js';
export declare function buildSymbolIndex(archive: SketchArchive<unknown, unknown, unknown, unknown>): Map<string, SketchLayer>;
