// Atelier BD avancée — jeu de données fictif pour TunExpress.
// Exécution dans mongosh : load("C:/chemin/seed_tunexpress.js")

(async function initialiserTunExpress() {
  const base = db.getSiblingDB("tunexpress_bd");
  const nombreCommandes = 10000;
  const tailleLot = 1000;

  const gouvernorats = [
    "Tataouine", "Médenine", "Gabès", "Sfax", "Tunis", "Ariana",
    "Sousse", "Monastir", "Nabeul", "Kairouan", "Gafsa", "Bizerte",
    "Tozeur", "Kébili", "Mahdia", "Ben Arous", "Jendouba", "Le Kef",
    "Béja", "Siliana", "La Manouba", "Zaghouan", "Kasserine", "Sidi Bouzid",
  ];

  const catalogue = {
    Vêtements: ["T-shirt", "Sweat", "Pantalon", "Veste", "Chemise"],
    Accessoires: ["Sac à dos", "Montre", "Ceinture", "Portefeuille", "Lunettes"],
    Maison: ["Vase", "Tapis", "Coussin", "Boîte de rangement", "Lampe"],
    Électronique: ["Chargeur", "Câble USB", "Écouteurs", "Souris", "Hub USB"],
    Sport: ["Gourde", "Corde à sauter", "Tapis de yoga", "Élastique", "Genouillère"],
    Beauté: ["Trousse", "Brosse", "Pinceau", "Miroir", "Serre-tête"],
    Papeterie: ["Carnet", "Stylo", "Agenda", "Pochette", "Surligneur"],
    Chaussures: ["Baskets", "Sandales", "Chaussons", "Mocassins", "Bottines"],
  };

  // Une graine fixe rend les données reproductibles pour la soutenance.
  let graine = 20261117;
  function entierAleatoire(minimum, maximum) {
    graine = (graine * 16807) % 2147483647;
    return minimum + Math.floor((graine / 2147483647) * (maximum - minimum + 1));
  }

  // Les identifiants stables permettent de relancer le script sans doublons.
  function identifiant(type, numero) {
    return ObjectId(`7a4e2026${type}${numero.toString(16).padStart(14, "0")}`);
  }

  async function enregistrerLot(collection, documents) {
    const operations = documents.map(({ _id, ...champs }) => ({
      updateOne: {
        filter: { _id },
        update: { $setOnInsert: champs },
        upsert: true,
      },
    }));
    await collection.bulkWrite(operations, { ordered: false });
  }

  const plateformes = [
    { _id: identifiant("01", 1), nom: "AliExpress" },
    { _id: identifiant("01", 2), nom: "SHEIN" },
    { _id: identifiant("01", 3), nom: "Temu" },
  ];

  const clients = Array.from({ length: 500 }, (_, index) => {
    const numero = index + 1;
    return {
      _id: identifiant("02", numero),
      nom: `Client ${String(numero).padStart(3, "0")}`,
      gouvernorat: gouvernorats[entierAleatoire(0, gouvernorats.length - 1)],
    };
  });

  const produits = [];
  for (const plateforme of plateformes) {
    for (const [categorie, articles] of Object.entries(catalogue)) {
      for (const nom of articles) {
        produits.push({
          _id: identifiant("03", produits.length + 1),
          nom,
          categorie,
          plateformeId: plateforme._id,
          prixCatalogueMillimes: entierAleatoire(35, 1800) * 100,
        });
      }
    }
  }

  await enregistrerLot(base.plateformes, plateformes);
  await enregistrerLot(base.clients, clients);
  await enregistrerLot(base.produits, produits);

  const statuts = ["en_attente", "confirmee", "en_cours", "livree", "annulee"];
  const debut = Date.UTC(2025, 0, 1);
  const fin = Date.UTC(2026, 10, 1);
  const nombreMinutes = (fin - debut) / 60000;

  for (let premier = 1; premier <= nombreCommandes; premier += tailleLot) {
    const lot = [];
    const dernier = Math.min(premier + tailleLot - 1, nombreCommandes);

    for (let numero = premier; numero <= dernier; numero++) {
      const client = clients[entierAleatoire(0, clients.length - 1)];
      const dateCommande = new Date(debut + entierAleatoire(0, nombreMinutes - 1) * 60000);
      const statut = statuts[entierAleatoire(0, statuts.length - 1)];
      const nombreLignes = entierAleatoire(1, 5);
      const produitsChoisis = new Set();

      while (produitsChoisis.size < nombreLignes) {
        produitsChoisis.add(produits[entierAleatoire(0, produits.length - 1)]);
      }

      const lignes = Array.from(produitsChoisis, (produit) => ({
        produitId: produit._id,
        quantite: entierAleatoire(1, 4),
        prixUnitaireMillimes: produit.prixCatalogueMillimes,
      }));

      lot.push({
        _id: identifiant("04", numero),
        numero: `CMD-${String(numero).padStart(5, "0")}`,
        clientId: client._id,
        dateCommande,
        statut,
        lignes,
      });
    }

    await enregistrerLot(base.commandes, lot);
  }

  print("Collections dans tunexpress_bd :");
  printjson({
    plateformes: await base.plateformes.countDocuments({}),
    clients: await base.clients.countDocuments({}),
    produits: await base.produits.countDocuments({}),
    commandes: await base.commandes.countDocuments({}),
  });
})();
