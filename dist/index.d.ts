export interface CliResult {
    exitCode: number;
    stdout: string;
    stderr: string;
    writtenFiles?: string[];
}
export declare function runCli(argv: string[]): Promise<CliResult>;
