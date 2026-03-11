import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { zipSync, strToU8 } from 'fflate';
import { PNG } from 'pngjs';

interface CreateTestSketchOptions {
  bitmapFrameSize?: number;
  bitmapSourceSize?: number;
  fontFamilyName?: string;
  textFontName?: string;
  withFontReference?: boolean;
  withEmptyVector?: boolean;
  withGradient?: boolean;
  withHiddenText?: boolean;
  withBitmap?: boolean;
  withVectorCluster?: boolean;
  withOffsetVector?: boolean;
  withRichText?: boolean;
  withUniformLinkLikeText?: boolean;
  withRoundedRectangle?: boolean;
  withPatternFillBitmap?: boolean;
  withSymbol?: boolean;
  withStrokeOptionsVector?: boolean;
  withTopLevelGroupCanvas?: boolean;
  withCurveDirectionVector?: boolean;
  withVectorInSymbol?: boolean;
  withFilledSymbolInstance?: boolean;
  withVector?: boolean;
}

export interface TestSketch {
  filePath: string;
  cleanup: () => Promise<void>;
}

const DEMO_PAGE_ID = 'demo-page-id';
const SYMBOLS_PAGE_ID = 'symbols-page-id';
const SYMBOL_ID = 'demo-symbol-id';
const DEMO_ARTBOARD_ID = 'demo-artboard-id';

function createDocumentJson(withSymbol: boolean, options: CreateTestSketchOptions) {
  const pages = [
    {
      _class: 'MSJSONFileReference',
      _ref_class: 'MSImmutablePage',
      _ref: `pages/${DEMO_PAGE_ID}.json`
    }
  ];

  if (withSymbol) {
    pages.push({
      _class: 'MSJSONFileReference',
      _ref_class: 'MSImmutablePage',
      _ref: `pages/${SYMBOLS_PAGE_ID}.json`
    });
  }

  return {
    _class: 'document',
    currentPageIndex: 0,
    pages,
    assets: {
      _class: 'assetCollection',
      images: [],
      colors: [],
      gradients: []
    },
    fontReferences: options.withFontReference
      ? [
          {
            _class: 'fontReference',
            do_objectID: randomUUID(),
            fontData: {
              _class: 'MSJSONFileReference',
              _ref_class: 'MSFontData',
              _ref: 'fonts/demo-font.ttf'
            },
            fontFamilyName: options.fontFamilyName ?? 'Roboto',
            fontFileName: 'demo-font.ttf',
            options: 1,
            postscriptNames: [options.textFontName ?? 'Roboto-Regular']
          }
        ]
      : []
  };
}

function createMetaJson(withSymbol: boolean) {
  return {
    version: 1,
    pagesAndArtboards: {
      [DEMO_PAGE_ID]: {
        name: 'app',
        artboards: {
          [DEMO_ARTBOARD_ID]: {
            name: 'Demo Artboard'
          }
        }
      },
      ...(withSymbol
        ? {
            [SYMBOLS_PAGE_ID]: {
              name: 'Symbols',
              artboards: {}
            }
          }
        : {})
    }
  };
}

interface CreateTextLayerOptions {
  color?: {
    alpha: number;
    blue: number;
    green: number;
    red: number;
  };
  name?: string;
  fontName?: string;
  text?: string;
  visible?: boolean;
  x?: number;
  y?: number;
}

