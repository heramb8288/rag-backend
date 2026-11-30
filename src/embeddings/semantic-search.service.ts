
import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import { BedrockEmbeddingService } from './bedrock/bedrock-embedding.service.js';

export interface SemanticSearchResult {
  chunkId: string;
  documentId: string;
  filename: string;
  chunkIndex: number;
  content: string;
  similarity: number;
}

@Injectable()
export class SemanticSearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bedrockEmbedding: BedrockEmbeddingService,
  ) {}

  async search(
    query: string,
    limit = 5,
  ): Promise<SemanticSearchResult[]> {
    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      throw new BadRequestException('Search query cannot be empty');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new BadRequestException(
        'Search limit must be between 1 and 20',
      );
    }

    const embedding =
      await this.bedrockEmbedding.generateEmbedding(normalizedQuery);

    return this.prisma.$queryRaw<SemanticSearchResult[]>`
      SELECT
        dc.id AS "chunkId",
        dc.document_id AS "documentId",
        d.filename AS "filename",
        dc.chunk_index AS "chunkIndex",
        dc.content AS "content",
        1 - (dc.embedding <=> ${JSON.stringify(embedding)}::vector) AS "similarity"
      FROM document_chunks dc
      INNER JOIN documents d
        ON d.id = dc.document_id
      WHERE dc.embedding IS NOT NULL
        AND d.status = 'READY'
      ORDER BY dc.embedding <=> ${JSON.stringify(embedding)}::vector ASC
      LIMIT ${limit}
    `;
  }
}
