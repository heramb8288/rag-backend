import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

export const PG_POOL = 'PG_POOL';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const connectionString = configService.get<string>('DATABASE_URL');

        if (!connectionString) {
          throw new Error('DATABASE_URL is missing');
        }

        const parsedUrl = new URL(connectionString);

        console.log('Database configuration:', {
          host: parsedUrl.hostname,
          port: parsedUrl.port,
          database: parsedUrl.pathname,
          username: parsedUrl.username,
          passwordLoaded: Boolean(parsedUrl.password),
        });

        return new Pool({ connectionString });
      },
    },
  ],
  exports: [PG_POOL],
})
export class DatabaseModule {}
