import { afterEach, describe, expect, it } from 'vitest';

import { readSketchArchive } from '../../src/core/archive/read-sketch-archive.ts';
import { normalizeArtboard } from '../../src/core/normalize/normalize-artboard.ts';
import { createTestSketch, type TestSketch } from '../fixtures/create-test-sketch.ts';

describe('normalizeArtboard', () => {
  let input: TestSketch | undefined;

  afterEach(async () => {
    await input?.cleanup();
  });

  it('expands symbol instances into renderable IR nodes', async () => {
    input = await createTestSketch({ withSymbol: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');

    const flattenedKinds: string[] = [];

    const walk = (node: { kind: string; children?: typeof ir.children }) => {
      flattenedKinds.push(node.kind);

      for (const child of node.children ?? []) {
        walk(child);
      }
    };

    walk(ir);

    expect(flattenedKinds.filter((kind) => kind === 'text')).toHaveLength(2);
    expect(flattenedKinds.includes('symbol')).toBe(false);
  });

  it('skips invisible layers during normalization', async () => {
    input = await createTestSketch({ withHiddenText: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');

    const textNames: string[] = [];

    const walk = (node: { kind: string; name: string; children?: typeof ir.children }) => {
      if (node.kind === 'text') {
        textNames.push(node.name);
      }

      for (const child of node.children ?? []) {
        walk(child);
      }
    };

    walk(ir);

    expect(textNames).toContain('Demo Title');
    expect(textNames).not.toContain('Hidden Title');
  });

  it('skips empty vector wrappers during normalization', async () => {
    input = await createTestSketch({ withEmptyVector: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');

    const names: string[] = [];

    const walk = (node: { name: string; children?: typeof ir.children }) => {
      names.push(node.name);

      for (const child of node.children ?? []) {
        walk(child);
      }
    };

    walk(ir);

    expect(names).not.toContain('Empty Vector');
  });

  it('normalizes font family and weight from sketch font descriptors', async () => {
    input = await createTestSketch({ textFontName: 'PingFangSC-Semibold' });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const textNode = ir.children.find((node) => node.kind === 'text');

    expect(textNode?.kind).toBe('text');
    expect(textNode?.fontFamily).toBe('PingFang SC');
    expect(textNode?.fontWeight).toBe(600);
  });

  it('normalizes monospace font family aliases from sketch descriptors', async () => {
    input = await createTestSketch({ textFontName: 'RobotoMono-Bold' });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const textNode = ir.children.find((node) => node.kind === 'text');

    expect(textNode?.kind).toBe('text');
    expect(textNode?.fontFamily).toBe('Roboto Mono');
    expect(textNode?.fontWeight).toBe(700);
  });

  it('derives border radius from rectangle corner points when fixedRadius is absent', async () => {
    input = await createTestSketch({ withRoundedRectangle: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const roundedNode = ir.children.find((node) => node.name === 'Rounded Input');

    expect(roundedNode).toBeDefined();
    expect(roundedNode?.style.borderRadius).toBe(10);
  });

  it('normalizes pattern-filled rectangles as bitmap nodes', async () => {
    input = await createTestSketch({
      withPatternFillBitmap: true,
      bitmapFrameSize: 16,
      bitmapSourceSize: 16
    });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const patternNode = ir.children.find((node) => node.name === 'Pattern Fill Image');

    expect(patternNode?.kind).toBe('bitmap');
    if (patternNode?.kind !== 'bitmap') {
      throw new Error('Pattern Fill Image not normalized as bitmap');
    }

    expect(patternNode.imageRef).toBe('images/pattern-image.png');
  });

  it('keeps child frame offsets when flattening shapeGroup paths', async () => {
    input = await createTestSketch({ withOffsetVector: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const vectorNode = ir.children.find((node) => node.name === 'Offset Vector');

    expect(vectorNode?.kind).toBe('vector');
    if (vectorNode?.kind !== 'vector') {
      throw new Error('Offset Vector not normalized as vector');
    }
    expect(vectorNode.pathData[0]).toContain('M 5 7');
  });

  it('preserves stroke options and winding rule from sketch styles', async () => {
    input = await createTestSketch({ withStrokeOptionsVector: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const vectorNode = ir.children.find((node) => node.name === 'Stroke Options Vector');

    expect(vectorNode?.kind).toBe('vector');
    if (vectorNode?.kind !== 'vector') {
      throw new Error('Stroke Options Vector not normalized as vector');
    }

    expect(vectorNode.style.strokeLineCap).toBe('square');
    expect(vectorNode.style.strokeLineJoin).toBe('miter');
    expect(vectorNode.style.strokeMiterLimit).toBe(1);
    expect(vectorNode.style.strokeDashArray).toEqual([2, 1]);
    expect(vectorNode.style.windingRule).toBe('evenodd');
  });

  it('scales symbol vector path data together with frame', async () => {
    input = await createTestSketch({ withSymbol: true, withVectorInSymbol: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');

    const walk = (node: { kind: string; children?: any[]; name?: string }): any[] => {
      const current = node.kind === 'vector' ? [node] : [];
      const children = (node.children ?? []).flatMap((child) => walk(child));
      return [...current, ...children];
    };

    const vectors = walk(ir);
    const symbolVector = vectors.find((node) => node.name === 'Symbol Vector');

    expect(symbolVector).toBeDefined();
    expect(symbolVector.frame.width).toBe(10);
    expect(symbolVector.frame.height).toBe(10);
    expect(symbolVector.pathData[0]).toContain('L 10 10');
  });

  it('applies symbol instance fill tint and style scaling to nested vectors', async () => {
    input = await createTestSketch({
      withSymbol: true,
      withVectorInSymbol: true,
      withFilledSymbolInstance: true
    });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');

    const walk = (node: { kind: string; children?: any[]; name?: string }): any[] => {
      const current = node.kind === 'vector' ? [node] : [];
      const children = (node.children ?? []).flatMap((child) => walk(child));
      return [...current, ...children];
    };

    const vectors = walk(ir);
    const symbolVector = vectors.find((node) => node.name === 'Symbol Vector');

    expect(symbolVector).toBeDefined();
    expect(symbolVector.style.borders[0].width).toBeCloseTo(0.5, 6);
    expect(symbolVector.style.borders[0].color.r).toBe(1);
    expect(symbolVector.style.borders[0].color.g).toBe(1);
    expect(symbolVector.style.borders[0].color.b).toBe(1);
  });

  it('uses sketch curve handle direction correctly when building bezier paths', async () => {
    input = await createTestSketch({ withCurveDirectionVector: true });
    const archive = await readSketchArchive(input.filePath);
    const ir = normalizeArtboard(archive, 'Demo Artboard');
    const vectorNode = ir.children.find((node) => node.name === 'Curve Direction Vector');

    expect(vectorNode?.kind).toBe('vector');
    if (vectorNode?.kind !== 'vector') {
      throw new Error('Curve Direction Vector not normalized as vector');
    }

    const path = vectorNode.pathData[0] ?? '';
    expect(path).toContain('C 0 15.522849999999998 4.47715 20 10 20');
    expect(path).toContain('C 15.522849999999998 20 20 15.522849999999998 20 10');
    expect(path).toContain('C 20 4.47715 15.522849999999998 0 10 0');
  });
});
