# Aqua Connect — supervision de la borne ROBOTECH AQUA

> Les scripts SQL sont dans `supabase/migrations/` : à lancer dans l'ordre (001, 002, 003) dans le SQL Editor de Supabase.

Application web statique (HTML, CSS, JavaScript sans dépendance) + base Supabase sécurisée.
Sans configuration, elle tourne en **mode démonstration** (données simulées).

## 1. Mise en ligne sur GitHub Pages
Mettre `index.html`, `app.js`, `style.css`, `config.js`, `.nojekyll` dans un dépôt, puis Settings > Pages > `main` / `(root)`.

## 2. Brancher la vraie base (Supabase)
1. Créer un projet sur supabase.com.
2. SQL Editor : coller `supabase.sql` et exécuter (tables, rôles, règles RLS, verrouillage).
3. Authentication > Sign In / Providers > Email : **désactiver « Allow new users to sign up »** ; activer la protection contre les mots de passe compromis ; activer la MFA si possible.
4. Authentication > Users : créer les comptes de l'équipe (e-mail + mot de passe fort).
5. Table Editor > `profiles` : mettre `role` à `admin`, `technicien` ou `lecteur`. Créer aussi un compte pour la borne avec le rôle `borne`.
6. Project Settings > API : copier l'URL et la clé `anon` dans `config.js`.
7. Authentication > URL Configuration : mettre l'adresse GitHub Pages comme Site URL.

## 3. Rôles
| Rôle | Peut faire |
|---|---|
| lecteur | tout voir |
| technicien | voir, acquitter les alertes, marquer un filtre remplacé |
| admin | tout, plus les réglages |
| borne | uniquement envoyer des mesures et des alertes |

## 4. Envoi des mesures par l'ESP32 (HTTPS uniquement)
1. `POST {URL}/auth/v1/token?grant_type=password` avec l'e-mail et le mot de passe du compte `borne` (en-tête `apikey: <anon>`), récupérer `access_token`.
2. `POST {URL}/rest/v1/readings` avec `Authorization: Bearer <access_token>`, `apikey: <anon>` et le JSON :
   `{"litres":1.5,"niveau_pct":68,"debit_lh":186,"fuite":false,"pompe_ok":true}` (une ligne par distribution ou toutes les minutes).
3. En cas de défaut : `POST {URL}/rest/v1/alertes` avec `{"niveau":"bad","type":"Fuite","detail":"Humidité détectée"}`.
Le jeton dure une heure : le renouveler (grant_type=refresh_token). Ne jamais mettre de clé `service_role` dans l'ESP32 ni dans le site.

