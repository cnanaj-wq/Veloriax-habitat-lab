-- Vues de reporting Looker Studio, rendues par scripts/bigquery_load_all.py.
-- Lecture seule sur veloriax_raw (toutes colonnes STRING) ; typage et euros ici.
-- Aucune donnée n'est copiée : les vues se recalculent à chaque requête.

-- Libellés en échappements \u : bq.cmd sous Windows relit le SQL en page de codes locale.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.ref_region` AS
SELECT * FROM UNNEST([
  STRUCT('IDF' AS region_code, '\u00cele-de-France' AS region),
  ('ARA', 'Auvergne-Rh\u00f4ne-Alpes'),
  ('PACA', "Provence-Alpes-C\u00f4te d'Azur"),
  ('OCC', 'Occitanie'),
  ('NAQ', 'Nouvelle-Aquitaine'),
  ('BRE', 'Bretagne'),
  ('HDF', 'Hauts-de-France'),
  ('PDL', 'Pays de la Loire')
]);

CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.dim_lot_programme` AS
SELECT
  l.lot_id,
  l.mode_commercialisation,
  l.type_lot,
  SAFE_CAST(l.surface_m2 AS INT64) AS surface_m2,
  SAFE_CAST(l.pieces AS INT64) AS pieces,
  l.programme_id,
  p.segment,
  p.statut AS statut_programme,
  SAFE_CAST(p.annee_livraison AS INT64) AS annee_livraison,
  p.region_code,
  r.region
FROM `{{PROJECT_ID}}.veloriax_raw.dim_lot` AS l
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.dim_programme` AS p USING (programme_id)
LEFT JOIN `{{PROJECT_ID}}.veloriax_mart.ref_region` AS r USING (region_code);

-- Ventes : une ligne par événement ; RESERVATION positive, ANNULATION négative.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_ventes` AS
SELECT
  v.evenement_id,
  SAFE_CAST(v.date_evenement AS DATE) AS date_evenement,
  v.type_evenement,
  SAFE_CAST(v.montant_centimes AS INT64) / 100 AS montant_eur,
  IF(v.type_evenement = 'RESERVATION', 1, 0) AS nb_reservations,
  IF(v.type_evenement = 'ANNULATION', 1, 0) AS nb_annulations,
  v.release_id,
  d.lot_id, d.type_lot, d.surface_m2, d.pieces,
  d.programme_id, d.segment, d.region_code, d.region
FROM `{{PROJECT_ID}}.veloriax_raw.fact_ventes` AS v
LEFT JOIN `{{PROJECT_ID}}.veloriax_mart.dim_lot_programme` AS d USING (lot_id);

-- Location : une ligne par lot loué et par mois ; quittancé TTC et encaissé.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_location_mensuelle` AS
WITH quittance AS (
  SELECT
    lot_id, mois,
    SUM(IF(type_ligne = 'LOYER', SAFE_CAST(montant_centimes AS INT64), 0)) AS loyer_c,
    SUM(IF(type_ligne = 'CHARGES', SAFE_CAST(montant_centimes AS INT64), 0)) AS charges_c,
    SUM(IF(type_ligne = 'TAXE', SAFE_CAST(montant_centimes AS INT64), 0)) AS taxe_c,
    SUM(SAFE_CAST(montant_centimes AS INT64)) AS quittance_c
  FROM `{{PROJECT_ID}}.veloriax_raw.fact_quittancement`
  GROUP BY lot_id, mois
)
SELECT
  SAFE_CAST(o.mois AS DATE) AS mois,
  o.lot_id,
  o.bail_id,
  o.statut_occupation,
  IF(o.statut_occupation = 'OCCUPE', 1, 0) AS lot_occupe,
  1 AS lot_mois,
  SAFE_CAST(o.surface_m2 AS INT64) AS surface_m2,
  IF(o.statut_occupation = 'OCCUPE', SAFE_CAST(o.surface_m2 AS INT64), 0) AS surface_occupee_m2,
  q.loyer_c / 100 AS loyer_eur,
  q.charges_c / 100 AS charges_eur,
  q.taxe_c / 100 AS taxe_eur,
  q.quittance_c / 100 AS quittance_ttc_eur,
  e.statut AS statut_encaissement,
  SAFE_CAST(e.montant_centimes AS INT64) / 100 AS encaisse_eur,
  IF(e.statut = 'IMPAYE', q.quittance_c / 100, 0) AS impaye_eur,
  d.type_lot, d.pieces, d.programme_id, d.segment, d.region_code, d.region
FROM `{{PROJECT_ID}}.veloriax_raw.fact_occupation_mensuelle` AS o
LEFT JOIN quittance AS q USING (lot_id, mois)
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.fact_encaissement` AS e USING (lot_id, mois)
LEFT JOIN `{{PROJECT_ID}}.veloriax_mart.dim_lot_programme` AS d USING (lot_id);

