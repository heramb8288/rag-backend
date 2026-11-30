
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { PrismaModule } from '../database/prisma.module.js';
import { BedrockEmbeddingService } from './bedrock/bedrock-embedding.service.js';
import { EmbeddingsService } from './embeddings.service.js';
import { SemanticSearchService } from './semantic-search.service.js';
import { SemanticSearchController } from './semantic-search.controller.js';

@Module({
  imports: [DatabaseModule, PrismaModule],
  controllers: [SemanticSearchController],
  providers: [
    BedrockEmbeddingService,
    EmbeddingsService,
    SemanticSearchService,
  ],
  exports: [EmbeddingsService, SemanticSearchService],
})
export class EmbeddingsModule {}
