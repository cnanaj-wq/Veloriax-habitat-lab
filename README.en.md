# Revenue the board can trust: from 25 CSV files to a Looker Studio dashboard

<a href="README.md"><img src="img/langue-fr.svg" alt="FR · Français" height="36"></a>&nbsp;<a href="README.en.md"><img src="img/langue-us-actif.svg" alt="US · English (current language)" height="36"></a>

![MIT license](https://img.shields.io/badge/license-MIT-1967d2)
![Synthetic data](https://img.shields.io/badge/data-synthetic-1967d2)
![BigQuery](https://img.shields.io/badge/BigQuery-9%20reporting%20views-4285F4?logo=googlebigquery&logoColor=white)
![Looker Studio](https://img.shields.io/badge/Looker%20Studio-board%20report-4285F4?logo=looker&logoColor=white)
![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![Checks](https://img.shields.io/badge/checks-13%2F13%20passed-188038)

[Interactive dashboard](https://cnanaj-wq.github.io/Veloriax-habitat-lab/) · [Video](https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html) · [Quick start](#quick-start) · [Architecture](#architecture) · [Documentation (French)](docs/)

## The project in a video

<table>
  <tr>
    <td width="420" valign="top">
      <a href="https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html"><img src="img/video-en.jpg" alt="Watch the project video (40 seconds): €129.93M revenue, 13 checks passed, 25 tables loaded" width="420"></a>
    </td>
    <td valign="top">
      <a href="https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html"><b>€129.93M in revenue: can we show it to the board?</b></a><br><br>
      Cédric NANA · Data Analytics Consultant<br>
      ▷ 0:40 · silent video, French captions<br><br>
      From business need to dashboard: model the data, load it into BigQuery, check every total, report in Looker Studio.
    </td>
  </tr>
</table>

**See the interactive dashboard: https://cnanaj-wq.github.io/Veloriax-habitat-lab/**

![Real estate and insurance: from business need to the board dashboard](img/fil-du-projet.png)

Diagrams editable on excalidraw.com (Menu > Open): [project flow](design/fil-du-projet.excalidraw) · [architecture](design/architecture.excalidraw). Diagrams and dashboard are in French.

## Choose your next step

| You want to… | Go here |
|---|---|
| See the result in one minute | [the video](https://cnanaj-wq.github.io/Veloriax-habitat-lab/video.html) then [the dashboard](https://cnanaj-wq.github.io/Veloriax-habitat-lab/) |
| Understand the data model | [docs/modele.md](docs/modele.md) (French) |
| Replay the BigQuery load | [Quick start](#quick-start) then [docs/phase2-bigquery.md](docs/phase2-bigquery.md) |
| Check a KPI definition | [docs/indicateurs.md](docs/indicateurs.md) and [the SQL views](sql/bigquery/mart/vues_reporting.sql.tpl) |
| Reuse the data generator | [src/](src/) |

## The project

**Veloriax Habitat is an entirely fictional company.** It sells new homes, rents out units and insures
individuals and businesses. This repository builds its reporting chain end to end: a 25-table synthetic dataset,
its load into BigQuery, the calculations and checks, then the Looker Studio report shown to the board.

The repository also holds the web version of the report: the same figures, extracted from the same BigQuery
views, viewable online without a Google account.

## The business need

The executive board looks at three figures every month. It wants to compare them with last year and to know
whether it can trust them. The project answers three questions:

1. How much have we sold and invoiced since January 1st, compared with the same period last year?
2. Where does revenue come from: which regions, which business lines?
3. Are these figures right, and up to date, when they are presented?

Starting point: 2,219,346 rows spread across 25 files, three businesses (sales, rentals, insurance) with neither
the same rhythm nor the same unit, and no written definition of revenue.

## The solution

| Step | What was done | Tool |
|---|---|---|
| Model | 25 linked tables: programmes, units, sales, leases, rent invoices, payments, contracts, premiums, claims; data dictionary and join rules | Python, CSV |
| Load | The 25 tables loaded as they are, text columns, schemas fixed in advance, no auto-detection | BigQuery `veloriax_raw` |
| Compute | 9 views: net sales, monthly rentals, premiums, claims, revenue, loss ratio, load date | BigQuery `veloriax_mart` |
| Check | 13 totals compared with a Python reference, to within €0.005 | Python |
| Report | 4 KPIs compared with last year, 4 charts, freshness indicator | Looker Studio, web version |

Trust safeguards around the chain:

- **Raw data untouched:** nothing is fixed at load time. An unreadable value stays visible and is handled in the
  views, with a written rule.
- **Reconciliation:** every view is recomputed and compared with the reference; a single gap blocks publication.
- **Visible freshness:** the last load date shows on the report; the dot turns red after 24 hours.
- **Written definitions:** each KPI has its rule in [docs/indicateurs.md](docs/indicateurs.md) (French).

## Architecture

![Architecture: CSV files, BigQuery, Looker Studio and web version](img/architecture.png)

```mermaid
flowchart TD
  gen["Python generators<br/>25 CSV files · 2.22M rows<br/>manifest and hashes"] --> raw

  subgraph BQ["BigQuery · lab GCP project, EU region"]
    raw[("veloriax_raw<br/>25 text tables")] --> mart["veloriax_mart<br/>9 reporting views"]
  end

  ref["Python reference<br/>results/looker_reference.json"] --> ctrl{"13 totals<br/>match?"}
  mart --> ctrl
  mart --> looker["Looker Studio<br/>board report"]
  ctrl -- Yes --> site["scripts/construire_site.py<br/>data.js"]
  site --> web["Web version<br/>GitHub Pages"]
  ctrl -- No --> stop["Publication blocked<br/>certified version stays on screen"]
```

- **One calculation source:** Looker Studio and the web version read the same BigQuery views; no tool computes
  on its own.
- **Loading does not judge:** the raw layer keeps the file text; typing and joins happen in the views, where they
  are reviewed and tested.
- **One script, one command:** `scripts/bigquery_load_all.py` loads the 25 tables, creates the views and runs
  the check; it stops at the first gap.

### Operating scenarios

| Situation | What happens | What the board sees |
|---|---|---|
| Full load, checks passed | Views are recreated, the check prints "Contrôle OK" | Up-to-date figures, green dot |
| A total differs from the reference | The script stops and lists the gaps; `construire_site.py` refuses to produce a publishable site | The last certified version, with its date |
| A sale or premium without a region | The `ventes_sans_region` or `primes_sans_region` check fails | Nothing new until the rule is fixed |
| More than 24 hours without a load | Figures do not change | Red dot and "stale data" label |

## Publication flow

```mermaid
flowchart TD
  A["New batch of files"] --> B{"25 files present,<br/>hashes match?"}
  B -- No --> R["Batch rejected<br/>certified version stays on screen"]
  B -- Yes --> C["Load into veloriax_raw"]
  C --> D["Recreate the 9 views"]
  D --> E{"13 totals match<br/>to within €0.005?"}
  E -- No --> R
  E -- Yes --> F["Publish: Looker Studio<br/>and web version"]
  F --> G{"Last load more<br/>than 24 h ago?"}
  G -- Yes --> H["Red dot<br/>'stale data'"]
  G -- No --> I["Green dot"]
```

| Check | Reference | Purpose |
|---|---:|---|
| Sales rows | 60,000 | No event lost at load time |
| Net sales 01/01 to 27/09/2026 | €3,555,346,262.84 | The board's historical KPI |
| Rent invoiced incl. tax | €499,020,810.55 | Basis of rental revenue |
| Earned premiums | €15,340,970.80 | Basis of insurance revenue |
| Revenue incl. tax | €514,361,781.35 | The new KPI, 2023 to 2026 |
| Claims cost | €2,055,921.04 | The loss ratio |
| Sales and premiums without a region | 0 | No amount missing from regional charts |

All 13 checks are listed on the dashboard's "Fiabilité des chiffres" page.

## Business impact

- **A defined, comparable revenue figure:** €129.93M in 2026 against €129.98M in 2025 (-0.03%), of which 97.2%
  is invoiced rent, service charges and taxes and 2.8% insurance premiums.
- **Sales tracked alongside, without confusion:** €4.83bn net sales in 2026 (+0.48%), 13,836 reservations
  (+0.70%) and 1,290 cancellations (+3.45%), shown in red because a rise is bad news.
- **Rentals under control:** 87.0% occupancy, 98.5% of rent collected, €1.88M unpaid in 2026.
- **Insurance readable by product:** 13.8% loss ratio in 2026, driven by rent guarantee insurance (26.1%).
- **Figures no longer disputed:** the 13 BigQuery totals match the Python reference, and the Looker Studio
  report shows the same values as the web version.

These results come from synthetic data: this is a demonstrator, not a client case. Ratios do not represent any
market. Revenue (invoiced rent incl. tax + earned premiums) is a lab assumption to be validated by a financial
controller. Premiums are dated on the first day of each quarter, which creates the January, April, July and
October peaks.

## The online dashboard

- Three pages: Synthèse (summary), Location et assurance (rentals and insurance), Fiabilité des chiffres (data
  reliability).
- Year and "up to end of month" filters, automatic comparison with the same period last year.
- Clicking a region filters the whole report, as in Looker Studio.
- The freshness dot is computed when the page opens.

The site is plain HTML, CSS and JavaScript, with no external library. To try it locally: download the
repository, run `python -m http.server` in the folder, then open http://localhost:8000.

## Quick start

Requirements: Python 3; for BigQuery, Google Cloud CLI and a GCP project (the sandbox is enough).

```bash
python scripts/unpack_dataset.py data        # extract and verify the archive
python scripts/validate_dataset.py data      # volumes, hashes, keys and periods
python scripts/bigquery_load_all.py MY_GCP_PROJECT          # 25 tables, 9 views, check
python scripts/construire_site.py MY_GCP_PROJECT            # dashboard data.js
```

The last script only writes a publishable site when all 13 checks pass. To regenerate the same dataset:
`python src/generate.py --out data` then `python src/extend_assurance.py --data data`.

## Repository map

```
index.html  style.css  app.js  data.js   web dashboard (GitHub Pages)
video.html  video/                       40-second video
datasets/                                split archive, manifest and hashes
src/                                     Python dataset generators
schema/bigquery/raw/                     schemas of the 25 raw tables
sql/bigquery/                            reporting views and checks
scripts/                                 extraction, validation, load, check, site
results/                                 expected check references
docs/                                    model, KPIs, architecture, phases (French)
design/  img/                            Excalidraw diagrams and images
apps/  prompts/                          Ops Navigator prototype and prompts
```

## Limits

- The Looker Studio report reads a demo GCP project: it is not public and will stop when the trial ends. The web
  version stays online, with figures frozen at the last extract.
- The web version's freshness dot is red: the last load dates from 10/12/2026.
- Loading is run by hand; no scheduler or Cloud Storage is deployed.
- Snowflake, Qlik Sense and Ops Navigator appear in the [target architecture](docs/architecture.md) but are not
  built in this repository.

## Data source

Synthetic data produced by the repository's deterministic Python generators (`src/`), January 2023 to
December 2026. No data from a real client, developer or insurer was used. They are dedicated
to the public domain (CC0 1.0, see [LICENSE-DATA.md](LICENSE-DATA.md)).

## License

Code and documentation: [MIT](LICENSE) license. Synthetic data: [CC0 1.0](LICENSE-DATA.md).
[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## Author

**Cédric NANA**, Data Analytics Consultant: BI, Qlik, data engineering.
