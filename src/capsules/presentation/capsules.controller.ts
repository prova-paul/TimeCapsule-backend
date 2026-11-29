import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import type { AuthedRequest } from '../../common/auth.guard.js';
import { CapsulesService } from '../application/capsules.service.js';
import { CATEGORIES, type Category } from '../domain/capsule.js';

/** The only fields a client may send; anything else (owner, status, unlock time) is refused. */
export class DraftDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(80) title?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsIn(CATEGORIES) category?: Category | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() @MaxLength(30) customLabel?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsDateString({ strict: true }) openingDate?: string | null;
  @IsOptional() @IsString() @MaxLength(10_000) message?: string;
}

export class CapsuleResponse {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['draft', 'sealed'] }) status!: string;
  @ApiPropertyOptional({ nullable: true }) title!: string | null;
  @ApiPropertyOptional({ enum: CATEGORIES, nullable: true }) category!: string | null;
  @ApiPropertyOptional({ nullable: true }) customLabel!: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date' }) openingDate!: string | null;
  @ApiPropertyOptional({ nullable: true }) message!: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

const split = ({ message, ...fields }: DraftDto) => [fields, message] as const;

@Controller('capsules')
export class CapsulesController {
  constructor(private readonly capsules: CapsulesService) {}

  @Post()
  @ApiCreatedResponse({ type: CapsuleResponse })
  create(@Req() req: AuthedRequest, @Body() body: DraftDto): Promise<CapsuleResponse> {
    return this.capsules.create(req.userId, ...split(body));
  }

  @Get(':id')
  @ApiOkResponse({ type: CapsuleResponse })
  get(@Req() req: AuthedRequest, @Param('id') id: string): Promise<CapsuleResponse> {
    return this.capsules.get(id, req.userId);
  }

  @Patch(':id')
  @ApiOkResponse({ type: CapsuleResponse })
  update(@Req() req: AuthedRequest, @Param('id') id: string, @Body() body: DraftDto): Promise<CapsuleResponse> {
    return this.capsules.update(id, req.userId, ...split(body));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  async delete(@Req() req: AuthedRequest, @Param('id') id: string) {
    await this.capsules.deleteDraft(id, req.userId);
  }
}
