#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Simulateur de la borne ROBOTECH AQUA (aucune installation : Python 3 suffit).

Il se connecte avec le compte « borne » et envoie des mesures comme le ferait l'ESP32 :
distributions de 0,5 / 1,5 / 10 L, niveau du réservoir, débit, état de la pompe.
ATTENTION : il écrit dans la VRAIE base. Les mesures simulées s'ajoutent aux vraies et usent virtuellement
les filtres. À la fin, il affiche le SQL pour nettoyer. À utiliser quand la vraie borne n'envoie rien.

Exemples :
  python3 outils/simulateur_borne.py --rapide                      # trafic continu, une mesure par seconde
  python3 outils/simulateur_borne.py --evenement fuite --une-fois   # déclenche une alerte de fuite
  python3 outils/simulateur_borne.py --rattrapage 30 --une-fois     # envoie 30 min de mesures « gardées en mémoire »
Événements : fuite, niveau-bas, pompe, alimentation, debit-faible, absence-debit."""
import argparse, datetime as dt, getpass, json, os, random, re, sys, time, urllib.error, urllib.request

EVENEMENTS = ["fuite", "niveau-bas", "pompe", "alimentation", "debit-faible", "absence-debit"]
FORMATS = [(0.5, 25, (6, 10)), (1.5, 50, (16, 22)), (10, 25, (68, 88))]  # format L, poids %, durée de remplissage (s)

def charger_config(chemin):
    url, cle = os.environ.get("AQUA_URL", ""), os.environ.get("AQUA_ANON", "")
    if not url or not cle:
        t = open(chemin, encoding="utf-8").read()
        u = re.search(r'SUPABASE_URL\s*:\s*"([^"]*)"', t); k = re.search(r'SUPABASE_ANON_KEY\s*:\s*"([^"]*)"', t)
        url, cle = url or (u.group(1) if u else ""), cle or (k.group(1) if k else "")
    return url.rstrip("/"), cle

class Borne:
    def __init__(self, base, cle, email, mdp):
        self.base, self.cle, self.email, self.mdp, self.t, self.rt, self.exp = base, cle, email, mdp, None, None, 0
    def _auth(self, grant, corps):
        r = urllib.request.Request(f"{self.base}/auth/v1/token?grant_type={grant}", data=json.dumps(corps).encode(),
                                   headers={"apikey": self.cle, "Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(r, timeout=20) as x: j = json.loads(x.read().decode())
        self.t, self.rt, self.exp = j["access_token"], j.get("refresh_token"), time.time() + int(j.get("expires_in", 3600))
    def jeton(self):
        if self.t and self.exp - time.time() > 120: return self.t
        try:
            if self.rt: self._auth("refresh_token", {"refresh_token": self.rt}); return self.t
        except urllib.error.URLError: pass
        self._auth("password", {"email": self.email, "password": self.mdp}); return self.t
    def envoyer(self, mesure):
        r = urllib.request.Request(f"{self.base}/rest/v1/readings", data=json.dumps(mesure).encode(), method="POST",
                                   headers={"apikey": self.cle, "Authorization": "Bearer " + self.jeton(), "Content-Type": "application/json", "Prefer": "return=minimal"})
        try:
            with urllib.request.urlopen(r, timeout=20) as x: return x.status, ""
        except urllib.error.HTTPError as e: return e.code, e.read().decode()[:160]

def iso(d): return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

def main():
    ap = argparse.ArgumentParser(description="Simulateur de la borne ROBOTECH AQUA", formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument("--intervalle", type=float, default=5, help="secondes entre deux mesures (défaut 5)")
    ap.add_argument("--rapide", action="store_true", help="une mesure par seconde")
    ap.add_argument("--duree", type=float, default=0, help="durée totale en secondes (0 = jusqu'à Ctrl+C)")
    ap.add_argument("--evenement", choices=EVENEMENTS, help="déclenche une anomalie")
    ap.add_argument("--une-fois", action="store_true", help="s'arrête après l'événement (ou le rattrapage)")
    ap.add_argument("--rattrapage", type=int, default=0, help="envoie N minutes de mesures datées dans le passé (borne qui revient après une coupure)")
    ap.add_argument("--capacite", type=float, default=200, help="capacité du réservoir en litres (défaut 200)")
    ap.add_argument("--oui", action="store_true", help="ne pas demander confirmation")
    ap.add_argument("--config", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config.js"))
    a = ap.parse_args()
    base, cle = charger_config(a.config)
    if not base or not cle: sys.exit("URL ou clé Supabase introuvable : renseignez config.js (ou AQUA_URL et AQUA_ANON).")
    if not a.oui:
        if not sys.stdin.isatty(): sys.exit("Ajoutez --oui pour confirmer (le script écrit dans la vraie base).")
        if input(f"Ce script va écrire des mesures SIMULÉES dans {base}.\nTapez OUI pour continuer : ").strip() != "OUI": sys.exit("Annulé.")
    email, mdp = os.environ.get("BORNE_EMAIL") or input("E-mail du compte borne : ").strip(), os.environ.get("BORNE_PASSWORD") or getpass.getpass("Mot de passe du compte borne : ")
    b = Borne(base, cle, email, mdp)
    try: b.jeton()
    except urllib.error.URLError as e: sys.exit(f"Connexion impossible (identifiants, compte non confirmé ou rôle manquant ?) : {getattr(e, 'reason', e)}")
    inter = 1 if a.rapide else a.intervalle
    etat = {"niveau": 70.0}; tot = {"n": 0, "litres": 0.0, "echecs": 0}
    debut = dt.datetime.now(dt.timezone.utc); plus_ancien = debut

    def construire(anomalie=None, ts=None):
        m = {"litres": 0, "niveau_pct": int(round(etat["niveau"])), "debit_lh": 0, "fuite": False, "pompe_ok": True, "alim_ok": True}
        if ts: m["ts"] = iso(ts)
        if anomalie == "absence-debit" or (anomalie is None and random.random() < 0.6) or anomalie == "debit-faible":
            f, _, (d1, d2) = random.choices(FORMATS, weights=[x[1] for x in FORMATS])[0]
            m.update(litres=f, format_l=f, duree_s=random.randint(d1, d2), debit_lh=0 if anomalie == "absence-debit" else (random.randint(100, 125) if anomalie == "debit-faible" else random.randint(172, 208)))
            etat["niveau"] -= f / a.capacite * 100
            if etat["niveau"] < 22: etat["niveau"] = 92.0
            m["niveau_pct"] = int(round(etat["niveau"]))
        if anomalie == "fuite": m["fuite"] = True
        if anomalie == "niveau-bas": m["niveau_pct"] = 3
        if anomalie == "pompe": m["pompe_ok"] = False
        if anomalie == "alimentation": m["alim_ok"] = False
        return m

    def envoi(m, etiquette=""):
        st, txt = b.envoyer(m); tot["n"] += 1
        if st in (200, 201, 204): tot["litres"] += m.get("litres", 0); tot["echecs"] = 0
        else: tot["echecs"] += 1
        print(f"  {dt.datetime.now():%H:%M:%S} {etiquette or ('distribution ' + str(m['format_l']) + ' L' if m.get('format_l') else 'mesure d état'):<28} niveau {m['niveau_pct']:>3} %  débit {m['debit_lh']:>3} L/h  -> {'ok' if st in (200,201,204) else 'REFUSÉ ' + str(st) + ' ' + txt}")
        if tot["echecs"] >= 3: sys.exit("Trois refus de suite : arrêt. Vérifiez le rôle « borne » du compte et que 003_v7.sql a été lancé.")

    try:
        if a.rattrapage:
            print(f"Rattrapage : {a.rattrapage} minute(s) de mesures datées dans le passé")
            for k in range(a.rattrapage, 0, -1):
                ts = dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=k); plus_ancien = min(plus_ancien, ts); envoi(construire(ts=ts), f"mesure du {ts:%H:%M}")
            if a.une_fois and not a.evenement: raise KeyboardInterrupt
        sequence = ([None, None, a.evenement, None, None] if a.evenement else []); fin = time.time() + a.duree if a.duree else None
        print("Envoi en cours (Ctrl+C pour arrêter)")
        while True:
            m = construire(sequence.pop(0)) if sequence else construire()
            envoi(m, ("ANOMALIE : " + a.evenement) if (a.evenement and (m["fuite"] or m["niveau_pct"] == 3 or not m["pompe_ok"] or not m["alim_ok"] or (m["litres"] and m["debit_lh"] < 140))) else "")
            if (a.une_fois and a.evenement and not sequence) or (fin and time.time() >= fin): break
            time.sleep(inter)
    except KeyboardInterrupt:
        pass
    fin_t = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=1)
    print(f"\n{tot['n']} mesure(s) envoyée(s), {tot['litres']:.1f} L simulés.")
    print("\nPour effacer la simulation, lancez ceci dans le SQL Editor de Supabase\n(attention : cela efface aussi les vraies mesures et alertes de la même période) :\n")
    print(f"delete from public.readings where ts between '{iso(plus_ancien - dt.timedelta(seconds=5))}' and '{iso(fin_t)}';")
    print(f"delete from public.alertes where ts between '{iso(debut - dt.timedelta(seconds=5))}' and '{iso(fin_t)}';")
    print(f"update public.filtres set litres_traites = greatest(litres_traites - {tot['litres']:.1f}, 0);")

if __name__ == "__main__":
    main()
