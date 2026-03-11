import type { ArtboardNode, ContainerNode, IrColor, IrNode, TextNode } from '../normalize/ir-types.js';

function toCssColor(color: IrColor): string {
  const red = Math.round(color.r * 255);
  const green = Math.round(color.g * 255);
  const blue = Math.round(color.b * 255);

  return `rgba(${red}, ${green}, ${blue}, ${color.a})`;
}

function toCssIdentifier(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseGradientPoint(point: string): { x: number; y: number } {
  const normalized = point.replace(/[{}]/g, '');
  const [xText, yText] = normalized.split(',').map((part) => part.trim());

  return {
    x: Number.parseFloat(xText ?? '0'),
    y: Number.parseFloat(yText ?? '0')
  };
}

function toCssGradientAngle(from: string, to: string): number {
  const start = parseGradientPoint(from);
  const end = parseGradientPoint(to);
  const degrees = Math.atan2(end.y - start.y, end.x - start.x) * (180 / Math.PI) + 90;

  return (degrees + 360) % 360;
}

function selectorForNode(node: IrNode): string {
  return `.node-${toCssIdentifier(node.id || node.name || node.kind)}`;
}

function resolveNodeBox(node: IrNode): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  let left = node.frame.x;
  let top = node.frame.y;
  let width = node.frame.width;
  let height = node.frame.height;

  if (node.kind === 'vector') {
    const strokeWidth = node.style.borders[0]?.width ?? 0;
    const strokeBleed = strokeWidth > 0 ? strokeWidth / 2 : 0;

    if (strokeBleed > 0) {
      left -= strokeBleed;
      top -= strokeBleed;
      width += strokeBleed * 2;
      height += strokeBleed * 2;
    }
  }

  return {
    left,
    top,
    width,
    height
  };
}

function baseNodeCss(node: IrNode): string[] {
  const box = resolveNodeBox(node);
  const rules = [
    `position: absolute;`,
    `left: ${box.left}px;`,
    `top: ${box.top}px;`,
    `width: ${box.width}px;`,
    `height: ${box.height}px;`,
    `opacity: ${node.style.opacity};`
  ];

  if (node.rotation !== 0) {
    rules.push(`transform: rotate(${node.rotation}deg);`);
    rules.push(`transform-origin: ${node.kind === 'vector' ? 'center center' : 'top left'};`);
  }

  const supportsBoxStyles =
    node.kind !== 'text' &&
    node.kind !== 'vector' &&
    node.kind !== 'bitmap' &&
    !(node.kind === 'container' && node.sourceClass === 'symbolInstance');

  if (supportsBoxStyles) {
    const firstFill = node.style.fills[0];
    if (firstFill?.type === 'solid') {
      rules.push(`background: ${toCssColor(firstFill.color)};`);
    }

    if (firstFill?.type === 'linear-gradient') {
      const stops = firstFill.gradient.stops
        .map((stop) => `${toCssColor(stop.color)} ${Math.round(stop.position * 100)}%`)
        .join(', ');
      rules.push(
        `background: linear-gradient(${toCssGradientAngle(firstFill.gradient.from, firstFill.gradient.to)}deg, ${stops});`
      );
    }
  }

  if (supportsBoxStyles && node.style.borderRadius > 0) {
    rules.push(`border-radius: ${node.style.borderRadius}px;`);
  }

  const firstBorder = node.style.borders[0];
  if (supportsBoxStyles && firstBorder) {
    rules.push(`border: ${firstBorder.width}px solid ${toCssColor(firstBorder.color)};`);
    rules.push(`box-sizing: border-box;`);
  }

  if (supportsBoxStyles && node.style.shadows.length > 0) {
    const shadows = node.style.shadows
      .map(
        (shadow) =>
          `${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.spread}px ${toCssColor(shadow.color)}`
      )
      .join(', ');
    rules.push(`box-shadow: ${shadows};`);
  }

  if (node.kind === 'bitmap') {
    rules.push(`object-fit: cover;`);

    if (node.style.borderRadius > 0) {
      rules.push(`border-radius: ${node.style.borderRadius}px;`);
    }

    const firstBorder = node.style.borders[0];
    if (firstBorder) {
      rules.push(`border: ${firstBorder.width}px solid ${toCssColor(firstBorder.color)};`);
      rules.push(`box-sizing: border-box;`);
    }
  }

  return rules;
}

function textNodeCss(node: TextNode): string[] {
  return [
    `margin: 0;`,
    `font-family: "${node.fontFamily}", sans-serif;`,
    `font-size: ${node.fontSize}px;`,
    `font-weight: ${node.fontWeight};`,
    `font-style: ${node.fontStyle};`,
    `line-height: ${node.lineHeight}px;`,
    `letter-spacing: ${node.letterSpacing}px;`,
    `text-align: ${node.textAlign};`,
    `color: ${toCssColor(node.color)};`,
    `white-space: pre-wrap;`
  ];
}

function walkNodeCss(node: IrNode, cssBlocks: string[]): void {
  const rules = baseNodeCss(node);

  if (node.kind === 'text') {
    rules.push(...textNodeCss(node));
  }

  if (node.kind === 'container') {
    rules.push(`overflow: ${node.clipsContent ? 'hidden' : 'visible'};`);
  }

  cssBlocks.push(`${selectorForNode(node)} {\n  ${rules.join('\n  ')}\n}`);

  if (node.kind === 'container') {
    for (const child of node.children) {
      walkNodeCss(child, cssBlocks);
    }
  }
}

export function renderArtboardCss(artboard: ArtboardNode): string {
  const artboardClass = toCssIdentifier(artboard.name || artboard.id);
  const blocks = [
    `.artboard-root {\n  position: relative;\n  overflow: hidden;\n}`,
    `.artboard-${artboardClass} {\n  width: ${artboard.frame.width}px;\n  height: ${artboard.frame.height}px;\n}`
  ];

  for (const child of artboard.children) {
    walkNodeCss(child, blocks);
  }

  return `${blocks.join('\n\n')}\n`;
}

export function getNodeClassName(node: IrNode): string {
  return `node-${toCssIdentifier(node.id || node.name || node.kind)}`;
}

export function getArtboardClassName(artboard: ArtboardNode): string {
  return `artboard-${toCssIdentifier(artboard.name || artboard.id)}`;
}
