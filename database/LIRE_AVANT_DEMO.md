# Requêtes MongoDB utilisées par TunExpress

`requetes_site.mongosh.js` reprend les requêtes et pipelines du backend sous une forme exécutable dans mongosh. Les paramètres de démonstration sont fixés pour pouvoir expliquer les résultats à l'oral. Les résultats viennent de votre base existante, sans réimportation des données.

## Exécution sur Windows

Ouvrir PowerShell dans le dossier TunExpress extrait :

```powershell
mongosh "mongodb://127.0.0.1:27017/tunexpress_bd" --file ".\database\requetes_site.mongosh.js"
```

Le script affiche les résultats et crée les index applicatifs s'ils manquent. Il ne modifie aucun statut. Pour présenter les requêtes une par une, ouvrir le fichier dans VS Code et montrer les sections numérotées avec leur résultat dans le terminal.

Une session interactive permet également de charger la démonstration :

```powershell
mongosh "mongodb://127.0.0.1:27017/tunexpress_bd"
```

Puis, à l'intérieur de mongosh, depuis le dossier TunExpress :

```javascript
load('./database/requetes_site.mongosh.js')
```

Attendre l'affichage FIN avant la suite. Pour copier un seul pipeline, conserver ses variables préalables (`base`, `totalExpression`, `joinClient`, `selectionDashboard`, etc.) dans la même session, ou présenter le fichier complet avec ses sections. Les requêtes de production sont dans les fichiers indiqués ci-dessous.

## Correspondance avec l'interface

| Section du script | Fonction du site | Code de production |
| --- | --- | --- |
| 02 | Catalogue, clients, options des filtres | server/src/app.js, GET /api/meta |
| 03 | Commandes filtrées, tri, pagination, nom du client, total historique | server/src/app.js, GET /api/commandes ; server/src/domain.js |
| 04 et 05 | Recherche par numéro, sélection d'une plateforme | server/src/domain.js, filters et orderFilter |
| 06 | Détail d'une commande et références aux produits et plateformes | server/src/app.js, GET /api/commandes/:id |
| 07 | Cartes du dashboard | server/src/analytics.js, summary |
| 08 | Graphique mensuel | server/src/analytics.js, monthly |
| 09 | Top 10 des produits | server/src/analytics.js, products |
| 10 | Montants et commandes par plateforme | server/src/analytics.js, platforms |
| 11 | Top 5 des clients | server/src/analytics.js, clients |
| 12 | Répartition des statuts renvoyée par l'API | server/src/analytics.js, statuses |
| 13 | Index au démarrage | server/src/db.js, ensureIndexes |
| 14 et 15 | Contrôles pour la soutenance | server/scripts/verify.js |
| 16 | Bouton Enregistrer le nouveau statut | server/src/app.js, PATCH /api/commandes/:id/statut |

## Points à expliquer

`$match` sélectionne les documents ; `$lookup` joint les collections par ObjectId ; `$unwind` traite les lignes imbriquées ; `$group` calcule les indicateurs. `$map`, `$multiply` et `$sum` calculent les montants avec les prix historiques en millimes. `$sort`, `$skip` et `$limit` assurent le tri et la pagination.

Le dashboard utilise initialement les commandes livrées. Les mois sont calculés en UTC selon la date de commande. `$addToSet` évite de compter deux fois une commande dans la même plateforme ; une commande peut cependant appartenir à plusieurs plateformes. Seuls les montants, pas les nombres de commandes par plateforme, s'additionnent au total général.

`findOneAndUpdate` utilise l'ancien statut dans son filtre afin de détecter une modification concurrente. Le pilote Node emploie en plus `includeResultMetadata: false` ; cette option propre au pilote est omise dans l'exemple mongosh. Si la fonction de démonstration renvoie null, le document est introuvable ou son statut a déjà changé ; l'API distingue ces cas avec une lecture complémentaire.

Pour la soutenance, montrer d'abord une commande brute dans Compass, puis la requête correspondante dans ce fichier, puis le résultat dans le site. Le projet illustre un traitement de documents NoSQL et les agrégations sur 10 000 commandes. Il utilise une instance MongoDB locale ; il ne met pas en œuvre de cluster distribué ni de sharding.