function createTextLayer(options: CreateTextLayerOptions = {}): Record<string, unknown> {
  const text = options.text ?? 'Demo Title';
  const color = options.color ?? {
    red: 0.1,
    green: 0.1,
    blue: 0.1,
    alpha: 1
  };
  const fontName = options.fontName ?? 'Roboto-Regular';

  return {
    _class: 'text',
    do_objectID: randomUUID(),
    name: options.name ?? 'Demo Title',
    isVisible: options.visible ?? true,
    frame: {
      _class: 'rect',
      x: options.x ?? 24,
      y: options.y ?? 32,
      width: 160,
      height: 24
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 0,
          color: { _class: 'color', ...color }
        }
      ]
    },
    attributedString: {
      _class: 'attributedString',
      string: text,
      attributes: [
        {
          _class: 'stringAttribute',
          length: text.length,
          location: 0,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: fontName,
                size: 20
              }
            },
            MSAttributedStringColorAttribute: { _class: 'color', ...color },
            paragraphStyle: {
              _class: 'paragraphStyle',
              alignment: 0,
              maximumLineHeight: 24,
              minimumLineHeight: 24
            }
          }
        }
      ]
    }
  };
}

function createBackgroundLayer(): Record<string, unknown> {
  return {
    _class: 'rectangle',
    do_objectID: randomUUID(),
    name: 'Background',
    frame: {
      _class: 'rect',
      x: 0,
      y: 0,
      width: 375,
      height: 812
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 0,
          color: {
            _class: 'color',
            red: 1,
            green: 1,
            blue: 1,
            alpha: 1
          }
        }
      ]
    }
  };
}

function createRoundedRectangleLayer(): Record<string, unknown> {
  return {
    _class: 'rectangle',
    do_objectID: randomUUID(),
    name: 'Rounded Input',
    frame: {
      _class: 'rect',
      x: 24,
      y: 144,
      width: 160,
      height: 40
    },
    fixedRadius: 0,
    points: [
      { _class: 'curvePoint', point: '{0, 0}', curveFrom: '{0, 0}', curveTo: '{0, 0}', curveMode: 1, cornerRadius: 10 },
      { _class: 'curvePoint', point: '{1, 0}', curveFrom: '{1, 0}', curveTo: '{1, 0}', curveMode: 1, cornerRadius: 10 },
      { _class: 'curvePoint', point: '{1, 1}', curveFrom: '{1, 1}', curveTo: '{1, 1}', curveMode: 1, cornerRadius: 10 },
      { _class: 'curvePoint', point: '{0, 1}', curveFrom: '{0, 1}', curveTo: '{0, 1}', curveMode: 1, cornerRadius: 10 }
    ],
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 0,
          color: {
            _class: 'color',
            red: 0.95,
            green: 0.95,
            blue: 0.97,
            alpha: 1
          }
        }
      ]
    }
  };
}

function createRichTextLayer(): Record<string, unknown> {
  const text = '还没账号？去注册';
  const primaryColor = {
    _class: 'color',
    red: 0.129411771893501,
    green: 0.129411771893501,
    blue: 0.129411771893501,
    alpha: 1
  };
  const linkColor = {
    _class: 'color',
    red: 0.139573320746422,
    green: 0.396897196769714,
    blue: 1,
    alpha: 1
  };

  return {
    _class: 'text',
    do_objectID: randomUUID(),
    name: 'Rich Text CTA',
    frame: {
      _class: 'rect',
      x: 24,
      y: 208,
      width: 120,
      height: 20
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: []
    },
    attributedString: {
      _class: 'attributedString',
      string: text,
      attributes: [
        {
          _class: 'stringAttribute',
          length: 5,
          location: 0,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: primaryColor,
            paragraphStyle: {
              _class: 'paragraphStyle',
              alignment: 0,
              maximumLineHeight: 20,
              minimumLineHeight: 20
            }
          }
        },
        {
          _class: 'stringAttribute',
          length: 3,
          location: 5,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: linkColor,
            paragraphStyle: {
              _class: 'paragraphStyle',
              alignment: 0,
              maximumLineHeight: 20,
              minimumLineHeight: 20
            }
          }
        }
      ]
    }
  };
}

