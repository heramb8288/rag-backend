
import { Controller, Get, Inject } from '@nestjs/common';
import type { Pool } from 'pg';
import { PG_POOL } from './database/database.module.js';

@Controller()
export class AppController {
  constructor(
    @Inject(PG_POOL)
    private readonly db: Pool,
  ) {}

  @Get()
  getHello() {
    return 'RAG Backend is running!';
  }

  @Get('health/db')
  async checkDatabase() {
    const result = await this.db.query(
      'SELECT NOW() AS current_time',
    );

    return {
      success: true,
      message: 'PostgreSQL connected successfully!',
      database: 'ragdb',
      currentTime: result.rows[0].current_time,
    };
  }
}
