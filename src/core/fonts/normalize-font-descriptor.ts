export interface NormalizedFontDescriptor {
  family: string;
  style: 'normal' | 'italic';
  weight: number;
}

function normalizeFontFamilyName(value: string): string {
  const aliases: Record<string, string> = {
    PingFangSC: 'PingFang SC',
    PingFangTC: 'PingFang TC',
    PingFangHK: 'PingFang HK',
    RobotoMono: 'Roboto Mono',
    SFPro: 'SF Pro',
    SFProText: 'SF Pro Text',
    SFProDisplay: 'SF Pro Display',
    SFUIText: 'SF UI Text',
    SFUIDisplay: 'SF UI Display'
  };

  if (aliases[value]) {
    return aliases[value];
  }

  return value.replace(/_/g, ' ').trim();
}

export function normalizeFontDescriptor(
  fontName: string | undefined,
  fallbackFamily?: string
): NormalizedFontDescriptor {
  const resolvedName = fontName ?? fallbackFamily;

  if (!resolvedName) {
    return {
      family: 'sans-serif',
      weight: 400,
      style: 'normal'
    };
  }

  const [rawFamily, ...rawVariantParts] = resolvedName.split('-');
  const variant = rawVariantParts.join('-').toLowerCase();
  const style: NormalizedFontDescriptor['style'] =
    variant.includes('italic') || variant.includes('oblique') ? 'italic' : 'normal';

  let weight = 400;

  if (variant.includes('thin')) {
    weight = 100;
  } else if (variant.includes('extralight') || variant.includes('ultralight')) {
    weight = 200;
  } else if (variant.includes('light')) {
    weight = 300;
  } else if (variant.includes('medium')) {
    weight = 500;
  } else if (variant.includes('semibold') || variant.includes('demibold')) {
    weight = 600;
  } else if (variant.includes('extrabold') || variant.includes('heavy')) {
    weight = 800;
  } else if (variant.includes('black')) {
    weight = 900;
  } else if (variant.includes('bold')) {
    weight = 700;
  }

  return {
    family: normalizeFontFamilyName(fallbackFamily ?? rawFamily ?? resolvedName),
    weight,
    style
  };
}
