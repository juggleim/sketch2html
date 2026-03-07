export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  writtenFiles?: string[];
}

const HELP_TEXT = `Usage: sketch2html <command> [options]

Commands:
  inspect <input.sketch>   Analyze a Sketch file
  build <input.sketch>     Export HTML, CSS and assets
`;

export async function runCli(argv: string[]): Promise<CliResult> {
  if (argv.length === 0) {
    return {
      exitCode: 1,
      stdout: HELP_TEXT,
      stderr: ''
    };
  }

  if (argv[0] === 'inspect') {
    const { runInspectCommand } = await import('./commands/inspect.js');
    return runInspectCommand(argv.slice(1));
  }

  if (argv[0] === 'build') {
    const { runBuildCommand } = await import('./commands/build.js');
    return runBuildCommand(argv.slice(1));
  }

  return {
    exitCode: 1,
    stdout: HELP_TEXT,
    stderr: `Unknown command: ${argv[0]}`
  };
}
