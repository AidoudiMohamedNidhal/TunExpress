import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { connect, ensureIndexes } from '../src/db.js';
import { createApp } from '../src/app.js';
let client, db, server, base;
const platformA = new ObjectId(), platformB = new ObjectId(), customer = new ObjectId(), productA = new ObjectId(), productB = new ObjectId();
const orders = [new ObjectId(), new ObjectId(), new ObjectId()];
const database = `tunexpress_test_${process.pid}_${Date.now()}`;
before(async () => {
  ({ client, db } = await connect(database));
  await db.collection('plateformes').insertMany([{ _id: platformA, nom: 'A' }, { _id: platformB, nom: 'B' }]);
  await db.collection('clients').insertOne({ _id: customer, nom: 'Client test', gouvernorat: 'Tunis' });
  await db.collection('produits').insertMany([{ _id: productA, nom: 'Article A', plateformeId: platformA, prixCatalogueMillimes: 999000 }, { _id: productB, nom: 'Article B', plateformeId: platformB }]);
  await db.collection('commandes').insertMany([
    { _id: orders[0], numero: 'TEST-001', clientId: customer, statut: 'livree', dateCommande: new Date('2026-10-31T23:59:59Z'), lignes: [{ produitId: productA, quantite: 2, prixUnitaireMillimes: 1000 }, { produitId: productB, quantite: 1, prixUnitaireMillimes: 3000 }] },
    { _id: orders[1], numero: 'TEST-002', clientId: customer, statut: 'livree', dateCommande: new Date('2026-11-01T00:00:00Z'), lignes: [{ produitId: productA, quantite: 1, prixUnitaireMillimes: 1000 }] },
    { _id: orders[2], numero: 'TEST-003', clientId: customer, statut: 'en_attente', dateCommande: new Date('2026-10-31T23:59:59Z'), lignes: [{ produitId: productA, quantite: 1, prixUnitaireMillimes: 1000 }] }
  ]);
  await ensureIndexes(db);
  server = createApp(db).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (db && db.databaseName.startsWith('tunexpress_test_')) await db.dropDatabase();
  if (client) await client.close();
});
async function get(path) { const response = await fetch(base + path); assert.equal(response.status, 200); return response.json(); }
test('liste paginée avec jointure client et total historique', async () => {
  const first = await get('/commandes?limit=1');
  const second = await get('/commandes?limit=1&page=2');
  assert.equal(first.total, 3); assert.equal(first.pages, 3);
  assert.notEqual(first.items[0]._id, second.items[0]._id);
  assert.equal(first.items[0].client.nom, 'Client test');
  assert.equal((await get(`/commandes/${orders[0]}`)).totalMillimes, 5000);
});
test('filtre date inclusif et filtre plateforme via produit', async () => {
  assert.equal((await get('/commandes?statut=livree&debut=2026-10-31&fin=2026-10-31')).total, 1);
  assert.equal((await get(`/commandes?plateformeId=${platformB}`)).total, 1);
  assert.equal((await get(`/commandes?plateformeId=${platformB}&produitId=${productA}`)).total, 0);
});
test('agrégations exactes sans double comptage et avec prix de commande', async () => {
  const data = await get('/analytics');
  assert.equal(data.summary.commandes, 2);
  assert.equal(data.summary.montantMillimes, 6000);
  assert.equal(data.summary.quantite, 4);
  assert.equal(data.monthly.length, 2);
  assert.equal(data.platforms.reduce((sum, row) => sum + row.montantMillimes, 0), 6000);
  assert.equal(data.platforms.reduce((sum, row) => sum + row.commandes, 0), 3);
  assert.equal(data.products[0].quantite, 3);
  assert.equal(data.clients[0].commandes, 2);
});
test('période vide et statut tous', async () => {
  const empty = await get('/analytics?debut=2030-01-01');
  assert.equal(empty.summary.commandes, 0); assert.deepEqual(empty.monthly, []);
  assert.equal((await get('/analytics?statut=tous')).summary.commandes, 3);
});
test('erreurs JSON et protection des filtres', async () => {
  for (const path of ['/commandes?limit=101', '/commandes?statut=xxx', '/commandes?fin=2026-02-30', '/commandes/xxx', '/commandes?tri=xxx', '/commandes?statut=a&statut=b']) assert.equal((await fetch(base + path)).status, 400, path);
  assert.equal((await fetch(`${base}/commandes/${new ObjectId()}`)).status, 404);
  assert.equal((await fetch(`${base}/inconnue`)).status, 404);
});
test('modification atomique du statut et conflit concurrent', async () => {
  const patch = body => fetch(`${base}/commandes/${orders[2]}/statut`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await patch({ statut: 'livree', ancienStatut: 'en_attente', clientId: customer })).status, 400);
  assert.equal((await patch({ statut: 'confirmee', ancienStatut: 'en_attente' })).status, 200);
  assert.equal((await patch({ statut: 'annulee', ancienStatut: 'en_attente' })).status, 409);
  const order = await get(`/commandes/${orders[2]}`);
  assert.equal(order.statut, 'confirmee'); assert.equal(order.lignes.length, 1);
});
test('index et scan renvoient les mêmes résultats', async () => {
  const collection = db.collection('commandes');
  const filter = { statut: 'livree' };
  const indexed = await collection.find(filter).hint('idx_statut_date_id').explain('executionStats');
  const scanned = await collection.find(filter).hint({ $natural: 1 }).explain('executionStats');
  assert.equal(indexed.executionStats.nReturned, scanned.executionStats.nReturned);
  assert.ok(indexed.executionStats.totalKeysExamined > 0);
  assert.ok(indexed.executionStats.totalDocsExamined < scanned.executionStats.totalDocsExamined);
});
