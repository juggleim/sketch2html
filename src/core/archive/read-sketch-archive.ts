import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

import { unzipSync } from 'fflate';

import type { SketchArchive, SketchArchivePage } from './types.js';

interface JsonFileReference {
  _ref?: string;
}

interface SketchDocument {
  currentPageIndex?: number;
  pages?: JsonFileReference[];
}

interface SketchMeta {
  version?: number;
  pagesAndArtboards?: Record<string, { name?: string }>;
}

function parseJsonEntry<T>(
  entries: ReadonlyMap<string, Buffer>,
  entryName: string,
  required: boolean
): T | null {
  const value = entries.get(entryName);

  if (!value) {
    if (required) {
      throw new Error(`Missing required sketch entry: ${entryName}`);
    }

    return null;
  }

  try {
    return JSON.parse(value.toString('utf8')) as T;
  } catch (error) {
    throw new Error(`Invalid JSON in sketch entry: ${entryName}`, {
      cause: error
    });
  }
}

function getPageId(pageRef: string): string {
  return basename(pageRef, '.json');
}

function resolveEntryName(
  entries: ReadonlyMap<string, Buffer>,
  pageRef: string
): string {
  if (entries.has(pageRef)) {
    return pageRef;
  }

  const withJsonExtension = pageRef.endsWith('.json') ? pageRef : `${pageRef}.json`;
  if (entries.has(withJsonExtension)) {
    return withJsonExtension;
  }

  return pageRef;
}

function listPageRefs(
  entries: ReadonlyMap<string, Buffer>,
  document: SketchDocument
): string[] {
  if (Array.isArray(document.pages) && document.pages.length > 0) {
    return document.pages
      .map((page) => page?._ref)
      .filter((ref): ref is string => typeof ref === 'string');
  }

  return [...entries.keys()]
    .filter((entry) => entry.startsWith('pages/') && entry.endsWith('.json'))
    .sort();
}

function buildPages(
  entries: ReadonlyMap<string, Buffer>,
  document: SketchDocument,
  meta: SketchMeta
): SketchArchivePage[] {
  return listPageRefs(entries, document).map((pageRef) => {
    const entryName = resolveEntryName(entries, pageRef);
    const payload =
      parseJsonEntry<Record<string, unknown>>(entries, entryName, true) ?? {};
    const pageId = getPageId(pageRef);

    return {
      id: pageId,
      ref: entryName,
      name:
        meta.pagesAndArtboards?.[pageId]?.name ??
        (typeof payload.name === 'string' ? payload.name : pageId),
      payload
    };
  });
}

export async function readSketchArchive(
  filePath: string
): Promise<SketchArchive<SketchDocument, SketchMeta>> {
  const source = await readFile(filePath);
  const unzipped = unzipSync(new Uint8Array(source));
  const entries = new Map<string, Buffer>(
    Object.entries(unzipped).map(([entryName, value]) => [
      entryName,
      Buffer.from(value)
    ])
  );

  const document = parseJsonEntry<SketchDocument>(entries, 'document.json', true);
  const meta = parseJsonEntry<SketchMeta>(entries, 'meta.json', true);
  const user = parseJsonEntry<Record<string, unknown>>(entries, 'user.json', false);

  if (!document || !meta) {
    throw new Error('Sketch archive is missing required metadata');
  }

  return {
    filePath,
    document,
    meta,
    user,
    pages: buildPages(entries, document, meta),
    entries,
    imageEntries: [...entries.keys()].filter((entry) => entry.startsWith('images/')),
    fontEntries: [...entries.keys()].filter((entry) => entry.startsWith('fonts/'))
  };
}
