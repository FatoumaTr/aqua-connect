-- Aqua Connect v7 — à lancer UNE fois dans SQL Editor, après 001_base.sql et 002_v6.sql.
-- Contenu : correctifs (alertes, tâches), indicateurs d'impact, analyses de l'eau, contrôle périodique,
-- heure de mesure envoyée par l'appareil, identifiant de borne, journal d'audit.

-- 1. Bornes (préparation multi-sites) : toutes les tables reçoivent borne_id = 1 par défaut
create table public.bornes(id int primary key, nom text not null);
insert into public.bornes values(1,'Borne principale');
alter table public.readings add column if not exists borne_id int not null default 1 references public.bornes(id);
alter table public.alertes add column if not exists borne_id int not null default 1 references public.bornes(id);
alter table public.filtres add column if not exists borne_id int not null default 1 references public.bornes(id);
alter table public.taches add column if not exists borne_id int not null default 1 references public.bornes(id);
alter table public.maintenance_log add column if not exists borne_id int not null default 1 references public.bornes(id);

-- 2. Réglages supplémentaires
alter table public.settings
 add column if not exists ouverture_h int not null default 7 check(ouverture_h between 0 and 23),
 add column if not exists fermeture_h int not null default 19 check(fermeture_h between 1 and 24),
 add column if not exists analyse_jours int not null default 90 check(analyse_jours between 7 and 365),
 add column if not exists bouteille_ref_l numeric not null default 1.5 check(bouteille_ref_l between 0.1 and 20),
 add column if not exists prix_bouteille_fcfa int check(prix_bouteille_fcfa between 0 and 100000),
 add column if not exists cout_mensuel_fcfa int check(cout_mensuel_fcfa between 0 and 100000000);
alter table public.settings add constraint horaires_ok check(ouverture_h<fermeture_h);

-- 3. Journal d'audit (réglages modifiés, analyses ajoutées)
create table public.journal_audit(id bigint generated always as identity primary key, ts timestamptz not null default now(),
 par uuid references public.profiles(id) on delete set null, action text not null, detail jsonb);
create function public.audit_settings() returns trigger language plpgsql security definer set search_path=public as $$
declare d jsonb;
begin select jsonb_object_agg(o.key,jsonb_build_object('avant',o.value,'apres',n.value)) into d
 from jsonb_each(to_jsonb(old)) o join jsonb_each(to_jsonb(new)) n on n.key=o.key where o.value is distinct from n.value;
 if d is not null then insert into public.journal_audit(par,action,detail) values(auth.uid(),'Réglages modifiés',d); end if; return new; end$$;
create trigger on_settings_audit after update on public.settings for each row execute function public.audit_settings();

-- 4. Analyses de l'eau (le résultat « conforme » est calculé par la base, jamais saisi)
create table public.analyses(id bigint generated always as identity primary key, borne_id int not null default 1 references public.bornes(id),
 date_prelevement date not null, point text not null check(point in('source','sortie')),
 parametre text not null check(length(parametre) between 2 and 25), valeur numeric not null,
 unite text not null default '' check(length(unite)<=12), seuil numeric, sens text not null default 'max' check(sens in('max','min')),
 conforme boolean generated always as (case when seuil is null then null when sens='max' then valeur<=seuil else valeur>=seuil end) stored,
 cree_par uuid references auth.users default auth.uid(), ts timestamptz not null default now());
create function public.ajouter_analyse(p_date date,p_point text,p_param text,p_valeur numeric,p_unite text,p_seuil numeric,p_sens text) returns void
language plpgsql security definer set search_path=public as $$
declare a public.analyses%rowtype;
begin if public.mon_role() not in('admin','technicien') then raise exception 'interdit'; end if;
 if p_date>current_date then raise exception 'date future'; end if;
 insert into public.analyses(date_prelevement,point,parametre,valeur,unite,seuil,sens) values(p_date,p_point,trim(p_param),p_valeur,coalesce(p_unite,''),p_seuil,p_sens) returning * into a;
 insert into public.journal_audit(par,action,detail) values(auth.uid(),'Analyse ajoutée',jsonb_build_object('parametre',a.parametre,'valeur',a.valeur,'date',a.date_prelevement));
 if a.conforme is false then
  perform public.creer_alerte('bad','Analyse · '||left(a.parametre,25),'Résultat non conforme : '||a.parametre||' = '||a.valeur||' '||a.unite||' (seuil '||a.seuil||').'); end if; end$$;

