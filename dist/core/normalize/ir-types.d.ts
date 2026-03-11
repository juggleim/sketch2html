export interface IrColor {
    r: number;
    g: number;
    b: number;
    a: number;
}
export type IrStrokeLineCap = 'butt' | 'round' | 'square';
export type IrStrokeLineJoin = 'miter' | 'round' | 'bevel';
export type IrWindingRule = 'nonzero' | 'evenodd';
export interface IrLinearGradientStop {
    position: number;
    color: IrColor;
}
export interface IrLinearGradient {
    from: string;
    to: string;
    stops: IrLinearGradientStop[];
}
export interface IrShadow {
    x: number;
    y: number;
    blur: number;
    spread: number;
    color: IrColor;
}
export interface IrStyle {
    opacity: number;
    blendMode: number;
    strokeLineCap: IrStrokeLineCap;
    strokeLineJoin: IrStrokeLineJoin;
    strokeMiterLimit: number;
    strokeDashArray: number[];
    windingRule: IrWindingRule;
    fills: Array<{
        type: 'solid';
        color: IrColor;
    } | {
        type: 'linear-gradient';
        gradient: IrLinearGradient;
    }>;
    borders: Array<{
        width: number;
        color: IrColor;
    }>;
    shadows: IrShadow[];
    borderRadius: number;
}
export interface IrFrame {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface TextSegment {
    text: string;
    fontFamily: string;
    fontWeight: number;
    fontStyle: 'normal' | 'italic';
    color: IrColor;
}
interface IrBaseNode {
    id: string;
    name: string;
    kind: string;
    frame: IrFrame;
    style: IrStyle;
    rotation: number;
    sourceClass: string;
    fromSymbolInstance?: boolean;
    hasClippingMask?: boolean;
    clipsContent?: boolean;
}
export interface ArtboardNode extends IrBaseNode {
    kind: 'artboard';
    pageId: string;
    pageName: string;
    children: IrNode[];
}
export interface ContainerNode extends IrBaseNode {
    kind: 'container';
    children: IrNode[];
}
export interface TextNode extends IrBaseNode {
    kind: 'text';
    text: string;
    segments: TextSegment[];
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    fontStyle: 'normal' | 'italic';
    lineHeight: number;
    letterSpacing: number;
    textAlign: 'left' | 'center' | 'right';
    color: IrColor;
}
export interface VectorNode extends IrBaseNode {
    kind: 'vector';
    pathData: string[];
}
export interface BitmapNode extends IrBaseNode {
    kind: 'bitmap';
    imageRef: string;
}
export interface SymbolNode extends IrBaseNode {
    kind: 'symbol';
    symbolId: string;
    children: IrNode[];
}
export type IrNode = ArtboardNode | ContainerNode | TextNode | VectorNode | BitmapNode | SymbolNode;
export {};
