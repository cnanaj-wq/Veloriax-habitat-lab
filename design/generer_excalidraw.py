"""Génère les schémas Excalidraw du projet (modifiables sur excalidraw.com : Menu > Ouvrir).
python design/generer_excalidraw.py  ->  design/fil-du-projet.excalidraw, design/architecture.excalidraw
"""
import json
import random
from pathlib import Path

ICI = Path(__file__).parent
random.seed(20261218)
COUL = {"jaune": "#fff3bf", "bleu": "#d0ebff", "violet": "#e5dbff", "orange": "#ffe8cc", "vert": "#d3f9d8",
        "gris": "#e9ecef", "sarcelle": "#c3fae8", "rose": "#ffdeeb", "blanc": "#ffffff"}


class Schema:
    def __init__(self):
        self.el = []

    def _base(self, t, x, y, w, h, **k):
        e = {"id": f"{t[:3]}{len(self.el)}", "type": t, "x": x, "y": y, "width": w, "height": h, "angle": 0,
             "strokeColor": k.get("trait", "#1e1e1e"), "backgroundColor": k.get("fond", "transparent"),
             "fillStyle": "solid", "strokeWidth": k.get("epaisseur", 2), "strokeStyle": k.get("style", "solid"),
             "roughness": 1, "opacity": 100, "groupIds": [], "frameId": None, "roundness": k.get("arrondi"),
             "seed": random.randint(1, 2**31), "version": 1, "versionNonce": random.randint(1, 2**31),
             "isDeleted": False, "boundElements": [], "updated": 1, "link": None, "locked": False}
        self.el.append(e)
        return e

    def texte(self, x, y, w, h, txt, taille=20, conteneur=None, align="center", couleur="#1e1e1e"):
        # une ligne = un élément : rendu identique dans toutes les versions d'Excalidraw
        for i, ligne in enumerate(txt.split(chr(10))):
            if not ligne:
                continue
            e = self._base("text", x, y + i * taille * 1.25, w, taille * 1.25, trait=couleur)
            e.update({"text": ligne, "fontSize": taille, "fontFamily": 1, "textAlign": align,
                      "verticalAlign": "top", "containerId": None, "originalText": ligne,
                      "lineHeight": 1.25, "baseline": int(taille * 0.9), "autoResize": True})
        return e

    def boite(self, x, y, w, h, txt, fond="blanc", taille=18, style="solid", trait="#1e1e1e"):
        r = self._base("rectangle", x, y, w, h, fond=COUL.get(fond, fond), style=style, trait=trait, arrondi={"type": 3})
        lignes = txt.count("\n") + 1
        self.texte(x + 10, y + h / 2 - lignes * taille * 0.625, w - 20, lignes * taille * 1.25, txt, taille)
        return r

    def fleche(self, a, b, label=None, style="solid", vertical=False, montant=False):
        if montant:
            x1, y1 = a["x"] + a["width"] / 2, a["y"]
            x2, y2 = b["x"] + b["width"] / 2, b["y"] + b["height"]
        elif vertical:
            x1, y1 = a["x"] + a["width"] / 2, a["y"] + a["height"]
            x2, y2 = b["x"] + b["width"] / 2, b["y"]
        else:
            x1, y1 = a["x"] + a["width"], a["y"] + a["height"] / 2
            x2, y2 = b["x"], b["y"] + b["height"] / 2
        e = self._base("arrow", x1, y1, x2 - x1, y2 - y1, style=style)
        e.update({"points": [[0, 0], [x2 - x1, y2 - y1]], "lastCommittedPoint": None,
                  "startBinding": {"elementId": a["id"], "focus": 0, "gap": 6},
                  "endBinding": {"elementId": b["id"], "focus": 0, "gap": 6},
                  "startArrowhead": None, "endArrowhead": "arrow", "elbowed": False})
        a["boundElements"].append({"type": "arrow", "id": e["id"]})
        b["boundElements"].append({"type": "arrow", "id": e["id"]})
        if label:
            if x1 == x2 or vertical or montant:
                self.texte((x1 + x2) / 2 + 12, (y1 + y2) / 2 - 10, 200, 20, label, 14, align="left", couleur="#495057")
            else:
                self.texte((x1 + x2) / 2 - 110, (y1 + y2) / 2 - 26, 220, 20, label, 14, couleur="#495057")
        return e

    def ecrire(self, nom):
        doc = {"type": "excalidraw", "version": 2, "source": "https://excalidraw.com", "elements": self.el,
               "appState": {"viewBackgroundColor": "#ffffff", "gridSize": None}, "files": {}}
        (ICI / f"{nom}.excalidraw").write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------------------------------------------------------------- 1. Fil du projet (vue métier)
