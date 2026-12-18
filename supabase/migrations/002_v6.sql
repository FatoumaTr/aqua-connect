-- Aqua Connect v6 — à lancer UNE fois dans SQL Editor, après supabase.sql (version 1).
-- Ajoute : formats et durée de remplissage, alimentation, alertes automatiques, tâches de maintenance.

alter table settings add column if not exists debit_cible_lh int not null default 200 check(debit_cible_lh between 10 and 2000);
alter table readings add column if not exists format_l numeric check(format_l in (0.5,1.5,10));
alter table readings add column if not exists duree_s int check(duree_s between 0 and 3600);
alter table readings add column if not exists alim_ok boolean not null default true;

create view public.stats_format_30j with(security_invoker=true) as
 select format_l, count(*) filter(where litres>0) n, sum(litres) l, round(avg(duree_s) filter(where duree_s>0)) duree_moy
 from public.readings where format_l is not null and ts>now()-interval '30 days' group by 1;

create table public.taches(id bigint generated always as identity primary key, titre text not null check(length(titre) between 3 and 120),
 echeance date not null, responsable text check(length(responsable)<=60), recurrence_jours int check(recurrence_jours between 1 and 365),
 statut text not null default 'à faire' check(statut in('à faire','fait')), fait_le timestamptz, fait_par uuid references auth.users);
insert into taches(titre,echeance,responsable,recurrence_jours) values
 ('Nettoyage et purge du réservoir',current_date+7,'Technicien',30),('Analyse de la qualité de l''eau produite',current_date+14,'Équipe Robotech',90),
 ('Contrôle du détecteur de fuite',current_date+30,'Technicien',60),('Vérification de la lampe UV',current_date+45,'Technicien',180);

create function public.ajouter_tache(p_titre text,p_echeance date,p_resp text,p_rec int) returns void language plpgsql security definer set search_path=public as $$
begin if public.mon_role() not in('admin','technicien') then raise exception 'interdit'; end if;
 insert into public.taches(titre,echeance,responsable,recurrence_jours) values(p_titre,p_echeance,p_resp,p_rec); end$$;
create function public.terminer_tache(p_id bigint) returns void language plpgsql security definer set search_path=public as $$
declare t public.taches%rowtype;
begin if public.mon_role() not in('admin','technicien') then raise exception 'interdit'; end if;
 update public.taches set statut='fait',fait_le=now(),fait_par=auth.uid() where id=p_id and statut='à faire' returning * into t;
 if found and t.recurrence_jours is not null then
  insert into public.taches(titre,echeance,responsable,recurrence_jours) values(t.titre,t.echeance+t.recurrence_jours,t.responsable,t.recurrence_jours); end if; end$$;

-- Alertes automatiques (une seule alerte ouverte par type, pour éviter les doublons)
create function public.creer_alerte(p_niv text,p_type text,p_detail text) returns void language sql security definer set search_path=public as $$
 insert into public.alertes(niveau,type,detail) select p_niv,p_type,p_detail where not exists(select 1 from public.alertes where type=p_type and etat='ouverte') $$;
create function public.verif_filtres() returns void language plpgsql security definer set search_path=public as $$
declare f record; p int;
begin for f in select * from public.filtres loop
  p:=round(100*greatest(f.litres_traites/f.limite_litres,(current_date-f.installe_le)::numeric/f.cycle_jours));
  if p>=90 then perform public.creer_alerte(case when p>=100 then 'bad' else 'warn' end,'Filtre · '||f.nom,f.nom||' à '||p||' %. Remplacement à prévoir.'); end if;
 end loop; end$$;
create or replace function public.cumul_filtres() returns trigger language plpgsql security definer set search_path=public as $$
begin update public.filtres set litres_traites=litres_traites+new.litres; perform public.verif_filtres(); return new; end$$;
create function public.auto_alertes() returns trigger language plpgsql security definer set search_path=public as $$
declare s public.settings%rowtype;
begin select * into s from public.settings where id=1;
 if new.fuite then perform public.creer_alerte('bad','Fuite','Humidité détectée dans le compartiment technique. Arrêt de sécurité.'); end if;
 if new.niveau_pct<=s.seuil_niveau then perform public.creer_alerte(case when new.niveau_pct<=5 then 'bad' else 'warn' end,'Niveau bas','Réservoir à '||new.niveau_pct||' %. Risque de marche à sec.'); end if;
 if not new.pompe_ok then perform public.creer_alerte('bad','Pompe','Défaut de pompe signalé par la borne.'); end if;
 if not new.alim_ok then perform public.creer_alerte('bad','Alimentation','Défaut d''alimentation signalé par la borne.'); end if;
 if new.litres>0 and new.debit_lh=0 then perform public.creer_alerte('bad','Absence de débit','Distribution demandée mais aucun débit mesuré.');
 elsif new.litres>0 and new.debit_lh<0.7*s.debit_cible_lh then perform public.creer_alerte('warn','Débit','Débit de '||new.debit_lh||' L/h, sous la cible de '||s.debit_cible_lh||' L/h.'); end if;
 return new; end$$;
create trigger on_reading_alertes after insert on public.readings for each row execute function public.auto_alertes();

-- Droits : fonctions internes non appelables depuis le site ; tâches en lecture seule pour les comptes connectés
revoke execute on function public.creer_alerte(text,text,text),public.verif_filtres(),public.auto_alertes() from public,anon,authenticated;
revoke execute on function public.ajouter_tache(text,date,text,int),public.terminer_tache(bigint) from public,anon;
grant execute on function public.ajouter_tache(text,date,text,int),public.terminer_tache(bigint) to authenticated;
revoke all on public.taches,public.stats_format_30j from anon,authenticated;
grant select on public.taches,public.stats_format_30j to authenticated;
alter table public.taches enable row level security;
create policy t_read on public.taches for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
