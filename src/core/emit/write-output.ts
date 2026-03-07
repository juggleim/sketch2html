import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export interface OutputFile {
  path: string;
  content: Buffer | string;
}

export async function writeOutputFiles(
  outDir: string,
  files: OutputFile[]
): Promise<string[]> {
  const writtenFiles: string[] = [];

  for (const file of files) {
    const absolutePath = resolve(outDir, file.path);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, file.content);
    writtenFiles.push(file.path);
  }

  return writtenFiles.sort();
}