## 5. Ce qui protège l'application
- Les droits sont appliqués **par la base** (RLS), pas seulement par l'interface : modifier le JavaScript dans le navigateur ne donne aucun droit.
- Aucun accès sans connexion ; inscriptions publiques fermées ; réponse unique « identifiants incorrects » (pas de fuite sur les comptes).
- Politique de sécurité du contenu (CSP) stricte : pas de script ni de style en ligne, connexions limitées à Supabase.
- Toutes les données affichées sont échappées (protection XSS) ; valeurs contrôlées côté base (contraintes CHECK).
- Session dans `sessionStorage` (effacée à la fermeture de l'onglet), renouvelée automatiquement, déconnexion après 30 min d'inactivité.
- Limites à connaître : GitHub Pages ne permet pas d'ajouter d'en-têtes HTTP ; faire tester l'application avant le pilote, et garder le projet Supabase à jour.

## 6. Version 6 : mise à jour de la base et des fonctions
1. SQL Editor : coller et lancer `mise-a-jour-v6.sql` (après `supabase.sql`). Il ajoute les formats (0,5 / 1,5 / 10 L), la durée de remplissage, l'alimentation, les alertes automatiques et les tâches de maintenance.
2. Remplacer sur GitHub : `index.html`, `app.js`, `style.css`, `logo.png`, `favicon.png`. **Ne pas écraser votre `config.js`** (il contient vos clés).
3. Mesures envoyées par l'ESP32 (champs de `POST /rest/v1/readings`) :
   `{"litres":1.5,"format_l":1.5,"duree_s":19,"niveau_pct":68,"debit_lh":186,"fuite":false,"pompe_ok":true,"alim_ok":true}`
   Une ligne par distribution, plus une ligne d'état (`litres":0`) toutes les minutes pour la supervision.
4. Alertes créées automatiquement par la base : fuite, niveau bas, pompe, alimentation, débit sous 70 % de la cible, absence de débit, filtre à 90 % ou plus.

## 7. Notification par e-mail (facultatif)
Il faut un compte Resend (resend.com) et la CLI Supabase.
1. `supabase functions deploy notify-alert --no-verify-jwt`
2. `supabase secrets set WEBHOOK_SECRET=<mot-long-aléatoire> RESEND_API_KEY=<clé> MAIL_FROM="Robotech Aqua <alertes@votre-domaine>" APP_URL=https://fatoumatr.github.io/aqua-connect/`
3. Supabase > Database > Webhooks > Create : table `alertes`, événement INSERT, type Edge Function `notify-alert`, en-tête `x-webhook-secret` = la même valeur.
Les e-mails partent pour les comptes `admin` et `technicien`, uniquement pour les alertes graves. Ces étapes n'ont pas été testées ici : essayez avec une alerte de test.

## 8. Version 7
1. SQL Editor : lancer `supabase/migrations/003_v7.sql` (après 001 et 002). Les deux dernières lignes activent pg_cron ; si elles échouent, activer l'extension « pg_cron » dans Database > Extensions puis relancer ces deux lignes.
2. Remplacer sur GitHub : `index.html`, `app.js`, `style.css`, `logo.png`, `favicon.png`, `CHANGELOG.md`, et ajouter `tests/` et `.github/`. **Ne pas écraser `config.js`.**
3. L'ESP32 peut maintenant envoyer l'heure de la mesure (`"ts":"2026-12-20T09:15:00Z"`, entre 7 jours avant et 5 minutes après l'heure du serveur) : utile pour renvoyer les mesures gardées en mémoire après une coupure du réseau.
4. Réglages à compléter (page Réglages, administrateur) : horaires d'ouverture, bouteille de référence, prix de la bouteille et coût mensuel (facultatifs : sinon les indicateurs affichent « Non renseigné »).
5. Tests : `npm install --no-save jsdom && node tests/smoke.js` (exécutés aussi automatiquement par GitHub Actions à chaque push).

## 9. Version 7.1 (UX et accessibilité)
Remplacer `index.html`, `app.js`, `style.css`, `CHANGELOG.md`, `tests/` et `.github/`. Aucune migration SQL. Ne pas écraser `config.js`.
Tests : `npm install --no-save jsdom axe-core && node tests/smoke.js && node tests/a11y.test.js`.

## 10. Outils de mise en service et de démonstration (dossier `outils/`, `docs/`)
Python 3 suffit, rien à installer.
- `python3 outils/verifier_mise_en_service.py` : teste sur la vraie base ce qu'un visiteur, un lecteur, un technicien, un administrateur et la borne peuvent faire (lecture, écriture, actions, inscriptions). Les mots de passe sont demandés au clavier. Code de sortie 1 s'il y a un échec.
- `python3 outils/simulateur_borne.py --rapide` : simule la borne (distributions, niveau, débit). Options : `--evenement fuite|niveau-bas|pompe|alimentation|debit-faible|absence-debit --une-fois`, `--rattrapage 30` (mesures datées dans le passé). Il écrit dans la vraie base et affiche à la fin le SQL de nettoyage.
- `outils/donnees-test-v7.sql` : 30 jours de données de test (borne_id 99, préfixe [TEST]) ; `outils/nettoyer-donnees-test.sql` les efface.
- `bash outils/lancer_demo_locale.sh` : plan B, version démonstration locale sur http://localhost:8080.
- `docs/MODE_EMPLOI.md` : mode d'emploi pour l'équipe. `docs/SCRIPT_DEMO.md` : liste de contrôle, script de 90 secondes et questions probables.
- Test des outils : `python3 tests/test_outils.py` (contre un faux serveur, sans réseau).
