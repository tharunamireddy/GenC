import {eligible} from './inactivity';
import {AsyncLocalStorage} from 'node:async_hooks';
import {UnauthorizedException} from '@nestjs/common';
import type {Query} from './db';

export const scope=new AsyncLocalStorage<{session?:string;classes?:Map<string,string>}>();
export const studentHours=7*24;
export const liveSession=`s.expires_at>clock_timestamp()
 AND s.started_at + CASE WHEN s.role='student' THEN interval '${studentHours} hours' ELSE interval '8 hours' END > clock_timestamp()
 AND (s.role='student' OR s.last_seen + interval '15 minutes' > clock_timestamp())`;

// Serialize the authorization decision with account changes and revocation.
export async function lockActor(q:Query,id:string){
 const [actor]=await q(`SELECT u.id FROM users u JOIN sessions s ON u.id=s.user_id
 WHERE s.id=$1 AND u.active AND ${eligible('u')} AND u.role=s.role AND ${liveSession}
 AND (u.permissions->>'eventExpiresAt' IS NULL OR (u.permissions->>'eventExpiresAt')::timestamptz>clock_timestamp())
 FOR SHARE OF u,s`,[id]);
 if(!actor)throw new UnauthorizedException('Your session has expired. Please sign in again.');
 for(const [classId,version] of scope.getStore()?.classes||[]){
  const [current]=await q("SELECT id FROM documents WHERE id=$1 AND kind='class' AND xmin::text=$2 FOR SHARE",[classId,version]);
  if(!current)throw new UnauthorizedException('Your class changed. Refresh before continuing.');
 }
}

export const boundaries=`
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS started_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_seen timestamptz NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS student_challenges(
 id uuid PRIMARY KEY,user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose text NOT NULL CHECK(purpose IN ('login','email')),recipient text NOT NULL,
 binding text NOT NULL,mac text NOT NULL,attempts int NOT NULL DEFAULT 0,
 delivered boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL DEFAULT clock_timestamp()+interval '5 minutes',
 UNIQUE(user_id,purpose)
);
ALTER TABLE student_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON student_challenges FROM PUBLIC;
CREATE OR REPLACE FUNCTION genc_invalidate_access() RETURNS trigger LANGUAGE plpgsql AS $guard$
BEGIN
 DELETE FROM student_challenges WHERE user_id=OLD.id;
 DELETE FROM sessions WHERE user_id=OLD.id;
 DELETE FROM password_tokens WHERE user_id=OLD.id;
 RETURN NEW;
END $guard$;
CREATE OR REPLACE TRIGGER genc_access_changed AFTER UPDATE ON users FOR EACH ROW
 WHEN ((OLD.active,OLD.activated,OLD.role,OLD.permissions,OLD.class_id,OLD.college_id,OLD.email,OLD.roll,OLD.password_hash)
 IS DISTINCT FROM (NEW.active,NEW.activated,NEW.role,NEW.permissions,NEW.class_id,NEW.college_id,NEW.email,NEW.roll,NEW.password_hash))
 EXECUTE FUNCTION genc_invalidate_access();

CREATE OR REPLACE FUNCTION genc_session_ended() RETURNS trigger LANGUAGE plpgsql AS $ended$
BEGIN
 IF OLD.id IS NOT NULL THEN
  INSERT INTO audit(id,actor_id,action,target_id,data)
  VALUES ('ended:'||OLD.id,'system','auth.session_ended',OLD.user_id,
   jsonb_build_object('sessionId',OLD.id,'expired',OLD.expires_at<=now() OR
   OLD.started_at + CASE WHEN OLD.role='student' THEN interval '${studentHours} hours' ELSE interval '8 hours' END<=now() OR
   (OLD.role<>'student' AND OLD.last_seen+interval '15 minutes'<=now())))
  ON CONFLICT DO NOTHING;
 END IF;
 RETURN OLD;
END $ended$;
CREATE OR REPLACE TRIGGER genc_end_session AFTER DELETE ON sessions FOR EACH ROW EXECUTE FUNCTION genc_session_ended();
CREATE TABLE IF NOT EXISTS request_limits (
 bucket text PRIMARY KEY, minute bigint NOT NULL, hits int NOT NULL
);
CREATE INDEX IF NOT EXISTS request_limits_age ON request_limits(minute);
CREATE TABLE IF NOT EXISTS network_feeds (
 provider text PRIMARY KEY, source text NOT NULL, fetched timestamptz NOT NULL,
 expires timestamptz NOT NULL, ranges jsonb NOT NULL
);
ALTER TABLE request_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE network_feeds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON request_limits,network_feeds FROM PUBLIC;
CREATE OR REPLACE TRIGGER audit_no_edit BEFORE UPDATE OR TRUNCATE ON audit
 FOR EACH STATEMENT EXECUTE FUNCTION genc_block_activity_edit();
CREATE OR REPLACE TRIGGER login_no_edit BEFORE UPDATE OR TRUNCATE ON login_events
 FOR EACH STATEMENT EXECUTE FUNCTION genc_block_activity_edit();
`;
