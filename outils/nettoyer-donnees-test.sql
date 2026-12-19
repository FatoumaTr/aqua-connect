-- Efface les données de test créées par donnees-test-v7.sql (borne_id = 99). Ne touche pas aux vraies données.
delete from public.readings where borne_id=99;
delete from public.alertes where borne_id=99;
delete from public.analyses where borne_id=99;
delete from public.maintenance_log where borne_id=99;
delete from public.bornes where id=99;
