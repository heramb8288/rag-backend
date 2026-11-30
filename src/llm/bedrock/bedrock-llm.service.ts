
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';

@Injectable()
export class BedrockLlmService {
  private readonly client: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor() {
    this.modelId = process.env.BEDROCK_LLM_MODEL_ID ?? '';

    this.client = new BedrockRuntimeClient({
      region: process.env.AWS_REGION ?? 'us-east-1',
    });
  }

  async generateResponse(prompt: string): Promise<string> {
    if (!prompt.trim()) {
      throw new InternalServerErrorException(
        'Prompt cannot be empty',
      );
    }

    if (!this.modelId) {
      throw new ServiceUnavailableException(
        'BEDROCK_LLM_MODEL_ID is not configured.',
      );
    }

    try {
      const command = new ConverseCommand({
        modelId: this.modelId,
        messages: [
          {
            role: 'user',
            content: [{ text: prompt }],
          },
        ],
        inferenceConfig: {
          maxTokens: 1000,
          temperature: 0.2,
        },
      });

      const response = await this.client.send(command);

      const answer = response.output?.message?.content
        ?.filter((block) => block.text !== undefined)
        .map((block) => block.text)
        .join('\n')
        .trim();

      if (!answer) {
        throw new Error('Bedrock returned an empty response');
      }

      return answer;
    } catch (error) {
      console.error('Bedrock LLM error:', error);

      throw new InternalServerErrorException(
        'Failed to generate LLM response',
        { cause: error },
      );
    }
  }
}
