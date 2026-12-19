import 'reflect-metadata';
import { ensureSecrets, env } from './core/config';
import { buildApp } from './app';
import { startJobs } from './jobs';
import { pool } from './core/db';

async function bootstrap(): Promise<void> {
  ensureSecrets();

  const app = await buildApp();
  const port = Number(env('PORT', '3000'));
  const task = startJobs(app.log);

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info(`Received ${signal}, shutting down`);
    task.stop();
    await app.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port, host: '0.0.0.0' });
  app.log.info(`API listening on http://localhost:${port}/api`);
  if (env('ENABLE_API_DOCS', process.env.NODE_ENV === 'production' ? 'false' : 'true') === 'true') {
    app.log.info(`Swagger docs at http://localhost:${port}/api/docs`);
  }
}

void bootstrap();
