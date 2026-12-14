# Aqua Connect — supervision de la borne ROBOTECH AQUA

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
