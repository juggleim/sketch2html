import { afterEach, describe, expect, it } from 'vitest';

import { readSketchArchive } from '../../src/core/archive/read-sketch-archive.ts';
import { normalizeArtboard } from '../../src/core/normalize/normalize-artboard.ts';
import type { VectorNode } from '../../src/core/normalize/ir-types.ts';
import { renderSvgNode } from '../../src/core/render/render-svg.ts';
import { createTestSketch, type TestSketch } from '../fixtures/create-test-sketch.ts';

describe('renderSvgNode', () => {
  let input: TestSketch | undefined;

  afterEach(async () => {
    await input?.cleanup();
  });

  it('renders shape paths as svg markup', async () => {
    input = await createTestSketch({ withVector: true });
    const archive = await readSketchArchive(input.filePath);
    const artboard = normalizeArtboard(archive, 'Demo Artboard');
    const vectorNode = artboard.children.find((node) => node.kind === 'vector');

    expect(vectorNode?.kind).toBe('vector');

    const svg = renderSvgNode(vectorNode!);

    expect(svg).toContain('<svg');
    expect(svg).toContain('<path');
    expect(svg).toContain('C ');
  });

  it('renders stroke-only vectors with stroke attributes', () => {
    const node: VectorNode = {
      id: 'stroke-vector',
      name: 'Stroke Vector',
      kind: 'vector',
      frame: {
        x: 0,
        y: 0,
        width: 12,
        height: 12
      },
      style: {
        opacity: 1,
        blendMode: 0,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        strokeMiterLimit: 10,
        strokeDashArray: [],
        windingRule: 'nonzero',
        fills: [],
        borders: [
          {
            width: 1.5,
            color: {
              r: 0.2,
              g: 0.2,
              b: 0.2,
              a: 1
            }
          }
        ],
        shadows: [],
        borderRadius: 0
      },
      rotation: 0,
      sourceClass: 'shapePath',
      pathData: ['M 0 6 L 12 6']
    };

    const svg = renderSvgNode(node);

    expect(svg).toContain('stroke="rgb(51, 51, 51)"');
    expect(svg).toContain('stroke-width="1.5"');
    expect(svg).toContain('fill="none"');
  });

  it('renders zero-height stroke vectors with visible viewport size', () => {
    const node: VectorNode = {
      id: 'line-vector',
      name: 'Line Vector',
      kind: 'vector',
      frame: {
        x: 10,
        y: 20,
        width: 3,
        height: 0
      },
      style: {
        opacity: 1,
        blendMode: 0,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        strokeMiterLimit: 10,
        strokeDashArray: [],
        windingRule: 'nonzero',
        fills: [],
        borders: [
          {
            width: 1.5,
            color: {
              r: 0.2,
              g: 0.2,
              b: 0.2,
              a: 1
            }
          }
        ],
        shadows: [],
        borderRadius: 0
      },
      rotation: 0,
      sourceClass: 'shapePath',
      pathData: ['M 0 0 L 3 0']
    };

    const svg = renderSvgNode(node);

    expect(svg).toContain('viewBox="0 0 4.5 1.5"');
    expect(svg).toContain('width="4.5"');
    expect(svg).toContain('height="1.5"');
    expect(svg).toContain('transform="translate(0.75 0.75)"');
  });

  it('respects sketch stroke options instead of forcing round joins', () => {
    const node: VectorNode = {
      id: 'stroke-options-vector',
      name: 'Stroke Options Vector',
      kind: 'vector',
      frame: {
        x: 0,
        y: 0,
        width: 12,
        height: 12
      },
      style: {
        opacity: 1,
        blendMode: 0,
        strokeLineCap: 'square',
        strokeLineJoin: 'miter',
        strokeMiterLimit: 1,
        strokeDashArray: [2, 1],
        windingRule: 'evenodd',
        fills: [],
        borders: [
          {
            width: 1.5,
            color: {
              r: 0.2,
              g: 0.2,
              b: 0.2,
              a: 1
            }
          }
        ],
        shadows: [],
        borderRadius: 0
      },
      rotation: 0,
      sourceClass: 'shapePath',
      pathData: ['M 0 0 L 12 0']
    };

    const svg = renderSvgNode(node);

    expect(svg).toContain('stroke-linecap="square"');
    expect(svg).toContain('stroke-linejoin="miter"');
    expect(svg).toContain('stroke-miterlimit="1"');
    expect(svg).toContain('stroke-dasharray="2 1"');
    expect(svg).toContain('fill-rule="evenodd"');
  });
});
