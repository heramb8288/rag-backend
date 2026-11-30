import { Body, Controller, Post } from '@nestjs/common';
import { RagService } from './rag.service.js';
import { AskQuestionDto } from './dto/ask-question.dto.js';

@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('ask')
  async askQuestion(@Body() dto: AskQuestionDto) {
    const result = await this.ragService.askQuestion(dto.question);

    return {
      success: true,
      question: dto.question,
      ...result,
    };
  }
}