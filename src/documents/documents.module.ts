
import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller.js';
import { DocumentsService } from './documents.service.js';
import { DocumentTextExtractorService } from './document-text-extractor.service.js';
import { TextChunkingService } from './text-chunking.service.js';
import { EmbeddingsModule } from '../embeddings/embeddings.module.js';

@Module({
  imports: [EmbeddingsModule],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    DocumentTextExtractorService,
    TextChunkingService,
  ],
})
export class DocumentsModule {}
