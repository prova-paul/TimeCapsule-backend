import { requireEnv } from '../../common/config.js';
import { AiTimeoutError, MessageGenerator, type GenerationInput } from '../domain/message-generator.js';

const TIMEOUT_MS = 20_000;
const SYSTEM_PROMPT =
  'You write a short, warm, personal message for a time capsule. Use the tone given. ' +
  'Reply with the message text only: plain text, no title, no markdown, no greeting placeholders.';

export class OpenAiGenerator extends MessageGenerator {
  private readonly key = requireEnv('OPENAI_API_KEY');
  private readonly model = requireEnv('OPENAI_MODEL'); // O-2: chosen before release

  async generate({ description, tone, recipient, occasion }: GenerationInput) {
    const user = [`Tone: ${tone}`, `What to say: ${description}`, recipient && `For: ${recipient}`, occasion && `Occasion: ${occasion}`].filter(Boolean).join('\n');
    let res: Response;
    try {
      res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.model, messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: user }] }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      if ((e as Error).name === 'TimeoutError') throw new AiTimeoutError();
      throw e;
    }
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const text = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI returned no text');
    return text;
  }
}
