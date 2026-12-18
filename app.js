// Véloriax Habitat & Assurance · version web du rapport Looker Studio
// Mêmes définitions que les vues BigQuery veloriax_mart (sql/bigquery/mart/vues_reporting.sql.tpl) :
// ventes nettes = réservations - annulations ; CA = quittancé TTC + primes acquises (hypothèse de lab).
(function () {
  "use strict";

  const D = window.VH;
  if (!D || !Array.isArray(D.ventes) || !D.ventes.length) {
    document.getElementById("contenu").innerHTML = '<p class="info info--alerte">Les données du rapport n\'ont pas pu être chargées. '
      + "Rechargez la page ; si le problème persiste, le fichier data.js est absent ou incomplet.</p>";
    return;
  }
  const C = { bleu: "#1967d2", bleuClair: "#aecbfa", orange: "#f29900", rouge: "#d93025", vert: "#188038", trait: "#e0e3e7" };
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const $ = (s) => document.querySelector(s);
  const echap = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ------------------------------------------------------------ lignes typées
  const an = (m) => Number(m.slice(0, 4));
  const mo = (m) => Number(m.slice(5, 7));
  const ventes = D.ventes.map((l) => ({ m: l[0], r: l[1], net: l[2], res: l[3], ann: l[4] }));
  const ca = D.ca.map((l) => ({ m: l[0], r: l[1], a: l[2], ttc: l[3] }));
  const loc = D.location.map((l) => ({ m: l[0], r: l[1], lots: l[2], occ: l[3], q: l[4], e: l[5], imp: l[6] }));
  const sp = D.sp.map((l) => ({ m: l[0], p: l[1], primes: l[2], nb: l[3], charge: l[4] }));
  const annees = [...new Set(ventes.map((v) => an(v.m)))].sort();
  const mois48 = [...new Set(ventes.map((v) => v.m))].sort();

  // ------------------------------------------------------------ état des filtres
  const etat = { annee: annees[annees.length - 1], fin: 12, regions: new Set() };
  const dansPeriode = (m, y = etat.annee) => an(m) === y && mo(m) <= etat.fin;
  const dansRegions = (l, ignorer) => ignorer || etat.regions.size === 0 || etat.regions.has(l.r);
  const somme = (liste, cle) => liste.reduce((t, l) => t + l[cle], 0);
  const periode = (liste, y, ignorerRegions) => liste.filter((l) => dansPeriode(l.m, y) && dansRegions(l, ignorerRegions));

  // ------------------------------------------------------------ formats français
  const nf = (min, max) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: min, maximumFractionDigits: max });
  const espace = (t) => t.replace(/[  ]/g, " ");
  const entier = (v) => espace(nf(0, 0).format(Math.round(v)));
  const euros = (v) => espace(nf(2, 2).format(v)) + " €";
  const pct = (v, d = 1) => (Number.isFinite(v) ? espace(nf(d, d).format(v * 100)) + " %" : "–");
  function compact(v, unite = "") {
    const a = Math.abs(v);
    const suffixe = unite ? " " + unite : "";
    if (a >= 1e9) return espace(nf(2, 2).format(v / 1e9)) + " Md" + suffixe;
    if (a >= 1e6) return espace(nf(2, 2).format(v / 1e6)) + " M" + suffixe;
    if (a >= 1e3) return espace(nf(1, 1).format(v / 1e3)) + " k" + suffixe;
    return entier(v) + suffixe;
  }
  const axeEuros = (v) => (v >= 1e6 ? espace(nf(0, 1).format(v / 1e6)) + " M" : entier(v));

  // ------------------------------------------------------------ composants
  // Évolution vs N-1 : en % pour un montant, en points pour un taux ; « inverse » quand une hausse est mauvaise
  function evolution(n, n1, { taux = false, inverse = false } = {}) {
    if (!Number.isFinite(n1) || n1 === 0 || !Number.isFinite(n)) return '<span class="neutre">pas de N-1</span>';
    const d = taux ? (n - n1) * 100 : (n - n1) / n1;
    const arrondi = taux ? Math.round(d * 10) / 10 : Math.round(d * 10000) / 10000;
    const classe = arrondi === 0 ? "neutre" : (arrondi > 0) !== inverse ? "hausse" : "baisse";
    const fleche = arrondi === 0 ? "" : arrondi > 0 ? "▲ " : "▼ ";
    const texte = taux ? espace(nf(1, 1).format(arrondi)) + " pt" : pct(arrondi, 2);
    return `<span class="${classe}">${fleche}${arrondi > 0 ? "+" : ""}${texte}</span> vs N-1`;
  }

  function sparkline(valeurs, couleur = C.bleu) {
    if (valeurs.length < 2) return "";
    const max = Math.max(...valeurs), min = Math.min(...valeurs);
    const etendue = max - min || 1;
    const pts = valeurs.map((v, i) => [(i / (valeurs.length - 1)) * 200, 36 - ((v - min) / etendue) * 30]);
    const ligne = pts.map((p) => p.map((x) => x.toFixed(1)).join(",")).join(" ");
    return `<svg class="sparkline" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
      <polygon points="0,40 ${ligne} 200,40" fill="${couleur}" opacity="0.12"></polygon>
      <polyline points="${ligne}" fill="none" stroke="${couleur}" stroke-width="1.5" vector-effect="non-scaling-stroke"></polyline></svg>`;
  }

  function kpi({ titre, valeur, evol = "", legende = "", serie, rouge = false }) {
    return `<div class="kpi${rouge ? " kpi--rouge" : ""}">
      <p class="kpi__titre">${titre}</p>
      <p class="kpi__valeur">${valeur}</p>
      ${evol ? `<p class="kpi__evol">${evol}</p>` : ""}
      ${legende ? `<p class="kpi__legende">${legende}</p>` : ""}
      ${serie ? sparkline(serie, rouge ? C.rouge : C.bleu) : ""}
    </div>`;
  }

  const VIDE = '<p class="vide">Aucune donnée pour cette sélection. Retirez un filtre pour élargir.</p>';
  const parMois = (liste, y, f) => Array.from({ length: etat.fin }, (_, i) =>
    f(liste.filter((l) => an(l.m) === y && mo(l.m) === i + 1)));

  // Barres horizontales ; « cliquable » = filtre sur la région
  function barresH(id, points, format, couleur, cliquable) {
    const zone = document.getElementById(id);
    if (!points.length) { zone.innerHTML = VIDE; return; }
    const max = Math.max(...points.map((p) => p.valeur)) || 1;
    const actif = cliquable && etat.regions.size > 0;
    zone.innerHTML = `<div class="barres-h">${points.map((p) => {
      const contenu = `<span class="barre-h__libelle">${echap(p.libelle)}</span>
        <span class="barre-h__piste"><span class="barre-h__barre${actif && !etat.regions.has(p.index) ? " estompe" : ""}"
          style="width:${(p.valeur / max) * 82}%;background:${couleur(p)}"></span><span class="barre-h__valeur">${format(p.valeur)}</span></span>`;
      return cliquable
        ? `<button type="button" class="barre-h cliquable" data-region="${p.index}" aria-pressed="${etat.regions.has(p.index)}"
             aria-label="${echap(p.libelle)} : ${format(p.valeur)}. Filtrer sur cette région">${contenu}</button>`
        : `<div class="barre-h">${contenu}</div>`;
    }).join("")}</div>`;
  }

  // Graduations « rondes » pour un axe partant de bas
  function graduations(bas, haut, n = 4) {
    const brut = (haut - bas) / n;
    const puissance = 10 ** Math.floor(Math.log10(brut));
    const pas = [1, 2, 2.5, 5, 10].map((k) => k * puissance).find((p) => p >= brut);
    const debut = Math.floor(bas / pas) * pas;
    const t = [];
    for (let v = debut; v <= haut + pas * 0.001; v += pas) t.push(v);
    if (t[t.length - 1] < haut) t.push(t[t.length - 1] + pas);
    return t;
  }

  function courbe(id, points, surbrillance) {
    const L = 640, H = 250, g = 52, d = 10, h = 14, b = 40;
    const vals = points.map((p) => p.v);
    const min = Math.min(...vals), max = Math.max(...vals);
    const t = graduations(min - (max - min) * 0.1, max + (max - min) * 0.05);
    const y0 = t[0], y1 = t[t.length - 1];
    const x = (i) => g + (i / (points.length - 1)) * (L - g - d);
    const y = (v) => h + (1 - (v - y0) / (y1 - y0)) * (H - h - b);
    const idx = points.map((p, i) => (surbrillance(p.m) ? i : -1)).filter((i) => i >= 0);
    const zone = idx.length ? `<rect x="${x(idx[0]) - 4}" y="${h}" width="${x(idx[idx.length - 1]) - x(idx[0]) + 8}" height="${H - h - b}" fill="${C.bleu}" opacity="0.07"></rect>` : "";
    const ligne = points.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
    document.getElementById(id).innerHTML = `<svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Ventes nettes mensuelles de ${MOIS[mo(points[0].m) - 1]} ${an(points[0].m)} à ${MOIS[mo(points[points.length - 1].m) - 1]} ${an(points[points.length - 1].m)}, entre ${compact(min, "€")} et ${compact(max, "€")} par mois">
      <g class="axe">${t.map((v) => `<line x1="${g}" x2="${L - d}" y1="${y(v)}" y2="${y(v)}"></line><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end">${axeEuros(v)}</text>`).join("")}</g>
      ${zone}
      <polygon points="${x(0)},${H - b} ${ligne} ${x(points.length - 1)},${H - b}" fill="${C.bleu}" opacity="0.08"></polygon>
      <polyline points="${ligne}" fill="none" stroke="${C.bleu}" stroke-width="2"></polyline>
      ${points.map((p, i) => `<circle class="point" cx="${x(i)}" cy="${y(p.v)}" r="2.5" fill="${C.bleu}"><title>${MOIS[mo(p.m) - 1]} ${an(p.m)} : ${euros(p.v)}</title></circle>`).join("")}
      <g class="axe">${points.map((p, i) => (mo(p.m) === 1 || mo(p.m) === 7
        ? `<text x="${x(i)}" y="${H - b + 18}" text-anchor="middle">${MOIS_COURT[mo(p.m) - 1]} ${an(p.m)}</text>` : "")).join("")}</g>
    </svg>`;
  }

  function barresGroupees(id, n, n1, annee) {
    const L = 640, H = 250, g = 52, d = 10, h = 14, b = 34;
    const max = Math.max(...n, ...n1.filter(Number.isFinite), 1);
    const t = graduations(0, max);
    const y1 = t[t.length - 1];
    const y = (v) => h + (1 - v / y1) * (H - h - b);
    const largeur = (L - g - d) / n.length;
    const lb = Math.min(22, largeur * 0.36);
    const avecN1 = n1.some((v) => v > 0);
    document.getElementById(id).innerHTML = `<svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Chiffre d'affaires mensuel ${annee} comparé à ${annee - 1}">
      <g class="axe">${t.map((v) => `<line x1="${g}" x2="${L - d}" y1="${y(v)}" y2="${y(v)}"></line><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end">${axeEuros(v)}</text>`).join("")}</g>
      ${n.map((v, i) => {
        const cx = g + largeur * (i + 0.5);
        const prec = avecN1 ? `<rect x="${cx - lb - 1}" y="${y(n1[i])}" width="${lb}" height="${H - b - y(n1[i])}" fill="${C.bleuClair}" rx="2"><title>${MOIS[i]} ${annee - 1} : ${euros(n1[i])}</title></rect>` : "";
        const xn = avecN1 ? cx + 1 : cx - lb / 2;
        return `${prec}<rect x="${xn}" y="${y(v)}" width="${lb}" height="${H - b - y(v)}" fill="${C.bleu}" rx="2"><title>${MOIS[i]} ${annee} : ${euros(v)}</title></rect>
          <text x="${cx}" y="${H - b + 16}" text-anchor="middle">${MOIS_COURT[i]}</text>`;
      }).join("")}
    </svg>
    <div class="legende"><span><i style="background:${C.bleu}"></i>${annee}</span>${avecN1 ? `<span><i style="background:${C.bleuClair}"></i>${annee - 1} (N-1)</span>` : ""}</div>`;
  }

  function anneau(id, parts) {
    const total = parts.reduce((t, p) => t + p.valeur, 0);
    if (!total) { document.getElementById(id).innerHTML = VIDE; return; }
    const R = 70, circ = 2 * Math.PI * R;
    let decalage = 0;
    const arcs = parts.map((p) => {
      const long = (p.valeur / total) * circ;
      const arc = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${p.couleur}" stroke-width="34"
        stroke-dasharray="${long} ${circ - long}" stroke-dashoffset="${-decalage}" transform="rotate(-90 100 100)"><title>${p.libelle} : ${euros(p.valeur)}</title></circle>`;
      decalage += long;
      return arc;
    }).join("");
    document.getElementById(id).innerHTML = `<div class="anneau">
      <svg viewBox="0 0 200 200" role="img" aria-label="${parts.map((p) => `${p.libelle} ${pct(p.valeur / total)}`).join(", ")}">${arcs}
        <text x="100" y="96" text-anchor="middle" style="font-size:13px">Total</text>
        <text x="100" y="116" text-anchor="middle" style="font-size:16px;fill:#202124">${compact(total, "€")}</text></svg>
      <ul>${parts.map((p) => `<li><i style="background:${p.couleur}"></i><strong>${p.libelle} · ${pct(p.valeur / total)}</strong><span>${euros(p.valeur)}</span></li>`).join("")}</ul>
    </div>`;
  }

  // ------------------------------------------------------------ 1. Synthèse
  function synthese() {
    const y = etat.annee;
    const v = periode(ventes, y), v1 = periode(ventes, y - 1);
    const c = periode(ca, y), c1 = periode(ca, y - 1);
    const caN = somme(c, "ttc"), caN1 = somme(c1, "ttc");
    const aN1 = annees.includes(y - 1);
    const n1 = (x) => (aN1 ? x : NaN);
    $("#kpis-synthese").innerHTML = [
      kpi({ titre: "Ventes nettes", valeur: compact(somme(v, "net"), "€"), evol: evolution(somme(v, "net"), n1(somme(v1, "net"))),
        serie: parMois(ventes.filter((l) => dansRegions(l)), y, (l) => somme(l, "net")) }),
      kpi({ titre: "Réservations", valeur: compact(somme(v, "res")), evol: evolution(somme(v, "res"), n1(somme(v1, "res"))),
        serie: parMois(ventes.filter((l) => dansRegions(l)), y, (l) => somme(l, "res")) }),
      kpi({ titre: "Annulations", valeur: compact(somme(v, "ann")), evol: evolution(somme(v, "ann"), n1(somme(v1, "ann")), { inverse: true }),
        serie: parMois(ventes.filter((l) => dansRegions(l)), y, (l) => somme(l, "ann")) }),
      kpi({ titre: "Chiffre d'affaires", valeur: compact(caN, "€"), evol: evolution(caN, n1(caN1)),
        serie: parMois(ca.filter((l) => dansRegions(l)), y, (l) => somme(l, "ttc")) }),
    ].join("");
    const loc0 = somme(c.filter((l) => l.a === 0), "ttc");
    $("#bandeau-ca").textContent = caN
      ? `Chiffre d'affaires ${periodeTexte()} : ${euros(caN)}, dont ${pct(loc0 / caN)} de loyers, charges et taxes quittancés.`
      : "Aucun chiffre d'affaires dans la sélection en cours.";

    const tous = ventes.filter((l) => dansRegions(l));
    courbe("g-ventes", mois48.map((m) => ({ m, v: somme(tous.filter((l) => l.m === m), "net") })), (m) => dansPeriode(m));

    const base = ca.filter((l) => dansRegions(l));
    $("#st-ca-mois").textContent = `Barres foncées : ${y} · barres claires : même mois de ${y - 1}`;
    barresGroupees("g-ca-mois", parMois(base, y, (l) => somme(l, "ttc")), parMois(base, y - 1, (l) => somme(l, "ttc")), y);

    const cr = periode(ca, y, true);
    barresH("g-ca-region", D.regions.map((libelle, i) => ({ libelle, index: i, valeur: somme(cr.filter((l) => l.r === i), "ttc") }))
      .filter((p) => p.valeur > 0).sort((a, b) => b.valeur - a.valeur), (x) => compact(x, "€"), () => C.bleu, true);

    anneau("g-ca-activite", D.activites.map((libelle, i) => ({ libelle, valeur: somme(c.filter((l) => l.a === i), "ttc"), couleur: i ? C.orange : C.bleu })));
  }

  // ------------------------------------------------------------ 2. Location et assurance
  function pageLocation() {
    const y = etat.annee;
    const l0 = periode(loc, y), l1 = periode(loc, y - 1);
    const taux = (l, a, b) => somme(l, a) / somme(l, b);
    const s0 = sp.filter((l) => dansPeriode(l.m, y)), s1 = sp.filter((l) => dansPeriode(l.m, y - 1));
    const ratio = (l) => somme(l, "charge") / somme(l, "primes");
    const aN1 = annees.includes(y - 1);
    const n1 = (x) => (aN1 ? x : NaN);
    const base = loc.filter((l) => dansRegions(l));
    $("#kpis-location").innerHTML = [
      kpi({ titre: "Taux d'occupation", valeur: pct(taux(l0, "occ", "lots")), evol: evolution(taux(l0, "occ", "lots"), n1(taux(l1, "occ", "lots")), { taux: true }),
        legende: `${entier(somme(l0, "occ"))} lots × mois occupés`, serie: parMois(base, y, (l) => taux(l, "occ", "lots")) }),
      kpi({ titre: "Taux d'encaissement", valeur: pct(taux(l0, "e", "q")), evol: evolution(taux(l0, "e", "q"), n1(taux(l1, "e", "q")), { taux: true }),
        legende: `${compact(somme(l0, "e"), "€")} encaissés sur ${compact(somme(l0, "q"), "€")}`, serie: parMois(base, y, (l) => taux(l, "e", "q")) }),
      kpi({ titre: "Loyers impayés", valeur: compact(somme(l0, "imp"), "€"), evol: evolution(somme(l0, "imp"), n1(somme(l1, "imp")), { inverse: true }),
        legende: "quittances au statut impayé", rouge: true, serie: parMois(base, y, (l) => somme(l, "imp")) }),
      kpi({ titre: "Sinistres / primes", valeur: pct(ratio(s0)), evol: evolution(ratio(s0), n1(ratio(s1)), { taux: true, inverse: true }),
        legende: `${entier(somme(s0, "nb"))} sinistres · toutes régions` }),
    ].join("");

    const lr = periode(loc, y, true);
    const moyenne = taux(lr, "e", "q");
    $("#st-encaissement").textContent = `Encaissé / quittancé · rouge = sous la moyenne (${pct(moyenne)}) · cliquez pour filtrer`;
    barresH("g-encaissement", D.regions.map((libelle, i) => {
      const l = lr.filter((x) => x.r === i);
      return { libelle, index: i, valeur: somme(l, "q") ? taux(l, "e", "q") : NaN };
    }).filter((p) => Number.isFinite(p.valeur)).sort((a, b) => a.valeur - b.valeur), (x) => pct(x), (p) => (p.valeur < moyenne ? C.rouge : C.bleu), true);

    const global = ratio(s0);
    $("#st-sp").textContent = `Charge des sinistres / primes acquises ${periodeTexte()} · rouge = au-dessus de la moyenne (${pct(global)}) · toutes régions`;
    const produitsSp = D.produits.map((libelle, i) => {
      const l = s0.filter((x) => x.p === i);
      return { libelle, index: i, valeur: somme(l, "primes") ? ratio(l) : NaN };
    }).filter((p) => Number.isFinite(p.valeur));
    const sansSinistre = produitsSp.filter((p) => p.valeur === 0).length;
    $("#st-sp").textContent += sansSinistre ? ` · ${sansSinistre} produits sans sinistre sur la période, non affichés` : "";
    barresH("g-sp", produitsSp.filter((p) => p.valeur > 0).sort((a, b) => b.valeur - a.valeur), (x) => pct(x), (p) => (p.valeur > global ? C.rouge : C.bleu), false);
  }

  // ------------------------------------------------------------ 3. Fiabilité des chiffres
  const LIBELLES = {
    v_ventes_lignes: "Lignes de ventes", ventes_nettes_ytd_2026_09_27_eur: "Ventes nettes du 01/01 au 27/09/2026",
    v_location_lignes: "Lignes lot × mois loué", lots_mois_occupes: "Lots × mois occupés", quittance_ttc_eur: "Quittancé TTC",
    encaisse_eur: "Encaissé", v_primes_lignes: "Lignes de primes", primes_acquises_eur: "Primes acquises",
    chiffre_affaires_ttc_eur: "Chiffre d'affaires TTC", v_sinistres_lignes: "Sinistres", charge_sinistres_eur: "Charge des sinistres",
    ventes_sans_region: "Ventes sans région", primes_sans_region: "Primes sans région",
  };
  const recharge = new Date(D.rechargement);
  const heures = Math.floor((Date.now() - recharge.getTime()) / 3.6e6);
  const perime = heures >= 24;
  const dateRecharge = recharge.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

  function fiabilite() {
    const ok = D.controles.filter((c) => c[3]).length;
    const lignes = D.tables.reduce((t, x) => t + x[1], 0);
    const jours = Math.floor(heures / 24);
    $("#kpis-fiabilite").innerHTML = [
      kpi({ titre: "Dernier chargement", valeur: dateRecharge, legende: perime ? `il y a ${jours} jour${jours > 1 ? "s" : ""} · données périmées` : "il y a moins de 24 heures", rouge: perime }),
      kpi({ titre: "Contrôles conformes", valeur: `${ok} / ${D.controles.length}`, legende: "écart toléré : 0,005 €", rouge: ok !== D.controles.length }),
      kpi({ titre: "Tables chargées", valeur: entier(D.tables.length), legende: "dans veloriax_raw, en texte" }),
      kpi({ titre: "Lignes chargées", valeur: compact(lignes), legende: `${entier(lignes)} lignes, janvier 2023 à décembre 2026` }),
    ].join("");
    const bandeau = $("#bandeau-fraicheur");
    bandeau.classList.toggle("info--alerte", perime);
    bandeau.textContent = perime
      ? `Pastille rouge : le dernier chargement date du ${dateRecharge}. Les chiffres restent justes, mais ils ne sont plus à jour.`
      : `Pastille verte : les données ont été chargées il y a moins de 24 heures.`;
    $("#t-controles").innerHTML = `<thead><tr><th scope="col">Contrôle</th><th scope="col" class="num">Référence</th><th scope="col" class="num">BigQuery</th><th scope="col">Statut</th></tr></thead>
      <tbody>${D.controles.map(([cle, ref, obs, conforme]) => {
        const f = cle.endsWith("_eur") ? euros : entier;
        return `<tr><td>${LIBELLES[cle] || echap(cle)}</td><td class="num">${f(ref)}</td><td class="num">${f(obs)}</td>
          <td class="${conforme ? "conforme" : "ecart"}">${conforme ? "✓ conforme" : "✗ écart"}</td></tr>`;
      }).join("")}</tbody>`;
    $("#t-tables").innerHTML = `<thead><tr><th scope="col">Table</th><th scope="col" class="num">Lignes</th></tr></thead>
      <tbody>${[...D.tables].sort((a, b) => b[1] - a[1]).map(([t, n]) => `<tr><td class="code">${echap(t)}</td><td class="num">${entier(n)}</td></tr>`).join("")}</tbody>`;
  }

  // ------------------------------------------------------------ en-tête, filtres, sélection
  function periodeTexte() {
    return etat.fin === 12 ? `en ${etat.annee}` : `de janvier à fin ${MOIS[etat.fin - 1]} ${etat.annee}`;
  }

  function entete() {
    $("#fraicheur").innerHTML = `<span class="fraicheur__libelle">Date du dernier chargement</span>
      <span class="fraicheur__valeur"><span class="pastille${perime ? " pastille--rouge" : ""}" aria-hidden="true"></span>${dateRecharge}${perime ? " · données périmées" : ""}</span>`;
    $("#pied-source").textContent = `Source : vues BigQuery veloriax_mart, extraites le ${new Date(D.genere_le).toLocaleDateString("fr-FR")} · 25 tables synthétiques, janvier 2023 à décembre 2026 · chiffre d'affaires = quittancé TTC + primes acquises (hypothèse de lab à valider par le métier).`;
    $("#f-annee").innerHTML = annees.map((y) => `<option value="${y}"${y === etat.annee ? " selected" : ""}>${y}</option>`).join("");
    $("#f-mois").innerHTML = MOIS.map((m, i) => `<option value="${i + 1}"${i + 1 === etat.fin ? " selected" : ""}>${m}</option>`).join("");
  }

  function selection() {
    const zone = $("#selection");
    zone.hidden = etat.regions.size === 0;
    $("#liste-selection").innerHTML = [...etat.regions].map((i) => `<span class="puce">${echap(D.regions[i])}
      <button type="button" data-retirer="${i}" aria-label="Retirer ${echap(D.regions[i])}">×</button></span>`).join(" ");
    $("#periode").textContent = etat.annee === annees[0]
      ? `Période : ${periodeTexte()} · première année, pas de comparaison N-1`
      : `Période : ${periodeTexte()}, comparée à la même période de ${etat.annee - 1}`;
  }

  function toutAfficher() {
    selection();
    synthese();
    pageLocation();
  }

  $("#f-annee").addEventListener("change", (e) => { etat.annee = Number(e.target.value); toutAfficher(); });
  $("#f-mois").addEventListener("change", (e) => { etat.fin = Number(e.target.value); toutAfficher(); });
  $("#tout-effacer").addEventListener("click", () => { etat.regions.clear(); toutAfficher(); });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-region]");
    if (b) {
      const i = Number(b.dataset.region);
      etat.regions.has(i) ? etat.regions.delete(i) : etat.regions.add(i);
      toutAfficher();
      return;
    }
    const r = e.target.closest("[data-retirer]");
    if (r) { etat.regions.delete(Number(r.dataset.retirer)); toutAfficher(); }
  });

  // ------------------------------------------------------------ onglets accessibles (flèches, ancre)
  const onglets = [...document.querySelectorAll('[role="tab"]')];
  function ouvrir(nom, focus) {
    onglets.forEach((o) => {
      const actif = o.dataset.page === nom;
      o.setAttribute("aria-selected", actif);
      o.tabIndex = actif ? 0 : -1;
      const page = document.getElementById(o.getAttribute("aria-controls"));
      page.hidden = !actif;
      if (actif) { page.classList.remove("entree"); void page.offsetWidth; page.classList.add("entree"); }
      if (actif && focus) o.focus();
    });
    $("#filtres").hidden = nom === "fiabilite";
    if (window.location.hash.slice(1) !== nom) history.replaceState(null, "", "#" + nom);
  }
  onglets.forEach((o, i) => {
    o.addEventListener("click", () => ouvrir(o.dataset.page));
    o.addEventListener("keydown", (e) => {
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (pas) { e.preventDefault(); ouvrir(onglets[(i + pas + onglets.length) % onglets.length].dataset.page, true); }
      if (e.key === "Home") { e.preventDefault(); ouvrir(onglets[0].dataset.page, true); }
      if (e.key === "End") { e.preventDefault(); ouvrir(onglets[onglets.length - 1].dataset.page, true); }
    });
  });

  entete();
  fiabilite();
  toutAfficher();
  const depart = window.location.hash.slice(1);
  ouvrir(onglets.some((o) => o.dataset.page === depart) ? depart : "synthese");
})();
