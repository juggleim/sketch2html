import { chmod, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

function run(command, args, cwd) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      shell: false
    });

    child.on('exit', (code) => {
      if (code === 0) {
        resolvePromise();
        return;
      }
      rejectPromise(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
    });

    child.on('error', rejectPromise);
  });
}

async function main() {
  const outputArg = process.argv[2];
  const outputDir = resolve(process.cwd(), outputArg ?? 'release/portable');

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await cp(resolve(process.cwd(), 'dist'), resolve(outputDir, 'dist'), { recursive: true });
  await cp(resolve(process.cwd(), 'package.json'), resolve(outputDir, 'package.json'));
  await cp(resolve(process.cwd(), 'package-lock.json'), resolve(outputDir, 'package-lock.json'));
  await cp(resolve(process.cwd(), 'README.md'), resolve(outputDir, 'README.md'));

  await run('npm', ['ci', '--omit=dev'], outputDir);

  const launcherPath = resolve(outputDir, 'sketch2html');
  await writeFile(
    launcherPath,
    '#!/usr/bin/env bash\nset -euo pipefail\nSCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"\nnode "$SCRIPT_DIR/dist/cli.js" "$@"\n',
    'utf8'
  );
  await chmod(launcherPath, 0o755);

  process.stdout.write(`Portable CLI ready: ${outputDir}\n`);
  process.stdout.write(`Run: ${outputDir}/sketch2html build <input.sketch> --out-dir <dir>\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'build-portable failed'}\n`);
  process.exitCode = 1;
});