function createUniformLinkLikeTextLayer(): Record<string, unknown> {
  const grayColor = {
    _class: 'color',
    red: 0.5215686274509804,
    green: 0.5215686274509804,
    blue: 0.5215686274509804,
    alpha: 1
  };

  return {
    _class: 'text',
    do_objectID: randomUUID(),
    name: 'Uniform Link-like Text',
    frame: {
      _class: 'rect',
      x: 24,
      y: 236,
      width: 260,
      height: 20
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: []
    },
    attributedString: {
      _class: 'attributedString',
      string: '点击下一步操作即表示您同意我们的《用户协议》和《隐私政策》 Juggle Chat',
      attributes: [
        {
          _class: 'stringAttribute',
          length: 16,
          location: 0,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: grayColor
          }
        },
        {
          _class: 'stringAttribute',
          length: 6,
          location: 16,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: grayColor
          }
        },
        {
          _class: 'stringAttribute',
          length: 1,
          location: 22,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: grayColor
          }
        },
        {
          _class: 'stringAttribute',
          length: 6,
          location: 23,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: grayColor
          }
        },
        {
          _class: 'stringAttribute',
          length: 12,
          location: 29,
          attributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: {
                name: 'PingFangSC-Regular',
                size: 14
              }
            },
            MSAttributedStringColorAttribute: grayColor
          }
        }
      ]
    }
  };
}

function createGradientLayer(): Record<string, unknown> {
  return {
    _class: 'rectangle',
    do_objectID: randomUUID(),
    name: 'Gradient Banner',
    frame: {
      _class: 'rect',
      x: 24,
      y: 80,
      width: 120,
      height: 40
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 1,
          gradient: {
            _class: 'gradient',
            from: '{0, 0}',
            to: '{1, 0}',
            stops: [
              {
                _class: 'gradientStop',
                position: 0,
                color: { _class: 'color', red: 0.2, green: 0.4, blue: 0.9, alpha: 1 }
              },
              {
                _class: 'gradientStop',
                position: 1,
                color: { _class: 'color', red: 0.4, green: 0.7, blue: 1, alpha: 1 }
              }
            ]
          }
        }
      ]
    }
  };
}

function createVectorLayer(): Record<string, unknown> {
  return {
    _class: 'shapeGroup',
    do_objectID: randomUUID(),
    name: 'Demo Vector',
    frame: {
      _class: 'rect',
      x: 40,
      y: 80,
      width: 20,
      height: 20
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 0,
          color: {
            _class: 'color',
            red: 0.2,
            green: 0.4,
            blue: 0.8,
            alpha: 1
          }
        }
      ]
    },
    layers: [
      {
        _class: 'shapePath',
        do_objectID: randomUUID(),
        name: 'Vector Path',
        frame: {
          _class: 'rect',
          x: 0,
          y: 0,
          width: 20,
          height: 20
        },
        isClosed: true,
        points: [
          {
            _class: 'curvePoint',
            point: '{0, 0}',
            curveFrom: '{0, 0}',
            curveTo: '{0.3, 0}',
            cornerRadius: 0,
            curveMode: 4
          },
          {
            _class: 'curvePoint',
            point: '{1, 0}',
            curveFrom: '{0.7, 0}',
            curveTo: '{1, 0}',
            cornerRadius: 0,
            curveMode: 4
          },
          {
            _class: 'curvePoint',
            point: '{0.5, 1}',
            curveFrom: '{0.7, 1}',
            curveTo: '{0.3, 1}',
            cornerRadius: 0,
            curveMode: 4
          }
        ]
      }
    ]
  };
}

