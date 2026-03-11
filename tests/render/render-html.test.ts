import { afterEach, describe, expect, it } from 'vitest';

import { readSketchArchive } from '../../src/core/archive/read-sketch-archive.ts';
import { normalizeArtboard } from '../../src/core/normalize/normalize-artboard.ts';
import type { ArtboardNode } from '../../src/core/normalize/ir-types.ts';
import { renderArtboardHtml } from '../../src/core/render/render-html.ts';
import { getNodeClassName } from '../../src/core/render/render-css.ts';
import { createTestSketch, type TestSketch } from '../fixtures/create-test-sketch.ts';

describe('renderArtboardHtml', () => {
  let input: TestSketch | undefined;

  afterEach(async () => {
    await input?.cleanup();
  });

  it('renders absolute positioned html for text and containers', async () => {
    input = await createTestSketch();
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const rendered = renderArtboardHtml(artboard);

    expect(rendered.html).toContain('class="artboard-root');
    expect(rendered.html).toContain('Demo Title');
    expect(rendered.css).toContain('position: relative');
    expect(rendered.css).toContain('.artboard-root');
  });

  it('does not render text fills as block backgrounds', async () => {
    input = await createTestSketch();
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const rendered = renderArtboardHtml(artboard);

    const textBlock = rendered.css
      .split('\n\n')
      .find((block) => block.includes('font-family: "Roboto", sans-serif;'));

    expect(textBlock).toBeDefined();
    expect(textBlock).not.toContain('background:');
    expect(textBlock).toContain('color: rgba(26, 26, 26, 1);');
  });

  it('renders normalized font family, weight and style for text nodes', async () => {
    input = await createTestSketch({ textFontName: 'Roboto-Italic' });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const rendered = renderArtboardHtml(artboard);

    const textBlock = rendered.css
      .split('\n\n')
      .find((block) => block.includes('color: rgba(26, 26, 26, 1);'));

    expect(textBlock).toBeDefined();
    expect(textBlock).toContain('font-family: "Roboto", sans-serif;');
    expect(textBlock).toContain('font-weight: 400;');
    expect(textBlock).toContain('font-style: italic;');
  });

  it('maps sketch gradient vectors to css gradient angles', async () => {
    input = await createTestSketch({ withGradient: true });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const rendered = renderArtboardHtml(artboard);

    const gradientBlock = rendered.css
      .split('\n\n')
      .find((block) => block.includes('linear-gradient('));

    expect(gradientBlock).toBeDefined();
    expect(gradientBlock).toContain('linear-gradient(90deg');
  });

  it('renders border radius from rectangle corner points', async () => {
    input = await createTestSketch({ withRoundedRectangle: true });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const roundedNode = artboard.children.find((node) => node.name === 'Rounded Input');
    const rendered = renderArtboardHtml(artboard);

    expect(roundedNode).toBeDefined();

    const roundedBlock = rendered.css
      .split('\n\n')
      .find((block) => block.includes(`.${getNodeClassName(roundedNode!)}`));

    expect(roundedBlock).toBeDefined();
    expect(roundedBlock).toContain('border-radius: 10px;');
  });

  it('renders attributed text runs as colored spans', async () => {
    input = await createTestSketch({ withRichText: true });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const rendered = renderArtboardHtml(artboard);

    expect(rendered.html).toContain('还没账号？');
    expect(rendered.html).toContain('去注册');
    expect(rendered.html).toContain('<span style="font-family: PingFang SC; font-weight: 400; font-style: normal; color: rgba(36, 101, 255, 1);">去注册</span>');
  });

  it('applies fallback link color for uniform-color protocol and brand segments', async () => {
    input = await createTestSketch({ withUniformLinkLikeText: true });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const rendered = renderArtboardHtml(artboard);

    expect(rendered.html).toContain('《用户协议》</span>');
    expect(rendered.html).toContain('《隐私政策》</span>');
    expect(rendered.html).toContain('Juggle Chat</span>');
    expect(rendered.html).toContain('color: rgba(36, 101, 255, 1);">《用户协议》</span>');
    expect(rendered.html).toContain('color: rgba(36, 101, 255, 1);">《隐私政策》</span>');
    expect(rendered.html).toContain('color: rgba(36, 101, 255, 1);"> Juggle Chat</span>');
  });

  it('does not paint vector wrappers with css backgrounds or borders', async () => {
    input = await createTestSketch({ withVector: true });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const vectorNode = artboard.children.find((node) => node.kind === 'vector');
    const rendered = renderArtboardHtml(artboard);

    expect(vectorNode).toBeDefined();

    const vectorBlock = rendered.css
      .split('\n\n')
      .find((block) => block.includes(`.${getNodeClassName(vectorNode!)}`));

    expect(vectorBlock).toBeDefined();
    expect(vectorBlock).not.toContain('background:');
    expect(vectorBlock).not.toContain('border:');
  });

  it('does not paint symbol instance wrappers as css backgrounds', async () => {
    input = await createTestSketch({
      withSymbol: true,
      withVectorInSymbol: true,
      withFilledSymbolInstance: true
    });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const symbolInstanceNode = artboard.children.find(
      (node) => node.kind === 'container' && node.sourceClass === 'symbolInstance'
    );
    const rendered = renderArtboardHtml(artboard);

    expect(symbolInstanceNode).toBeDefined();

    const symbolBlock = rendered.css
      .split('\n\n')
      .find((block) => block.includes(`.${getNodeClassName(symbolInstanceNode!)}`));

    expect(symbolBlock).toBeDefined();
    expect(symbolBlock).not.toContain('background:');
    expect(symbolBlock).not.toContain('border:');
  });

  it('clips masked containers and rotates vector nodes around center', () => {
    const artboard: ArtboardNode = {
      id: 'a1',
      name: 'A1',
      kind: 'artboard',
      pageId: 'p1',
      pageName: 'Page',
      frame: { x: 0, y: 0, width: 100, height: 100 },
      style: {
        opacity: 1,
        blendMode: 0,
        strokeLineCap: 'butt',
        strokeLineJoin: 'miter',
        strokeMiterLimit: 10,
        strokeDashArray: [],
        windingRule: 'nonzero',
        fills: [],
        borders: [],
        shadows: [],
        borderRadius: 0
      },
      rotation: 0,
      sourceClass: 'artboard',
      children: [
        {
          id: 'masked',
          name: 'Masked',
          kind: 'container',
          frame: { x: 0, y: 0, width: 40, height: 40 },
          style: {
            opacity: 1,
            blendMode: 0,
            strokeLineCap: 'butt',
            strokeLineJoin: 'miter',
            strokeMiterLimit: 10,
            strokeDashArray: [],
            windingRule: 'nonzero',
            fills: [],
            borders: [],
            shadows: [],
            borderRadius: 10
          },
          rotation: 0,
          sourceClass: 'group',
          clipsContent: true,
          children: []
        },
        {
          id: 'rot-vector',
          name: 'Rot',
          kind: 'vector',
          frame: { x: 10, y: 10, width: 12, height: 12 },
          style: {
            opacity: 1,
            blendMode: 0,
            strokeLineCap: 'butt',
            strokeLineJoin: 'miter',
            strokeMiterLimit: 10,
            strokeDashArray: [],
            windingRule: 'nonzero',
            fills: [],
            borders: [],
            shadows: [],
            borderRadius: 0
          },
          rotation: 45,
          sourceClass: 'shapePath',
          pathData: ['M 0 0 L 12 12']
        }
      ]
    };

    const rendered = renderArtboardHtml(artboard);
    expect(rendered.css).toContain('.node-masked');
    expect(rendered.css).toContain('overflow: hidden;');
    expect(rendered.css).toContain('.node-rot-vector');
    expect(rendered.css).toContain('transform-origin: center center;');
  });
});
