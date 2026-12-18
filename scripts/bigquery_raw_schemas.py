#!/usr/bin/env python3
"""Écrire un schéma BigQuery raw (toutes colonnes STRING) par CSV, d'après les en-têtes."""

import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path, help="dossier des 25 CSV extraits")
    parser.add_argument("--out", type=Path, default=ROOT / "schema/bigquery/raw")
    args = parser.parse_args()
    files = sorted(args.data.glob("*.csv"))
    if len(files) != 25:
        parser.error(f"25 CSV attendus, {len(files)} trouvés dans {args.data}")
    args.out.mkdir(parents=True, exist_ok=True)
    for path in files:
        with path.open(encoding="utf-8", newline="") as handle:
            header = next(csv.reader(handle))
        lines = ",\n".join(f'  {{"name": "{col}", "type": "STRING"}}' for col in header)
        (args.out / f"{path.stem}.json").write_text(f"[\n{lines}\n]\n", encoding="utf-8")
    print(f"{len(files)} schémas écrits dans {args.out}")


if __name__ == "__main__":
    main()
