export interface OutputFile {
    path: string;
    content: Buffer | string;
}
export declare function writeOutputFiles(outDir: string, files: OutputFile[]): Promise<string[]>;
