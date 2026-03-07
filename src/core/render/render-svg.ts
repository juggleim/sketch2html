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

function resolveVectorViewport(node: VectorNode): VectorViewport {
  const strokeWidth = node.style.borders[0]?.width ?? 0;
  const hasZeroWidth = node.frame.width === 0 && strokeWidth > 0;
  const hasZeroHeight = node.frame.height === 0 && strokeWidth > 0;

  return {
    outerOffsetX: hasZeroWidth ? -strokeWidth / 2 : 0,
    outerOffsetY: hasZeroHeight ? -strokeWidth / 2 : 0,
    width: hasZeroWidth ? strokeWidth : node.frame.width,
    height: hasZeroHeight ? strokeWidth : node.frame.height,
    innerTranslateX: hasZeroWidth ? strokeWidth / 2 : 0,
    innerTranslateY: hasZeroHeight ? strokeWidth / 2 : 0
  };
}

function renderVectorPathMarkup(node: VectorNode): string {
  const fill = node.style.fills[0];
  const fillColor = fill?.type === 'solid' ? toSvgColor(fill.color) : 'none';
  const border = node.style.borders[0];
  const strokeAttributes = border
    ? ` stroke="${toSvgColor(border.color)}" stroke-width="${border.width}" stroke-linecap="${node.style.strokeLineCap}" stroke-linejoin="${node.style.strokeLineJoin}" stroke-miterlimit="${node.style.strokeMiterLimit}"${
        node.style.strokeDashArray.length > 0
          ? ` stroke-dasharray="${node.style.strokeDashArray.join(' ')}"`
          : ''
      }`
    : '';

  return node.pathData
    .map(
      (pathData) =>
        `<path d="${pathData}" fill="${fillColor}" fill-rule="${node.style.windingRule}"${strokeAttributes} />`
    )
    .join('');
}

function renderVectorInnerMarkup(node: VectorNode): {
  viewport: VectorViewport;
  markup: string;
} {
  const viewport = resolveVectorViewport(node);
  const paths = renderVectorPathMarkup(node);
  const markup =
    viewport.innerTranslateX === 0 && viewport.innerTranslateY === 0
      ? paths
      : `<g transform="translate(${viewport.innerTranslateX} ${viewport.innerTranslateY})">${paths}</g>`;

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
      const transform =
        child.rotation === 0
          ? `translate(${translateX} ${translateY})`
          : `translate(${translateX} ${translateY}) rotate(${child.rotation})`;

      return `<g transform="${transform}" opacity="${child.style.opacity}">${markup}</g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${node.frame.width} ${node.frame.height}" width="${node.frame.width}" height="${node.frame.height}">${groups}</svg>`;
}
