(async function demonstrationMongoDB() {
  const base = db.getSiblingDB('tunexpress_bd');
  const commandes = base.getCollection('commandes');
  const totalExpression = {
    $sum: {
      $map: {
        input: '$lignes', as: 'ligne',
        in: { $multiply: ['$$ligne.quantite', '$$ligne.prixUnitaireMillimes'] }
      }
    }
  };
  const joinClient = [
    { $lookup: { from: 'clients', localField: 'clientId', foreignField: '_id', as: 'client' } },
    { $set: { client: { $arrayElemAt: ['$client', 0] }, totalMillimes: totalExpression } }
  ];
  const montantLigne = { $multiply: ['$lignes.quantite', '$lignes.prixUnitaireMillimes'] };
  const selectionDashboard = { statut: 'livree' };

  print('\n01 BASE ET EFFECTIFS');
  printjson(await base.getCollectionNames());
  for (const nom of ['plateformes', 'clients', 'produits', 'commandes']) {
    print(`${nom} : ${await base.getCollection(nom).countDocuments({})}`);
  }

  print('\n02 CATALOGUE ET FILTRES DE LA PAGE /api/meta');
  for (const nom of ['plateformes', 'clients', 'produits']) {
    const documents = await base.getCollection(nom).find().sort({ nom: 1, _id: 1 }).limit(1000).toArray();
    print(`${nom} : ${documents.length} documents lus, apercu des 3 premiers`);
    printjson(documents.slice(0, 3));
  }

  print('\n03 LISTE DES COMMANDES FILTREE ET PAGINEE /api/commandes');
  const filtre = {
    statut: 'livree',
    dateCommande: {
      $gte: ISODate('2026-10-01T00:00:00Z'),
      $lt: ISODate('2026-11-01T00:00:00Z')
    }
  };
  const page = 1;
  const limite = 20;
  print(`Nombre de resultats : ${await commandes.countDocuments(filtre)}`);
  printjson(await commandes.aggregate([
    { $match: filtre },
    { $sort: { dateCommande: -1, _id: -1 } },
    { $skip: (page - 1) * limite },
    { $limit: limite },
    ...joinClient
  ]).toArray());

  print('\n04 RECHERCHE PAR NUMERO');
  printjson(await commandes.find({ numero: { $regex: 'CMD-00001', $options: 'i' } }).limit(20).toArray());

  print('\n05 FILTRE PAR PLATEFORME VIA LES REFERENCES PRODUIT');
  const plateforme = await base.plateformes.findOne({ nom: 'SHEIN' });
  if (plateforme) {
    const produitsPlateforme = await base.produits.find({ plateformeId: plateforme._id }, { _id: 1 }).toArray();
    const filtrePlateforme = { 'lignes.produitId': { $in: produitsPlateforme.map(produit => produit._id) } };
    print(`Commandes contenant SHEIN : ${await commandes.countDocuments(filtrePlateforme)}`);
    printjson(await commandes.aggregate([
      { $match: filtrePlateforme }, { $sort: { dateCommande: -1, _id: -1 } },
      { $skip: 0 }, { $limit: 3 }, ...joinClient
    ]).toArray());
  }

  print('\n06 DETAIL DE CMD-00001 /api/commandes/:id');
  const exemple = await commandes.findOne({ numero: 'CMD-00001' });
  if (exemple) {
    printjson(await commandes.aggregate([
      { $match: { _id: exemple._id } },
      ...joinClient,
      { $lookup: { from: 'produits', localField: 'lignes.produitId', foreignField: '_id', as: 'produits' } },
      { $lookup: { from: 'plateformes', localField: 'produits.plateformeId', foreignField: '_id', as: 'plateformes' } }
    ]).toArray());
    print('\nFiltres client et produit disponibles dans le site :');
    print(`Client : ${await commandes.countDocuments({ clientId: exemple.clientId })} commandes`);
    print(`Produit : ${await commandes.countDocuments({ 'lignes.produitId': exemple.lignes[0].produitId })} commandes`);
  }

  print('\n07 CARTES DU DASHBOARD /api/analytics');
  const resume = await commandes.aggregate([
    { $match: selectionDashboard },
    { $group: {
      _id: null, commandes: { $sum: 1 },
      montantMillimes: { $sum: totalExpression },
      quantite: { $sum: { $sum: '$lignes.quantite' } }
    } }
  ]).toArray();
  printjson(resume);

  print('\n08 GRAPHIQUE MENSUEL');
  const mensuel = await commandes.aggregate([
    { $match: selectionDashboard },
    { $group: {
      _id: { $dateToString: { format: '%Y-%m', date: '$dateCommande', timezone: 'UTC' } },
      commandes: { $sum: 1 }, montantMillimes: { $sum: totalExpression }
    } },
    { $sort: { _id: 1 } }
  ]).toArray();
  printjson(mensuel);

  print('\n09 TOP 10 PRODUITS PAR QUANTITE');
  printjson(await commandes.aggregate([
    { $match: selectionDashboard },
    { $unwind: '$lignes' },
    { $group: { _id: '$lignes.produitId', quantite: { $sum: '$lignes.quantite' }, montantMillimes: { $sum: montantLigne } } },
    { $sort: { quantite: -1, _id: 1 } },
    { $limit: 10 },
    { $lookup: { from: 'produits', localField: '_id', foreignField: '_id', as: 'produit' } },
    { $unwind: '$produit' },
    { $lookup: { from: 'plateformes', localField: 'produit.plateformeId', foreignField: '_id', as: 'plateforme' } },
    { $set: { nom: '$produit.nom', plateforme: { $arrayElemAt: ['$plateforme.nom', 0] } } },
    { $project: { produit: 0 } }
  ]).toArray());

  print('\n10 BILAN PAR PLATEFORME');
  const parPlateforme = await commandes.aggregate([
    { $match: selectionDashboard },
    { $unwind: '$lignes' },
    { $lookup: { from: 'produits', localField: 'lignes.produitId', foreignField: '_id', as: 'produit' } },
    { $unwind: '$produit' },
    { $group: {
      _id: '$produit.plateformeId', ids: { $addToSet: '$_id' },
      quantite: { $sum: '$lignes.quantite' }, montantMillimes: { $sum: montantLigne }
    } },
    { $lookup: { from: 'plateformes', localField: '_id', foreignField: '_id', as: 'plateforme' } },
    { $set: { nom: { $arrayElemAt: ['$plateforme.nom', 0] }, commandes: { $size: '$ids' } } },
    { $project: { ids: 0, plateforme: 0 } },
    { $sort: { montantMillimes: -1, _id: 1 } }
  ]).toArray();
  printjson(parPlateforme);

  print('\n11 TOP 5 CLIENTS');
  printjson(await commandes.aggregate([
    { $match: selectionDashboard },
    { $group: { _id: '$clientId', commandes: { $sum: 1 }, montantMillimes: { $sum: totalExpression } } },
    { $sort: { commandes: -1, _id: 1 } },
    { $limit: 5 },
    { $lookup: { from: 'clients', localField: '_id', foreignField: '_id', as: 'client' } },
    { $set: { nom: { $arrayElemAt: ['$client.nom', 0] }, gouvernorat: { $arrayElemAt: ['$client.gouvernorat', 0] } } },
    { $project: { client: 0 } }
  ]).toArray());

  print('\n12 REPARTITION PAR STATUT');
  printjson(await commandes.aggregate([
    { $match: {} },
    { $group: { _id: '$statut', commandes: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]).toArray());
  print('Ici tous les statuts sont selectionnes, comme avec statut=tous dans le site.');

  print('\n13 INDEX CREES PAR LE SITE AU DEMARRAGE');
  const indexDuSite = [
    { key: { statut: 1, dateCommande: -1, _id: -1 }, name: 'idx_statut_date_id' },
    { key: { dateCommande: -1, _id: -1 }, name: 'idx_date_id' },
    { key: { numero: 1 }, name: 'idx_numero' },
    { key: { clientId: 1, dateCommande: -1 }, name: 'idx_client_date' },
    { key: { 'lignes.produitId': 1 }, name: 'idx_lignes_produit' }
  ];
  for (const index of indexDuSite) print(await commandes.createIndex(index.key, { name: index.name }));
  printjson(await base.produits.createIndex({ plateformeId: 1 }, { name: 'idx_plateforme' }));
  printjson(await commandes.getIndexes());

  print('\n14 COMPARAISON SCAN ET INDEX AVEC EXPLAIN');
  for (const hint of [{ $natural: 1 }, 'idx_statut_date_id']) {
    const plan = await commandes.find(filtre).sort({ dateCommande: -1, _id: -1 }).hint(hint).explain('executionStats');
    printjson({ hint, nReturned: plan.executionStats.nReturned, totalDocsExamined: plan.executionStats.totalDocsExamined, totalKeysExamined: plan.executionStats.totalKeysExamined, executionTimeMillis: plan.executionStats.executionTimeMillis, winningPlan: plan.queryPlanner.winningPlan });
  }

  print('\n15 CONTROLE DES MONTANTS');
  const montantMensuel = mensuel.reduce((total, ligne) => total + ligne.montantMillimes, 0);
  const montantPlateformes = parPlateforme.reduce((total, ligne) => total + ligne.montantMillimes, 0);
  if (montantMensuel !== montantPlateformes || montantMensuel !== (resume[0]?.montantMillimes || 0)) throw new Error('Les bilans ne correspondent pas.');
  printjson({ montantMensuel, montantPlateformes, verification: 'OK' });

  print('\n16 MODIFICATION DE STATUT DU SITE - NON EXECUTEE AUTOMATIQUEMENT');
  globalThis.modifierStatutTunExpress = async function(identifiant, ancienStatut, nouveauStatut) {
    const statuts = ['en_attente', 'confirmee', 'en_cours', 'livree', 'annulee'];
    if (typeof identifiant !== 'string' || !/^[a-f\d]{24}$/i.test(identifiant) || !statuts.includes(ancienStatut) || !statuts.includes(nouveauStatut)) throw new Error('Identifiant ou statut invalide.');
    return await commandes.findOneAndUpdate(
      { _id: ObjectId(identifiant), statut: ancienStatut },
      { $set: { statut: nouveauStatut, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
  };
  print('La fonction modifierStatutTunExpress est disponible apres load() dans une session mongosh.');
  print('Elle modifie reellement la commande uniquement si vous l\'appelez explicitement.');
  if (exemple) print(`Exemple : await modifierStatutTunExpress("${exemple._id.toHexString()}", "${exemple.statut}", "confirmee")`);
  print('\nFIN - Aucune commande modifiee par cette demonstration.');
})();
