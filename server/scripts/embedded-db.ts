/**
 * Zero-install PostgreSQL for local development (no Docker, no system install).
 * Runs PGlite (real PostgreSQL compiled to WebAssembly) and exposes it through the standard Postgres wire
 * protocol, so the app connects with the normal `pg` driver and DATABASE_URL.
 *
 *   npm run db:embedded      (leave running in its own terminal)
 *
 * Data is persisted to server/.pgdata. For production use a real PostgreSQL server instead.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.pgdata');
const port = Number(process.env.PGPORT ?? 5432);

// Refuse to start twice (two writers would corrupt the data folder).
const inUse = await new Promise<boolean>((resolve) => {
  const probe = net.connect({ port, host: '127.0.0.1' });
  probe.once('connect', () => { probe.destroy(); resolve(true); });
  probe.once('error', () => resolve(false));
});
if (inUse) {
  console.error(`Port ${port} is already in use - the database (or another PostgreSQL) is probably already running. Nothing to do.`);
  process.exit(1);
}
// A killed process leaves a stale lock file behind; nothing else is running (checked above), so remove it.
fs.rmSync(path.join(dataDir, 'postmaster.pid'), { force: true });

let db: PGlite;
try {
  db = await PGlite.create(dataDir);
} catch (e) {
  // A hard kill (closing the terminal, Task Manager) can corrupt the data directory. On Windows the failed
  // instance still holds the folder open, so move it aside from a helper process after this one exits.
  const backup = `${dataDir}.corrupt-${Date.now()}`;
  console.error(`Could not open the database folder (${(e as Error).message}).`);
  console.error(`It will be moved to ${backup}. Run "npm run db:embedded" again, then "npm run db:setup" to recreate the sample data.`);
  spawn(process.execPath, ['-e', `setTimeout(()=>require('fs').renameSync(process.argv[1],process.argv[2]),1500)`, dataDir, backup], { detached: true, stdio: 'ignore' }).unref();
  process.exit(1);
}
const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1' });
await server.start();
console.log(`Embedded PostgreSQL (PGlite) listening on 127.0.0.1:${port}`);
console.log(`  DATABASE_URL=postgres://postgres:postgres@127.0.0.1:${port}/postgres`);
console.log('Press Ctrl+C to stop.');

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
