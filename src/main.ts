import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppLogger } from './audit/app-logger';

async function bootstrap(): Promise<void> {
  // Instantiate AppLogger before NestFactory.create so that bootstrap
  // log lines are also captured by the structured JSON logger.
  const logger = new AppLogger();

  const app = await NestFactory.create(AppModule, { logger });

  // ValidationPipe is registered as APP_PIPE in AppModule so it is active
  // in every bootstrap context without an imperative call here.

  const port = process.env['PORT'] ?? 3000;
  await app.listen(port);
  logger.log(`Application listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
