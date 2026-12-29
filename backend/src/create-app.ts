import { pdfEngine, settings } from './common/reports/pdf-engine.js';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { setupSwagger } from './swagger.js';
import { toNodeHandler } from 'better-auth/node';
import { AUTH, type Auth } from './auth/auth.js';

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  if (pdfEngine() === 'gotenberg') settings();
  app.setGlobalPrefix('api');

  // Every response reflects the current balances: tell browsers and proxies
  // not to cache or revalidate them.
  app.set('etag', false);
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.enableCors({
    origin: config.get<string>('CORS_ORIGIN', 'http://localhost:3000'),
    credentials: true,
  });

  // After CORS, before Nest's body parser (which is added in app.listen()).
  app.use('/api/auth', toNodeHandler(app.get<Auth>(AUTH)));

  setupSwagger(app);

  return app;
}
