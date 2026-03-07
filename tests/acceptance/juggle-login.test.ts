import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { runCli } from '../../src/index.ts';

const fixture = '/Users/panyantong/juggle/doc/Juggle-Login.sketch';

describe('Juggle Login acceptance', () => {
  it('inspects the provided sketch sample when the file exists', async () => {
    if (!existsSync(fixture)) {
      return;
    }

    const result = await runCli(['inspect', fixture]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('app');
    expect(result.stdout).toContain('登录-账密登录');
  });
});
