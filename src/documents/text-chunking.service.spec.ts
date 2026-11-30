
import { TextChunkingService } from './text-chunking.service.js';

describe('TextChunkingService', () => {
  let service: TextChunkingService;

  beforeEach(() => {
    service = new TextChunkingService();
  });

  describe('splitText', () => {
    it('should return an empty array for empty text', () => {
      expect(service.splitText('')).toEqual([]);
    });

    it('should return an empty array for whitespace-only text', () => {
      expect(service.splitText('   \n\t  ')).toEqual([]);
    });

    it('should return one chunk for short text', () => {
      const text = 'This is a short document.';

      const result = service.splitText(text);

      expect(result).toHaveLength(1);
      expect(result[0].chunkIndex).toBe(0);
      expect(result[0].content).toBe(text);
    });

    it('should split long text into chunks within the configured size', () => {
      const text = 'This is a sentence with enough words. '.repeat(150);

      const result = service.splitText(text);

      expect(result.length).toBeGreaterThan(1);

      result.forEach((chunk, index) => {
        expect(chunk.chunkIndex).toBe(index);
        expect(chunk.content.length).toBeLessThanOrEqual(2000);
      });
    });

    it('should preserve overlap between consecutive sentence chunks', () => {
      const firstSentence = `${'A'.repeat(1799)}.`;
      const secondSentence = `${'B'.repeat(499)}.`;

      const result = service.splitText(
        `${firstSentence} ${secondSentence}`,
      );

      expect(result).toHaveLength(2);
      expect(result[1].content).toContain(
        firstSentence.slice(-200).trim(),
      );
    });

    it('should split a long sentence into smaller chunks', () => {
      const text = 'word '.repeat(900);

      const result = service.splitText(text);

      expect(result.length).toBeGreaterThan(1);

      result.forEach((chunk) => {
        expect(chunk.content.length).toBeLessThanOrEqual(2000);
      });
    });
  });
});
