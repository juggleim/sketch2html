import type { ArtboardNode, IrNode, VectorNode } from '../normalize/ir-types.js';

interface PathBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface VectorPathOverflowItem {
  artboardId: string;
  artboardName: string;
  nodeId: string;
  nodeName: string;
  frame: {
    width: number;
    height: number;
  };
  bounds: PathBounds;
  overflow: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
  occurrences: number;
}

export interface VectorPathOverflowReport {
  checkedVectors: number;
  overflowCount: number;
  items: VectorPathOverflowItem[];
}

function walk(node: IrNode, visitor: (child: IrNode) => void): void {
  visitor(node);

  if (node.kind === 'container' || node.kind === 'artboard' || node.kind === 'symbol') {
    for (const child of node.children) {
      walk(child, visitor);
    }
  }
}

function updateBounds(bounds: PathBounds | null, x: number, y: number): PathBounds {
  if (!bounds) {
    return {
      minX: x,
      minY: y,
      maxX: x,
      maxY: y
    };
  }

  return {
    minX: Math.min(bounds.minX, x),
    minY: Math.min(bounds.minY, y),
    maxX: Math.max(bounds.maxX, x),
    maxY: Math.max(bounds.maxY, y)
  };
}

function parsePathBounds(pathData: string): PathBounds | null {
  const tokens = pathData.trim().split(/\s+/).filter((token) => token.length > 0);
  let index = 0;
  let bounds: PathBounds | null = null;

  while (index < tokens.length) {
    const command = tokens[index]!;

    if (command === 'M' || command === 'L') {
      const x = Number.parseFloat(tokens[index + 1] ?? '');
      const y = Number.parseFloat(tokens[index + 2] ?? '');
      if (Number.isFinite(x) && Number.isFinite(y)) {
        bounds = updateBounds(bounds, x, y);
      }
      index += 3;
      continue;
    }

    if (command === 'C') {
      const values = tokens
        .slice(index + 1, index + 7)
        .map((token) => Number.parseFloat(token ?? ''));
      if (values.every((value) => Number.isFinite(value))) {
        bounds = updateBounds(bounds, values[0]!, values[1]!);
        bounds = updateBounds(bounds, values[2]!, values[3]!);
        bounds = updateBounds(bounds, values[4]!, values[5]!);
      }
      index += 7;
      continue;
    }

    if (command === 'Z') {
      index += 1;
      continue;
    }

    index += 1;
  }

  return bounds;
}

function mergeBounds(existing: PathBounds | null, incoming: PathBounds | null): PathBounds | null {
  if (!incoming) {
    return existing;
  }

  if (!existing) {
    return incoming;
  }

  return {
    minX: Math.min(existing.minX, incoming.minX),
    minY: Math.min(existing.minY, incoming.minY),
    maxX: Math.max(existing.maxX, incoming.maxX),
    maxY: Math.max(existing.maxY, incoming.maxY)
  };
}

function getVectorPathBounds(node: VectorNode): PathBounds | null {
  let merged: PathBounds | null = null;
  for (const pathData of node.pathData) {
    merged = mergeBounds(merged, parsePathBounds(pathData));
  }
  return merged;
}

export function analyzeVectorPathOverflow(artboards: ArtboardNode[]): VectorPathOverflowReport {
  const itemsByKey = new Map<string, VectorPathOverflowItem>();
  let checkedVectors = 0;

  for (const artboard of artboards) {
    walk(artboard, (node) => {
      if (node.kind !== 'vector' || node.fromSymbolInstance !== true) {
        return;
      }

      checkedVectors += 1;
      const bounds = getVectorPathBounds(node);
      if (!bounds) {
        return;
      }

      const leftOverflow = Math.max(0, -bounds.minX);
      const topOverflow = Math.max(0, -bounds.minY);
      const rightOverflow = Math.max(0, bounds.maxX - node.frame.width);
      const bottomOverflow = Math.max(0, bounds.maxY - node.frame.height);
      const toleranceX = Math.max(0.2, node.frame.width * 0.01);
      const toleranceY = Math.max(0.2, node.frame.height * 0.01);

      if (
        leftOverflow <= toleranceX &&
        rightOverflow <= toleranceX &&
        topOverflow <= toleranceY &&
        bottomOverflow <= toleranceY
      ) {
        return;
      }

      const item: VectorPathOverflowItem = {
        artboardId: artboard.id,
        artboardName: artboard.name,
        nodeId: node.id,
        nodeName: node.name,
        frame: {
          width: node.frame.width,
          height: node.frame.height
        },
        bounds,
        overflow: {
          left: leftOverflow,
          top: topOverflow,
          right: rightOverflow,
          bottom: bottomOverflow
        },
        occurrences: 1
      };
      const key = [
        item.artboardId,
        item.nodeId,
        item.frame.width.toFixed(3),
        item.frame.height.toFixed(3),
        item.overflow.left.toFixed(3),
        item.overflow.top.toFixed(3),
        item.overflow.right.toFixed(3),
        item.overflow.bottom.toFixed(3)
      ].join('|');
      const existing = itemsByKey.get(key);
      if (existing) {
        existing.occurrences += 1;
      } else {
        itemsByKey.set(key, item);
      }
    });
  }

  const items = [...itemsByKey.values()];
  return {
    checkedVectors,
    overflowCount: items.length,
    items
  };
}
