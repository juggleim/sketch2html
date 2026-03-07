import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { unzipSync } from 'fflate';
function parseJsonEntry(entries, entryName, required) {
    const value = entries.get(entryName);
    if (!value) {
        if (required) {
            throw new Error(`Missing required sketch entry: ${entryName}`);
        }
        return null;
    }
    try {
        return JSON.parse(value.toString('utf8'));
    }
    catch (error) {
        throw new Error(`Invalid JSON in sketch entry: ${entryName}`, {
            cause: error
        });
    }
}
function getPageId(pageRef) {
    return basename(pageRef, '.json');
}
function resolveEntryName(entries, pageRef) {
    if (entries.has(pageRef)) {
        return pageRef;
    }
    const withJsonExtension = pageRef.endsWith('.json') ? pageRef : `${pageRef}.json`;
    if (entries.has(withJsonExtension)) {
        return withJsonExtension;
    }
    return pageRef;
}
function listPageRefs(entries, document) {
    if (Array.isArray(document.pages) && document.pages.length > 0) {
        return document.pages
            .map((page) => page?._ref)
            .filter((ref) => typeof ref === 'string');
    }
    return [...entries.keys()]
        .filter((entry) => entry.startsWith('pages/') && entry.endsWith('.json'))
        .sort();
}
function buildPages(entries, document, meta) {
    return listPageRefs(entries, document).map((pageRef) => {
        const entryName = resolveEntryName(entries, pageRef);
        const payload = parseJsonEntry(entries, entryName, true) ?? {};
        const pageId = getPageId(pageRef);
        return {
            id: pageId,
            ref: entryName,
            name: meta.pagesAndArtboards?.[pageId]?.name ??
                (typeof payload.name === 'string' ? payload.name : pageId),
            payload
        };
    });
}
export async function readSketchArchive(filePath) {
    const source = await readFile(filePath);
    const unzipped = unzipSync(new Uint8Array(source));
    const entries = new Map(Object.entries(unzipped).map(([entryName, value]) => [
        entryName,
        Buffer.from(value)
    ]));
    const document = parseJsonEntry(entries, 'document.json', true);
    const meta = parseJsonEntry(entries, 'meta.json', true);
    const user = parseJsonEntry(entries, 'user.json', false);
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
//# sourceMappingURL=read-sketch-archive.js.map