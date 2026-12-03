import 'dotenv/config';
import { MongoClient } from 'mongodb';
export async function connect(database = process.env.MONGODB_DB || 'tunexpress_bd') {
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  return { client, db: client.db(database) };
}
export async function ensureIndexes(db) {
  await db.collection('commandes').createIndexes([
    { key: { statut: 1, dateCommande: -1, _id: -1 }, name: 'idx_statut_date_id' },
    { key: { dateCommande: -1, _id: -1 }, name: 'idx_date_id' },
    { key: { numero: 1 }, name: 'idx_numero' },
    { key: { clientId: 1, dateCommande: -1 }, name: 'idx_client_date' },
    { key: { 'lignes.produitId': 1 }, name: 'idx_lignes_produit' }
  ]);
  await db.collection('produits').createIndex({ plateformeId: 1 }, { name: 'idx_plateforme' });
}
