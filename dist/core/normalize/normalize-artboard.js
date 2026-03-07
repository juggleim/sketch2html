import { normalizeFontDescriptor } from '../fonts/normalize-font-descriptor.js';
import { buildSymbolIndex } from './build-symbol-index.js';
function toNumber(value, fallback = 0) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function normalizeColor(color, fallback) {
    if (!color) {
        return fallback;
    }
    return {
        r: toNumber(color.red, fallback.r),
        g: toNumber(color.green, fallback.g),
        b: toNumber(color.blue, fallback.b),
        a: toNumber(color.alpha, fallback.a)
    };
}
function normalizeFrame(layer) {
    return {
        x: toNumber(layer.frame?.x),
        y: toNumber(layer.frame?.y),
        width: toNumber(layer.frame?.width),
        height: toNumber(layer.frame?.height)
    };
}
function normalizeFills(fills) {
    const normalized = [];
    for (const fill of fills ?? []) {
        if (!fill.isEnabled) {
            continue;
        }
        if (fill.fillType === 1 && fill.gradient) {
            normalized.push({
                type: 'linear-gradient',
                gradient: {
                    from: fill.gradient.from ?? '{0, 0}',
                    to: fill.gradient.to ?? '{1, 1}',
                    stops: (fill.gradient.stops ?? []).map((stop) => ({
                        position: toNumber(stop.position),
                        color: normalizeColor(stop.color, { r: 0, g: 0, b: 0, a: 1 })
                    }))
                }
            });
            continue;
        }
        normalized.push({
            type: 'solid',
            color: normalizeColor(fill.color, { r: 0, g: 0, b: 0, a: 0 })
        });
    }
    return normalized;
}
function normalizeStrokeLineCap(lineCapStyle) {
    if (lineCapStyle === 1) {
        return 'round';
    }
    if (lineCapStyle === 2) {
        return 'square';
    }
    return 'butt';
}
function normalizeStrokeLineJoin(lineJoinStyle) {
    if (lineJoinStyle === 1) {
        return 'round';
    }
    if (lineJoinStyle === 2) {
        return 'bevel';
    }
    return 'miter';
}
function normalizeWindingRule(windingRule) {
    return windingRule === 1 ? 'evenodd' : 'nonzero';
}
function normalizeBorderRadius(layer) {
    const fixedRadius = toNumber(layer.fixedRadius);
    if (fixedRadius > 0) {
        return fixedRadius;
    }
    const cornerRadii = (layer.points ?? [])
        .map((point) => toNumber(point.cornerRadius))
        .filter((radius) => radius > 0);
    if (cornerRadii.length === 0) {
        return 0;
    }
    const firstRadius = cornerRadii[0];
    const allEqual = cornerRadii.every((radius) => Math.abs(radius - firstRadius) < 0.001);
    return allEqual ? firstRadius : 0;
}
function normalizeStyle(layer) {
    const borderOptions = layer.style?.borderOptions;
    return {
        opacity: toNumber(layer.style?.contextSettings?.opacity, 1),
        blendMode: toNumber(layer.style?.contextSettings?.blendMode),
        strokeLineCap: normalizeStrokeLineCap(borderOptions?.lineCapStyle),
        strokeLineJoin: normalizeStrokeLineJoin(borderOptions?.lineJoinStyle),
        strokeMiterLimit: toNumber(layer.style?.miterLimit, 10),
        strokeDashArray: (borderOptions?.dashPattern ?? [])
            .map((value) => toNumber(value))
            .filter((value) => value > 0),
        windingRule: normalizeWindingRule(layer.style?.windingRule),
        fills: normalizeFills(layer.style?.fills),
        borders: (layer.style?.borders ?? [])
            .filter((border) => border.isEnabled)
            .map((border) => ({
            width: toNumber(border.thickness, 1),
            color: normalizeColor(border.color, { r: 0, g: 0, b: 0, a: 1 })
        })),
        shadows: (layer.style?.shadows ?? [])
            .filter((shadow) => shadow.isEnabled)
            .map((shadow) => ({
            x: toNumber(shadow.offsetX),
            y: toNumber(shadow.offsetY),
            blur: toNumber(shadow.blurRadius),
            spread: toNumber(shadow.spread),
            color: normalizeColor(shadow.color, { r: 0, g: 0, b: 0, a: 0.2 })
        })),
        borderRadius: normalizeBorderRadius(layer)
    };
}
function normalizeTextAlign(value) {
    if (value === 1) {
        return 'right';
    }
    if (value === 2) {
        return 'center';
    }
    return 'left';
}
function pointToAbsolute(point, frame) {
    if (!point) {
        return [0, 0];
    }
    const normalized = point.replace(/[{}]/g, '');
    const [xText, yText] = normalized.split(',').map((part) => part.trim());
    const x = Number.parseFloat(xText ?? '0');
    const y = Number.parseFloat(yText ?? '0');
    return [x * frame.width, y * frame.height];
}
function hasDistinctPoint(value, fallback) {
    return Boolean(value) && value !== fallback;
}
function buildPathData(points, frame, isClosed, offsetX = 0, offsetY = 0) {
    if (!points || points.length === 0) {
        return [];
    }
    const commands = [];
    const startPoint = pointToAbsolute(points[0]?.point, frame);
    commands.push(`M ${startPoint[0] + offsetX} ${startPoint[1] + offsetY}`);
    const segmentCount = isClosed ? points.length : points.length - 1;
    for (let index = 0; index < segmentCount; index += 1) {
        const current = points[index];
        const next = points[(index + 1) % points.length];
        const nextPoint = pointToAbsolute(next.point, frame);
        const currentHasOutgoingCurve = (typeof current.hasCurveFrom === 'boolean'
            ? current.hasCurveFrom
            : hasDistinctPoint(current.curveFrom, current.point)) || current.curveMode === 4;
        const nextHasIncomingCurve = (typeof next.hasCurveTo === 'boolean'
            ? next.hasCurveTo
            : hasDistinctPoint(next.curveTo, next.point)) || next.curveMode === 4;
        const usesCurve = currentHasOutgoingCurve ||
            nextHasIncomingCurve ||
            current.curveMode === 4 ||
            next.curveMode === 4;
        if (usesCurve) {
            // Sketch curve handles are directional:
            // - current.curveFrom is the outgoing handle to next point
            // - next.curveTo is the incoming handle from current point
            const currentCurveFrom = pointToAbsolute(currentHasOutgoingCurve ? current.curveFrom ?? current.point : current.point, frame);
            const nextCurveTo = pointToAbsolute(nextHasIncomingCurve ? next.curveTo ?? next.point : next.point, frame);
            commands.push(`C ${currentCurveFrom[0] + offsetX} ${currentCurveFrom[1] + offsetY} ${nextCurveTo[0] + offsetX} ${nextCurveTo[1] + offsetY} ${nextPoint[0] + offsetX} ${nextPoint[1] + offsetY}`);
            continue;
        }
        commands.push(`L ${nextPoint[0] + offsetX} ${nextPoint[1] + offsetY}`);
    }
    if (isClosed) {
        commands.push('Z');
    }
    return [commands.join(' ')];
}
function buildTextSegments(layer, fallbackColor) {
    const text = layer.attributedString?.string ?? '';
    const runs = [...(layer.attributedString?.attributes ?? [])]
        .filter((attribute) => toNumber(attribute.length) > 0)
        .sort((left, right) => toNumber(left.location) - toNumber(right.location));
    if (runs.length === 0) {
        return [];
    }
    return runs.flatMap((run) => {
        const start = toNumber(run.location);
        const end = start + toNumber(run.length);
        const content = text.slice(start, end);
        if (!content) {
            return [];
        }
        const normalizedFont = normalizeFontDescriptor(run.attributes?.MSAttributedStringFontAttribute?.attributes?.name);
        return [
            {
                text: content,
                fontFamily: normalizedFont.family,
                fontWeight: normalizedFont.weight,
                fontStyle: normalizedFont.style,
                color: normalizeColor(run.attributes?.MSAttributedStringColorAttribute, fallbackColor)
            }
        ];
    });
}
function scaleFrame(frame, scaleX, scaleY) {
    return {
        x: frame.x * scaleX,
        y: frame.y * scaleY,
        width: frame.width * scaleX,
        height: frame.height * scaleY
    };
}
function scaleStyle(style, scaleX, scaleY) {
    const geometricScale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
    return {
        ...style,
        strokeDashArray: style.strokeDashArray.map((value) => value * geometricScale),
        borders: style.borders.map((border) => ({
            ...border,
            width: border.width * geometricScale
        })),
        shadows: style.shadows.map((shadow) => ({
            ...shadow,
            x: shadow.x * scaleX,
            y: shadow.y * scaleY,
            blur: shadow.blur * geometricScale,
            spread: shadow.spread * geometricScale
        })),
        borderRadius: style.borderRadius * geometricScale
    };
}
function tintColor(base, tint) {
    return {
        r: tint.r,
        g: tint.g,
        b: tint.b,
        a: Math.max(0, Math.min(1, base.a * tint.a))
    };
}
function tintSymbolVectorNode(node, tint) {
    const hasSolidFill = node.style.fills.some((fill) => fill.type === 'solid');
    const hasBorder = node.style.borders.length > 0;
    if (!hasSolidFill && !hasBorder) {
        return node;
    }
    return {
        ...node,
        style: {
            ...node.style,
            fills: node.style.fills.map((fill) => fill.type === 'solid'
                ? {
                    ...fill,
                    color: tintColor(fill.color, tint)
                }
                : fill),
            borders: node.style.borders.map((border) => ({
                ...border,
                color: tintColor(border.color, tint)
            }))
        }
    };
}
function applySymbolTint(node, tint) {
    if (node.kind === 'vector') {
        return tintSymbolVectorNode(node, tint);
    }
    if (node.kind === 'container' || node.kind === 'artboard' || node.kind === 'symbol') {
        return {
            ...node,
            children: node.children.map((child) => applySymbolTint(child, tint))
        };
    }
    return node;
}
function scalePathData(pathData, scaleX, scaleY) {
    const tokens = pathData.trim().split(/\s+/).filter((token) => token.length > 0);
    const result = [];
    let index = 0;
    while (index < tokens.length) {
        const token = tokens[index];
        if (token === 'M' || token === 'L') {
            const x = Number.parseFloat(tokens[index + 1] ?? '0') * scaleX;
            const y = Number.parseFloat(tokens[index + 2] ?? '0') * scaleY;
            result.push(token, `${x}`, `${y}`);
            index += 3;
            continue;
        }
        if (token === 'C') {
            const x1 = Number.parseFloat(tokens[index + 1] ?? '0') * scaleX;
            const y1 = Number.parseFloat(tokens[index + 2] ?? '0') * scaleY;
            const x2 = Number.parseFloat(tokens[index + 3] ?? '0') * scaleX;
            const y2 = Number.parseFloat(tokens[index + 4] ?? '0') * scaleY;
            const x = Number.parseFloat(tokens[index + 5] ?? '0') * scaleX;
            const y = Number.parseFloat(tokens[index + 6] ?? '0') * scaleY;
            result.push(token, `${x1}`, `${y1}`, `${x2}`, `${y2}`, `${x}`, `${y}`);
            index += 7;
            continue;
        }
        if (token === 'Z') {
            result.push(token);
            index += 1;
            continue;
        }
        result.push(token);
        index += 1;
    }
    return result.join(' ');
}
function cloneNodeWithScale(node, scaleX, scaleY, fromSymbolInstance = false, symbolInstanceId) {
    const scaledFrame = scaleFrame(node.frame, scaleX, scaleY);
    const scaledStyle = scaleStyle(node.style, scaleX, scaleY);
    const scaledId = fromSymbolInstance && symbolInstanceId ? `${node.id}--${symbolInstanceId}` : node.id;
    if (node.kind === 'container' || node.kind === 'artboard' || node.kind === 'symbol') {
        return {
            ...node,
            id: scaledId,
            frame: scaledFrame,
            style: scaledStyle,
            fromSymbolInstance,
            children: node.children.map((child) => cloneNodeWithScale(child, scaleX, scaleY, fromSymbolInstance, symbolInstanceId))
        };
    }
    if (node.kind === 'text') {
        return {
            ...node,
            id: scaledId,
            frame: scaledFrame,
            style: scaledStyle,
            fromSymbolInstance,
            fontSize: node.fontSize * scaleY,
            lineHeight: node.lineHeight * scaleY,
            letterSpacing: node.letterSpacing * scaleX
        };
    }
    if (node.kind === 'vector') {
        return {
            ...node,
            id: scaledId,
            frame: scaledFrame,
            style: scaledStyle,
            fromSymbolInstance,
            pathData: node.pathData.map((path) => scalePathData(path, scaleX, scaleY))
        };
    }
    return {
        ...node,
        id: scaledId,
        frame: scaledFrame,
        style: scaledStyle,
        fromSymbolInstance
    };
}
function normalizeLayer(layer, symbolIndex) {
    if (layer.isVisible === false) {
        return null;
    }
    const base = {
        id: layer.do_objectID ?? layer.name ?? layer._class ?? 'unknown-layer',
        name: layer.name ?? layer._class ?? 'Unnamed Layer',
        frame: normalizeFrame(layer),
        style: normalizeStyle(layer),
        rotation: toNumber(layer.rotation),
        sourceClass: layer._class ?? 'unknown'
    };
    if (layer._class === 'symbolInstance' && layer.symbolID) {
        const master = symbolIndex.get(layer.symbolID);
        const masterFrame = normalizeFrame(master ?? {});
        const scaleX = masterFrame.width > 0 ? base.frame.width / masterFrame.width : toNumber(layer.scale, 1);
        const scaleY = masterFrame.height > 0 ? base.frame.height / masterFrame.height : toNumber(layer.scale, 1);
        const unstyledChildren = (master?.layers ?? [])
            .map((child) => normalizeLayer(child, symbolIndex))
            .filter((child) => child !== null)
            .map((child) => cloneNodeWithScale(child, scaleX, scaleY, true, base.id));
        const tintFill = base.style.fills.find((fill) => fill.type === 'solid');
        const children = tintFill?.type === 'solid'
            ? unstyledChildren.map((child) => applySymbolTint(child, tintFill.color))
            : unstyledChildren;
        const container = {
            ...base,
            kind: 'container',
            children
        };
        return container;
    }
    if (layer._class === 'text') {
        const attribute = layer.attributedString?.attributes?.[0]?.attributes;
        const normalizedFont = normalizeFontDescriptor(attribute?.MSAttributedStringFontAttribute?.attributes?.name);
        const color = normalizeColor(attribute?.MSAttributedStringColorAttribute, {
            r: 0,
            g: 0,
            b: 0,
            a: 1
        });
        const textNode = {
            ...base,
            kind: 'text',
            text: layer.attributedString?.string ?? '',
            segments: buildTextSegments(layer, color),
            fontFamily: normalizedFont.family,
            fontSize: toNumber(attribute?.MSAttributedStringFontAttribute?.attributes?.size, 16),
            fontWeight: normalizedFont.weight,
            fontStyle: normalizedFont.style,
            lineHeight: toNumber(attribute?.paragraphStyle?.minimumLineHeight) ||
                toNumber(attribute?.paragraphStyle?.maximumLineHeight) ||
                toNumber(attribute?.MSAttributedStringFontAttribute?.attributes?.size, 16),
            letterSpacing: toNumber(attribute?.kerning),
            textAlign: normalizeTextAlign(attribute?.paragraphStyle?.alignment),
            color
        };
        return textNode;
    }
    if (layer._class === 'bitmap' && layer.image?._ref) {
        const bitmapNode = {
            ...base,
            kind: 'bitmap',
            imageRef: layer.image._ref
        };
        return bitmapNode;
    }
    if (layer._class === 'shapeGroup' || layer._class === 'shapePath') {
        const pathData = layer._class === 'shapePath'
            ? buildPathData(layer.points, base.frame, layer.isClosed ?? false)
            : (layer.layers ?? []).flatMap((child) => buildPathData(child.points, normalizeFrame(child), child.isClosed ?? false, toNumber(child.frame?.x), toNumber(child.frame?.y)));
        if (pathData.length === 0) {
            return null;
        }
        const vectorNode = {
            ...base,
            kind: 'vector',
            pathData
        };
        return vectorNode;
    }
    const children = (layer.layers ?? [])
        .map((child) => normalizeLayer(child, symbolIndex))
        .filter((child) => child !== null);
    const container = {
        ...base,
        kind: 'container',
        children
    };
    return container;
}
export function normalizeArtboard(archive, artboardNameOrId) {
    const symbolIndex = buildSymbolIndex(archive);
    for (const page of archive.pages) {
        const payload = page.payload;
        for (const layer of payload.layers ?? []) {
            if (layer._class !== 'artboard') {
                continue;
            }
            const artboardId = layer.do_objectID ?? '';
            const artboardName = layer.name ?? '';
            if (artboardId !== artboardNameOrId && artboardName !== artboardNameOrId) {
                continue;
            }
            return {
                id: artboardId || artboardName,
                name: artboardName || artboardId || 'Untitled Artboard',
                kind: 'artboard',
                pageId: page.id,
                pageName: page.name,
                frame: normalizeFrame(layer),
                style: normalizeStyle(layer),
                rotation: toNumber(layer.rotation),
                sourceClass: 'artboard',
                children: (layer.layers ?? [])
                    .map((child) => normalizeLayer(child, symbolIndex))
                    .filter((child) => child !== null)
            };
        }
    }
    throw new Error(`Artboard not found: ${artboardNameOrId}`);
}
//# sourceMappingURL=normalize-artboard.js.map