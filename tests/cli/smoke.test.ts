import { describe, expect, it } from 'vitest';

import { runCli } from '../../src/index.ts';

describe('CLI smoke', () => {
  it('shows available commands when called without args', async () => {
    const result = await runCli([]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain('inspect');
    expect(result.stdout).toContain('build');
  });
});
