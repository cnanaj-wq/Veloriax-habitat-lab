# Contribuer

Les corrections et les idées sont les bienvenues.

## Signaler une anomalie ou proposer une idée

Ouvrez une issue avec le modèle proposé. Indiquez ce que vous avez lancé, ce que vous attendiez et ce que vous avez obtenu.

## Proposer une modification

1. Créez une branche à partir de `main`.
2. Lancez les contrôles avant de pousser :

   ```bash
   python scripts/unpack_dataset.py data
   python scripts/validate_dataset.py data
   node --check app.js
   ```

3. Si la modification touche une vue BigQuery, relancez `python scripts/bigquery_load_all.py <projet> --skip-load` : le contrôle doit afficher « Contrôle OK ».
4. Ouvrez une pull request qui explique le pourquoi du changement.

## Règles

- Aucune donnée personnelle, aucun secret, aucun identifiant de projet cloud.
- Tout chiffre ajouté à la documentation doit pouvoir être recalculé par une commande du dépôt.
- `data.js` se régénère avec `scripts/construire_site.py`, jamais à la main.
