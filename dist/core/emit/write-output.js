import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
export async function writeOutputFiles(outDir, files) {
    const writtenFiles = [];
    for (const file of files) {
        const absolutePath = resolve(outDir, file.path);
        await mkdir(dirname(absolutePath), { recursive: true });
        await writeFile(absolutePath, file.content);
        writtenFiles.push(file.path);
    }
    return writtenFiles.sort();
}
//# sourceMappingURL=write-output.js.map