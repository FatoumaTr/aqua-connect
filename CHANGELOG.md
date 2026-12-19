# Journal des changements
## 7.1.1 (outils, sans changement de l'appli)
- Vérification de mise en service avec test des droits, simulateur de borne, données de test, démo locale, mode d'emploi et script de démonstration.
## 7.1 (lot 1 UX et accessibilité)
- Nouveau logo (badge rond bleu et or).
- Navigation : une adresse par page (#/alertes), bouton Retour du navigateur, titre de l'onglet par page, focus sur le titre après chaque changement de page.
- L'écran n'est plus redessiné en entier : le focus clavier est conservé après une action et le rafraîchissement automatique n'efface plus un formulaire en cours de saisie.
- Erreurs de saisie écrites sous les champs (reliées au champ), messages d'état annoncés aux lecteurs d'écran.
- Bordures de champs plus contrastées (au moins 3:1), tableaux défilants atteignables au clavier et nommés, boutons de tableau avec contexte, texte alternatif des graphiques, état écrit sous chaque étape du schéma.
- Dates en jj/mm/aaaa et décimales avec virgule partout.
- Tests : tests/a11y.test.js (62 vérifications dont axe-core sur les 7 pages), lancé à chaque push.
## 7.0
- Correctifs : une alerte acquittée n'est pas recréée avant 60 minutes ; une tâche répétitive repart de la date de réalisation ; numéro de version affiché ; guide de première mise en service.
- Impact : disponibilité, délai de traitement des alertes graves, coût par litre, bouteilles évitées, économies (avec formules).
- Qualité de l'eau : saisie et suivi des analyses, alerte si non conforme ou en retard.
- Alerte « borne hors ligne » (pg_cron) et date prévue de remplacement des filtres.
- Base : heure de mesure envoyée par la borne, borne_id, journal d'audit des réglages. Test de fumée et exécution automatique à chaque push.
## 6.0
- État de la borne, volumes par période et par format, tâches de maintenance, alertes automatiques, e-mail d'alerte (facultatif).
## 5.0 et avant
- Interface professionnelle, connexion par rôle (Supabase), schéma de la chaîne de filtration, logo.
