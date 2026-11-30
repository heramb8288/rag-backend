
import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { PDFParse } from 'pdf-parse';

@Injectable()
export class DocumentTextExtractorService {
  private readonly logger = new Logger(
    DocumentTextExtractorService.name,
  );

  async extractText(
    storagePath: string,
    mimeType: string | null,
  ): Promise<string> {
    if (!storagePath) {
      throw new BadRequestException('Document storage path is missing');
    }

    if (mimeType === 'text/plain') {
      return this.extractPlainText(storagePath);
    }

    if (mimeType === 'application/pdf') {
      return this.extractPdfText(storagePath);
    }

    throw new BadRequestException(
      `Unsupported document type: ${mimeType}`,
    );
  }

  private async extractPlainText(
    storagePath: string,
  ): Promise<string> {
    const buffer = await readFile(storagePath);
    const text = buffer.toString('utf-8').trim();

    if (!text) {
      throw new BadRequestException('The text document is empty');
    }

    return text;
  }

  private async extractPdfText(
    storagePath: string,
  ): Promise<string> {
    const buffer = await readFile(storagePath);
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();
      const text = result.text.trim();

      if (!text) {
        throw new BadRequestException(
          'No extractable text found in the PDF',
        );
      }

      return text;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(
        'Failed to extract PDF text',
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException(
        'Failed to extract PDF text',
      );
    } finally {
      await parser.destroy();
    }
  }
}
