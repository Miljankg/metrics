import { describe, expect, it } from 'vitest';
import { parseCommand } from './cli.ts';

describe('parseCommand', () => {
  it('recognises known commands', () => {
    expect(parseCommand(['collect'])).toBe('collect');
    expect(parseCommand(['process', '--since', 'x'])).toBe('process');
  });

  it('rejects unknown or missing commands', () => {
    expect(parseCommand(['deploy'])).toBeNull();
    expect(parseCommand([])).toBeNull();
  });
});
