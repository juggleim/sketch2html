import type { ContainerNode, IrColor, VectorNode } from '../normalize/ir-types.js';

function toSvgColor(color: IrColor): string {
  const red = Math.round(color.r * 255);
  const green = Math.round(color.g * 255);
  const blue = Math.round(color.b * 255);

  if (color.a >= 1) {
    return `rgb(${red}, ${green}, ${blue})`;
  }

  return `rgba(${red}, ${green}, ${blue}, ${color.a})`;
}

interface VectorViewport {
  outerOffsetX: number;
  outerOffsetY: number;
  width: number;
  height: number;
  innerTranslateX: number;
  innerTranslateY: number;
}

interface PathBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function parseGradientPoint(point: string): { x: number; y: number } {
  const normalized = point.replace(/[{}]/g, '');
  const [xText, yText] = normalized.split(',').map((part) => part.trim());

  return {
    x: Number.parseFloat(xText ?? '0'),
    y: Number.parseFloat(yText ?? '0')
  };
}

function toSvgIdentifier(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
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

function getVectorPathBounds(node: VectorNode): PathBounds | null {
  let merged: PathBounds | null = null;
  for (const pathData of node.pathData) {
    const bounds = parsePathBounds(pathData);
    if (!bounds) {
      continue;
    }

    merged = merged
      ? {
          minX: Math.min(merged.minX, bounds.minX),
          minY: Math.min(merged.minY, bounds.minY),
          maxX: Math.max(merged.maxX, bounds.maxX),
          maxY: Math.max(merged.maxY, bounds.maxY)
        }
      : bounds;
  }

  return merged;
}

function resolveVectorViewport(node: VectorNode): VectorViewport {
  const strokeWidth = node.style.borders[0]?.width ?? 0;
  const strokeBleed = strokeWidth > 0 ? strokeWidth / 2 : 0;
  const bounds = getVectorPathBounds(node);
  const pathMinX = bounds ? bounds.minX - strokeBleed : 0;
  const pathMinY = bounds ? bounds.minY - strokeBleed : 0;
  const pathMaxX = bounds ? bounds.maxX + strokeBleed : node.frame.width;
  const pathMaxY = bounds ? bounds.maxY + strokeBleed : node.frame.height;
  const minX = Math.min(0, pathMinX);
  const minY = Math.min(0, pathMinY);
  const maxX = Math.max(node.frame.width, pathMaxX);
  const maxY = Math.max(node.frame.height, pathMaxY);

  return {
    outerOffsetX: minX,
    outerOffsetY: minY,
    width: Math.max(0.01, maxX - minX),
    height: Math.max(0.01, maxY - minY),
    innerTranslateX: -minX,
    innerTranslateY: -minY
  };
}

function renderVectorPathMarkup(
  node: VectorNode
): { defs: string; paths: string } {
  const fill = node.style.fills[0];
  let fillColor = 'none';
  let defs = '';

  if (fill?.type === 'solid') {
    fillColor = toSvgColor(fill.color);
  }

  if (fill?.type === 'linear-gradient') {
    const gradientId = `gradient-${toSvgIdentifier(node.id)}`;
    const from = parseGradientPoint(fill.gradient.from);
    const to = parseGradientPoint(fill.gradient.to);
    const stops = fill.gradient.stops
      .map((stop) => {
        const color = toSvgColor({ ...stop.color, a: 1 });
        return `<stop offset="${Math.round(stop.position * 100)}%" stop-color="${color}" stop-opacity="${stop.color.a}" />`;
      })
      .join('');
    defs = `<defs><linearGradient id="${gradientId}" gradientUnits="objectBoundingBox" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}">${stops}</linearGradient></defs>`;
    fillColor = `url(#${gradientId})`;
  }

  const border = node.style.borders[0];
  const strokeAttributes = border
    ? ` stroke="${toSvgColor(border.color)}" stroke-width="${border.width}" stroke-linecap="${node.style.strokeLineCap}" stroke-linejoin="${node.style.strokeLineJoin}" stroke-miterlimit="${node.style.strokeMiterLimit}"${
        node.style.strokeDashArray.length > 0
          ? ` stroke-dasharray="${node.style.strokeDashArray.join(' ')}"`
          : ''
      }`
    : '';

  const shouldMergePaths = node.style.windingRule === 'evenodd' && node.pathData.length > 1;
  const paths = shouldMergePaths
    ? `<path d="${node.pathData.join(' ')}" fill="${fillColor}" fill-rule="${node.style.windingRule}"${strokeAttributes} />`
    : node.pathData
        .map(
          (pathData) =>
            `<path d="${pathData}" fill="${fillColor}" fill-rule="${node.style.windingRule}"${strokeAttributes} />`
        )
        .join('');

  return { defs, paths };
}

function renderVectorInnerMarkup(node: VectorNode): {
  viewport: VectorViewport;
  markup: string;
} {
  const viewport = resolveVectorViewport(node);
  const { defs, paths } = renderVectorPathMarkup(node);
  const markup =
    viewport.innerTranslateX === 0 && viewport.innerTranslateY === 0
      ? `${defs}${paths}`
      : `${defs}<g transform="translate(${viewport.innerTranslateX} ${viewport.innerTranslateY})">${paths}</g>`;

  return { viewport, markup };
}

export function renderSvgNode(node: VectorNode): string {
  const { viewport, markup } = renderVectorInnerMarkup(node);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewport.width} ${viewport.height}" width="${viewport.width}" height="${viewport.height}">${markup}</svg>`;
}

export function renderSvgGroupNode(node: ContainerNode): string {
  const groups = node.children
    .filter((child): child is VectorNode => child.kind === 'vector' && child.pathData.length > 0)
    .map((child) => {
      const { viewport, markup } = renderVectorInnerMarkup(child);
      const translateX = child.frame.x + viewport.outerOffsetX;
      const translateY = child.frame.y + viewport.outerOffsetY;
      const rotateTransform =
        child.rotation === 0
          ? ''
          : ` rotate(${child.rotation} ${viewport.width / 2} ${viewport.height / 2})`;
      const transform = `translate(${translateX} ${translateY})${rotateTransform}`;

      return `<g transform="${transform}" opacity="${child.style.opacity}">${markup}</g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${node.frame.width} ${node.frame.height}" width="${node.frame.width}" height="${node.frame.height}">${groups}</svg>`;
}
