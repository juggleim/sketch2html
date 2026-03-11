import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { PNG } from 'pngjs';

import { runCli } from '../../src/index.ts';
import { createTestSketch, type TestSketch } from '../fixtures/create-test-sketch.ts';

describe('build command', () => {
  let input: TestSketch | undefined;
  let outDir: string | undefined;

  afterEach(async () => {
    await input?.cleanup();
    if (outDir) {
      await rm(outDir, { recursive: true, force: true });
    }
  });

  it('writes pages, styles, assets and report files', async () => {
    input = await createTestSketch({ withBitmap: true, withVector: true });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);
    expect(result.writtenFiles).toContain('index.html');
    expect(result.writtenFiles).toContain('report.json');
    expect(result.writtenFiles?.some((file) => file.startsWith('artboards/'))).toBe(true);
    expect(result.writtenFiles?.some((file) => file.startsWith('assets/png/'))).toBe(true);
    expect(
      result.writtenFiles?.some(
        (file) => file.startsWith('assets/svg/') || file.startsWith('assets/png/vector-')
      )
    ).toBe(true);

    const indexHtml = await readFile(join(outDir, 'index.html'), 'utf8');
    expect(indexHtml).toContain('Demo Artboard');
  });

  it('exports top-level groups as canvases in index and artboard pages', async () => {
    input = await createTestSketch({ withTopLevelGroupCanvas: true });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);
    const artboardPages = (result.writtenFiles ?? []).filter((file) => file.startsWith('artboards/'));
    expect(artboardPages.length).toBe(2);

    const indexHtml = await readFile(join(outDir, 'index.html'), 'utf8');
    expect(indexHtml).toContain('Demo Artboard');
    expect(indexHtml).toContain('Demo Group Canvas');
  });

  it('prefers exporting bitmap assets as @2x png when source resolution allows it', async () => {
    input = await createTestSketch({
      withBitmap: true,
      bitmapFrameSize: 2,
      bitmapSourceSize: 4
    });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);

    const pngPath = result.writtenFiles?.find((file) => file.startsWith('assets/png/'));
    expect(pngPath).toContain('@2x.png');

    const pngBuffer = await readFile(join(outDir, pngPath!));
    const png = PNG.sync.read(pngBuffer);

    expect(png.width).toBe(4);
    expect(png.height).toBe(4);
  });

  it('exports pattern-filled rectangles as bitmap image assets', async () => {
    input = await createTestSketch({
      withPatternFillBitmap: true,
      bitmapFrameSize: 16,
      bitmapSourceSize: 16
    });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);
    expect(
      result.writtenFiles?.some(
        (file) => file.startsWith('assets/png/') && file.includes('pattern-image')
      )
    ).toBe(true);

    const htmlPath = result.writtenFiles?.find((file) => file.startsWith('artboards/'));
    const html = await readFile(join(outDir, htmlPath!), 'utf8');
    expect(html).toContain('alt="Pattern Fill Image"');
    expect(html).toContain('../assets/png/pattern-image.png');
  });

  it('emits font-face rules with normalized family, weight and style', async () => {
    input = await createTestSketch({
      textFontName: 'Roboto-MediumItalic',
      fontFamilyName: 'Roboto',
      withFontReference: true
    });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);

    const baseCss = await readFile(join(outDir, 'styles/base.css'), 'utf8');

    expect(baseCss).toContain('font-family: "Roboto";');
    expect(baseCss).toContain('font-weight: 500;');
    expect(baseCss).toContain('font-style: italic;');
    expect(baseCss).toContain('src: url("../assets/fonts/demo-font.ttf");');
  });

  it('merges small vector clusters into a single png image reference', async () => {
    input = await createTestSketch({ withVectorCluster: true });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);

    const htmlPath = result.writtenFiles?.find((file) => file.startsWith('artboards/'));
    const html = await readFile(join(outDir, htmlPath!), 'utf8');

    expect(html).toContain('alt="Icon Cluster"');
    expect(html).not.toContain('srcset=');
    expect(html).not.toContain('alt="Cluster A"');
    expect(html).not.toContain('alt="Cluster B"');
    expect(
      result.writtenFiles?.some(
        (file) => file.startsWith('assets/png/') && file.includes('vector-group-icon-cluster')
      )
    ).toBe(true);
    expect(
      result.writtenFiles?.some(
        (file) => file.startsWith('assets/svg/') && file.includes('vector-group-icon-cluster')
      )
    ).toBe(false);
  });

  it('writes vector path overflow checks into report.json', async () => {
    input = await createTestSketch({ withSymbol: true, withVectorInSymbol: true });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);

    const reportJson = await readFile(join(outDir, 'report.json'), 'utf8');
    const report = JSON.parse(reportJson) as {
      vectorPathOverflow?: {
        checkedVectors: number;
        overflowCount: number;
        items: unknown[];
      };
      warnings?: string[];
    };

    expect(report.vectorPathOverflow).toBeDefined();
    expect(report.vectorPathOverflow?.checkedVectors).toBeGreaterThan(0);
    expect(report.vectorPathOverflow?.overflowCount).toBe(0);
    expect(report.warnings).toEqual([]);
  });

  it('rasterizes small curved vectors from symbol instances to png assets', async () => {
    input = await createTestSketch({ withSymbol: true, withVectorInSymbol: true });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli(['build', input.filePath, '--out-dir', outDir]);

    expect(result.exitCode).toBe(0);
    expect(
      result.writtenFiles?.some(
        (file) =>
          file.startsWith('assets/png/') &&
          file.includes('vector-symbol-vector') &&
          file.includes('@4x.png')
      )
    ).toBe(true);
    expect(
      result.writtenFiles?.some(
        (file) => file.startsWith('assets/svg/') && file.includes('vector-symbol-vector')
      )
    ).toBe(false);

    const htmlPath = result.writtenFiles?.find((file) => file.startsWith('artboards/'));
    const html = await readFile(join(outDir, htmlPath!), 'utf8');
    expect(html).toContain('src="../assets/png/vector-symbol-vector');
    expect(html).toContain('@4x.png');
    expect(html).not.toContain('srcset=');
  });

  it('supports vector png scale 8x and uses it in html src', async () => {
    input = await createTestSketch({ withSymbol: true, withVectorInSymbol: true });
    outDir = await mkdtemp(join(tmpdir(), 'sketch2html-build-'));

    const result = await runCli([
      'build',
      input.filePath,
      '--out-dir',
      outDir,
      '--vector-png-scale',
      '8'
    ]);

    expect(result.exitCode).toBe(0);
    expect(
      result.writtenFiles?.some(
        (file) =>
          file.startsWith('assets/png/') &&
          file.includes('vector-symbol-vector') &&
          file.includes('@8x.png')
      )
    ).toBe(true);

    const htmlPath = result.writtenFiles?.find((file) => file.startsWith('artboards/'));
    const html = await readFile(join(outDir, htmlPath!), 'utf8');
    expect(html).toContain('@8x.png');
  });
});
