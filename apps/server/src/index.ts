import { config } from './config';
import { createServer } from './app';

const server = createServer();

server.app
  .listen({ port: config.port, host: config.host })
  .then(() => {
    console.log(`[boardgame-hub] server listening on http://localhost:${config.port}`);
    console.log(`[boardgame-hub] themes: ${config.themesDir}`);
  })
  .catch((e) => {
    console.error('[boardgame-hub] failed to start:', e);
    process.exit(1);
  });

const shutdown = async () => {
  await server.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
