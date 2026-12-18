-- Aqua Connect — base Supabase sécurisée (à coller dans SQL Editor, une seule fois).
-- Principe : tout est interdit par défaut, puis on autorise précisément chaque rôle.

create table profiles(id uuid primary key references auth.users on delete cascade, nom text not null default 'Utilisateur',
  role text not null default 'lecteur' check(role in('admin','technicien','lecteur','borne')));
create table settings(id int primary key default 1 check(id=1), prix_litre int not null default 25 check(prix_litre between 0 and 1000),
  cible_jour int not null default 1300 check(cible_jour between 1 and 100000), capacite_l int not null default 200 check(capacite_l between 1 and 5000),
  seuil_niveau int not null default 15 check(seuil_niveau between 0 and 100));
insert into settings default values;
create table readings(id bigint generated always as identity primary key, ts timestamptz not null default now(),
  litres numeric not null default 0 check(litres between 0 and 50), niveau_pct int not null check(niveau_pct between 0 and 100),
  debit_lh numeric not null default 0 check(debit_lh between 0 and 2000), fuite boolean not null default false, pompe_ok boolean not null default true);
create index on readings(ts desc);
create table filtres(id int generated always as identity primary key, nom text not null, limite_litres int not null, cycle_jours int not null,
  litres_traites numeric not null default 0, installe_le date not null default current_date);
insert into filtres(nom,limite_litres,cycle_jours) values('Préfiltre sédiments',6000,60),('Charbon actif',8000,90),('Lampe UV',9000,365);
create table alertes(id bigint generated always as identity primary key, ts timestamptz not null default now(),
  niveau text not null check(niveau in('ok','warn','bad')), type text not null check(length(type)<=40), detail text not null check(length(detail)<=300),
  etat text not null default 'ouverte' check(etat in('ouverte','traitée')), traitee_par uuid references auth.users, traitee_le timestamptz);
create table maintenance_log(id bigint generated always as identity primary key, ts timestamptz not null default now(),
  filtre_id int references filtres on delete set null, action text not null, par uuid references auth.users);

create function public.mon_role() returns text language sql stable security definer set search_path=public as $$select role from public.profiles where id=auth.uid()$$;
-- Tout nouveau compte est « lecteur » sans droit d'écriture ; seul un admin peut promouvoir (dans Table Editor).
create function public.nouveau_profil() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,nom) values(new.id,coalesce(split_part(new.email,'@',1),'Utilisateur')); return new; end$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.nouveau_profil();
create function public.cumul_filtres() returns trigger language plpgsql security definer set search_path=public as $$
begin update public.filtres set litres_traites=litres_traites+new.litres; return new; end$$;
create trigger on_reading after insert on public.readings for each row execute function public.cumul_filtres();
create function public.remplacer_filtre(p_id int) returns void language plpgsql security definer set search_path=public as $$
begin if public.mon_role() not in('admin','technicien') then raise exception 'interdit'; end if;
 update public.filtres set litres_traites=0, installe_le=current_date where id=p_id;
 insert into public.maintenance_log(filtre_id,action,par) values(p_id,'Remplacé',auth.uid()); end$$;
create function public.acquitter_alerte(p_id bigint) returns void language plpgsql security definer set search_path=public as $$
begin if public.mon_role() not in('admin','technicien') then raise exception 'interdit'; end if;
 update public.alertes set etat='traitée', traitee_par=auth.uid(), traitee_le=now() where id=p_id; end$$;

create view public.stats_jour with(security_invoker=true) as select (ts at time zone 'Africa/Dakar')::date d, sum(litres) l, count(*) filter(where litres>0) n from public.readings group by 1;
create view public.stats_heure_auj with(security_invoker=true) as select extract(hour from ts at time zone 'Africa/Dakar')::int h, sum(litres) l from public.readings
  where (ts at time zone 'Africa/Dakar')::date=(now() at time zone 'Africa/Dakar')::date group by 1;

-- Verrouillage : aucun accès anonyme, droits minimaux pour les comptes connectés.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant select on profiles,settings,readings,filtres,alertes,maintenance_log,stats_jour,stats_heure_auj to authenticated;
grant update on settings to authenticated;  grant insert on readings,alertes to authenticated;
grant execute on function mon_role(), remplacer_filtre(int), acquitter_alerte(bigint) to authenticated;

alter table profiles enable row level security; alter table settings enable row level security; alter table readings enable row level security;
alter table filtres enable row level security; alter table alertes enable row level security; alter table maintenance_log enable row level security;
create policy p_self on profiles for select to authenticated using(id=auth.uid() or mon_role()='admin');
create policy s_read on settings for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
create policy s_upd on settings for update to authenticated using(mon_role()='admin') with check(mon_role()='admin');
create policy r_read on readings for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
create policy r_ins on readings for insert to authenticated with check(mon_role()='borne');
create policy f_read on filtres for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
create policy a_read on alertes for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
create policy a_ins on alertes for insert to authenticated with check(mon_role() in('borne','admin'));
create policy m_read on maintenance_log for select to authenticated using(mon_role() in('admin','technicien','lecteur'));
