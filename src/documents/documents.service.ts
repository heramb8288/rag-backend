import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Express } from 'express';
import { PrismaService } from '../database/prisma.service.js';
import { DocumentTextExtractorService } from './document-text-extractor.service.js';
import { TextChunkingService } from './text-chunking.service.js';
import 'multer';
import { unlink } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly textExtractor: DocumentTextExtractorService,
    private readonly textChunking: TextChunkingService,
  ) {}

  async uploadDocument(file: Express.Multer.File) {
    if (!file || file.size === 0) {
      throw new BadRequestException('Invalid or empty file');
    }

    const document = await this.prisma.document.create({
      data: {
        filename: file.originalname,
        mimeType: file.mimetype,
        storagePath: file.path,
        status: 'PENDING',
      },
    });

    try {
      await this.prisma.document.update({
        where: { id: document.id },
        data: { status: 'PROCESSING' },
      });

      const extractedText = await this.textExtractor.extractText(
        file.path,
        file.mimetype,
      );

      const chunks = this.textChunking.splitText(extractedText);

      const updatedDocument = await this.prisma.$transaction(
        async (transaction) => {
          await transaction.documentChunk.createMany({
            data: chunks.map((chunk) => ({
              documentId: document.id,
              chunkIndex: chunk.chunkIndex,
              content: chunk.content,
            })),
          });

          return transaction.document.update({
            where: { id: document.id },
            data: { status: 'CHUNKED' },
            select: {
              id: true,
              filename: true,
              mimeType: true,
              storagePath: true,
              status: true,
              createdAt: true,
            },
          });
        },
      );

      return {
        success: true,
        message: 'Document uploaded, extracted, and chunked successfully',
        document: updatedDocument,
        extractedCharacterCount: extractedText.length,
        chunkCount: chunks.length,
      };
    } catch (error) {
      this.logger.error(
        `Document processing failed for ${document.id}`,
        error instanceof Error ? error.stack : String(error),
      );

      try {
        await this.prisma.document.update({
          where: { id: document.id },
          data: { status: 'FAILED' },
        });
      } catch (updateError) {
        this.logger.error(
          `Failed to update document status for ${document.id}`,
          updateError instanceof Error
            ? updateError.stack
            : String(updateError),
        );
      }

      throw new InternalServerErrorException(
        'Document was uploaded, but processing failed',
      );
    }
  }

  async getAllDocuments() {
    const documents = await this.prisma.document.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        filename: true,
        mimeType: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            chunks: true,
          },
        },
      },
    });

    return {
      success: true,
      total: documents.length,
      documents: documents.map((document) => ({
        id: document.id,
        filename: document.filename,
        mimeType: document.mimeType,
        status: document.status,
        createdAt: document.createdAt,
        chunkCount: document._count.chunks,
      })),
    };
  }

  async getDocumentById(id: string) {
    const document = await this.prisma.document.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        filename: true,
        mimeType: true,
        status: true,
        createdAt: true,
        chunks: {
          select: {
            id: true,
            chunkIndex: true,
            content: true,
            createdAt: true,
          },
          orderBy: {
            chunkIndex: 'asc',
          },
        },
      },
    });

    if (!document) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }

    return {
      success: true,
      document,
    };
  }

  async deleteDocument(id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        filename: true,
        storagePath: true,
      },
    });

    if (!document) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }

    // Delete the database record and associated chunks.
    await this.prisma.document.delete({
      where: { id },
    });

    let fileDeleted = false;

    if (document.storagePath) {
      const uploadsDirectory = resolve(process.cwd(), 'uploads');
      const filePath = resolve(process.cwd(), document.storagePath);
      const relativePath = relative(uploadsDirectory, filePath);

      // Prevent deleting files outside the uploads directory.
      if (
        relativePath === '' ||
        relativePath.startsWith('..') ||
        isAbsolute(relativePath)
      ) {
        this.logger.error(`Unsafe storage path for document ${id}`);

        throw new InternalServerErrorException(
          'Document deleted, but its uploaded file could not be safely removed',
        );
      }

      try {
        await unlink(filePath);
        fileDeleted = true;
      } catch (error) {
        this.logger.error(
          `Failed to delete uploaded file for document ${id}`,
          error instanceof Error ? error.stack : String(error),
        );

        throw new InternalServerErrorException(
          'Document deleted from database, but file cleanup failed',
        );
      }
    }

    return {
      success: true,
      message: 'Document and associated chunks deleted successfully',
      documentId: document.id,
      filename: document.filename,
      fileDeleted,
    };
  }
}
