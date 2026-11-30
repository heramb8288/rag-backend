
import { Injectable } from '@nestjs/common';

export interface TextChunk {
  chunkIndex: number;
  content: string;
}

@Injectable()
export class TextChunkingService {
  private readonly chunkSize: number = 2000;
  private readonly chunkOverlap: number = 200;
  private readonly minimumChunkSize: number = 100;

  private readonly sentenceSegmenter = new Intl.Segmenter(undefined, {
    granularity: 'sentence',
  });

  splitText(text: string): TextChunk[] {
    const normalizedText = this.normalizeText(text);

    if (!normalizedText) {
      return [];
    }

    const segments = this.getSentenceSegments(normalizedText);
    const chunks = this.createChunks(segments);

    return chunks.map((content, chunkIndex) => ({
      chunkIndex,
      content,
    }));
  }

  private normalizeText(text: string): string {
    return text
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .trim();
  }

  private getSentenceSegments(text: string): string[] {
    return [...this.sentenceSegmenter.segment(text)]
      .map((segment) => segment.segment.trim())
      .filter(Boolean);
  }

  private createChunks(segments: string[]): string[] {
    const chunks: string[] = [];
    let currentChunk = '';

    for (const segment of segments) {
      if (segment.length > this.chunkSize) {
        if (currentChunk) {
          chunks.push(currentChunk);
          currentChunk = '';
        }

        chunks.push(...this.splitLongSegment(segment));
        continue;
      }

      if (this.fitsInChunk(currentChunk, segment)) {
        currentChunk = this.appendSegment(currentChunk, segment);
        continue;
      }

      if (currentChunk) {
        chunks.push(currentChunk);
      }

      currentChunk = this.startNextChunk(currentChunk, segment);
    }

    if (currentChunk) {
      chunks.push(currentChunk);
    }

    return this.mergeSmallChunks(chunks);
  }

  private fitsInChunk(current: string, next: string): boolean {
    return current.length + (current ? 1 : 0) + next.length
      <= this.chunkSize;
  }

  private appendSegment(current: string, next: string): string {
    return current ? `${current} ${next}` : next;
  }

  private startNextChunk(previous: string, next: string): string {
    const overlap = previous.slice(-this.chunkOverlap).trim();

    if (!overlap || !this.fitsInChunk(overlap, next)) {
      return next;
    }

    return `${overlap} ${next}`;
  }

  private splitLongSegment(segment: string): string[] {
    const words = segment.split(/\s+/);
    const chunks: string[] = [];
    let current = '';

    for (const word of words) {
      const candidate = this.appendSegment(current, word);

      if (this.fitsInChunk(current, word)) {
        current = candidate;
        continue;
      }

      if (current) {
        chunks.push(current);
      }

      current = word;
    }

    if (current) {
      chunks.push(current);
    }

    return chunks;
  }

  private mergeSmallChunks(chunks: string[]): string[] {
    const merged: string[] = [];

    for (const chunk of chunks) {
      const previous = merged.at(-1);

      if (
        previous &&
        chunk.length < this.minimumChunkSize &&
        this.fitsInChunk(previous, chunk)
      ) {
        merged[merged.length - 1] = `${previous} ${chunk}`;
        continue;
      }

      merged.push(chunk);
    }

    return merged;
  }
}