-- Assurance : primes par contrat et trimestre. Jamais joindre aux garanties avant de sommer.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_primes` AS
SELECT
  SAFE_CAST(pt.trimestre_debut AS DATE) AS trimestre,
  pt.contrat_id,
  c.produit_code,
  pa.libelle AS produit,
  pa.famille AS famille_produit,
  SAFE_CAST(pt.prime_emise_centimes AS INT64) / 100 AS prime_emise_eur,
  SAFE_CAST(pt.prime_acquise_centimes AS INT64) / 100 AS prime_acquise_eur,
  COALESCE(dl.region_code, pg.region_code, pr.region_code) AS region_code,
  r.region
FROM `{{PROJECT_ID}}.veloriax_raw.fact_prime_trimestrielle` AS pt
JOIN `{{PROJECT_ID}}.veloriax_raw.dim_contrat_assurance` AS c USING (contrat_id)
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.dim_produit_assurance` AS pa USING (produit_code)
LEFT JOIN `{{PROJECT_ID}}.veloriax_mart.dim_lot_programme` AS dl
  ON c.lot_id = dl.lot_id
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.dim_programme` AS pg
  ON c.programme_id = pg.programme_id
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.dim_professionnel` AS pr
  ON c.professionnel_id = pr.professionnel_id
LEFT JOIN `{{PROJECT_ID}}.veloriax_mart.ref_region` AS r
  ON r.region_code = COALESCE(dl.region_code, pg.region_code, pr.region_code);

-- Chiffre d'affaires du lab (hypothèse de laboratoire, à valider par un métier) :
-- location = quittancé (loyer + charges + taxe) au mois ; assurance = primes acquises,
-- datées au premier jour du trimestre. Les réservations (v_ventes) n'en font pas partie.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_chiffre_affaires` AS
SELECT
  mois AS date_ca,
  'Location' AS activite,
  region,
  COALESCE(loyer_eur, 0) + COALESCE(charges_eur, 0) AS ca_ht_eur,
  COALESCE(quittance_ttc_eur, 0) AS ca_ttc_eur
FROM `{{PROJECT_ID}}.veloriax_mart.v_location_mensuelle`
WHERE quittance_ttc_eur IS NOT NULL
UNION ALL
SELECT
  trimestre AS date_ca,
  'Assurance' AS activite,
  region,
  prime_acquise_eur AS ca_ht_eur,
  prime_acquise_eur AS ca_ttc_eur
FROM `{{PROJECT_ID}}.veloriax_mart.v_primes`;