function createOffsetVectorLayer(): Record<string, unknown> {
  return {
    _class: 'shapeGroup',
    do_objectID: randomUUID(),
    name: 'Offset Vector',
    frame: {
      _class: 'rect',
      x: 20,
      y: 220,
      width: 30,
      height: 30
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 0,
          color: {
            _class: 'color',
            red: 0.2,
            green: 0.4,
            blue: 0.8,
            alpha: 1
          }
        }
      ]
    },
    layers: [
      {
        _class: 'shapePath',
        do_objectID: randomUUID(),
        name: 'Offset Path',
        frame: {
          _class: 'rect',
          x: 5,
          y: 7,
          width: 10,
          height: 10
        },
        isClosed: true,
        points: [
          {
            _class: 'curvePoint',
            point: '{0, 0}',
            curveFrom: '{0, 0}',
            curveTo: '{0, 0}',
            cornerRadius: 0,
            curveMode: 1
          },
          {
            _class: 'curvePoint',
            point: '{1, 0}',
            curveFrom: '{1, 0}',
            curveTo: '{1, 0}',
            cornerRadius: 0,
            curveMode: 1
          },
          {
            _class: 'curvePoint',
            point: '{1, 1}',
            curveFrom: '{1, 1}',
            curveTo: '{1, 1}',
            cornerRadius: 0,
            curveMode: 1
          }
        ]
      }
    ]
  };
}

function createStrokeOptionsVectorLayer(): Record<string, unknown> {
  return {
    _class: 'shapePath',
    do_objectID: randomUUID(),
    name: 'Stroke Options Vector',
    frame: {
      _class: 'rect',
      x: 120,
      y: 120,
      width: 20,
      height: 20
    },
    style: {
      _class: 'style',
      miterLimit: 1,
      windingRule: 1,
      borderOptions: {
        _class: 'borderOptions',
        isEnabled: true,
        lineCapStyle: 2,
        lineJoinStyle: 0,
        dashPattern: [2, 1]
      },
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [],
      borders: [
        {
          _class: 'border',
          isEnabled: true,
          thickness: 1.5,
          position: 0,
          color: {
            _class: 'color',
            red: 0.2,
            green: 0.2,
            blue: 0.2,
            alpha: 1
          }
        }
      ]
    },
    isClosed: false,
    points: [
      {
        _class: 'curvePoint',
        point: '{0, 0}',
        curveFrom: '{0, 0}',
        curveTo: '{0, 0}',
        cornerRadius: 0,
        curveMode: 1
      },
      {
        _class: 'curvePoint',
        point: '{1, 0}',
        curveFrom: '{1, 0}',
        curveTo: '{1, 0}',
        cornerRadius: 0,
        curveMode: 1
      }
    ]
  };
}

function createCurveDirectionVectorLayer(): Record<string, unknown> {
  return {
    _class: 'shapePath',
    do_objectID: randomUUID(),
    name: 'Curve Direction Vector',
    frame: {
      _class: 'rect',
      x: 160,
      y: 160,
      width: 20,
      height: 20
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [],
      borders: [
        {
          _class: 'border',
          isEnabled: true,
          thickness: 2,
          color: {
            _class: 'color',
            red: 0.2,
            green: 0.2,
            blue: 0.2,
            alpha: 1
          }
        }
      ]
    },
    isClosed: false,
    points: [
      {
        _class: 'curvePoint',
        point: '{0, 0.5}',
        curveFrom: '{0, 0.7761425}',
        curveTo: '{0, 0.5}',
        hasCurveFrom: true,
        hasCurveTo: false,
        cornerRadius: 0,
        curveMode: 4
      },
      {
        _class: 'curvePoint',
        point: '{0.5, 1}',
        curveFrom: '{0.7761425, 1}',
        curveTo: '{0.2238575, 1}',
        hasCurveFrom: true,
        hasCurveTo: true,
        cornerRadius: 0,
        curveMode: 4
      },
      {
        _class: 'curvePoint',
        point: '{1, 0.5}',
        curveFrom: '{1, 0.2238575}',
        curveTo: '{1, 0.7761425}',
        hasCurveFrom: true,
        hasCurveTo: true,
        cornerRadius: 0,
        curveMode: 4
      },
      {
        _class: 'curvePoint',
        point: '{0.5, 0}',
        curveFrom: '{0.5, 0}',
        curveTo: '{0.7761425, 0}',
        hasCurveFrom: false,
        hasCurveTo: true,
        cornerRadius: 0,
        curveMode: 4
      }
    ]
  };
}

