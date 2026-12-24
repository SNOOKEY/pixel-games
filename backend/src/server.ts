import 'dotenv/config';
import { createApp } from './app.js';
import { createDataStore } from './db/store.js';

const PORT = Number(process.env.PORT) || 4000;

async function main(): Promise<void> {
  const store = createDataStore();
  await store.init();

  const app = createApp(store);
  app.listen(PORT, () => {
    console.log(
      `[pixel-games-api] Listening on http://localhost:${PORT} (storage: ${process.env.DATABASE_URL ? 'neon-postgres' : 'local-json'})`,
    );
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
