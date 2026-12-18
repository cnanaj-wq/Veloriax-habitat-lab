#!/usr/bin/env python3
"""Charger les 25 CSV dans BigQuery (veloriax_raw), créer les vues veloriax_mart et contrôler.

Prérequis : Google Cloud CLI installé (commande bq), `gcloud auth login` fait par l'utilisateur,
projet GCP existant (le bac à sable BigQuery suffit). Aucun secret n'est lu ni écrit ici.
"""

import argparse
import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT_ID = re.compile(r"[a-z][a-z0-9-]{4,28}[a-z0-9]", re.ASCII)
TOLERANCE_EUR = 0.005


def run(bq, *args, stdin=None):
    cmd = [bq, *args]
    print("+", " ".join(cmd[1:]))
    return subprocess.run(cmd, input=stdin, text=True, capture_output=True, check=False, encoding="utf-8")


def ensure_dataset(bq, project, location, dataset):
    if run(bq, f"--project_id={project}", "show", "--format=none", f"{project}:{dataset}").returncode == 0:
        return
    res = run(bq, f"--project_id={project}", f"--location={location}", "mk", "--dataset", f"{project}:{dataset}")
    if res.returncode != 0:
        raise SystemExit(f"{res.stdout}\n{res.stderr}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project_id", help="ID du projet GCP (pas le nom d'affichage)")
    parser.add_argument("--location", default="EU", help="EU par défaut ; identique pour les deux datasets")
    parser.add_argument("--data", type=Path, default=ROOT / "data")
    parser.add_argument("--skip-load", action="store_true", help="ne recréer que les vues et le contrôle")
    args = parser.parse_args()
    if not PROJECT_ID.fullmatch(args.project_id):
        parser.error("project_id invalide")
    bq = shutil.which("bq") or shutil.which("bq.cmd")
    if not bq:
        raise SystemExit("Commande bq introuvable : installer Google Cloud CLI puis rouvrir le terminal.")

    p = args.project_id
    ensure_dataset(bq, p, args.location, "veloriax_raw")
    ensure_dataset(bq, p, args.location, "veloriax_mart")

    if not args.skip_load:
        files = sorted(args.data.glob("*.csv"))
        if len(files) != 25:
            raise SystemExit(f"25 CSV attendus dans {args.data}, {len(files)} trouvés")
        for csv_path in files:
            schema = ROOT / "schema/bigquery/raw" / f"{csv_path.stem}.json"
            res = run(bq, f"--project_id={p}", f"--location={args.location}", "load", "--replace",
                      "--source_format=CSV", "--skip_leading_rows=1", "--allow_quoted_newlines",
                      "--encoding=UTF-8", f"{p}:veloriax_raw.{csv_path.stem}", str(csv_path), str(schema))
            if res.returncode != 0:
                raise SystemExit(f"Échec du chargement de {csv_path.name} :\n{res.stdout}\n{res.stderr}")

    for name in ("vues_reporting", "controles_reporting"):
        sql = (ROOT / f"sql/bigquery/mart/{name}.sql.tpl").read_text(encoding="utf-8").replace("{{PROJECT_ID}}", p)
        res = run(bq, f"--project_id={p}", f"--location={args.location}", "query", "--use_legacy_sql=false",
                  "--format=json", "--max_rows=10", stdin=sql)
        if res.returncode != 0:
            raise SystemExit(f"Échec de {name} :\n{res.stdout}\n{res.stderr}")
    got = json.loads(res.stdout)[0]
    ref = json.loads((ROOT / "results/looker_reference.json").read_text(encoding="utf-8"))
    bad = []
    for key, expected in ref.items():
        if key not in got:
            continue
        if abs(float(got[key]) - float(expected)) > TOLERANCE_EUR:
            bad.append(f"{key}: BigQuery {got[key]} / référence {expected}")
    for key in ("ventes_sans_region", "primes_sans_region"):
        if int(got[key]) != 0:
            bad.append(f"{key}: {got[key]}")
    if bad:
        raise SystemExit("Contrôle KO :\n" + "\n".join(bad))
    print("Contrôle OK : vues veloriax_mart réconciliées avec results/looker_reference.json")


if __name__ == "__main__":
    main()