function createVectorClusterGroup(): Record<string, unknown> {
  return {
    _class: 'group',
    do_objectID: randomUUID(),
    name: 'Icon Cluster',
    frame: {
      _class: 'rect',
      x: 210,
      y: 80,
      width: 18,
      height: 18
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: []
    },
    layers: [
      {
        _class: 'shapePath',
        do_objectID: randomUUID(),
        name: 'Cluster A',
        frame: {
          _class: 'rect',
          x: 2,
          y: 2,
          width: 6,
          height: 6
        },
        style: {
          _class: 'style',
          contextSettings: {
            _class: 'graphicsContextSettings',
            opacity: 1,
            blendMode: 0
          },
          fills: [
            {
              _class: 'fill',
              isEnabled: true,
              fillType: 0,
              color: {
                _class: 'color',
                red: 0.2,
                green: 0.2,
                blue: 0.2,
                alpha: 1
              }
            }
          ],
          borders: []
        },
        isClosed: true,
        points: [
          {
            _class: 'curvePoint',
            point: '{0, 0}',
            curveFrom: '{0, 0}',
            curveTo: '{0, 0}',
            cornerRadius: 0,
            curveMode: 1
          },
          {
            _class: 'curvePoint',
            point: '{1, 0}',
            curveFrom: '{1, 0}',
            curveTo: '{1, 0}',
            cornerRadius: 0,
            curveMode: 1
          },
          {
            _class: 'curvePoint',
            point: '{1, 1}',
            curveFrom: '{1, 1}',
            curveTo: '{1, 1}',
            cornerRadius: 0,
            curveMode: 1
          }
        ]
      },
      {
        _class: 'shapePath',
        do_objectID: randomUUID(),
        name: 'Cluster B',
        frame: {
          _class: 'rect',
          x: 10,
          y: 10,
          width: 6,
          height: 6
        },
        style: {
          _class: 'style',
          contextSettings: {
            _class: 'graphicsContextSettings',
            opacity: 1,
            blendMode: 0
          },
          fills: [
            {
              _class: 'fill',
              isEnabled: true,
              fillType: 0,
              color: {
                _class: 'color',
                red: 0.2,
                green: 0.2,
                blue: 0.2,
                alpha: 1
              }
            }
          ],
          borders: []
        },
        isClosed: true,
        points: [
          {
            _class: 'curvePoint',
            point: '{0, 0}',
            curveFrom: '{0, 0}',
            curveTo: '{0, 0}',
            cornerRadius: 0,
            curveMode: 1
          },
          {
            _class: 'curvePoint',
            point: '{1, 0}',
            curveFrom: '{1, 0}',
            curveTo: '{1, 0}',
            cornerRadius: 0,
            curveMode: 1
          },
          {
            _class: 'curvePoint',
            point: '{1, 1}',
            curveFrom: '{1, 1}',
            curveTo: '{1, 1}',
            cornerRadius: 0,
            curveMode: 1
          }
        ]
      }
    ]
  };
}

function createBitmapLayer(size: number): Record<string, unknown> {
  return {
    _class: 'bitmap',
    do_objectID: randomUUID(),
    name: 'Demo Bitmap',
    frame: {
      _class: 'rect',
      x: 80,
      y: 120,
      width: size,
      height: size
    },
    image: {
      _class: 'MSJSONFileReference',
      _ref_class: 'MSImageData',
      _ref: 'images/demo-image.png'
    }
  };
}

function createPatternFillRectangleLayer(size: number): Record<string, unknown> {
  return {
    _class: 'rectangle',
    do_objectID: randomUUID(),
    name: 'Pattern Fill Image',
    frame: {
      _class: 'rect',
      x: 120,
      y: 180,
      width: size,
      height: size
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [
        {
          _class: 'fill',
          isEnabled: true,
          fillType: 4,
          image: {
            _class: 'MSJSONFileReference',
            _ref_class: 'MSImageData',
            _ref: 'images/pattern-image.png'
          }
        }
      ],
      borders: []
    }
  };
}

