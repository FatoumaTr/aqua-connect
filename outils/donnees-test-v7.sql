-- Données de TEST pour la démonstration (à lancer UNE fois dans le SQL Editor, après 003_v7.sql).
-- Tout est marqué borne_id = 99 : le nettoyage (nettoyer-donnees-test.sql) les efface sans toucher aux vraies données.
-- Les analyses portent le préfixe [TEST] : ce sont des valeurs inventées, à ne jamais présenter comme des résultats de laboratoire.
insert into public.bornes values(99,'Données de test') on conflict do nothing;

alter table public.readings disable trigger on_reading;
alter table public.readings disable trigger on_reading_alertes;
-- 30 jours de distributions (lundi à vendredi, 7 h à 19 h, heure de Dakar), environ 1 200 L par jour
insert into public.readings(ts,litres,niveau_pct,debit_lh,fuite,pompe_ok,alim_ok,format_l,duree_s,borne_id)
select t, f, (45+random()*45)::int, (170+random()*40)::int, false, true, true, f,
 case f when 0.5 then (6+random()*4)::int when 1.5 then (16+random()*6)::int else (68+random()*20)::int end, 99
from (select t, (case when r<0.25 then 0.5 when r<0.75 then 1.5 else 10 end)::numeric f
      from (select t, random() r, random() k from generate_series(now()-interval '30 days', now(), interval '2 minutes') t
            where extract(isodow from t at time zone 'Africa/Dakar')<6 and extract(hour from t at time zone 'Africa/Dakar') between 7 and 18) s
      where k<0.9) d;
alter table public.readings enable trigger on_reading;
alter table public.readings enable trigger on_reading_alertes;

-- Historique d'alertes déjà traitées (pour le délai moyen de traitement)
insert into public.alertes(ts,niveau,type,detail,etat,traitee_le,borne_id) values
 (now()-interval '26 days','bad','[TEST] Fuite','Humidité détectée dans le compartiment technique.','traitée',now()-interval '26 days'+interval '2 hours',99),
 (now()-interval '19 days','bad','[TEST] Niveau bas','Réservoir à 4 %. Risque de marche à sec.','traitée',now()-interval '19 days'+interval '5 hours',99),
 (now()-interval '11 days','bad','[TEST] Pompe','Défaut de pompe signalé par la borne.','traitée',now()-interval '11 days'+interval '9 hours',99),
 (now()-interval '6 days','warn','[TEST] Débit','Débit sous la cible pendant un remplissage.','traitée',now()-interval '6 days'+interval '1 hour',99);

-- Analyses de test (valeurs inventées)
insert into public.analyses(date_prelevement,point,parametre,valeur,unite,seuil,sens,borne_id) values
 (current_date-20,'sortie','[TEST] Turbidité',0.4,'NTU',1,'max',99),
 (current_date-20,'sortie','[TEST] Nitrates',12,'mg/L',50,'max',99),
 (current_date-20,'source','[TEST] Conductivité',640,'µS/cm',null,'max',99);

insert into public.maintenance_log(ts,filtre_id,action,borne_id) values(now()-interval '12 days',(select min(id) from public.filtres),'Remplacé [TEST]',99);
