export interface SketchArchivePage<TPage = Record<string, unknown>> {
    id: string;
    ref: string;
    name: string;
    payload: TPage;
}
export interface SketchArchive<TDocument = Record<string, unknown>, TMeta = Record<string, unknown>, TUser = Record<string, unknown>, TPage = Record<string, unknown>> {
    filePath: string;
    document: TDocument;
    meta: TMeta;
    user: TUser | null;
    pages: SketchArchivePage<TPage>[];
    entries: ReadonlyMap<string, Buffer>;
    imageEntries: string[];
    fontEntries: string[];
}
