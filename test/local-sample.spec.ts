import { describe, expect, it } from 'vitest';
import { LocalSampleGenerator } from '../src/ai/infrastructure/local-sample-generator.js';

describe('Local sample text', () => {
  it('uses "An" before a vowel tone and "A" otherwise', async () => {
    const g = new LocalSampleGenerator();
    expect(await g.generate({ description: 'hi', tone: 'emotional' } as never)).toContain('An emotional note');
    expect(await g.generate({ description: 'hi', tone: 'friendly' } as never)).toContain('A friendly note');
  });
});
