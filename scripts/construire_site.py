#!/usr/bin/env python3
"""Construire data.js (site GitHub Pages) à partir des vues BigQuery veloriax_mart.

Lecture seule : quelques agrégats par mois et par région, aucune donnée ligne à ligne.
Les requêtes ne renvoient que des codes ASCII ; les libellés viennent de REGIONS ci-dessous
(bq.cmd sous Windows relit les sorties dans la page de codes locale).

    python scripts/construire_site.py MON_PROJET_GCP
"""

import argparse
import csv
import json
import re
import shutil
import subprocess
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT_ID = re.compile(r"[a-z][a-z0-9-]{4,28}[a-z0-9]", re.ASCII)
TOLERANCE_EUR = 0.005

REGIONS = {
    "ARA": "Auvergne-Rhône-Alpes", "BRE": "Bretagne", "HDF": "Hauts-de-France", "IDF": "Île-de-France",
    "NAQ": "Nouvelle-Aquitaine", "OCC": "Occitanie", "PACA": "Provence-Alpes-Côte d'Azur", "PDL": "Pays de la Loire",
}
CODES = list(REGIONS)

REQUETES = {
    "ventes": """
        SELECT FORMAT_DATE('%Y-%m', date_evenement) AS m, region_code AS r,
               ROUND(SUM(montant_eur), 2) AS net, SUM(nb_reservations) AS res, SUM(nb_annulations) AS ann
        FROM `{p}.veloriax_mart.v_ventes` GROUP BY m, r ORDER BY m, r""",
    "ca": """
        SELECT FORMAT_DATE('%Y-%m', date_ca) AS m, r.region_code AS r, activite AS a,
               ROUND(SUM(ca_ttc_eur), 2) AS ttc, ROUND(SUM(ca_ht_eur), 2) AS ht
        FROM `{p}.veloriax_mart.v_chiffre_affaires` c
        LEFT JOIN `{p}.veloriax_mart.ref_region` r USING (region)
        GROUP BY m, r, a ORDER BY m, r, a""",
    "location": """
        SELECT FORMAT_DATE('%Y-%m', mois) AS m, region_code AS r, SUM(lot_mois) AS lots, SUM(lot_occupe) AS occ,
               ROUND(SUM(IFNULL(quittance_ttc_eur, 0)), 2) AS q, ROUND(SUM(IFNULL(encaisse_eur, 0)), 2) AS e,
               ROUND(SUM(impaye_eur), 2) AS imp
        FROM `{p}.veloriax_mart.v_location_mensuelle` GROUP BY m, r ORDER BY m, r""",
    "sp": """
        SELECT FORMAT_DATE('%Y-%m', trimestre) AS t, produit_code AS pc,
               ROUND(SUM(primes_acquises_eur), 2) AS primes, SUM(nb_sinistres) AS nb,
               ROUND(SUM(charge_sinistres_eur), 2) AS charge
        FROM `{p}.veloriax_mart.v_sp_trimestre` GROUP BY t, pc ORDER BY t, pc""",
    "tables": """
        SELECT table_id AS t, row_count AS n FROM `{p}.veloriax_raw.__TABLES__` ORDER BY t""",
    "rechargement": """
        SELECT FORMAT_DATETIME('%Y-%m-%dT%H:%M:%S', dernier_rechargement) AS d, heures_depuis_rechargement AS h
        FROM `{p}.veloriax_mart.v_rechargement`""",
}


def bq_json(bq, project, location, sql):
    res = subprocess.run([bq, f"--project_id={project}", f"--location={location}", "query",
                          "--use_legacy_sql=false", "--format=json", "--max_rows=100000"],
                         input=sql, text=True, capture_output=True, check=False, encoding="utf-8")
    if res.returncode != 0:
        raise SystemExit(f"Échec BigQuery :\n{res.stdout}\n{res.stderr}")
    debut = res.stdout.find("[")
    return json.loads(res.stdout[debut:])


def region(code):
    return CODES.index(code) if code in REGIONS else -1


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("project_id")
    parser.add_argument("--location", default="EU")
    parser.add_argument("--out", type=Path, default=ROOT / "data.js")
    args = parser.parse_args()
    if not PROJECT_ID.fullmatch(args.project_id):
        parser.error("project_id invalide")
    bq = shutil.which("bq") or shutil.which("bq.cmd")
    if not bq:
        raise SystemExit("Commande bq introuvable : installer Google Cloud CLI.")

    q = {k: bq_json(bq, args.project_id, args.location, v.format(p=args.project_id)) for k, v in REQUETES.items()}
    ctrl_sql = (ROOT / "sql/bigquery/mart/controles_reporting.sql.tpl").read_text(encoding="utf-8")
    observe = bq_json(bq, args.project_id, args.location, ctrl_sql.replace("{{PROJECT_ID}}", args.project_id))[0]
    reference = json.loads((ROOT / "results/looker_reference.json").read_text(encoding="utf-8"))

    controles = []
    for cle, attendu in reference.items():
        if cle in observe:
            valeur = float(observe[cle])
            controles.append([cle, attendu, valeur, abs(valeur - float(attendu)) <= TOLERANCE_EUR])
    for cle in ("ventes_sans_region", "primes_sans_region"):
        controles.append([cle, 0, int(observe[cle]), int(observe[cle]) == 0])

    produits = sorted({l["pc"] for l in q["sp"]})
    # Libellés lus dans le jeu de données (python scripts/unpack_dataset.py data), sinon le code.
    source_produits = ROOT / "data/dim_produit_assurance.csv"
    libelles = {}
    if source_produits.exists():
        with source_produits.open(encoding="utf-8", newline="") as f:
            libelles = {l["produit_code"]: l["libelle"] for l in csv.DictReader(f)}
    donnees = {
        "genere_le": date.today().isoformat(),
        "source": "BigQuery veloriax_mart (vues de reporting)",
        "regions": [REGIONS[c] for c in CODES],
        "activites": ["Location", "Assurance"],
        "produits": [libelles.get(c, c) for c in produits],
        "ventes": [[l["m"], region(l["r"]), float(l["net"]), int(l["res"]), int(l["ann"])] for l in q["ventes"]],
        "ca": [[l["m"], region(l["r"]), 0 if l["a"] == "Location" else 1, float(l["ttc"]), float(l["ht"])]
               for l in q["ca"]],
        "location": [[l["m"], region(l["r"]), int(l["lots"]), int(l["occ"]), float(l["q"]), float(l["e"]),
                      float(l["imp"])] for l in q["location"]],
        "sp": [[l["t"], produits.index(l["pc"]), float(l["primes"]), int(l["nb"]), float(l["charge"])]
               for l in q["sp"]],
        "tables": [[l["t"], int(l["n"])] for l in q["tables"]],
        "rechargement": q["rechargement"][0]["d"],
        "controles": controles,
    }
    args.out.write_text("// Données générées par scripts/construire_site.py depuis BigQuery · données synthétiques\n"
                        "window.VH = " + json.dumps(donnees, ensure_ascii=False, separators=(",", ":")) + ";\n",
                        encoding="utf-8")
    ok = sum(c[3] for c in controles)
    print(f"{args.out.name} : {args.out.stat().st_size // 1024} Ko · {len(donnees['tables'])} tables · "
          f"contrôles {ok}/{len(controles)} conformes")
    if ok != len(controles):
        raise SystemExit("Des contrôles divergent : data.js écrit mais à ne pas publier.")


if __name__ == "__main__":
    main()