s = Schema()
s.texte(40, 20, 1600, 40, "Immobilier et assurance : du besoin métier au tableau de bord du comité", 32, align="left")
s.boite(40, 90, 2100, 70, "Question métier : combien avons-nous vendu et facturé cette année, par rapport à l'an dernier, et peut-on présenter ces chiffres au comité ?", "jaune", 22, trait="#e8590c")
etapes = [
    ("1. LE BESOIN\n\n« Quel chiffre\nprésenter au comité ? »\n\nventes, location,\nassurance", "jaune", "Acteurs : direction,\ncontrôle de gestion, comité"),
    ("2. MODÉLISER\n\n« Qui achète, qui loue,\nqui est assuré ? »\n\n25 tables reliées\n2,22 M lignes", "bleu", "Outil : Python\n· dictionnaire des données"),
    ("3. CHARGER\n\n« Tout est-il arrivé ? »\n\n25 tables brutes\ndans BigQuery,\nrien de corrigé", "bleu", "Outil : BigQuery\n· couche brute"),
    ("4. FIABILISER\n\n« Le total est-il juste ? »\n\n9 vues de calcul\n13 contrôles\nconformes", "violet", "Outil : SQL BigQuery\n· contrôle Python"),
    ("5. RESTITUER\n\n« Que dit-on\nau comité ? »\n\nCA 129,93 M€\n-0,03 % vs N-1", "orange", "Outil : Looker Studio\n· version web"),
    ("6. SURVEILLER\n\n« Les chiffres\nsont-ils à jour ? »\n\npastille rouge\naprès 24 heures", "vert", "Outil : date du dernier\nchargement"),
]
prec = None
for i, (txt, fond, outil) in enumerate(etapes):
    x = 40 + i * 355
    b = s.boite(x, 210, 300, 270, txt, fond, 19)
    s.boite(x + 20, 505, 260, 64, outil, "gris", 14, "dashed", "#868e96")
    if prec:
        s.fleche(prec, b)
    prec = b
s.texte(40, 610, 800, 30, "Garanties de confiance, en continu", 22, align="left")
for i, g in enumerate(["Données brutes intactes\nchargées telles quelles, en texte,\nsans correction silencieuse",
                       "Réconciliation\nchaque total comparé à la référence,\nun écart bloque la publication",
                       "Fraîcheur visible\ndate du dernier chargement\nsur chaque écran",
                       "Définitions écrites\nchaque indicateur a sa règle ;\nle CA reste à valider par le métier"]):
    s.boite(40 + i * 530, 650, 500, 100, g, "gris", 16, "dashed", "#868e96")
s.ecrire("fil-du-projet")

# ---------------------------------------------------------------- 2. Architecture
a = Schema()
a.texte(40, 20, 1400, 40, "Architecture : fichiers CSV → BigQuery → Looker Studio et version web", 32, align="left")
gen = a.boite(40, 100, 320, 140, "Jeu de données synthétique\n25 fichiers CSV · 2,22 M lignes\nmanifeste et empreintes\n(générateurs Python)", "gris", 17)
raw = a.boite(580, 100, 360, 140, "BigQuery · veloriax_raw\n25 tables brutes\ncolonnes en texte\nschémas fixés, sans autodétection", "bleu", 17)
mart = a.boite(1160, 100, 380, 140, "BigQuery · veloriax_mart\n9 vues de calcul\nventes · location · primes\nsinistres · chiffre d'affaires", "violet", 17)
looker = a.boite(1760, 100, 380, 140, "Looker Studio\nrapport du comité\n4 KPI vs N-1 · 4 graphiques\npastille de fraîcheur", "orange", 17)
ref = a.boite(580, 360, 360, 120, "Référence locale\nmêmes calculs en Python\nlooker_reference.json", "gris", 17)
ctrl = a.boite(1160, 360, 380, 120, "Contrôle de réconciliation\n13 totaux comparés\nà 0,005 € près", "vert", 17)
web = a.boite(1760, 360, 380, 120, "Version web · GitHub Pages\ndata.js extrait des vues\nmêmes chiffres, sans compte", "vert", 17)
a.fleche(gen, raw, "chargement")
a.fleche(raw, mart, "typage, jointures")
a.fleche(mart, looker, "connecteur")
a.fleche(mart, ctrl, vertical=True)
a.fleche(ref, ctrl, "comparaison")
a.fleche(ctrl, web, "si conforme")
a.texte(40, 540, 1800, 24, "Un contrôle en écart bloque la publication : le comité garde la dernière version certifiée, avec sa date.", 18, align="left", couleur="#495057")
a.ecrire("architecture")
print("ok")