function createEmptyVectorLayer(): Record<string, unknown> {
  return {
    _class: 'shapeGroup',
    do_objectID: randomUUID(),
    name: 'Empty Vector',
    frame: {
      _class: 'rect',
      x: 12,
      y: 140,
      width: 20,
      height: 20
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: []
    },
    layers: []
  };
}

function createSymbolVectorLayer(): Record<string, unknown> {
  return {
    _class: 'shapePath',
    do_objectID: randomUUID(),
    name: 'Symbol Vector',
    frame: {
      _class: 'rect',
      x: 0,
      y: 0,
      width: 20,
      height: 20
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: [],
      borders: [
        {
          _class: 'border',
          isEnabled: true,
          thickness: 1,
          color: {
            _class: 'color',
            red: 0.2,
            green: 0.2,
            blue: 0.2,
            alpha: 1
          }
        }
      ]
    },
    isClosed: false,
    points: [
      {
        _class: 'curvePoint',
        point: '{0, 0}',
        curveFrom: '{0, 0}',
        curveTo: '{0, 0}',
        cornerRadius: 0,
        curveMode: 1
      },
      {
        _class: 'curvePoint',
        point: '{1, 1}',
        curveFrom: '{1, 1}',
        curveTo: '{1, 1}',
        cornerRadius: 0,
        curveMode: 1
      }
    ]
  };
}

function createSymbolMasterPage(options: CreateTestSketchOptions) {
  const layers: Record<string, unknown>[] = [createTextLayer()];
  if (options.withVectorInSymbol) {
    layers.push(createSymbolVectorLayer());
  }

  return {
    _class: 'page',
    do_objectID: SYMBOLS_PAGE_ID,
    name: 'Symbols',
    layers: [
      {
        _class: 'symbolMaster',
        do_objectID: 'demo-symbol-master',
        symbolID: SYMBOL_ID,
        name: 'Demo Symbol',
        frame: {
          _class: 'rect',
          x: 0,
          y: 0,
          width: 80,
          height: 24
        },
        layers
      }
    ]
  };
}

function createTopLevelGroupCanvas(): Record<string, unknown> {
  return {
    _class: 'group',
    do_objectID: 'demo-group-canvas-id',
    name: 'Demo Group Canvas',
    frame: {
      _class: 'rect',
      x: 420,
      y: 0,
      width: 240,
      height: 160
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: []
    },
    layers: [
      createRoundedRectangleLayer(),
      createTextLayer({ name: 'Group Canvas Title', text: 'Group Canvas Title', x: 24, y: 32 })
    ]
  };
}

