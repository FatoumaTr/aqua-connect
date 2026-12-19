# Aqua Connect : mode d'emploi

Aqua Connect est le tableau de bord de la borne ROBOTECH AQUA. Il montre en direct l'état de la borne, l'eau distribuée, les alertes, l'entretien et la qualité de l'eau.

## 1. Se connecter
1. Ouvrez l'adresse du site : https://fatoumatr.github.io/aqua-connect/
2. Saisissez votre e-mail et votre mot de passe. Vous êtes déconnecté après 30 minutes sans clic.
3. Mot de passe oublié : demandez à l'administrateur de le réinitialiser dans Supabase.

| Rôle | Ce que vous pouvez faire |
|---|---|
| Lecteur | Tout consulter |
| Technicien | Consulter, acquitter les alertes, marquer un filtre remplacé, ajouter des tâches et des analyses |
| Administrateur | Tout, plus la page Réglages |

## 2. Les pages
- **Tableau de bord** : état de la borne, eau distribuée aujourd'hui, schéma de la chaîne de filtration (chaque étape a un état écrit : normal, à surveiller, critique), litres par heure et par jour.
- **État de la borne** : pompe, alimentation, détecteur de fuite, niveau du réservoir, connexion de l'ESP32 et journal des pannes.
- **Volumes et impact** : litres du jour, de la semaine et du mois, répartition par format, et indicateurs d'impact (disponibilité, délai de traitement des alertes, coût par litre, bouteilles évitées, économies). Un indicateur « Non renseigné » manque de données : ce n'est pas un zéro.
- **Alertes** : liste, filtre Ouvertes / Traitées, bouton Acquitter.
- **Maintenance** : usure et date prévue de remplacement des filtres, tâches planifiées, historique.
- **Qualité de l'eau** : résultats d'analyses. Saisissez le seuil indiqué sur le rapport du laboratoire : l'appli ne propose aucune valeur réglementaire.
- **Réglages** (administrateur) : prix du litre, objectif, horaires, bouteille de référence, coût mensuel.

## 3. Quand une alerte apparaît (procédures à valider par l'équipe technique)
| Alerte | Ce que cela signifie | Que faire |
|---|---|---|
| Fuite | Humidité détectée dans le compartiment technique | Vérifier le compartiment, sécher, réparer, puis acquitter |
| Niveau bas | Réservoir presque vide, risque de marche à sec | Vérifier l'arrivée d'eau |
| Pompe / Alimentation | Défaut signalé par la borne | Contrôler la pompe ou l'alimentation |
| Débit / Absence de débit | Débit sous 70 % de la cible, ou nul pendant une distribution | Contrôler les filtres, la pompe, les prises d'air |
| Filtre · nom | Un filtre approche ou dépasse sa limite | Planifier le remplacement, puis « Marquer remplacé » |
| Analyse non conforme | Un résultat dépasse le seuil saisi | Suspendre la distribution le temps de vérifier avec le responsable et le laboratoire |
| Borne hors ligne | Aucune mesure depuis plus de 10 minutes en heures d'ouverture | Vérifier l'alimentation et le réseau de la borne |
| Analyse en retard | Aucune analyse depuis plus longtemps que le délai réglé | Programmer un prélèvement |

Une alerte acquittée n'est pas recréée avant 60 minutes, même si la cause persiste.

## 4. Au quotidien
- **Matin** : ouvrir le tableau de bord, vérifier « En service » et le niveau du réservoir.
- **Chaque semaine** : regarder la page Maintenance (échéances en rouge = en retard) et les filtres à plus de 75 %.
- **Chaque mois** : exporter les volumes en CSV depuis « Volumes et impact » pour le bilan.

## 5. Problèmes fréquents
- **« Impossible de joindre la base de données »** : vérifier internet, puis prévenir l'administrateur (la base est peut-être en pause ou une mise à jour SQL manque).
- **« Borne hors ligne »** : l'appli fonctionne, mais la borne n'envoie plus de mesures.
- **Les chiffres semblent figés** : cliquer sur « Actualiser ». Un formulaire en cours de saisie bloque le rafraîchissement automatique, c'est voulu.