-- Sinistres : charge = payé + provision - recours, cumul de tous les mouvements.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_sinistres` AS
WITH charge AS (
  SELECT
    sinistre_id,
    SUM(SAFE_CAST(paye_delta_centimes AS INT64)) AS paye_c,
    SUM(SAFE_CAST(provision_delta_centimes AS INT64)) AS provision_c,
    SUM(SAFE_CAST(recours_delta_centimes AS INT64)) AS recours_c
  FROM `{{PROJECT_ID}}.veloriax_raw.fact_mouvement_sinistre`
  GROUP BY sinistre_id
)
SELECT
  s.sinistre_id,
  SAFE_CAST(s.date_survenance AS DATE) AS date_survenance,
  SAFE_CAST(s.date_declaration AS DATE) AS date_declaration,
  DATE_TRUNC(SAFE_CAST(s.date_survenance AS DATE), QUARTER) AS trimestre,
  s.contrat_id,
  s.produit_code,
  pa.libelle AS produit,
  pa.famille AS famille_produit,
  s.garantie_code,
  g.famille_sinistre,
  1 AS nb_sinistres,
  SAFE_CAST(s.cout_estime_centimes AS INT64) / 100 AS cout_estime_eur,
  IFNULL(ch.paye_c, 0) / 100 AS paye_eur,
  IFNULL(ch.provision_c, 0) / 100 AS provision_eur,
  IFNULL(ch.recours_c, 0) / 100 AS recours_eur,
  (IFNULL(ch.paye_c, 0) + IFNULL(ch.provision_c, 0) - IFNULL(ch.recours_c, 0)) / 100 AS charge_eur,
  d.region_code, d.region
FROM `{{PROJECT_ID}}.veloriax_raw.fact_sinistre` AS s
LEFT JOIN charge AS ch USING (sinistre_id)
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.dim_produit_assurance` AS pa USING (produit_code)
LEFT JOIN `{{PROJECT_ID}}.veloriax_raw.dim_garantie` AS g USING (garantie_code)
LEFT JOIN `{{PROJECT_ID}}.veloriax_mart.dim_lot_programme` AS d USING (lot_id);

-- Rapport sinistres / primes par produit et trimestre (même produit, même trimestre).
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_sp_trimestre` AS
WITH p AS (
  SELECT trimestre, produit_code, ANY_VALUE(produit) AS produit,
         SUM(prime_acquise_eur) AS primes_acquises_eur
  FROM `{{PROJECT_ID}}.veloriax_mart.v_primes`
  GROUP BY trimestre, produit_code
), s AS (
  SELECT trimestre, produit_code,
         SUM(nb_sinistres) AS nb_sinistres, SUM(charge_eur) AS charge_sinistres_eur
  FROM `{{PROJECT_ID}}.veloriax_mart.v_sinistres`
  GROUP BY trimestre, produit_code
)
SELECT
  p.trimestre, p.produit_code, p.produit, p.primes_acquises_eur,
  IFNULL(s.nb_sinistres, 0) AS nb_sinistres,
  IFNULL(s.charge_sinistres_eur, 0) AS charge_sinistres_eur
FROM p
LEFT JOIN s USING (trimestre, produit_code);

-- Date du dernier rechargement (équivalent du ReloadTime de Qlik), heure de Paris.
-- Recalculée à chaque requête : la fraîcheur se mesure au moment de l'affichage.
CREATE OR REPLACE VIEW `{{PROJECT_ID}}.veloriax_mart.v_rechargement` AS
WITH t AS (
  SELECT
    TIMESTAMP_MILLIS(MAX(last_modified_time)) AS ts,
    COUNT(*) AS nb_tables_raw,
    SUM(row_count) AS nb_lignes_raw
  FROM `{{PROJECT_ID}}.veloriax_raw.__TABLES__`
)
SELECT
  DATETIME(ts, 'Europe/Paris') AS dernier_rechargement,
  CONCAT(IF(TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), ts, HOUR) >= 24, '\U0001F534 ', '\U0001F7E2 '),
         FORMAT_DATETIME('%d/%m/%Y %H:%M:%S', DATETIME(ts, 'Europe/Paris')),
         IF(TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), ts, HOUR) >= 24, ' \u2014 DONN\u00c9ES P\u00c9RIM\u00c9ES', '')) AS libelle_rechargement,
  TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), ts, HOUR) AS heures_depuis_rechargement,
  IF(TIMESTAMP_DIFF(CURRENT_TIMESTAMP(), ts, HOUR) >= 24, 'PERIME', 'A_JOUR') AS statut_fraicheur,
  nb_tables_raw,
  nb_lignes_raw
FROM t;