function createArtboardPage(options: CreateTestSketchOptions) {
  const layers: Record<string, unknown>[] = [
    createBackgroundLayer(),
    createTextLayer({ fontName: options.textFontName })
  ];

  if (options.withHiddenText) {
    layers.push(
      createTextLayer({
        name: 'Hidden Title',
        text: 'Hidden Title',
        visible: false,
        x: 24,
        y: 64
      })
    );
  }

  if (options.withVector) {
    layers.push(createVectorLayer());
  }

  if (options.withOffsetVector) {
    layers.push(createOffsetVectorLayer());
  }

  if (options.withStrokeOptionsVector) {
    layers.push(createStrokeOptionsVectorLayer());
  }

  if (options.withCurveDirectionVector) {
    layers.push(createCurveDirectionVectorLayer());
  }

  if (options.withVectorCluster) {
    layers.push(createVectorClusterGroup());
  }

  if (options.withGradient) {
    layers.push(createGradientLayer());
  }

  if (options.withRoundedRectangle) {
    layers.push(createRoundedRectangleLayer());
  }

  if (options.withRichText) {
    layers.push(createRichTextLayer());
  }

  if (options.withUniformLinkLikeText) {
    layers.push(createUniformLinkLikeTextLayer());
  }

  if (options.withBitmap) {
    layers.push(createBitmapLayer(options.bitmapFrameSize ?? 16));
  }

  if (options.withPatternFillBitmap) {
    layers.push(createPatternFillRectangleLayer(options.bitmapFrameSize ?? 16));
  }

  if (options.withEmptyVector) {
    layers.push(createEmptyVectorLayer());
  }

  if (options.withSymbol) {
    layers.push({
      _class: 'symbolInstance',
      do_objectID: randomUUID(),
      name: 'Demo Symbol Instance',
      symbolID: SYMBOL_ID,
      frame: {
        _class: 'rect',
        x: 24,
        y: 80,
        width: options.withVectorInSymbol ? 40 : 80,
        height: options.withVectorInSymbol ? 12 : 24
      },
      scale: 1,
      style: {
        _class: 'style',
        contextSettings: {
          _class: 'graphicsContextSettings',
          opacity: 1,
          blendMode: 0
        },
        fills: options.withFilledSymbolInstance
          ? [
              {
                _class: 'fill',
                isEnabled: true,
                fillType: 0,
                color: {
                  _class: 'color',
                  red: 1,
                  green: 1,
                  blue: 1,
                  alpha: 1
                }
              }
            ]
          : []
      },
      overrideValues: []
    });
  }

  const artboardLayer = {
    _class: 'artboard',
    do_objectID: DEMO_ARTBOARD_ID,
    name: 'Demo Artboard',
    frame: {
      _class: 'rect',
      x: 0,
      y: 0,
      width: 375,
      height: 812
    },
    style: {
      _class: 'style',
      contextSettings: {
        _class: 'graphicsContextSettings',
        opacity: 1,
        blendMode: 0
      },
      fills: []
    },
    layers
  };

  const pageLayers: Record<string, unknown>[] = [artboardLayer];
  if (options.withTopLevelGroupCanvas) {
    pageLayers.push(createTopLevelGroupCanvas());
  }

  return {
    _class: 'page',
    do_objectID: DEMO_PAGE_ID,
    name: 'app',
    layers: pageLayers
  };
}

function createSolidPng(size: number): Buffer {
  const png = new PNG({ width: size, height: size });

  for (let index = 0; index < png.data.length; index += 4) {
    png.data[index] = 36;
    png.data[index + 1] = 101;
    png.data[index + 2] = 255;
    png.data[index + 3] = 255;
  }

  return PNG.sync.write(png);
}

export async function createTestSketch(
  options: CreateTestSketchOptions = {}
): Promise<TestSketch> {
  const rootDir = await mkdtemp(join(tmpdir(), 'sketch2html-'));
  const filePath = join(rootDir, 'fixture.sketch');
  const withSymbol = options.withSymbol ?? false;

  const archive = zipSync({
    'document.json': strToU8(JSON.stringify(createDocumentJson(withSymbol, options))),
    'meta.json': strToU8(JSON.stringify(createMetaJson(withSymbol))),
    'user.json': strToU8(JSON.stringify({ document: { pageListHeight: 100 } })),
    [`pages/${DEMO_PAGE_ID}.json`]: strToU8(
      JSON.stringify(createArtboardPage(options))
    ),
    ...(withSymbol
      ? {
          [`pages/${SYMBOLS_PAGE_ID}.json`]: strToU8(JSON.stringify(createSymbolMasterPage(options)))
        }
      : {}),
    ...(options.withBitmap
      ? {
          'images/demo-image.png': createSolidPng(options.bitmapSourceSize ?? 1)
        }
      : {}),
    ...(options.withPatternFillBitmap
      ? {
          'images/pattern-image.png': createSolidPng(options.bitmapSourceSize ?? 1)
        }
      : {}),
    ...(options.withFontReference
      ? {
          'fonts/demo-font.ttf': strToU8('demo-font')
        }
      : {})
  });

  await writeFile(filePath, Buffer.from(archive));

  return {
    filePath,
    cleanup: async () => rm(rootDir, { recursive: true, force: true })
  };
}
