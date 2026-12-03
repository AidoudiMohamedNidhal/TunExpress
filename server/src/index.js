import { connect, ensureIndexes } from './db.js';
import { createApp } from './app.js';
try {
  const { db, client } = await connect();
  await ensureIndexes(db);
  const port = Number(process.env.PORT || 4000);
  const host = process.env.HOST || '127.0.0.1';
  const server = createApp(db).listen(port, host, () => console.log(`TunExpress : http://${host}:${port} | ${db.databaseName}`));
  server.on('error', async error => { console.error(error.message); await client.close(); process.exit(1); });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(async () => { await client.close(); process.exit(0); }));
} catch (error) { console.error(`Démarrage impossible : ${error.message}`); process.exit(1); }