-- 5. Correctifs
create or replace function public.creer_alerte(p_niv text,p_type text,p_detail text) returns void language sql security definer set search_path=public as $$
 insert into public.alertes(niveau,type,detail) select p_niv,p_type,p_detail
 where not exists(select 1 from public.alertes where type=p_type and (etat='ouverte' or (traitee_par is not null and traitee_le>now()-interval '60 minutes'))) $$;
create or replace function public.terminer_tache(p_id bigint) returns void language plpgsql security definer set search_path=public as $$
declare t public.taches%rowtype;
begin if public.mon_role() not in('admin','technicien') then raise exception 'interdit'; end if;
 update public.taches set statut='fait',fait_le=now(),fait_par=auth.uid() where id=p_id and statut='à faire' returning * into t;
 if found and t.recurrence_jours is not null then
  insert into public.taches(titre,echeance,responsable,recurrence_jours) values(t.titre,current_date+t.recurrence_jours,t.responsable,t.recurrence_jours); end if; end$$;

-- 6. Indicateurs d'impact
create view public.stats_dispo_30j with(security_invoker=true) as
 with s as (select g from public.settings st, generate_series(date_trunc('hour',now())-interval '30 days',now()-interval '10 minutes',interval '10 minutes') g
  where st.id=1 and extract(isodow from g at time zone 'Africa/Dakar')<6
   and extract(hour from g at time zone 'Africa/Dakar')>=st.ouverture_h and extract(hour from g at time zone 'Africa/Dakar')<st.fermeture_h)
 select count(*) total, count(*) filter(where exists(select 1 from public.readings r where r.ts>=s.g and r.ts<s.g+interval '10 minutes'
  and not r.fuite and r.pompe_ok and r.alim_ok)) ok from s;
create view public.stats_reparation with(security_invoker=true) as
 select count(*) n, round((avg(extract(epoch from (traitee_le-ts))/3600))::numeric,1) heures
 from public.alertes where niveau='bad' and etat='traitée' and traitee_le is not null and ts>now()-interval '90 days';

-- 7. Contrôle périodique : borne hors ligne (ouverture) et analyse en retard
create function public.controle_periodique() returns void language plpgsql security definer set search_path=public as $$
declare s public.settings%rowtype; h int; derniere timestamptz; la date;
begin select * into s from public.settings where id=1;
 h:=extract(hour from now() at time zone 'Africa/Dakar'); select max(ts) into derniere from public.readings;
 if derniere is not null and derniere>=now()-interval '10 minutes' then
  update public.alertes set etat='traitée',traitee_le=now() where type='Borne hors ligne' and etat='ouverte';
 elsif extract(isodow from now() at time zone 'Africa/Dakar')<6 and h>=s.ouverture_h and h<s.fermeture_h then
  perform public.creer_alerte('warn','Borne hors ligne','Aucune mesure reçue depuis plus de 10 minutes.'); end if;
 select max(date_prelevement) into la from public.analyses;
 if la is null or la<current_date-s.analyse_jours then
  perform public.creer_alerte('warn','Analyse en retard',case when la is null then 'Aucune analyse de l''eau enregistrée.' else 'Dernière analyse du '||to_char(la,'DD/MM/YYYY')||'.' end); end if; end$$;

-- 8. Heure de mesure envoyée par la borne : acceptée entre 7 jours avant et 5 minutes après l'heure du serveur
drop policy if exists r_ins on public.readings;
create policy r_ins on public.readings for insert to authenticated
 with check(mon_role()='borne' and ts between now()-interval '7 days' and now()+interval '5 minutes');

-- 9. Droits et règles RLS
revoke execute on function public.audit_settings(),public.controle_periodique() from public,anon,authenticated;
revoke execute on function public.ajouter_analyse(date,text,text,numeric,text,numeric,text) from public,anon;
grant execute on function public.ajouter_analyse(date,text,text,numeric,text,numeric,text) to authenticated;
revoke all on public.bornes,public.journal_audit,public.analyses,public.stats_dispo_30j,public.stats_reparation from anon,authenticated;
grant select on public.bornes,public.journal_audit,public.analyses,public.stats_dispo_30j,public.stats_reparation to authenticated;
alter table public.bornes enable row level security; alter table public.journal_audit enable row level security; alter table public.analyses enable row level security;
create policy b_read on public.bornes for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
create policy au_read on public.journal_audit for select to authenticated using(mon_role()='admin');
create policy an_read on public.analyses for select to authenticated using(mon_role() in('admin','technicien','lecteur'));

-- 10. Planification toutes les 5 minutes (pg_cron). Si ces 2 lignes échouent :
--     Database > Extensions > activer « pg_cron », puis relancer uniquement ces 2 lignes.
create extension if not exists pg_cron;
select cron.schedule('aqua-controle','*/5 * * * *','select public.controle_periodique()');
