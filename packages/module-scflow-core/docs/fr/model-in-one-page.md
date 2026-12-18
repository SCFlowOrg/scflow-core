# Le modèle en une page

Un modèle de flux de la supply chain est une carte du fonctionnement d'une supply chain. Il répond à quatre questions : **qui** est dans le réseau, **quoi** circule ou est détenu, **comment** cela circule, et **à quel niveau de détail** on le regarde. Cette page donne tout le modèle avec un seul exemple, une usine qui approvisionne un client par un entrepôt. Rien ici ne demande l'application : c'est le vocabulaire qu'elle affiche.

## Acteurs, items et flux

```text
 Fournisseur ──── Composant ────▶ Usine ──── Produit fini ────▶ Entrepôt ──── Produit fini ────▶ Client
```

- Un **acteur** est un lieu où des choses sont détenues, consommées, produites ou mises en attente : un fournisseur, une usine, un entrepôt, un client, mais aussi un système ERP, une banque ou un prestataire de services.
- Un **item** est ce que le réseau fait circuler et détient, en tant que famille : un composant, un produit fini, une commande, une facture, une heure de maintenance. Ce n'est jamais une référence du catalogue.
- Un **flux** porte un item d'un acteur à un autre : une livraison, un transfert, un paiement.

Un acteur qui détient un item a un **item détenu**, le stock de cet item chez cet acteur : les composants à l'usine, les produits finis à l'entrepôt. Un flux part toujours d'un item détenu et arrive à un autre, ce qui permet à une carte de dire où se trouvent les stocks.

## Quatre sortes de flux sur une seule carte

Une supply chain ne fait pas circuler que des marchandises. Le modèle traite quatre **domaines de flux** de la même façon, pour que la supply chain, les opérations, l'informatique, la finance et le service lisent une seule carte.

| Domaine | Ce qui circule | Ce qui est détenu | Dans l'exemple |
| --- | --- | --- | --- |
| Physique | Produits, matières | Stocks | Les composants et les produits finis |
| Information | Commandes, messages, données | Files d'attente | La commande du client à l'entrepôt |
| Financier | Argent | Trésorerie, besoin en fonds de roulement | Le paiement du client à l'usine |
| Service | Unités de service | Charge en attente | L'installation faite chez le client |

Un item a exactement un domaine. Un flux prend le domaine de l'item qu'il porte : une commande et la livraison qu'elle déclenche sont sur la même carte, dans deux domaines.

## Transformations

Une **transformation** dit ce que fait un acteur : les items qu'il consomme et les items qu'il produit. L'usine consomme des composants et produit des produits finis. Une transformation fonctionne dans tous les domaines, elle décrit donc aussi un service construit sur des produits : des pièces détachées et des heures de technicien consommées, une réparation produite. Une **conversion** est la forme courte, un item transformé en un autre.

Les transformations relient les flux qui arrivent chez un acteur à ceux qui en partent.

## Types

Chaque acteur, item et flux a un **type** qui lui donne son sens métier : Usine, Client, Produit fini, Commande. Les types viennent de bibliothèques partagées, une bibliothèque de base par domaine. Un secteur ou une entreprise ajoute ses propres types sans changer le modèle. Les types rendent les cartes comparables d'un projet à l'autre.

## Niveaux

Un réseau se lit à plusieurs niveaux. L'usine est une case sur la carte du réseau entier. Ouvrez-la : son **intérieur** est un réseau plus fin, avec les lignes de production et les zones de stockage. Un acteur porte son détail en lui, et le stock de l'acteur est l'endroit où les deux niveaux se rejoignent. Dans un niveau, des **périmètres** regroupent les acteurs en couloirs, comme l'approvisionnement, la production ou la distribution, chacun lisible seul.

Un flux reste dans son niveau. Pour suivre un produit d'un fournisseur jusqu'à une ligne de production, il entre dans l'usine au niveau extérieur et atteint la ligne au niveau intérieur.

## Où le réseau commence et finit

Chaque item détenu a besoin d'une entrée et d'une sortie. Une **source** dit qu'un item entre dans le réseau depuis l'extérieur, comme ce que livre un fournisseur. Une **demande** dit qu'un item en sort, comme ce que consomme le client. Le **bilan** liste les items détenus qui n'ont pas d'entrée ou de sortie, ce qui montre en général ce qui manque sur la carte.

## Pour aller plus loin

- Où se trouve un acteur : un acteur peut être placé à un **lieu**, un site ou une ville avec ses coordonnées.
- Comment les flux voyagent : une **route** donne les arrêts dans l'ordre, l'horaire et les délais des flux qu'elle dessert.
- Le reste n'est ajouté que là où un projet en a besoin, comme le risque, le carbone ou le besoin en fonds de roulement, rattaché aux acteurs, aux flux et aux items sans changer le modèle ci-dessus.

Les règles précises de chaque concept sont dans [[scflow/concepts]].
