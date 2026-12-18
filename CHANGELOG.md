# Journal des changements

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions : [SemVer](https://semver.org/lang/fr/).

## [Non publié]

### Ajouté
- Chargement des 25 tables dans BigQuery (`scripts/bigquery_load_all.py`) et 9 vues de reporting `veloriax_mart`.
- Vue `v_chiffre_affaires` : quittancé TTC + primes acquises (hypothèse de lab à valider) et contrôle associé.
- Contrôle de réconciliation des vues avec `results/looker_reference.json` (13 contrôles).
- Version web du rapport Looker Studio (GitHub Pages) générée par `scripts/construire_site.py`.
- Vidéo de 40 s, schémas Excalidraw, README français et anglais, fichiers de communauté et contrôle automatique.

### Corrigé
- Libellés accentués des régions et de la fraîcheur écrits en séquences `\u` : `bq` sous Windows relisait le SQL dans la mauvaise page de codes.

## [0.1.0] - 2026-09-29

### Ajouté
- Jeu de données synthétiques de 25 tables, générateurs, modèle, indicateurs et documentation.
- Référence locale du KPI « CA comité » et préparation du pilote BigQuery.
