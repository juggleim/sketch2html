import type { ArtboardNode, ContainerNode, IrNode, TextNode } from '../normalize/ir-types.js';
import { getArtboardClassName, getNodeClassName, renderArtboardCss } from './render-css.js';
import { renderSvgNode } from './render-svg.js';

export interface RenderedArtboard {
  html: string;
  css: string;
}

export interface RenderHtmlOptions {
  bitmapSources?: Record<string, string>;
  inlineSvg?: boolean;
  vectorGroupSources?: Record<string, string>;
  vectorSources?: Record<string, string>;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function toCssColor(color: TextNode['color']): string {
  const red = Math.round(color.r * 255);
  const green = Math.round(color.g * 255);
  const blue = Math.round(color.b * 255);

  return `rgba(${red}, ${green}, ${blue}, ${color.a})`;
}

function withFallbackLinkColors(segments: TextNode['segments']): TextNode['segments'] {
  if (segments.length <= 1) {
    return segments;
  }

  const first = segments[0]?.color;
  const allSameColor =
    first !== undefined &&
    segments.every(
      (segment) =>
        Math.abs(segment.color.r - first.r) < 0.0001 &&
        Math.abs(segment.color.g - first.g) < 0.0001 &&
        Math.abs(segment.color.b - first.b) < 0.0001 &&
        Math.abs(segment.color.a - first.a) < 0.0001
    );

  if (!allSameColor) {
    return segments;
  }

  const fallbackLinkColor: TextNode['color'] = {
    r: 0.139573320746422,
    g: 0.396897196769714,
    b: 1,
    a: 1
  };

  return segments.map((segment) => {
    const content = segment.text.trim();
    const isProtocolText = /^《[^》]+》$/.test(content);
    const isBrandText = /juggle\s+chat/i.test(content);

    if (!isProtocolText && !isBrandText) {
      return segment;
    }

    return {
      ...segment,
      color: fallbackLinkColor
    };
  });
}

function renderTextContent(node: TextNode): string {
  if (node.segments.length <= 1) {
    return escapeHtml(node.text);
  }

  return withFallbackLinkColors(node.segments)
    .map(
      (segment) =>
        `<span style="font-family: ${escapeHtml(segment.fontFamily)}; font-weight: ${segment.fontWeight}; font-style: ${segment.fontStyle}; color: ${toCssColor(segment.color)};">${escapeHtml(segment.text)}</span>`
    )
    .join('');
}

function renderNode(node: IrNode, options: RenderHtmlOptions): string {
  const className = getNodeClassName(node);

  if (node.kind === 'text') {
    return `<div class="${className}">${renderTextContent(node)}</div>`;
  }

  if (node.kind === 'container') {
    return renderContainer(node, className, options);
  }

  if (node.kind === 'bitmap') {
    const src = options.bitmapSources?.[node.imageRef] ?? node.imageRef;
    return `<img class="${className}" src="${escapeHtml(src)}" alt="${escapeHtml(node.name)}" />`;
  }

  if (node.kind === 'vector') {
    if (options.inlineSvg) {
      return `<div class="${className}">${renderSvgNode(node)}</div>`;
    }

    const src = options.vectorSources?.[node.id] ?? '';
    return `<img class="${className}" src="${escapeHtml(src)}" alt="${escapeHtml(node.name)}" />`;
  }

  return `<div class="${className}"></div>`;
}

function renderContainer(
  node: ContainerNode,
  className: string,
  options: RenderHtmlOptions
): string {
  const mergedVectorSrc = options.vectorGroupSources?.[node.id];
  if (mergedVectorSrc) {
    return `<div class="${className}"><img src="${escapeHtml(mergedVectorSrc)}" alt="${escapeHtml(node.name)}" style="position:absolute;left:0;top:0;width:100%;height:100%;" /></div>`;
  }

  return `<div class="${className}">${node.children
    .map((child) => renderNode(child, options))
    .join('')}</div>`;
}

export function renderArtboardHtml(
  artboard: ArtboardNode,
  options: RenderHtmlOptions = {}
): RenderedArtboard {
  const artboardClassName = getArtboardClassName(artboard);
  const body = artboard.children.map((child) => renderNode(child, options)).join('');

  return {
    html: `<div class="artboard-root ${artboardClassName}">${body}</div>`,
    css: renderArtboardCss(artboard)
  };
}
