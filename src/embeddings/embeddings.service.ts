import {
  Injectable,
  Inject,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Pool } from 'pg';
import { PrismaService } from '../database/prisma.service.js';
import { PG_POOL } from '../database/database.module.js';
import { BedrockEmbeddingService } from './bedrock/bedrock-embedding.service.js';

@Injectable()
export class EmbeddingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bedrockEmbedding: BedrockEmbeddingService,
    @Inject(PG_POOL) private readonly pool: Pool,
  ) {}

  async generateDocumentEmbeddings(documentId: string) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        status: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const chunks = await this.pool.query<{
      id: string;
      content: string;
    }>(
      `SELECT id, content
       FROM document_chunks
       WHERE document_id = $1
         AND embedding IS NULL
       ORDER BY chunk_index ASC`,
      [documentId],
    );

    if (chunks.rows.length === 0) {
  const existingChunks = await this.pool.query<{
    total: string;
    missing: string;
  }>(
    `SELECT
       COUNT(*)::text AS total,
       COUNT(*) FILTER (WHERE embedding IS NULL)::text AS missing
     FROM document_chunks
     WHERE document_id = $1`,
    [documentId],
  );

  const totalChunks = Number(existingChunks.rows[0]?.total ?? 0);
  const missingChunks = Number(existingChunks.rows[0]?.missing ?? 0);

  if (totalChunks === 0) {
    throw new InternalServerErrorException(
      'Document has no chunks to generate embeddings',
    );
  }

  if (missingChunks > 0) {
    throw new InternalServerErrorException(
      'Document has chunks without embeddings',
    );
  }

  return await this.prisma.document.update({
    where: { id: documentId },
    data: { status: 'READY' },
    select: {
      id: true,
      status: true,
    },
  });
}

    await this.prisma.document.update({
      where: { id: documentId },
      data: { status: 'EMBEDDING' },
    });

    try {
      for (const chunk of chunks.rows) {
        const embedding = await this.bedrockEmbedding.generateEmbedding(
          chunk.content,
        );

        await this.pool.query(
          `UPDATE document_chunks
           SET embedding = $1::vector
           WHERE id = $2`,
          [JSON.stringify(embedding), chunk.id],
        );
      }

      const remainingChunks = await this.pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM document_chunks
         WHERE document_id = $1
           AND embedding IS NULL`,
        [documentId],
      );

      if (Number(remainingChunks.rows[0]?.count ?? 0) > 0) {
        throw new Error('Some document chunks are missing embeddings');
      }

      return await this.prisma.document.update({
        where: { id: documentId },
        data: { status: 'READY' },
        select: {
          id: true,
          status: true,
        },
      });
    } catch (error) {
      console.error('Document embedding generation failed:', error);

      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: 'FAILED' },
      });

      throw new InternalServerErrorException(
        'Document embedding generation failed',
        { cause: error },
      );
    }
  }
}
