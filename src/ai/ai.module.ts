import { Module } from '@nestjs/common';
import { AiService } from './application/ai.service.js';
import { MessageGenerator } from './domain/message-generator.js';
import { AiUsageRepository } from './infrastructure/ai-usage.repository.js';
import { OpenAiGenerator } from './infrastructure/openai-generator.js';
import { AiController } from './presentation/ai.controller.js';

@Module({
  controllers: [AiController],
  providers: [AiService, AiUsageRepository, { provide: MessageGenerator, useFactory: () => new OpenAiGenerator() }],
})
export class AiModule {}
