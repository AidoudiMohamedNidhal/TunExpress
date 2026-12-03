# TunExpress

Application locale MongoDB, Express, React et Node.js pour le suivi des achats AliExpress, SHEIN et Temu. Interface et messages en français. La base existante `tunexpress_bd` est réutilisée : aucun effacement ni réinitialisation au démarrage.

## Démarrage Windows

1. Installer Node.js **22.12 ou plus récent** (Node 24 LTS convient) et démarrer MongoDB Community sur le port 27017.
2. Extraire complètement le ZIP dans un dossier accessible en écriture.
3. Double-cliquer sur `DEMARRER.cmd`. La première installation nécessite Internet.
4. Ouvrir **http://127.0.0.1:4000**. Garder la fenêtre ouverte ; Ctrl+C arrête l'application.

Le lanceur installe les versions verrouillées, construit React et démarre Express. Le même serveur fournit l'interface et `/api` : aucun service distant ni clé API. La base attend les quatre collections du rapport. Les index sont créés au démarrage sans modifier les documents.

Alternative PowerShell, dans le dossier extrait :

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Pour développer : `npm.cmd run dev`, puis http://127.0.0.1:4000. Le serveur redémarre et l'interface est reconstruite à chaque modification ; recharger la page pour voir les changements React.

Configuration facultative : copier `server/.env.example` vers `server/.env`, puis modifier l'URI, le nom de base ou le port. L'interface et l'API partagent toujours le port Express choisi. Par défaut l'écoute est limitée à la machine locale.

## Ce que fait le projet

- Tableau de bord : nombre de commandes, valeur des articles, quantité et panier moyen ; graphique mensuel avec tableau des valeurs ; répartition par plateforme ; top 10 des produits et top 5 des clients.
- Statistiques filtrables par statut et dates ; **livrées** sélectionnées initialement. « Tous les statuts » inclut aussi les annulations : il s'agit alors de valeur d'articles, pas de revenu encaissé.
- Commandes : recherche par numéro, filtres par statut, dates, client, plateforme et produit ; tri par date ; pagination de 10 à 100 lignes ; détail avec client, produits, plateforme et prix historiques.
- Modification du statut : l'utilisateur sélectionne explicitement le nouveau statut puis enregistre. L'ancien statut est vérifié pour éviter d'écraser une modification concurrente. Pour cet atelier, tous les passages entre les cinq statuts sont autorisés, y compris les corrections d'une livraison.
- Répertoires clients et produits consultables et recherchables. Les métadonnées sont limitées à 1 000 documents par collection, adapté au jeu de 500 clients et 120 produits.
- États de chargement, absence de résultat, erreurs de connexion, nouvelle tentative et fenêtre de détail accessible au clavier.

## Modèle et règles de calcul

Les noms et types restent ceux du seed : `clientId`, `dateCommande` BSON Date, `lignes[].produitId`, `quantite`, `prixUnitaireMillimes`, `produits.plateformeId`. Les identifiants sont des ObjectId. Le prix catalogue n'est jamais utilisé pour recalculer une commande existante.

Les entiers sont conservés en millimes ; l'affichage divise par 1 000, avec trois décimales. Les dates sont interprétées en UTC et le dernier jour est inclus jusqu'à minuit du jour suivant (borne exclusive). Les mois représentent les dates de commande, pas les dates effectives de livraison, qui ne sont pas stockées.

Une commande peut mélanger plusieurs plateformes. Le filtre plateforme trouve les commandes contenant au moins un produit de cette plateforme ; le montant dans la liste reste celui de **toute la commande**. Dans le bilan par plateforme, seules les lignes de chaque plateforme sont additionnées. Les montants mensuels et par plateforme se réconcilient, mais les nombres de commandes par plateforme ne s'additionnent pas, car une commande peut apparaître plusieurs fois. Le top produits regroupe par ObjectId, donc deux produits de même nom sur des plateformes différentes restent distincts. Les mois sans commandes sont absents du graphique.

## API

