import { Injectable, Logger } from '@nestjs/common';
import { ApiError } from '../../common/api-error.js';
import { AiTimeoutError, MessageGenerator, type GenerationInput } from '../domain/message-generator.js';
import { AiUsageRepository } from '../infrastructure/ai-usage.repository.js';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly usage: AiUsageRepository,
    private readonly generator: MessageGenerator,
  ) {}

  /** Reserve, generate, then count it only on success (TPRD §7.3). Never writes a Message. */
  async generate(userId: string, input: GenerationInput) {
    const reservation = await this.usage.reserve(userId, input.tone);
    if (reservation === undefined) {
      throw new ApiError(429, 'AI_LIMIT_REACHED', 'Daily AI limit reached – it resets at midnight. You can still write your message yourself');
    }
    const started = Date.now();
    try {
      const text = await this.generator.generate(input);
      await this.usage.finish(reservation, 'used');
      this.log(userId, input, started, 'used');
      return { text, remainingToday: await this.usage.remaining(userId) };
    } catch (e) {
      await this.usage.finish(reservation, 'released');
      const timeout = e instanceof AiTimeoutError;
      this.log(userId, input, started, timeout ? 'timeout' : 'error');
      throw new ApiError(timeout ? 504 : 502, 'AI_UNAVAILABLE', 'AI is unavailable right now');
    }
  }

  // Only user id, tone, latency and status (spec: Only assistant inputs reach OpenAI).
  private log(userId: string, input: GenerationInput, started: number, status: string) {
    this.logger.log(`ai user=${userId} tone=${input.tone} ms=${Date.now() - started} status=${status}`);
  }
}
