export const TONES = ['emotional', 'motivational', 'friendly', 'inspirational'] as const;
export type Tone = (typeof TONES)[number];

/** The only things ever sent to the model; never stored Capsule content. */
export interface GenerationInput {
  description: string;
  tone: Tone;
  recipient?: string;
  occasion?: string;
}

export class AiTimeoutError extends Error {
  override name = 'AiTimeoutError';
}

/** Port for the AI provider (OpenAI); faked in tests. */
export abstract class MessageGenerator {
  abstract generate(input: GenerationInput): Promise<string>;
}

export const DAILY_AI_ALLOWANCE = 20;
