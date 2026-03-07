import { analyzeSketch } from '../core/inspect/analyze-sketch.js';
import type { CliResult } from '../index.js';

function formatInspectOutput(inputPath: string, report: Awaited<ReturnType<typeof analyzeSketch>>): string {
  const lines = [
    `Sketch: ${inputPath}`,
    `Pages: ${report.pages.length}`,
    `Artboards: ${report.artboards.length}`,
    '',
    'Page List:'
  ];

  for (const page of report.pages) {
    lines.push(`- ${page.name} (${page.artboardCount} artboards)`);
  }

  lines.push('', 'Artboards:');

  for (const artboard of report.artboards) {
    lines.push(
      `- ${artboard.pageName} / ${artboard.name} (${artboard.width}x${artboard.height})`
    );
  }

  lines.push('', 'Layer Counts:');

  for (const [layerType, count] of Object.entries(report.layerCounts).sort()) {
    lines.push(`- ${layerType}: ${count}`);
  }

  lines.push('', 'Risk Counts:');
  lines.push(`- blur: ${report.riskCounts.blur}`);
  lines.push(`- clippingMasks: ${report.riskCounts.clippingMasks}`);
  lines.push(`- gradients: ${report.riskCounts.gradients}`);
  lines.push(`- shadows: ${report.riskCounts.shadows}`);
  lines.push(`- blendModes: ${report.riskCounts.blendModes}`);
  lines.push(`- symbolInstances: ${report.riskCounts.symbolInstances}`);

  return `${lines.join('\n')}\n`;
}

export async function runInspectCommand(args: string[]): Promise<CliResult> {
  const inputPath = args[0];

  if (!inputPath) {
    return {
      exitCode: 1,
      stdout: '',
      stderr: 'Usage: sketch2html inspect <input.sketch>'
    };
  }

  const report = await analyzeSketch(inputPath);

  return {
    exitCode: 0,
    stdout: formatInspectOutput(inputPath, report),
    stderr: ''
  };
}
