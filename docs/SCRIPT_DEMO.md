# Démonstration d'Aqua Connect : script de 90 secondes

## Avant (la veille)
- [ ] Le projet Supabase est actif (un projet gratuit inactif peut être mis en pause : ouvrez-le et vérifiez).
- [ ] `003_v7.sql` est lancé, y compris les deux lignes pg_cron.
- [ ] `python3 outils/verifier_mise_en_service.py` affiche « 0 échec ».
- [ ] Données de test chargées (`outils/donnees-test-v7.sql`). Après la présentation : `outils/nettoyer-donnees-test.sql`.
- [ ] Les comptes existent : un administrateur (vous), un lecteur pour l'équipe, un compte « borne ». **Mots de passe forts, jamais `passer123`.**
- [ ] Page Réglages complétée (horaires, bouteille de référence, prix de la bouteille, coût mensuel), sinon certains indicateurs affichent « Non renseigné ».
- [ ] Le menu affiche « Version 7.1 » et le nouveau logo (Ctrl+Maj+R si ce n'est pas le cas).
- [ ] Testé sur le téléphone qui servira, avec la batterie chargée et un partage de connexion de secours.

## Avant (10 minutes avant)
1. Terminal 1 : `python3 outils/simulateur_borne.py --rapide` (trafic continu, tapez OUI, puis le mot de passe du compte borne).
2. Navigateur : connexion en administrateur, page Tableau de bord, zoom du navigateur à 110 %.
3. Terminal 2 prêt, sans l'envoyer : `python3 outils/simulateur_borne.py --evenement fuite --une-fois --oui`

## Le script
| Temps | Action | À dire |
|---|---|---|
| 0:00 | **Tableau de bord** | « Voici l'état de la borne en direct : eau distribuée, objectif du jour, niveau du réservoir. Chaque étape de la filtration a son état écrit, pas seulement une couleur. » |
| 0:20 | Lancer la commande du terminal 2, puis cliquer sur **Actualiser** | « Je simule une fuite dans le compartiment technique. » → l'état passe à « Arrêt de sécurité ». |
| 0:35 | Page **Alertes** | « L'alerte est créée automatiquement par la base, pas par l'écran. Un technicien l'acquitte une fois la fuite réparée. » Cliquer sur **Acquitter**. |
| 0:50 | Page **Maintenance** | « Pour chaque filtre, l'appli prévoit la date de remplacement d'après l'usage réel, et planifie les tâches. » |
| 1:05 | Page **Qualité de l'eau** : ajouter « [TEST] pH » avec une valeur au-dessus du seuil | « Si un résultat dépasse le seuil du laboratoire, une alerte grave est créée. » |
| 1:20 | Page **Volumes et impact** | « Litres par jour, par format, bouteilles évitées, disponibilité. Quand une donnée manque, on écrit "Non renseigné" plutôt qu'un faux zéro. » |
| 1:30 | Conclusion | « Chaque rôle a ses droits, appliqués par la base : un lecteur ne peut rien modifier, et nous l'avons testé. » |

## Si quelque chose casse
- **Plan B (sans internet ni base)** : `bash outils/lancer_demo_locale.sh` puis http://localhost:8080 : version démonstration avec données simulées. Dites-le clairement : « c'est la version de démonstration ».
- **Plan C** : une vidéo d'écran du parcours, enregistrée à l'avance.

## Questions probables
- **Est-ce sécurisé ?** Les droits sont appliqués par la base (règles RLS), le site ne contient aucune clé secrète, les inscriptions sont fermées, et `verifier_mise_en_service.py` teste chaque rôle. Aucune garantie « zéro faille » : un test indépendant reste souhaitable avant un usage réel.
- **Et si le réseau coupe ?** La plateforme accepte les mesures datées jusqu'à 7 jours en arrière. **Le tampon côté ESP32 reste à programmer** : ne dites pas qu'il existe.
- **L'ESP32 envoie-t-il vraiment les données ?** Pas encore branché : la démonstration utilise un simulateur qui envoie les mêmes champs par la même porte d'entrée sécurisée. Le programme de l'ESP32 est la prochaine étape.
- **Les e-mails d'alerte ?** Le code est écrit, il n'est pas encore déployé ni testé.
- **Les indicateurs sont-ils fiables ?** Disponibilité et litres viennent des mesures reçues. Bouteilles évitées et économies reposent sur des hypothèses réglables (taille et prix de la bouteille), affichées avec leur formule.
- **Plusieurs bornes ?** La base est préparée (`borne_id`), l'interface ne gère encore qu'une borne.
- **Paiement ?** Hors périmètre pour l'instant : le dossier prévoit un tarif réduit ou subventionné, pas encore tranché.
