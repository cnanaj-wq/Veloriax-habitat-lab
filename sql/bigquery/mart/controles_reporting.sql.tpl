-- Contrôle des vues de reporting ; à comparer à results/looker_reference.json.
SELECT
  (SELECT COUNT(*) FROM `{{PROJECT_ID}}.veloriax_mart.v_ventes`) AS v_ventes_lignes,
  (SELECT ROUND(SUM(montant_eur), 2) FROM `{{PROJECT_ID}}.veloriax_mart.v_ventes`
    WHERE date_evenement BETWEEN '2026-01-01' AND '2026-09-27') AS ventes_nettes_ytd_2026_09_27_eur,
  (SELECT COUNT(*) FROM `{{PROJECT_ID}}.veloriax_mart.v_location_mensuelle`) AS v_location_lignes,
  (SELECT SUM(lot_occupe) FROM `{{PROJECT_ID}}.veloriax_mart.v_location_mensuelle`) AS lots_mois_occupes,
  (SELECT ROUND(SUM(quittance_ttc_eur), 2) FROM `{{PROJECT_ID}}.veloriax_mart.v_location_mensuelle`) AS quittance_ttc_eur,
  (SELECT ROUND(SUM(encaisse_eur), 2) FROM `{{PROJECT_ID}}.veloriax_mart.v_location_mensuelle`) AS encaisse_eur,
  (SELECT COUNT(*) FROM `{{PROJECT_ID}}.veloriax_mart.v_primes`) AS v_primes_lignes,
  (SELECT ROUND(SUM(prime_acquise_eur), 2) FROM `{{PROJECT_ID}}.veloriax_mart.v_primes`) AS primes_acquises_eur,
  (SELECT ROUND(SUM(ca_ttc_eur), 2) FROM `{{PROJECT_ID}}.veloriax_mart.v_chiffre_affaires`) AS chiffre_affaires_ttc_eur,
  (SELECT COUNT(*) FROM `{{PROJECT_ID}}.veloriax_mart.v_sinistres`) AS v_sinistres_lignes,
  (SELECT ROUND(SUM(charge_eur), 2) FROM `{{PROJECT_ID}}.veloriax_mart.v_sinistres`) AS charge_sinistres_eur,
  (SELECT COUNTIF(region IS NULL) FROM `{{PROJECT_ID}}.veloriax_mart.v_ventes`) AS ventes_sans_region,
  (SELECT COUNTIF(region IS NULL) FROM `{{PROJECT_ID}}.veloriax_mart.v_primes`) AS primes_sans_region
