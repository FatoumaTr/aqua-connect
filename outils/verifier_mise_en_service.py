#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vérification de mise en service d'Aqua Connect (aucune installation : Python 3 suffit).

Contrôle sur la VRAIE base Supabase que :
  - un visiteur sans compte ne lit rien et n'écrit rien, et ne peut pas créer de compte ;
  - chaque rôle (lecteur, technicien, admin, borne) a exactement les droits prévus.
Utilisation :   python3 outils/verifier_mise_en_service.py
Les mots de passe sont demandés au clavier (ou lus dans LECTEUR_PASSWORD, TECHNICIEN_PASSWORD, ADMIN_PASSWORD,
BORNE_PASSWORD, avec LECTEUR_EMAIL, etc.). Ils ne sont jamais affichés ni enregistrés.
Le test de la borne ajoute UNE mesure sans conséquence (0 litre, aucune alerte)."""
import datetime as dt, getpass, json, os, re, secrets, sys, urllib.error, urllib.request

TABLES = ["settings", "readings", "filtres", "alertes", "maintenance_log", "taches", "analyses", "journal_audit", "profiles",
          "bornes", "stats_jour", "stats_heure_auj", "stats_format_30j", "stats_dispo_30j", "stats_reparation"]
RPCS = {"remplacer_filtre": {"p_id": 0}, "acquitter_alerte": {"p_id": 0}, "terminer_tache": {"p_id": 0},
        "ajouter_tache": {"p_titre": "x", "p_echeance": "2099-01-01", "p_resp": None, "p_rec": None},
        "ajouter_analyse": {"p_date": "2099-01-01", "p_point": "sortie", "p_param": "zz", "p_valeur": 1, "p_unite": "", "p_seuil": None, "p_sens": "max"}}
RES = []

def charger_config():
    url, cle = os.environ.get("AQUA_URL", ""), os.environ.get("AQUA_ANON", "")
    if not url or not cle:
        try:
            t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config.js"), encoding="utf-8").read()
            u = re.search(r'SUPABASE_URL\s*:\s*"([^"]*)"', t); k = re.search(r'SUPABASE_ANON_KEY\s*:\s*"([^"]*)"', t)
            url, cle = url or (u.group(1) if u else ""), cle or (k.group(1) if k else "")
        except OSError:
            pass
    return url.rstrip("/"), cle

def appel(base, cle, methode, chemin, jeton=None, corps=None, prefer=None):
    h = {"apikey": cle, "Content-Type": "application/json", "Authorization": "Bearer " + (jeton or cle)}
    if prefer: h["Prefer"] = prefer
    r = urllib.request.Request(base + chemin, data=None if corps is None else json.dumps(corps).encode(), headers=h, method=methode)
    try:
        with urllib.request.urlopen(r, timeout=20) as x: st, txt = x.status, x.read().decode()
    except urllib.error.HTTPError as e: st, txt = e.code, e.read().decode()
    try: body = json.loads(txt) if txt else None
    except ValueError: body = txt
    return st, body

msg = lambda b: (b.get("message") or b.get("msg") or "" if isinstance(b, dict) else str(b or "")).lower()
lignes = lambda b: b if isinstance(b, list) else []
def lecture_refusee(st, b): return st >= 400 or not lignes(b)
def rpc_refusee(st, b):
    if st < 400: return False
    c = b.get("code") if isinstance(b, dict) else None
    return "interdit" in msg(b) or st in (401, 403, 404) or "permission denied" in msg(b) or c in ("42501", "PGRST202")
def ok(cond, titre, detail=""):
    RES.append(("OK" if cond else "ÉCHEC", titre, detail)); print(("  ✔ " if cond else "  ✘ ") + titre + (("  → " + detail) if (detail and not cond) else ""))
def iso(delta=0): return (dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=delta)).strftime("%Y-%m-%dT%H:%M:%SZ")
def mesure(ts=None):
    d = {"litres": 0, "niveau_pct": 80, "debit_lh": 0, "fuite": False, "pompe_ok": True, "alim_ok": True}
    if ts: d["ts"] = ts
    return d

def identifiants(role):
    e, p = os.environ.get(role.upper() + "_EMAIL", ""), os.environ.get(role.upper() + "_PASSWORD", "")
    if not e and sys.stdin.isatty(): e = input(f"E-mail du compte « {role} » (Entrée pour ignorer) : ").strip()
    if e and not p and sys.stdin.isatty(): p = getpass.getpass(f"Mot de passe du compte {role} : ")
    return (e, p) if e and p else None

def connexion(base, cle, role):
    idf = identifiants(role)
    if not idf: print(f"  – compte « {role} » ignoré (non fourni)"); return None, False
    st, b = appel(base, cle, "POST", "/auth/v1/token?grant_type=password", corps={"email": idf[0], "password": idf[1]})
    t = b.get("access_token") if isinstance(b, dict) else None
    ok(bool(t), f"connexion du compte {role}", "identifiants refusés ou compte non confirmé")
    return t, True

def droits_ecriture_refuses(base, cle, t, role):
    st, b = appel(base, cle, "POST", "/rest/v1/readings", t, mesure(), "return=minimal"); ok(st >= 400, f"{role} : ne peut pas ajouter de mesure", f"statut {st}")
    st, b = appel(base, cle, "PATCH", "/rest/v1/settings?id=eq.1", t, {"id": 1}, "return=representation"); ok(st >= 400 or not lignes(b), f"{role} : ne peut pas modifier les réglages", f"statut {st}")

def rpcs_refuses(base, cle, t, role, noms=RPCS):
    for n in noms:
        st, b = appel(base, cle, "POST", "/rest/v1/rpc/" + n, t, RPCS[n]); ok(rpc_refusee(st, b), f"{role} : l'action « {n} » est refusée", f"statut {st} : {msg(b)[:70]}")

def main():
    base, cle = charger_config()
    if not base or not cle: sys.exit("URL ou clé Supabase introuvable : renseignez config.js (ou AQUA_URL et AQUA_ANON).")
    print(f"Vérification de {base}\n")
    print("1. Visiteur sans compte")
    for t in TABLES:
        st, b = appel(base, cle, "GET", f"/rest/v1/{t}?select=*&limit=1"); ok(lecture_refusee(st, b), f"ne peut pas lire « {t} »", f"statut {st}, {len(lignes(b))} ligne(s) visible(s)")
    st, b = appel(base, cle, "POST", "/rest/v1/readings", None, mesure(), "return=minimal"); ok(st >= 400, "ne peut pas ajouter de mesure", f"statut {st}")
    rpcs_refuses(base, cle, None, "visiteur")
    st, b = appel(base, cle, "POST", "/auth/v1/signup", None, {"email": f"verif-{secrets.token_hex(4)}@example.invalid", "password": secrets.token_urlsafe(18)})
    ok(st >= 400, "ne peut pas créer de compte (inscriptions fermées)", f"statut {st} : un compte de test a peut-être été créé, supprimez-le dans Authentication > Users et désactivez « Allow new users to sign up »")
    print("\n2. Compte lecteur")
    t, f = connexion(base, cle, "lecteur")
    if t:
        st, b = appel(base, cle, "GET", "/rest/v1/settings?select=id&limit=1", t); ok(st == 200 and lignes(b), "lecteur : voit les réglages", f"statut {st}")
        st, b = appel(base, cle, "GET", "/rest/v1/journal_audit?select=*&limit=1", t); ok(lecture_refusee(st, b), "lecteur : ne voit pas le journal d'audit (admin seulement)", f"{len(lignes(b))} ligne(s) visible(s)")
        st, b = appel(base, cle, "GET", "/rest/v1/profiles?select=id", t); ok(st == 200 and len(lignes(b)) <= 1, "lecteur : ne voit que son propre profil", f"{len(lignes(b))} profil(s) visible(s)")
        droits_ecriture_refuses(base, cle, t, "lecteur"); rpcs_refuses(base, cle, t, "lecteur")
    print("\n3. Compte technicien")
    t, f = connexion(base, cle, "technicien")
    if t:
        st, b = appel(base, cle, "GET", "/rest/v1/journal_audit?select=*&limit=1", t); ok(lecture_refusee(st, b), "technicien : ne voit pas le journal d'audit", f"{len(lignes(b))} ligne(s) visible(s)")
        st, b = appel(base, cle, "PATCH", "/rest/v1/settings?id=eq.1", t, {"id": 1}, "return=representation"); ok(st >= 400 or not lignes(b), "technicien : ne peut pas modifier les réglages", f"statut {st}")
        st, b = appel(base, cle, "POST", "/rest/v1/rpc/acquitter_alerte", t, {"p_id": 0}); ok(st < 400, "technicien : peut acquitter une alerte", f"statut {st} : {msg(b)[:70]}")
        st, b = appel(base, cle, "POST", "/rest/v1/rpc/ajouter_analyse", t, RPCS["ajouter_analyse"]); ok(st >= 400 and "date future" in msg(b), "technicien : peut saisir une analyse (refus attendu : date future)", f"statut {st} : {msg(b)[:70]}")
        st, b = appel(base, cle, "POST", "/rest/v1/readings", t, mesure(), "return=minimal"); ok(st >= 400, "technicien : ne peut pas ajouter de mesure", f"statut {st}")
    print("\n4. Compte administrateur")
    t, f = connexion(base, cle, "admin")
    if t:
        st, b = appel(base, cle, "GET", "/rest/v1/journal_audit?select=id&limit=1", t); ok(st == 200, "admin : peut lire le journal d'audit", f"statut {st}")
        st, b = appel(base, cle, "PATCH", "/rest/v1/settings?id=eq.1", t, {"id": 1}, "return=representation"); ok(st < 400 and lignes(b), "admin : peut modifier les réglages (test sans effet)", f"statut {st}")
        st, b = appel(base, cle, "POST", "/rest/v1/readings", t, mesure(), "return=minimal"); ok(st >= 400, "admin : ne peut pas ajouter de mesure (réservé à la borne)", f"statut {st}")
    print("\n5. Compte de la borne")
    t, f = connexion(base, cle, "borne")
    if t:
        st, b = appel(base, cle, "POST", "/rest/v1/readings", t, mesure(), "return=minimal"); ok(st in (201, 204), "borne : peut envoyer une mesure", f"statut {st} : {msg(b)[:70]}")
        st, b = appel(base, cle, "POST", "/rest/v1/readings", t, mesure(iso(-8 * 86400)), "return=minimal"); ok(st >= 400, "borne : mesure vieille de 8 jours refusée", f"statut {st}")
        st, b = appel(base, cle, "POST", "/rest/v1/readings", t, mesure(iso(3600)), "return=minimal"); ok(st >= 400, "borne : mesure datée d'une heure dans le futur refusée", f"statut {st}")
        for tb in ("readings", "alertes", "settings"):
            st, b = appel(base, cle, "GET", f"/rest/v1/{tb}?select=*&limit=1", t); ok(lecture_refusee(st, b), f"borne : ne peut pas lire « {tb} »", f"{len(lignes(b))} ligne(s) visible(s)")
        st, b = appel(base, cle, "PATCH", "/rest/v1/settings?id=eq.1", t, {"id": 1}, "return=representation"); ok(st >= 400 or not lignes(b), "borne : ne peut pas modifier les réglages", f"statut {st}")
        rpcs_refuses(base, cle, t, "borne")
    n_ok, n_ko = sum(r[0] == "OK" for r in RES), sum(r[0] == "ÉCHEC" for r in RES)
    print(f"\nRésultat : {n_ok} vérifications réussies, {n_ko} échec(s).")
    if n_ko: print("Corrigez les échecs avant de montrer l'application (relisez supabase/migrations/001, 002 et 003)."); sys.exit(1)
    print("Tous les droits vérifiés correspondent à ce qui est prévu. Les comptes ignorés n'ont pas été testés.")

if __name__ == "__main__":
    try: main()
    except urllib.error.URLError as e: sys.exit(f"Impossible de joindre Supabase : {e.reason}")
