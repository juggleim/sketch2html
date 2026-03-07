import { describe, expect, it } from 'vitest';

import { analyzeVectorPathOverflow } from '../../src/core/inspect/analyze-vector-overflow.ts';
import type { ArtboardNode, IrStyle, VectorNode } from '../../src/core/normalize/ir-types.ts';

function createStyle(): IrStyle {
  return {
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
  };
}

function createVector(partial: Partial<VectorNode>): VectorNode {
  return {
    id: partial.id ?? 'vector-id',
    name: partial.name ?? 'Vector',
    kind: 'vector',
    frame: partial.frame ?? { x: 0, y: 0, width: 10, height: 10 },
    style: partial.style ?? createStyle(),
    rotation: partial.rotation ?? 0,
    sourceClass: partial.sourceClass ?? 'shapePath',
    pathData: partial.pathData ?? ['M 0 0 L 10 10'],
    fromSymbolInstance: partial.fromSymbolInstance
  };
}

function createArtboard(vectors: VectorNode[]): ArtboardNode {
  return {
    id: 'artboard-id',
    name: 'Demo Artboard',
    kind: 'artboard',
    pageId: 'page-id',
    pageName: 'page',
    frame: { x: 0, y: 0, width: 100, height: 100 },
    style: createStyle(),
    rotation: 0,
    sourceClass: 'artboard',
    children: vectors
  };
}

describe('analyzeVectorPathOverflow', () => {
  it('detects out-of-frame path data on vectors expanded from symbol instances', () => {
    const artboard = createArtboard([
      createVector({
        id: 'overflow-vector',
        frame: { x: 0, y: 0, width: 10, height: 10 },
        pathData: ['M 0 0 L 20 20'],
        fromSymbolInstance: true
      })
    ]);

    const report = analyzeVectorPathOverflow([artboard]);

    expect(report.checkedVectors).toBe(1);
    expect(report.overflowCount).toBe(1);
    expect(report.items[0]?.nodeId).toBe('overflow-vector');
    expect(report.items[0]?.overflow.right).toBeGreaterThan(9.9);
    expect(report.items[0]?.overflow.bottom).toBeGreaterThan(9.9);
  });

  it('ignores vectors that are not from symbol instances', () => {
    const artboard = createArtboard([
      createVector({
        id: 'regular-vector',
        frame: { x: 0, y: 0, width: 10, height: 10 },
        pathData: ['M 0 0 L 20 20'],
        fromSymbolInstance: false
      })
    ]);

    const report = analyzeVectorPathOverflow([artboard]);

    expect(report.checkedVectors).toBe(0);
    expect(report.overflowCount).toBe(0);
    expect(report.items).toHaveLength(0);
  });

  it('passes vectors whose path bounds fit the frame', () => {
    const artboard = createArtboard([
      createVector({
        id: 'ok-vector',
        frame: { x: 0, y: 0, width: 10, height: 10 },
        pathData: ['M 0 0 L 10 10'],
        fromSymbolInstance: true
      })
    ]);

    const report = analyzeVectorPathOverflow([artboard]);

    expect(report.checkedVectors).toBe(1);
    expect(report.overflowCount).toBe(0);
    expect(report.items).toHaveLength(0);
  });
});
