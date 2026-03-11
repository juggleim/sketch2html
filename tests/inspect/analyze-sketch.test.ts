import { afterEach, describe, expect, it } from 'vitest';

import { analyzeSketch } from '../../src/core/inspect/analyze-sketch.ts';
import { createTestSketch, type TestSketch } from '../fixtures/create-test-sketch.ts';

describe('analyzeSketch', () => {
  let input: TestSketch | undefined;

  afterEach(async () => {
    await input?.cleanup();
  });

  it('summarizes pages, artboards and layer counts', async () => {
    input = await createTestSketch();
    const report = await analyzeSketch(input.filePath);

    expect(report.pages).toHaveLength(1);
    expect(report.artboards[0]?.name).toBe('Demo Artboard');
    expect(report.layerCounts.text).toBe(1);
    expect(report.riskCounts.blur).toBe(0);
  });

  it('includes top-level groups as exportable canvases', async () => {
    input = await createTestSketch({ withTopLevelGroupCanvas: true });
    const report = await analyzeSketch(input.filePath);

    expect(report.artboards.some((canvas) => canvas.name === 'Demo Artboard')).toBe(true);
    expect(report.artboards.some((canvas) => canvas.name === 'Demo Group Canvas')).toBe(true);
  });
});
