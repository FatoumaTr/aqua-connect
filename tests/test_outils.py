#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Teste le vérificateur et le simulateur contre un FAUX serveur Supabase (aucun compte réel, aucun réseau).
Le faux serveur existe en deux versions : « sécurisé » (droits corrects) et « fuyard » (failles volontaires) :
le vérificateur doit réussir sur la première et échouer sur la seconde."""
import datetime as dt, json, os, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
class Faux(HTTPServer):
    mesures = []; fuyard = False

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def role(self):
        t = self.headers.get("Authorization", "").replace("Bearer ", "")
        return t[4:] if t.startswith("tok-") else "anon"
    def rep(self, st, corps=None):
        d = b"" if corps is None else json.dumps(corps).encode()
        self.send_response(st); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(d))); self.end_headers(); self.wfile.write(d)
    def corps(self):
        n = int(self.headers.get("Content-Length") or 0); return json.loads(self.rfile.read(n)) if n else {}
    def do_POST(self):
        p, r, c, fuyard = urlparse(self.path), self.role(), self.corps(), self.server.fuyard
        if p.path == "/auth/v1/token":
            if c.get("password") == "mdp-ok" or c.get("refresh_token"):
                q = c.get("email", "").split("@")[0] if c.get("email") else "borne"
                return self.rep(200, {"access_token": "tok-" + q, "refresh_token": "r", "expires_in": 3600, "user": {"id": "u-" + q}})
            return self.rep(400, {"msg": "Invalid login credentials"})
        if p.path == "/auth/v1/signup": return self.rep(200, {"id": "x"}) if fuyard else self.rep(422, {"msg": "Signups not allowed"})
        if p.path == "/rest/v1/readings":
            if r != "borne": return self.rep(401 if r == "anon" else 403, {"code": "42501", "message": "permission denied"})
            ts = c.get("ts")
            if ts:
                d = dt.datetime.strptime(ts, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc); delta = (d - dt.datetime.now(dt.timezone.utc)).total_seconds()
                if delta < -7 * 86400 or delta > 300: return self.rep(403, {"code": "42501", "message": "new row violates row-level security policy"})
            self.server.mesures.append(c); return self.rep(201)
        if p.path.startswith("/rest/v1/rpc/"):
            n = p.path.rsplit("/", 1)[1]
            if r == "anon": return self.rep(401, {"code": "42501", "message": "permission denied for function " + n})
            if r in ("lecteur", "borne"):
                if fuyard and r == "lecteur" and n == "remplacer_filtre": return self.rep(409, {"code": "23503", "message": "violates foreign key constraint"})
                return self.rep(400, {"code": "P0001", "message": "interdit"})
            return self.rep(400, {"code": "P0001", "message": "date future"}) if n == "ajouter_analyse" else self.rep(204)
        self.rep(404, {})
    def do_GET(self):
        p, r = urlparse(self.path), self.role(); t = p.path.rsplit("/", 1)[1]
        if r == "anon": return self.rep(200, [{"id": 1}]) if (self.server.fuyard and t == "settings") else self.rep(401, {"message": "permission denied"})
        if r == "borne" or t == "journal_audit" and r != "admin": return self.rep(200, [])
        if t == "profiles" and r != "admin": return self.rep(200, [{"id": "u-" + r}])
        self.rep(200, [{"id": 1}])
    def do_PATCH(self):
        r = self.role(); self.corps()
        self.rep(401, {"message": "denied"}) if r == "anon" else self.rep(200, [{"id": 1}] if r == "admin" else [])

def lancer(fuyard):
    s = Faux(("127.0.0.1", 0), H); s.fuyard = fuyard; s.mesures = []; threading.Thread(target=s.serve_forever, daemon=True).start(); return s

def executer(script, serveur, args=(), extra=None):
    env = dict(os.environ, AQUA_URL="http://127.0.0.1:%d" % serveur.server_port, AQUA_ANON="ANON", **(extra or {}))
    return subprocess.run([sys.executable, os.path.join(RACINE, "outils", script), *args], env=env, input="", capture_output=True, text=True, timeout=60)

COMPTES = {f"{r.upper()}_{k}": v for r in ("lecteur", "technicien", "admin", "borne") for k, v in (("EMAIL", r + "@test.local"), ("PASSWORD", "mdp-ok"))}
nb = 0
def ok(c, m):
    global nb; nb += 1
    if not c: print("ÉCHEC :", m); sys.exit(1)

s = lancer(False); r = executer("verifier_mise_en_service.py", s, extra=COMPTES)
ok(r.returncode == 0, "le vérificateur doit réussir sur un serveur correct :\n" + r.stdout[-900:] + r.stderr[-300:])
ok("0 échec" in r.stdout and "visiteur : l'action « ajouter_analyse »" in r.stdout, "le vérificateur teste bien les droits du visiteur")
ok(len(s.mesures) == 1 and s.mesures[0]["litres"] == 0, "le test de la borne n'ajoute qu'une mesure sans conséquence")
s.shutdown()
s = lancer(True); r = executer("verifier_mise_en_service.py", s, extra=COMPTES)
ok(r.returncode == 1 and "✘ ne peut pas lire « settings »" in r.stdout, "le vérificateur doit détecter une lecture anonyme")
ok("✘ ne peut pas créer de compte" in r.stdout, "le vérificateur doit détecter les inscriptions ouvertes")
ok("✘ lecteur : l'action « remplacer_filtre »" in r.stdout, "le vérificateur doit détecter une action autorisée au lecteur")
s.shutdown()
s = lancer(False); borne = {"BORNE_EMAIL": "borne@test.local", "BORNE_PASSWORD": "mdp-ok"}
r = executer("simulateur_borne.py", s, ["--evenement", "fuite", "--une-fois", "--oui", "--intervalle", "0"], borne)
ok(r.returncode == 0 and len(s.mesures) == 5, "le simulateur envoie 5 mesures pour un événement : " + r.stdout[-300:] + r.stderr[-300:])
ok([m["fuite"] for m in s.mesures] == [False, False, True, False, False], "la fuite est envoyée au milieu de mesures normales")
ok("delete from public.readings" in r.stdout and "update public.filtres" in r.stdout, "le simulateur affiche le SQL de nettoyage")
s.mesures.clear(); r = executer("simulateur_borne.py", s, ["--rattrapage", "5", "--une-fois", "--oui", "--intervalle", "0"], borne)
ok(len(s.mesures) == 5 and all("ts" in m for m in s.mesures), "le rattrapage envoie des mesures datées : " + r.stderr[-200:])
for ev, cle, val in (("niveau-bas", "niveau_pct", 3), ("pompe", "pompe_ok", False), ("alimentation", "alim_ok", False)):
    s.mesures.clear(); executer("simulateur_borne.py", s, ["--evenement", ev, "--une-fois", "--oui", "--intervalle", "0"], borne); ok(any(m[cle] == val for m in s.mesures), "événement " + ev)
s.mesures.clear(); executer("simulateur_borne.py", s, ["--evenement", "debit-faible", "--une-fois", "--oui", "--intervalle", "0"], borne); ok(any(m.get("litres") and m["debit_lh"] < 140 for m in s.mesures), "débit faible sous 70 % de la cible")
s.mesures.clear(); executer("simulateur_borne.py", s, ["--evenement", "absence-debit", "--une-fois", "--oui", "--intervalle", "0"], borne); ok(any(m.get("litres") and m["debit_lh"] == 0 for m in s.mesures), "absence de débit")
r = executer("simulateur_borne.py", s, ["--rapide"], {})
ok(r.returncode != 0, "sans --oui et sans terminal, le simulateur refuse d'écrire")
s.shutdown()
print("OK : %d vérifications des outils de mise en service." % nb)
