import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiOkResponse, ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { AiService } from '../application/ai.service.js';
import { TONES, type Tone } from '../domain/message-generator.js';

export class GenerateDto {
  @IsString() @MinLength(1) @MaxLength(1000) description!: string;
  @IsIn(TONES) tone!: Tone;
  @IsOptional() @IsString() @MaxLength(100) recipient?: string;
  @IsOptional() @IsString() @MaxLength(100) occasion?: string;
}

export class GenerateResponse {
  @ApiProperty() text!: string;
  @ApiProperty() remainingToday!: number;
}

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('generate')
  @HttpCode(200)
  @ApiOkResponse({ type: GenerateResponse })
  generate(@Req() req: AuthedRequest, @Body() { description, tone, recipient, occasion }: GenerateDto): Promise<GenerateResponse> {
    return this.ai.generate(req.userId, { description, tone, ...(recipient && { recipient }), ...(occasion && { occasion }) });
  }
}
