export interface NormalizedFontDescriptor {
    family: string;
    style: 'normal' | 'italic';
    weight: number;
}
export declare function normalizeFontDescriptor(fontName: string | undefined, fallbackFamily?: string): NormalizedFontDescriptor;
