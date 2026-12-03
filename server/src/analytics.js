import { totalExpression } from './domain.js';
const amount = { $multiply: ['$lignes.quantite', '$lignes.prixUnitaireMillimes'] };
export async function analytics(db, match) {
  const collection = db.collection('commandes');
  const run = stages => collection.aggregate([{ $match: match }, ...stages], { maxTimeMS: 15000 }).toArray();
  const [summary, monthly, products, platforms, clients, statuses] = await Promise.all([
    run([{ $group: { _id: null, commandes: { $sum: 1 }, montantMillimes: { $sum: totalExpression }, quantite: { $sum: { $sum: '$lignes.quantite' } } } }]),
    run([{ $group: { _id: { $dateToString: { format: '%Y-%m', date: '$dateCommande', timezone: 'UTC' } }, commandes: { $sum: 1 }, montantMillimes: { $sum: totalExpression } } }, { $sort: { _id: 1 } }]),
    run([{ $unwind: '$lignes' }, { $group: { _id: '$lignes.produitId', quantite: { $sum: '$lignes.quantite' }, montantMillimes: { $sum: amount } } }, { $sort: { quantite: -1, _id: 1 } }, { $limit: 10 }, { $lookup: { from: 'produits', localField: '_id', foreignField: '_id', as: 'produit' } }, { $unwind: '$produit' }, { $lookup: { from: 'plateformes', localField: 'produit.plateformeId', foreignField: '_id', as: 'plateforme' } }, { $set: { nom: '$produit.nom', plateforme: { $arrayElemAt: ['$plateforme.nom', 0] } } }, { $project: { produit: 0 } }]),
    run([{ $unwind: '$lignes' }, { $lookup: { from: 'produits', localField: 'lignes.produitId', foreignField: '_id', as: 'produit' } }, { $unwind: '$produit' }, { $group: { _id: '$produit.plateformeId', ids: { $addToSet: '$_id' }, quantite: { $sum: '$lignes.quantite' }, montantMillimes: { $sum: amount } } }, { $lookup: { from: 'plateformes', localField: '_id', foreignField: '_id', as: 'plateforme' } }, { $set: { nom: { $arrayElemAt: ['$plateforme.nom', 0] }, commandes: { $size: '$ids' } } }, { $project: { ids: 0, plateforme: 0 } }, { $sort: { montantMillimes: -1, _id: 1 } }]),
    run([{ $group: { _id: '$clientId', commandes: { $sum: 1 }, montantMillimes: { $sum: totalExpression } } }, { $sort: { commandes: -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: 'clients', localField: '_id', foreignField: '_id', as: 'client' } }, { $set: { nom: { $arrayElemAt: ['$client.nom', 0] }, gouvernorat: { $arrayElemAt: ['$client.gouvernorat', 0] } } }, { $project: { client: 0 } }]),
    run([{ $group: { _id: '$statut', commandes: { $sum: 1 } } }, { $sort: { _id: 1 } }])
  ]);
  return { summary: summary[0] || { commandes: 0, montantMillimes: 0, quantite: 0 }, monthly, products, platforms, clients, statuses };
}
