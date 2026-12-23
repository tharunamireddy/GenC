-- Apply with the migration owner after the schema migration. Never grant this
-- group to browser roles. Provision a dedicated, non-owner login separately.
BEGIN;
SET LOCAL search_path=public,pg_catalog;
DO $setup$
DECLARE t text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='genc_runtime') THEN
  CREATE ROLE genc_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
 ELSIF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='genc_runtime' AND
   (rolcanlogin OR rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole)) THEN
  RAISE EXCEPTION 'Unexpected genc_runtime attributes';
 END IF;
 GRANT USAGE ON SCHEMA public TO genc_runtime;
 FOREACH t IN ARRAY ARRAY['student_challenges','users','sessions','password_tokens','documents','attempts','staff_mfa_state',
 'jobs','security_devices','mail_queue','request_nonces','request_limits','network_feeds','audit',
 'activity_events','login_events','genc_export_queue'] LOOP
  IF t='genc_export_queue' AND to_regclass('public.genc_export_queue') IS NULL THEN CONTINUE; END IF;
  EXECUTE format('REVOKE ALL ON public.%I FROM genc_runtime, PUBLIC',t);
  EXECUTE format('GRANT SELECT,INSERT ON public.%I TO genc_runtime',t);
  IF t NOT IN ('audit','activity_events','login_events','request_nonces','genc_export_queue') THEN
   EXECUTE format('GRANT UPDATE ON public.%I TO genc_runtime',t);
  END IF;
  IF t NOT IN ('users','staff_mfa_state','network_feeds') THEN
   EXECUTE format('GRANT DELETE ON public.%I TO genc_runtime',t);
  END IF;
  EXECUTE format('DROP POLICY IF EXISTS runtime_access ON public.%I',t);
  EXECUTE format('CREATE POLICY runtime_access ON public.%I TO genc_runtime USING (true) WITH CHECK (true)',t);
 END LOOP;
 GRANT USAGE ON SEQUENCE public.activity_events_seq_seq TO genc_runtime;
 IF to_regclass('public.genc_export_queue_seq_seq') IS NOT NULL THEN
  GRANT USAGE ON SEQUENCE public.genc_export_queue_seq_seq TO genc_runtime;
 END IF;
END $setup$;
-- Restrict cleanup to the same retention windows as the background worker.
DROP POLICY IF EXISTS audit_retention ON audit;
CREATE POLICY audit_retention ON audit AS RESTRICTIVE FOR DELETE TO genc_runtime
 USING (action IN ('security.api_denied','security.anomaly','auth.session_ended') AND created_at<now()-interval '30 days');
DROP POLICY IF EXISTS login_retention ON login_events;
CREATE POLICY login_retention ON login_events AS RESTRICTIVE FOR DELETE TO genc_runtime
 USING (created_at<now()-interval '30 days');
COMMIT;
