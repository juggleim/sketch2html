import { runCli } from './index.js';
async function main() {
    const result = await runCli(process.argv.slice(2));
    if (result.stdout) {
        process.stdout.write(result.stdout);
    }
    if (result.stderr) {
        process.stderr.write(`${result.stderr}\n`);
    }
    process.exitCode = result.exitCode;
}
main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : 'Unexpected CLI error'}\n`);
    process.exitCode = 1;
});
//# sourceMappingURL=cli.js.map