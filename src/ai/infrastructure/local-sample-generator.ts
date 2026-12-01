import { MessageGenerator, type GenerationInput } from '../domain/message-generator.js';

/** ADR-0013: used when OPENAI_API_KEY is empty, so the assistant works offline. The text says it is a sample. */
export class LocalSampleGenerator extends MessageGenerator {
  async generate({ description, tone, recipient }: GenerationInput) {
    return `[Local sample, not written by AI] ${/^[aeiou]/i.test(tone) ? 'An' : 'A'} ${tone} note${recipient ? ` for ${recipient}` : ''}: ${description}`;
  }
}
