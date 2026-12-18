# Un chiffre d'affaires fiable pour le comité : de 25 fichiers CSV au tableau de bord Looker Studio

<a href="README.md"><img src="img/langue-fr-actif.svg" alt="FR · Français (langue affichée)" height="36"></a>&nbsp;<a href="README.en.md"><img src="img/langue-us.svg" alt="US · English" height="36"></a>

![Données synthétiques](https://img.shields.io/badge/donn%C3%A9es-synth%C3%A9tiques-1967d2)
![BigQuery](https://img.shields.io/badge/BigQuery-9%20vues%20de%20calcul-4285F4?logo=googlebigquery&logoColor=white)
![Looker Studio](https://img.shields.io/badge/Looker%20Studio-rapport%20du%20comit%C3%A9-4285F4?logo=looker&logoColor=white)
![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![Contrôles](https://img.shields.io/badge/contr%C3%B4les-13%2F13%20conformes-188038)

[Dashboard interactif](https://cnanaj-wq.github.io/Veloriax-habitat-lab/) · [Vidéo](https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html) · [Démarrage rapide](#démarrage-rapide) · [Architecture](#larchitecture) · [Documentation](docs/)

## Le projet en vidéo

<table>
  <tr>
    <td width="420" valign="top">
      <a href="https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html"><img src="img/video-fr.jpg" alt="Lire la vidéo du projet (40 secondes) : 129,93 M€ de chiffre d'affaires, 13 contrôles conformes, 25 tables chargées" width="420"></a>
    </td>
    <td valign="top">
      <a href="https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html"><b>129,93 M€ de chiffre d'affaires : peut-on le présenter au comité ?</b></a><br><br>
      Cédric NANA · Consultant Data Analytics<br>
      ▷ 0:40 · vidéo sans voix off<br><br>
      Du besoin métier au tableau de bord : modéliser, charger dans BigQuery, contrôler chaque total, restituer dans Looker Studio.
    </td>
  </tr>
</table>

**Voir le dashboard interactif : https://cnanaj-wq.github.io/Veloriax-habitat-lab/**

![Immobilier et assurance : du besoin métier au tableau de bord du comité](img/fil-du-projet.png)

Schémas modifiables sur excalidraw.com (Menu > Ouvrir) : [fil du projet](design/fil-du-projet.excalidraw) · [architecture](design/architecture.excalidraw).

## Choisis ta prochaine étape

| Tu veux… | Va ici |
|---|---|
| Voir le résultat en une minute | [la vidéo](https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html) puis [le dashboard](https://cnanaj-wq.github.io/Veloriax-habitat-lab/) |
| Comprendre le modèle de données | [docs/modele.md](docs/modele.md) |
| Rejouer le chargement BigQuery | [Démarrage rapide](#démarrage-rapide) puis [docs/phase2-bigquery.md](docs/phase2-bigquery.md) |
| Vérifier une définition d'indicateur | [docs/indicateurs.md](docs/indicateurs.md) et [les vues SQL](sql/bigquery/mart/vues_reporting.sql.tpl) |
| Réutiliser le générateur de données | [src/](src/) |

## Le projet

**Veloriax Habitat est une société entièrement fictive.** Elle vend des logements neufs, loue des lots et assure
des particuliers et des professionnels. Ce dépôt construit sa chaîne de reporting de bout en bout : un jeu de
données synthétiques de 25 tables, son chargement dans BigQuery, les calculs et les contrôles, puis le rapport
Looker Studio présenté au comité.

Ce dépôt contient aussi la version web du rapport : les mêmes chiffres, extraits des mêmes vues BigQuery,
consultables en ligne sans compte Google.

## Le besoin métier

Le comité de direction regarde trois chiffres chaque mois. Il veut les comparer à l'an dernier et savoir s'il
peut s'y fier. Le projet répond à trois questions :

1. Combien avons-nous vendu et facturé depuis le 1er janvier, par rapport à la même période de l'an dernier ?
2. D'où vient le chiffre d'affaires : quelles régions, quelles activités ?
3. Ces chiffres sont-ils justes et à jour au moment où on les présente ?

Le point de départ : 2 219 346 lignes réparties dans 25 fichiers, trois métiers (vente, location, assurance) qui
n'ont ni le même rythme ni la même unité, et aucune définition écrite du chiffre d'affaires.

## La solution mise en place

| Étape | Ce qui a été fait | Outil |
|---|---|---|
| Modéliser | 25 tables reliées : programmes, lots, ventes, baux, quittances, encaissements, contrats, primes, sinistres ; dictionnaire et règles de jointure | Python, CSV |
| Charger | Les 25 tables chargées telles quelles, colonnes en texte, schémas fixés à l'avance, sans autodétection | BigQuery `veloriax_raw` |
| Calculer | 9 vues : ventes nettes, location mensuelle, primes, sinistres, chiffre d'affaires, rapport sinistres / primes, date de chargement | BigQuery `veloriax_mart` |
| Contrôler | 13 totaux comparés à une référence calculée en Python, à 0,005 € près | Python |
| Restituer | 4 indicateurs comparés à N-1, 4 graphiques, pastille de fraîcheur | Looker Studio, version web |

Autour de la chaîne, des garanties de confiance :

- **Données brutes intactes :** rien n'est corrigé au chargement. Une valeur illisible reste visible et se
  traite dans les vues, avec une règle écrite.
- **Réconciliation :** chaque vue est recalculée et comparée à la référence ; un seul écart bloque la publication.
- **Fraîcheur visible :** la date du dernier chargement s'affiche sur le rapport ; la pastille passe au rouge
  après 24 heures.
- **Définitions écrites :** chaque indicateur a sa règle dans [docs/indicateurs.md](docs/indicateurs.md).

## L'architecture

![Architecture : fichiers CSV, BigQuery, Looker Studio et version web](img/architecture.png)

```mermaid
flowchart TD
  gen["Générateurs Python<br/>25 fichiers CSV · 2,22 M lignes<br/>manifeste et empreintes"] --> raw

  subgraph BQ["BigQuery · projet GCP du lab, région EU"]
    raw[("veloriax_raw<br/>25 tables en texte")] --> mart["veloriax_mart<br/>9 vues de calcul"]
  end

  ref["Référence Python<br/>results/looker_reference.json"] --> ctrl{"13 totaux<br/>conformes ?"}
  mart --> ctrl
  mart --> looker["Looker Studio<br/>rapport du comité"]
  ctrl -- Oui --> site["scripts/construire_site.py<br/>data.js"]
  site --> web["Version web<br/>GitHub Pages"]
  ctrl -- Non --> stop["Publication bloquée<br/>la version certifiée reste affichée"]
```

- **Une seule source de calcul :** Looker Studio et la version web lisent les mêmes vues BigQuery ; aucun outil
  ne recalcule de son côté.
- **Le chargement ne juge pas :** la couche brute garde le texte des fichiers ; le typage et les jointures se
  font dans les vues, où ils sont relus et testés.
- **Un script, une commande :** `scripts/bigquery_load_all.py` charge les 25 tables, crée les vues et lance le
  contrôle ; il s'arrête au premier écart.

### Scénarios de fonctionnement

| Situation | Ce qui se passe | Ce que voit le comité |
|---|---|---|
| Chargement complet et contrôles conformes | Les vues sont recréées, le contrôle affiche « Contrôle OK » | Les chiffres à jour, pastille verte |
| Un total diverge de la référence | Le script s'arrête et liste les écarts ; `construire_site.py` refuse de produire un site publiable | La dernière version certifiée, avec sa date |
| Une vente ou une prime sans région | Le contrôle `ventes_sans_region` ou `primes_sans_region` passe à « écart » | Rien de nouveau tant que la règle n'est pas corrigée |
| Plus de 24 heures sans chargement | Les chiffres ne changent pas | Pastille rouge et mention « données périmées » |

## Le logigramme de publication

```mermaid
flowchart TD
  A["Nouveau lot de fichiers"] --> B{"25 fichiers présents,<br/>empreintes conformes ?"}
  B -- Non --> R["Lot refusé<br/>la version certifiée reste affichée"]
  B -- Oui --> C["Chargement dans veloriax_raw"]
  C --> D["Recréation des 9 vues"]
  D --> E{"13 totaux conformes<br/>à 0,005 € près ?"}
  E -- Non --> R
  E -- Oui --> F["Publication : Looker Studio<br/>et version web"]
  F --> G{"Dernier chargement<br/>il y a plus de 24 h ?"}
  G -- Oui --> H["Pastille rouge<br/>« données périmées »"]
  G -- Non --> I["Pastille verte"]
```

| Contrôle | Référence | Rôle |
|---|---:|---|
| Lignes de ventes | 60 000 | Aucun événement perdu au chargement |
| Ventes nettes du 01/01 au 27/09/2026 | 3 555 346 262,84 € | Le KPI historique du comité |
| Quittancé TTC | 499 020 810,55 € | Base du chiffre d'affaires location |
| Primes acquises | 15 340 970,80 € | Base du chiffre d'affaires assurance |
| Chiffre d'affaires TTC | 514 361 781,35 € | Le nouvel indicateur, 2023 à 2026 |
| Charge des sinistres | 2 055 921,04 € | Le rapport sinistres / primes |
| Ventes et primes sans région | 0 | Aucun montant hors des graphiques par région |

Le tableau complet des 13 contrôles est sur la page « Fiabilité des chiffres » du dashboard.

## L'impact métier

- **Un chiffre d'affaires défini et comparable :** 129,93 M€ en 2026, contre 129,98 M€ en 2025 (-0,03 %), dont
  97,2 % de loyers, charges et taxes quittancés et 2,8 % de primes d'assurance.
- **Les ventes suivies à côté, sans confusion :** 4,83 Md€ de ventes nettes en 2026 (+0,48 %), 13 836
  réservations (+0,70 %) et 1 290 annulations (+3,45 %), affichées en rouge parce qu'une hausse est mauvaise.
- **La location sous contrôle :** taux d'occupation de 87,0 %, 98,5 % des loyers encaissés, 1,88 M€ d'impayés
  en 2026.
- **L'assurance lisible par produit :** rapport sinistres / primes de 13,8 % en 2026, porté par la garantie
  loyers impayés (26,1 %).
- **Des chiffres qui ne se discutent plus :** les 13 totaux de BigQuery sont identiques à la référence Python, et
  le rapport Looker Studio affiche les mêmes valeurs que la version web.

Ces résultats viennent de données synthétiques : c'est un démonstrateur, pas un cas client. Les ratios ne
représentent aucun marché. Le chiffre d'affaires (quittancé TTC + primes acquises) est une hypothèse de
laboratoire à faire valider par un contrôleur de gestion. Les primes sont datées au premier jour du trimestre,
ce qui crée les pics de janvier, avril, juillet et octobre.

## Le dashboard en ligne

- Trois pages : Synthèse, Location et assurance, Fiabilité des chiffres.
- Filtres Année et « Jusqu'à fin de mois », comparaison automatique à la même période de N-1.
- Un clic sur une région filtre tout le rapport, comme dans Looker Studio.
- La pastille de fraîcheur est calculée à l'ouverture de la page.

Le site est écrit en HTML, CSS et JavaScript, sans bibliothèque externe. Pour l'essayer sur votre ordinateur :
téléchargez le dépôt, lancez `python -m http.server` dans le dossier, puis ouvrez http://localhost:8000.

## Démarrage rapide

Prérequis : Python 3 ; pour BigQuery, Google Cloud CLI et un projet GCP (le bac à sable suffit).

```bash
python scripts/unpack_dataset.py data        # extraire et vérifier l'archive
python scripts/validate_dataset.py data      # volumes, empreintes, clés et périodes
python scripts/bigquery_load_all.py MON_PROJET_GCP          # 25 tables, 9 vues, contrôle
python scripts/construire_site.py MON_PROJET_GCP            # data.js du dashboard
```

Le dernier script n'écrit un site publiable que si les 13 contrôles sont conformes. Pour régénérer le même jeu
de données : `python src/generate.py --out data` puis `python src/extend_assurance.py --data data`.

## Plan du dépôt

```
index.html  style.css  app.js  data.js   dashboard web (GitHub Pages)
video.html  video/                       vidéo de 40 s
datasets/                                archive segmentée, manifeste et empreintes
src/                                     générateurs Python du jeu de données
schema/bigquery/raw/                     schémas des 25 tables brutes
sql/bigquery/                            vues de reporting et contrôles
scripts/                                 extraction, validation, chargement, contrôle, site
results/                                 références attendues des contrôles
docs/                                    modèle, indicateurs, architecture, phases
design/  img/                            schémas Excalidraw et images
apps/  prompts/                          prototype Ops Navigator et prompts associés
```

## Documentation

[Modèle et dictionnaire](docs/modele.md) · [Indicateurs et contrôles](docs/indicateurs.md) ·
[Architecture cible](docs/architecture.md) · [Chargement](docs/import.md) ·
[Phase 1 : KPI du comité](docs/phase1-ca-comite.md) · [Phase 2 : BigQuery](docs/phase2-bigquery.md) ·
[Ops Navigator](docs/experience-ops-navigator.md)

## Limites

- Le rapport Looker Studio lit un projet GCP de démonstration : il n'est pas public et s'arrêtera avec la période
  d'essai. La version web reste consultable : ses chiffres sont figés au dernier extrait.
- La pastille de fraîcheur de la version web est rouge : le dernier chargement date du 10/12/2026.
- Le chargement est lancé à la main ; aucun ordonnanceur ni Cloud Storage n'est déployé.
- Snowflake, Qlik Sense et Ops Navigator figurent dans l'[architecture cible](docs/architecture.md) mais ne sont
  pas réalisés dans ce dépôt.

## Source des données

Données synthétiques produites par les générateurs Python du dépôt (`src/`), déterministes, de janvier 2023 à
décembre 2026. Aucune donnée d'un client, d'un promoteur ou d'un assureur réel n'a été reprise. Conditions de
partage proposées : [LICENSE-PROPOSAL.md](LICENSE-PROPOSAL.md).

## Licence

Pas encore de licence attribuée : les conditions proposées (MIT pour le code, CC0 pour les données synthétiques)
sont décrites dans [LICENSE-PROPOSAL.md](LICENSE-PROPOSAL.md) et attendent la validation du titulaire.
[Contribuer](CONTRIBUTING.md) · [Sécurité](SECURITY.md) · [Journal des changements](CHANGELOG.md)

## Auteur

**Cédric NANA**, consultant Data Analytics : BI, Qlik, data engineering.
