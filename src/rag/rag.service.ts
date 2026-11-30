
import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';

import { SemanticSearchService } from '../embeddings/semantic-search.service.js';
import { BedrockLlmService } from '../llm/bedrock/bedrock-llm.service.js';

@Injectable()
export class RagService {
  constructor(
    private readonly semanticSearch: SemanticSearchService,
    private readonly bedrockLlm: BedrockLlmService,
  ) {}

  async askQuestion(question: string) {
    const normalizedQuestion = question.trim();

    if (!normalizedQuestion) {
      throw new BadRequestException('Question cannot be empty');
    }

    const retrievedChunks = await this.semanticSearch.search(
      normalizedQuestion,
      5,
    );

    if (retrievedChunks.length === 0) {
      return {
        answer: 'No relevant information was found in the uploaded documents.',
        sources: [],
      };
    }

    const context = retrievedChunks
      .map(
        (chunk, index) =>
          `[Source ${index + 1}: ${chunk.filename}]\n${chunk.content}`,
      )
      .join('\n\n');

    const prompt = `
You are a document-based AI assistant.

Answer the user's question using only the provided document context.

If the answer is not available in the context, clearly say that the uploaded documents do not contain the required information.

Do not invent facts.

Document context:
${context}

User question:
${normalizedQuestion}
`;

    const answer = await this.bedrockLlm.generateResponse(prompt);

    return {
      answer,
      sources: retrievedChunks.map((chunk) => ({
        documentId: chunk.documentId,
        filename: chunk.filename,
        chunkId: chunk.chunkId,
        similarity: chunk.similarity,
      })),
    };
  }
}
