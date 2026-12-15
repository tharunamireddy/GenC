-- Run the whole file together. Only these two exact seed identities can be deleted.
DO $cleanup$
DECLARE
  t record;
  account public.users%ROWTYPE;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    ('trainer-2','Sneha Rao','trainer.mern@genc.example'),
    ('trainer-3','Divya Reddy','trainer.python@genc.example')
  ) AS roster(id,name,email)
  LOOP
    SELECT * INTO account FROM public.users WHERE id=t.id FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    IF account.role <> 'trainer' OR account.email <> t.email OR account.name <> t.name THEN
      RAISE EXCEPTION 'Unexpected identity for %. No changes applied.',t.id;
    END IF;
    DELETE FROM public.sessions WHERE user_id=t.id;
    DELETE FROM public.password_tokens WHERE user_id=t.id;
    DELETE FROM public.mail_queue WHERE recipient=t.email AND status='queued';
    UPDATE public.documents SET
      data=(CASE WHEN data->>'trainer'=t.id THEN data-'trainer' ELSE data END)
        || CASE WHEN data->'trainerIds' ? t.id THEN jsonb_build_object('trainerIds',(data->'trainerIds')-t.id) ELSE '{}'::jsonb END
        || jsonb_build_object('staffRevision',coalesce((data->>'staffRevision')::integer,0)+1),
      updated_at=now()
    WHERE kind='class' AND (data->>'trainer'=t.id OR data->'trainerIds' ? t.id);
    UPDATE public.documents SET owner_id=NULL WHERE owner_id=t.id;
    DELETE FROM public.users WHERE id=t.id;
    INSERT INTO public.audit(id,actor_id,action,target_id)
      VALUES(gen_random_uuid()::text,current_user,'trainer.demo_removed',t.id);
  END LOOP;
END $cleanup$;

SELECT count(*) AS remaining_demo_trainers FROM public.users WHERE id IN ('trainer-2','trainer-3');
