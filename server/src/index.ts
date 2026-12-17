import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`DevPrep Hub API listening on http://localhost:${config.port}`);
});

pool.query('SELECT 1').catch((e) => {
  console.error(`\n[db] Cannot connect to PostgreSQL at ${config.databaseUrl.replace(/:[^:@/]*@/, ':***@')}`);
  console.error(`[db] ${e.message}\n[db] Start Postgres (see README) and run "npm run db:setup" in /server.\n`);
});

const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
