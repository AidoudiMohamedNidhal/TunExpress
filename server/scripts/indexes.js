import { connect, ensureIndexes } from '../src/db.js';
const { client, db } = await connect();
try {
  await ensureIndexes(db);
  console.log(JSON.stringify(await db.collection('commandes').indexes(), null, 2));
} finally { await client.close(); }
