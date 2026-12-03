import assert from 'node:assert/strict';
import { connect } from '../src/db.js';
import { analytics } from '../src/analytics.js';
const { client, db } = await connect();
try {
  const counts = Object.fromEntries(await Promise.all(['plateformes', 'clients', 'produits', 'commandes'].map(async name => [name, await db.collection(name).countDocuments()])));
  const data = await analytics(db, { statut: 'livree' });
  const monthly = data.monthly.reduce((total, row) => total + row.montantMillimes, 0);
  const platforms = data.platforms.reduce((total, row) => total + row.montantMillimes, 0);
  assert.equal(monthly, data.summary.montantMillimes);
  assert.equal(platforms, monthly, 'Références produit ou plateforme manquantes');
  const orphanClients = await db.collection('commandes').aggregate([{ $lookup: { from: 'clients', localField: 'clientId', foreignField: '_id', as: 'client' } }, { $match: { client: { $size: 0 } } }, { $count: 'nombre' }]).toArray();
  assert.equal(orphanClients.length, 0, 'Clients manquants');
  const orphanProducts = await db.collection('commandes').aggregate([{ $unwind: '$lignes' }, { $lookup: { from: 'produits', localField: 'lignes.produitId', foreignField: '_id', as: 'produit' } }, { $match: { produit: { $size: 0 } } }, { $count: 'nombre' }]).toArray();
  assert.equal(orphanProducts.length, 0, 'Produits manquants');
  const orphanPlatforms = await db.collection('produits').aggregate([{ $lookup: { from: 'plateformes', localField: 'plateformeId', foreignField: '_id', as: 'plateforme' } }, { $match: { plateforme: { $size: 0 } } }, { $count: 'nombre' }]).toArray();
  assert.equal(orphanPlatforms.length, 0, 'Plateformes manquantes');
  const filter = { statut: 'livree', dateCommande: { $gte: new Date('2026-10-01'), $lt: new Date('2026-11-01') } };
  const explain = {};
  for (const hint of [{ $natural: 1 }, 'idx_statut_date_id']) {
    const plan = await db.collection('commandes').find(filter).sort({ dateCommande: -1, _id: -1 }).hint(hint).explain('executionStats');
    explain[typeof hint === 'string' ? hint : 'collectionScan'] = plan.executionStats;
  }
  console.log(JSON.stringify({ counts, delivered: data.summary, monthlyEqualsPlatforms: true, explain }, null, 2));
} finally { await client.close(); }
