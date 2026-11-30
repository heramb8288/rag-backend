
import { Body, Controller, Post } from '@nestjs/common';

import { SemanticSearchService } from './semantic-search.service.js';
import { SemanticSearchDto } from './dto/semantic-search.dto.js';

@Controller('embeddings')
export class SemanticSearchController {
  constructor(
    private readonly semanticSearchService: SemanticSearchService,
  ) {}

  @Post('search')
  async search(@Body() dto: SemanticSearchDto) {
    const results = await this.semanticSearchService.search(
      dto.query,
      dto.limit ?? 5,
    );

    return {
      success: true,
      query: dto.query,
      total: results.length,
      results,
    };
  }
}
