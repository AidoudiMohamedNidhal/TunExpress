import { ObjectId } from 'mongodb';
export const STATUTS = ['en_attente', 'confirmee', 'en_cours', 'livree', 'annulee'];
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function id(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) throw new HttpError(400, 'Identifiant MongoDB invalide.');
  return new ObjectId(value);
}
export function scalar(value, name) {
  if (value !== undefined && typeof value !== 'string') throw new HttpError(400, `${name} doit être une chaîne.`);
  return value;
}
export function integer(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > maximum) throw new HttpError(400, 'Pagination invalide.');
  return Number(value);
}
export function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new HttpError(400, 'Date attendue au format AAAA-MM-JJ.');
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new HttpError(400, 'Date invalide.');
  return parsed;
}
export function filters(query, defaultStatus) {
  const match = {};
  const status = scalar(query.statut, 'statut') ?? defaultStatus;
  if (status && status !== 'tous') {
    if (!STATUTS.includes(status)) throw new HttpError(400, 'Statut invalide.');
    match.statut = status;
  }
  const from = scalar(query.debut, 'debut');
  const to = scalar(query.fin, 'fin');
  if (from || to) {
    match.dateCommande = {};
    if (from) match.dateCommande.$gte = date(from);
    if (to) match.dateCommande.$lt = new Date(date(to).getTime() + 86400000);
    if (from && to && from > to) throw new HttpError(400, 'La date de début dépasse la date de fin.');
  }
  if (query.clientId !== undefined) match.clientId = id(query.clientId);
  const search = scalar(query.recherche, 'recherche');
  if (search) {
    if (search.length > 60) throw new HttpError(400, 'Recherche limitée à 60 caractères.');
    match.numero = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }
  return match;
}
export const totalExpression = { $sum: { $map: { input: '$lignes', as: 'ligne', in: { $multiply: ['$$ligne.quantite', '$$ligne.prixUnitaireMillimes'] } } } };
export const joinClient = [
  { $lookup: { from: 'clients', localField: 'clientId', foreignField: '_id', as: 'client' } },
  { $set: { client: { $arrayElemAt: ['$client', 0] }, totalMillimes: totalExpression } }
];
export async function orderFilter(db, query) {
  const match = filters(query);
  if (query.produitId !== undefined) match['lignes.produitId'] = id(query.produitId);
  if (query.plateformeId !== undefined) {
    const platformId = id(query.plateformeId);
    const products = await db.collection('produits').find({ plateformeId: platformId }, { projection: { _id: 1 } }).toArray();
    const candidates = products.map(product => product._id);
    if (match['lignes.produitId']) {
      if (!candidates.some(candidate => candidate.equals(match['lignes.produitId']))) match._id = { $in: [] };
    } else match['lignes.produitId'] = { $in: candidates };
  }
  return match;
}
