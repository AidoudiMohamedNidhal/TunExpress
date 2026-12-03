import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HttpError, STATUTS, filters, id, integer, scalar, orderFilter, joinClient } from './domain.js';
import { analytics } from './analytics.js';
export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '8kb' }));
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.get('/api/health', async (req, res) => { await db.command({ ping: 1 }); res.json({ ok: true, database: db.databaseName }); });
  app.get('/api/meta', async (req, res) => {
    const [plateformes, clients, produits] = await Promise.all(['plateformes', 'clients', 'produits'].map(name => db.collection(name).find().sort({ nom: 1, _id: 1 }).limit(1000).toArray()));
    res.json({ statuts: STATUTS, plateformes, clients, produits });
  });
  app.get('/api/commandes', async (req, res) => {
    const match = await orderFilter(db, req.query);
    const page = integer(req.query.page, 1, 1000000);
    const limit = integer(req.query.limit, 20, 100);
    const sort = scalar(req.query.tri, 'tri') || 'recent';
    if (!['recent', 'ancien'].includes(sort)) throw new HttpError(400, 'Tri invalide.');
    const direction = sort === 'recent' ? -1 : 1;
    const [total, items] = await Promise.all([
      db.collection('commandes').countDocuments(match),
      db.collection('commandes').aggregate([{ $match: match }, { $sort: { dateCommande: direction, _id: direction } }, { $skip: (page - 1) * limit }, { $limit: limit }, ...joinClient]).toArray()
    ]);
    res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
  });
  app.get('/api/commandes/:id', async (req, res) => {
    const items = await db.collection('commandes').aggregate([{ $match: { _id: id(req.params.id) } }, ...joinClient,
      { $lookup: { from: 'produits', localField: 'lignes.produitId', foreignField: '_id', as: 'produits' } },
      { $lookup: { from: 'plateformes', localField: 'produits.plateformeId', foreignField: '_id', as: 'plateformes' } }
    ]).toArray();
    if (!items[0]) throw new HttpError(404, 'Commande introuvable.');
    res.json(items[0]);
  });
  app.patch('/api/commandes/:id/statut', async (req, res) => {
    const orderId = id(req.params.id);
    const body = req.body;
    if (!body || Object.keys(body).some(key => !['statut', 'ancienStatut'].includes(key)) || !STATUTS.includes(body.statut) || !STATUTS.includes(body.ancienStatut)) throw new HttpError(400, 'Fournir statut et ancienStatut valides.');
    const updated = await db.collection('commandes').findOneAndUpdate({ _id: orderId, statut: body.ancienStatut }, { $set: { statut: body.statut, updatedAt: new Date() } }, { returnDocument: 'after', includeResultMetadata: false });
    if (!updated) {
      if (!await db.collection('commandes').findOne({ _id: orderId })) throw new HttpError(404, 'Commande introuvable.');
      throw new HttpError(409, 'Le statut a changé. Rechargez la commande.');
    }
    res.json(updated);
  });
  app.get('/api/analytics', async (req, res) => {
    if (['plateformeId', 'produitId', 'clientId', 'recherche'].some(key => req.query[key] !== undefined)) throw new HttpError(400, 'Les statistiques acceptent statut, debut et fin.');
    res.json(await analytics(db, filters(req.query, 'livree')));
  });
  app.use('/api', (req, res) => res.status(404).json({ error: 'Route inconnue.' }));
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile(`${dist}/index.html`));
  }
  app.use((error, req, res, next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error.message);
    res.status(status).json({ error: status >= 500 ? 'Erreur serveur. Vérifiez la connexion MongoDB.' : error.message });
  });
  return app;
}
