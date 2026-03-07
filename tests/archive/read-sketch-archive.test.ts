import { afterEach, describe, expect, it } from 'vitest';

import { readSketchArchive } from '../../src/core/archive/read-sketch-archive.ts';
import { createTestSketch, type TestSketch } from '../fixtures/create-test-sketch.ts';

describe('readSketchArchive', () => {
  let input: TestSketch | undefined;

  afterEach(async () => {
    await input?.cleanup();
  });

  it('reads document, meta and page payloads from a sketch zip', async () => {
    input = await createTestSketch();
    const archive = await readSketchArchive(input.filePath);

    expect(archive.document.currentPageIndex).toBe(0);
    expect(archive.pages).toHaveLength(1);
    expect(archive.pages[0]?.name).toBe('app');
    expect(archive.meta.version).toBe(1);
  });
});
