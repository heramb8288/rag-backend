import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { Injectable, InternalServerErrorException } from '@nestjs/common';

@Injectable()
export class BedrockEmbeddingService {
  private readonly client: BedrockRuntimeClient;
  private readonly modelId = 'amazon.titan-embed-text-v2:0';
  private readonly dimensions = 1024;

  constructor() {
    this.client = new BedrockRuntimeClient({
      region: process.env.AWS_REGION ?? 'us-east-1',
    });
  }

  async generateEmbedding(text: string): Promise<number[]> {
    if (!text.trim()) {
      throw new InternalServerErrorException(
        'Cannot generate an embedding for empty text',
      );
    }

    try {
      const command = new InvokeModelCommand({
        modelId: this.modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({
          inputText: text,
          dimensions: this.dimensions,
          normalize: true,
        }),
      });

      const response = await this.client.send(command);

      if (!response.body) {
        throw new Error('Bedrock returned an empty response');
      }

      const responseBody = JSON.parse(
        new TextDecoder().decode(response.body),
      ) as { embedding?: number[] };

      if (
        !responseBody.embedding ||
        responseBody.embedding.length !== this.dimensions
      ) {
        throw new Error('Bedrock returned an invalid embedding');
      }

      return responseBody.embedding;
    } catch (error) {
      console.error('Bedrock embedding error:', error);

      throw new InternalServerErrorException(
        'Failed to generate document embedding',
        { cause: error },
      );
    }
  }
}
