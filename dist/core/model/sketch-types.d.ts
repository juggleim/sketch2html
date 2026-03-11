export interface SketchRect {
    _class?: 'rect';
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}
export interface SketchColor {
    _class?: 'color';
    red?: number;
    green?: number;
    blue?: number;
    alpha?: number;
}
export interface SketchFill {
    _class?: 'fill';
    isEnabled?: boolean;
    fillType?: number;
    color?: SketchColor;
    image?: SketchImageReference;
    patternImage?: SketchImageReference;
    noiseImage?: SketchImageReference;
    gradient?: {
        _class?: 'gradient';
        from?: string;
        to?: string;
        stops?: Array<{
            _class?: 'gradientStop';
            position?: number;
            color?: SketchColor;
        }>;
    };
}
export interface SketchBorder {
    _class?: 'border';
    isEnabled?: boolean;
    thickness?: number;
    color?: SketchColor;
    position?: number;
}
export interface SketchShadow {
    _class?: 'shadow';
    isEnabled?: boolean;
    offsetX?: number;
    offsetY?: number;
    blurRadius?: number;
    spread?: number;
    color?: SketchColor;
}
export interface SketchGraphicsContextSettings {
    _class?: 'graphicsContextSettings';
    opacity?: number;
    blendMode?: number;
}
export interface SketchStyle {
    _class?: 'style';
    miterLimit?: number;
    windingRule?: number;
    contextSettings?: SketchGraphicsContextSettings;
    fills?: SketchFill[];
    borders?: SketchBorder[];
    shadows?: SketchShadow[];
    borderOptions?: {
        isEnabled?: boolean;
        lineCapStyle?: number;
        lineJoinStyle?: number;
        dashPattern?: number[];
    };
    blur?: {
        isEnabled?: boolean;
    };
}
export interface SketchTextAttributeRun {
    _class?: 'stringAttribute';
    length?: number;
    location?: number;
    attributes?: {
        MSAttributedStringFontAttribute?: {
            _class?: 'fontDescriptor';
            attributes?: {
                name?: string;
                size?: number;
            };
        };
        MSAttributedStringColorAttribute?: SketchColor;
        paragraphStyle?: {
            _class?: 'paragraphStyle';
            alignment?: number;
            minimumLineHeight?: number;
            maximumLineHeight?: number;
        };
        kerning?: number;
        textStyleVerticalAlignmentKey?: number;
    };
}
export interface SketchAttributedString {
    _class?: 'attributedString';
    string?: string;
    attributes?: SketchTextAttributeRun[];
}
export interface SketchPoint {
    _class?: 'curvePoint';
    point?: string;
    curveFrom?: string;
    curveTo?: string;
    hasCurveFrom?: boolean;
    hasCurveTo?: boolean;
    curveMode?: number;
    cornerRadius?: number;
}
export interface SketchImageReference {
    _class?: 'MSJSONFileReference';
    _ref_class?: 'MSImageData';
    _ref?: string;
}
export interface SketchOverrideValue {
    _class?: 'overrideValue';
    overrideName?: string;
    value?: string | number | boolean | null;
}
export interface SketchLayer {
    _class?: string;
    do_objectID?: string;
    symbolID?: string;
    name?: string;
    isVisible?: boolean;
    frame?: SketchRect;
    style?: SketchStyle;
    attributedString?: SketchAttributedString;
    image?: SketchImageReference;
    layers?: SketchLayer[];
    overrideValues?: SketchOverrideValue[];
    scale?: number;
    rotation?: number;
    isClosed?: boolean;
    points?: SketchPoint[];
    hasClippingMask?: boolean;
    fixedRadius?: number;
    exportOptions?: {
        exportFormats?: Array<{
            fileFormat?: string;
            scale?: number;
        }>;
    };
}
export interface SketchPage {
    _class?: 'page';
    do_objectID?: string;
    name?: string;
    layers?: SketchLayer[];
}