| Méthode | Route | Résultat |
| --- | --- | --- |
| GET | `/api/health` | Ping MongoDB et nom de base |
| GET | `/api/meta` | Statuts, clients, produits et plateformes |
| GET | `/api/commandes` | `{items,total,page,limit,pages}` |
| GET | `/api/commandes/:id` | Détail, client, produits, plateformes et total |
| PATCH | `/api/commandes/:id/statut` | Corps JSON `{ "statut": "confirmee", "ancienStatut": "en_attente" }` |
| GET | `/api/analytics` | `summary`, `monthly`, `products`, `platforms`, `clients`, `statuses` |

Paramètres de liste : `recherche`, `statut` (ou `tous`), `debut`, `fin` (AAAA-MM-JJ), `clientId`, `plateformeId`, `produitId`, `page`, `limit`, `tri` (`recent` ou `ancien`). Les statistiques acceptent uniquement statut et dates. Les erreurs renvoient `{error}` : 400 validation, 404 introuvable, 409 conflit de statut, 500 erreur serveur. Pagination stable par date puis ObjectId.

## Vérifications

```powershell
npm.cmd test
npm.cmd run test:integration
npm.cmd run indexes
npm.cmd run verify
```

Les tests unitaires n'ont pas besoin de MongoDB. Les tests d'intégration utilisent une **base temporaire séparée** `tunexpress_test_<pid>_<date>`, supprimée à la fin ; ils ne modifient pas `tunexpress_bd`. Ils vérifient pagination, références, calculs avec des prix historiques différents du catalogue, commandes mixtes, limites UTC, filtres, validation, mise à jour et conflit de statut, et plans d'index.

`verify` lit la base configurée, affiche ses effectifs, contrôle les références clients et l'égalité des montants mensuels et plateformes, puis compare un scan naturel et `idx_statut_date_id` avec `explain('executionStats')`. Exécuter `indexes` d'abord si l'application n'a encore jamais démarré. Les résultats dépendent des modifications de statut réalisées depuis le seed ; le script ne force aucun chiffre prédéterminé.

Index : statut/date/id, date/id, numéro, client/date, produit imbriqué et plateforme du produit. La recherche de sous-chaîne par numéro peut nécessiter un scan ; l'index numéro ne garantit pas l'accélération d'une expression régulière non ancrée. Aucun index unique ajouté sur les données existantes.

## Dépannage

- `ECONNREFUSED` : vérifier que le service MongoDB est démarré et que `mongodb://127.0.0.1:27017/tunexpress_bd` s'ouvre dans Compass.
- `EADDRINUSE` : fermer l'autre application du port 4000 ou configurer `PORT` dans `server/.env`.
- PowerShell bloque `npm.ps1` : utiliser les commandes `npm.cmd` indiquées ici.
- Base vide : vérifier `MONGODB_DB`. Le seed de secours est dans `database/seed_tunexpress.js`. Il n'est jamais lancé automatiquement. Pour une nouvelle base de démonstration uniquement : `mongosh "mongodb://127.0.0.1:27017/tunexpress_bd" --file ".\database\seed_tunexpress.js"`.
- Après modification du code React : relancer `npm.cmd run build` puis redémarrer `npm.cmd start`.

## Portée pédagogique

Application de démonstration locale sans authentification. La création/suppression de commandes, les paiements, le stock, les comptes utilisateurs et le déploiement public ne font pas partie de cette version. Les consultations et mises à jour de statut demandées sont implémentées. Ne pas exposer le serveur sur Internet sans contrôle d'accès. Le rapport Word existant reste inchangé, selon votre demande.

## Structure

`client/src` contient l'interface React et les styles. `server/src` contient les routes Express, les validations et les pipelines MongoDB ; `server/test` les tests ; `server/scripts` les contrôles ; `database` le seed de secours. `package-lock.json` verrouille les dépendances. Le ZIP n'inclut pas `node_modules`.

L'interface est compilée par esbuild. Documentation : [pilote MongoDB](https://www.mongodb.com/docs/drivers/node/current/), [Express](https://expressjs.com/), [React](https://react.dev/), [esbuild](https://esbuild.github.io/).
