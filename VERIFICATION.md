# Vérification du projet

Vérifications effectuées le 18 novembre 2026 avec l'instance MongoDB locale accessible pendant la préparation du projet.

## Données existantes

| Collection | Documents observés |
| --- | ---: |
| plateformes | 3 |
| clients | 500 |
| produits | 120 |
| commandes | 10 000 |

Les commandes existantes n'ont pas été modifiées par les tests. Les six index applicatifs ont été ajoutés (cinq sur commandes et un sur produits). Les écritures de test ont été réalisées dans une base temporaire distincte puis supprimées.

## Résultats observés

- 6 tests unitaires réussis : dates UTC, dates invalides, validation des statuts et paramètres, pagination, recherche littérale, ObjectId.
- 7 tests d'intégration réussis sur un vrai serveur MongoDB : pagination et jointures, filtres, agrégations, résultats vides, erreurs, modification atomique et conflit, comparaison des index.
- Construction de l'interface React réussie.
- Contrôle dans Microsoft Edge sans interface visible : dashboard, passage à la page suivante, recherche d'une commande, ouverture du détail, absence de résultat, remise à zéro des filtres, recherche des produits et des clients, filtre de dates statistiques et écran de 390 pixels. Aucune erreur JavaScript observée.
- Les bilans des commandes livrées par mois et par plateforme donnent le même montant : **1 276 557,000 DT** pour **1 955 commandes** et **14 771 articles**.
- Le détail CMD-00001 affiche **564,800 DT**, avec le client et les produits correspondants.
- Le filtre des commandes livrées d'octobre 2026 retourne 89 documents. `explain` examine **10 000 documents** avec le scan naturel et **89 documents / 89 clés** avec `idx_statut_date_id` ; le tri est couvert par cet index. Les temps dépendent du cache et de la machine.
- Le contrôle des références clients, produits et plateformes ne détecte pas de référence manquante.
- Contrôle des dépendances après simplification de la construction : **0 vulnérabilité signalée par npm audit** lors de l'installation finale. Ce résultat est daté et peut évoluer.

Les commandes reproductibles sont indiquées dans LISEZMOI.md. Les tests d'intégration exigent MongoDB. Le test de changement de statut ne touche pas aux 10 000 commandes du jeu existant. Les chiffres ci-dessus peuvent changer après une modification manuelle des données.
