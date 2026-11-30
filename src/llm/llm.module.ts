import { Module } from '@nestjs/common';

import { BedrockLlmService } from './bedrock/bedrock-llm.service.js';

@Module({
  providers: [BedrockLlmService],
  exports: [BedrockLlmService],
})
export class LlmModule {}