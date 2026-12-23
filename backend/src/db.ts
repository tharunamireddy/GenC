import {boundaries,scope,lockActor} from './boundaries';
import {archiveConfig,ARCHIVE_SCHEMA} from './archive';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import { Pool, PoolClient } from 'pg';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

export type Query = <T = any>(sql: string, params?: any[]) => Promise<T[]>;

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, roll TEXT UNIQUE NOT NULL,
 name TEXT NOT NULL, role TEXT NOT NULL, college_id TEXT NOT NULL,
 class_id TEXT, password_hash TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE,
 permissions JSONB NOT NULL DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS activated BOOLEAN NOT NULL DEFAULT TRUE;
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 csrf TEXT NOT NULL, role TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL
);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS auth_method TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS sessions_public_id ON sessions(id);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS browser_key TEXT;
CREATE INDEX IF NOT EXISTS sessions_account ON sessions(user_id);
CREATE TABLE IF NOT EXISTS request_nonces (nonce TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT now() NOT NULL);
CREATE INDEX IF NOT EXISTS request_nonce_age ON request_nonces(created_at);
ALTER TABLE request_nonces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON request_nonces FROM PUBLIC;
CREATE TABLE IF NOT EXISTS activity_events (
 seq BIGSERIAL PRIMARY KEY, request_id UUID UNIQUE NOT NULL, created_at TIMESTAMPTZ NOT NULL,
 actor_id TEXT, role TEXT, method TEXT NOT NULL, route TEXT NOT NULL, status INT NOT NULL,
 duration_ms INT NOT NULL, ip TEXT, ip_source TEXT NOT NULL, client_action TEXT
);
ALTER TABLE activity_events ADD COLUMN IF NOT EXISTS session_ref text;
ALTER TABLE activity_events ADD COLUMN IF NOT EXISTS login_target text;
CREATE INDEX IF NOT EXISTS activity_login_time ON activity_events(login_target,created_at) WHERE login_target IS NOT NULL;
ALTER TABLE activity_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON activity_events FROM PUBLIC;
CREATE INDEX IF NOT EXISTS activity_actor_seq ON activity_events(actor_id,seq);
CREATE INDEX IF NOT EXISTS activity_time ON activity_events(created_at);
CREATE TABLE IF NOT EXISTS login_events (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL, role TEXT NOT NULL,
 session_id TEXT NOT NULL, ip TEXT, peer TEXT, reported_ip TEXT,
 ip_source TEXT NOT NULL, agent TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_events_time ON login_events(created_at);
CREATE INDEX IF NOT EXISTS login_events_ip_time ON login_events(ip,created_at);
CREATE INDEX IF NOT EXISTS login_events_reported_ip_time ON login_events(reported_ip,created_at);
ALTER TABLE login_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS documents (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, college_id TEXT NOT NULL DEFAULT 'gnits',
 class_id TEXT, owner_id TEXT, data JSONB NOT NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_scope ON documents(kind,college_id,class_id);
CREATE INDEX IF NOT EXISTS documents_owner ON documents(kind,owner_id);
CREATE TABLE IF NOT EXISTS attempts (
 id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
 class_id TEXT NOT NULL, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), deadline TIMESTAMPTZ NOT NULL,
 submitted_at TIMESTAMPTZ, answers JSONB NOT NULL DEFAULT '{}', results JSONB NOT NULL DEFAULT '{}',
 score NUMERIC NOT NULL DEFAULT 0, version INT NOT NULL DEFAULT 1, revision INT NOT NULL DEFAULT 0,
 grading_status TEXT NOT NULL DEFAULT 'draft', UNIQUE(assessment_id,user_id,version)
);
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS entries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS entry_key TEXT;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS entry_open BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS paper JSONB;
CREATE INDEX IF NOT EXISTS attempts_user ON attempts(user_id,assessment_id);
CREATE TABLE IF NOT EXISTS password_tokens (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at TIMESTAMPTZ NOT NULL
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_visit_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE users ADD COLUMN IF NOT EXISTS inactive_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS guide_seen_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS archive_digest text;
CREATE INDEX IF NOT EXISTS students_visit ON users(last_visit_at) WHERE active AND role='student';
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_reset_at timestamptz;
ALTER TABLE password_tokens ADD COLUMN IF NOT EXISTS pending_email text;
ALTER TABLE password_tokens ADD COLUMN IF NOT EXISTS requested_at timestamptz DEFAULT now();
ALTER TABLE password_tokens ADD COLUMN IF NOT EXISTS challenge TEXT;
ALTER TABLE password_tokens ADD COLUMN IF NOT EXISTS otp_hash TEXT;
ALTER TABLE password_tokens ADD COLUMN IF NOT EXISTS failed_codes INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS password_challenge ON password_tokens(challenge);
CREATE TABLE IF NOT EXISTS mail_queue (
 id TEXT PRIMARY KEY, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
 sender TEXT, status TEXT NOT NULL DEFAULT 'queued', error TEXT, attempts INT NOT NULL DEFAULT 0,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), sent_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS audit (
 id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, action TEXT NOT NULL, target_id TEXT,
 data JSONB NOT NULL DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_action_time ON audit(action,created_at);
CREATE TABLE IF NOT EXISTS jobs (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, data JSONB NOT NULL, status TEXT NOT NULL DEFAULT 'queued',
 error TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Authentication belongs to NestJS. No browser/Data API role receives a policy.
-- The backend must connect as the owning database role (or a BYPASSRLS role).
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS staff_mfa_state (
 user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 last_tick bigint NOT NULL DEFAULT -1, tries integer NOT NULL DEFAULT 0,
 window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE staff_mfa_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON audit, login_events, staff_mfa_state FROM PUBLIC;
DO $protect$
DECLARE api_role text;
BEGIN
 FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
  EXECUTE format('REVOKE ALL ON request_nonces, sessions, users, password_tokens, mail_queue, documents, attempts, activity_events, login_events, audit, staff_mfa_state FROM %I',api_role);
  EXECUTE format('REVOKE ALL ON SEQUENCE activity_events_seq_seq FROM %I',api_role);
 END LOOP;
END $protect$;

CREATE TABLE IF NOT EXISTS security_devices (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 subscription jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 last_sent timestamptz, next_try timestamptz NOT NULL DEFAULT now(), failures integer NOT NULL DEFAULT 0,
 signins integer NOT NULL DEFAULT 0, findings integer NOT NULL DEFAULT 0, changes integer NOT NULL DEFAULT 0,
 lease text
);
ALTER TABLE security_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON security_devices FROM PUBLIC;
DO $protect$
DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
  EXECUTE format('REVOKE ALL ON security_devices FROM %I',r);
 END LOOP;
END $protect$;
CREATE OR REPLACE FUNCTION genc_notify_owner() RETURNS trigger LANGUAGE plpgsql AS $notify$
BEGIN
 UPDATE security_devices SET
 signins=signins+(NEW.action='auth.staff_login')::int,
 findings=findings+(NEW.action='security.anomaly')::int,
 changes=changes+(NEW.action NOT IN ('auth.staff_login','security.anomaly'))::int;
 RETURN NEW;
END $notify$;
CREATE OR REPLACE TRIGGER genc_queue_notification AFTER INSERT ON audit FOR EACH ROW
 WHEN (NEW.action IN ('auth.staff_login','security.anomaly','coordinator.permissions','trainer.create',
 'mail.sender','security.device_added','security.device_removed','student.initial_password','batch.trainers'))
 EXECUTE FUNCTION genc_notify_owner();
CREATE OR REPLACE FUNCTION genc_block_activity_edit() RETURNS trigger LANGUAGE plpgsql AS $guard$
BEGIN
 RAISE EXCEPTION 'Activity history cannot be edited or truncated';
END $guard$;
CREATE OR REPLACE TRIGGER activity_no_edit BEFORE UPDATE OR TRUNCATE ON activity_events
 FOR EACH STATEMENT EXECUTE FUNCTION genc_block_activity_edit();
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
${boundaries}`;

@Injectable()
export class Db implements OnModuleInit, OnModuleDestroy {
  private local?: PGlite;
  private pool?: Pool;
  private initialized?: Promise<void>;
  onModuleInit() { return this.ensure(); }
  private ensure() { return this.initialized ||= this.initialize(); }
  private async initialize() {
    if (process.env.DATABASE_URL) {
      this.pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8, connectionTimeoutMillis: 5000, query_timeout: 15000,
        ssl: process.env.PG_SSL === '1' ? { rejectUnauthorized: true } : undefined });
    } else {
      if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is required in production. Ephemeral local storage is not supported.');
      const path = process.env.DATA_DIR || resolve('.data/postgres');
      if (path !== 'memory://') await mkdir(path, { recursive: true });
      this.local = new PGlite(path);
      await this.local.waitReady;
    }
    const schema=SCHEMA+(archiveConfig()?ARCHIVE_SCHEMA:`
      DROP TRIGGER IF EXISTS genc_export_activity ON activity_events;
      DROP TRIGGER IF EXISTS genc_export_audit ON audit;`);
    if (this.pool && process.env.GENC_RUNTIME_ONLY==='1'){
      const result=await this.pool.query(`SELECT 1 FROM pg_roles WHERE rolname=current_user
        AND NOT rolsuper AND NOT rolbypassrls AND pg_has_role(current_user,'genc_runtime','member')
        AND NOT has_table_privilege(current_user,'audit','UPDATE')
        AND NOT has_table_privilege(current_user,'users','DELETE')`);
      if(!result.rowCount)throw new Error('Use a restricted GenC runtime login');
      await this.pool.query('SELECT u.last_visit_at,u.inactive_at,u.guide_seen_at,u.archive_digest,u.student_reset_at,t.pending_email,t.requested_at FROM users u,password_tokens t LIMIT 0');
      await this.pool.query('SELECT last_seen,started_at FROM sessions,request_limits,network_feeds,student_challenges LIMIT 0');
      return;
    }
    if (this.pool) await this.pool.query(schema); else await this.local!.exec(schema);
  }
  query: Query = async <T = any>(sql: string, params: any[] = []) => {
    await this.ensure();
    if (scope.getStore()?.session && !/^\s*SELECT\b/i.test(sql))
      return this.transaction(q=>q<T>(sql,params));
    if (this.pool) return (await this.pool.query(sql, params)).rows as T[];
    return (await this.local!.query<T>(sql, params)).rows;
  };
  async transaction<T>(work: (q: Query) => Promise<T>): Promise<T> {
    const id=scope.getStore()?.session;
    const fn=async(q:Query)=>{if(id)await lockActor(q,id);return work(q);};
    await this.ensure();
    if (this.pool) {
      const client: PoolClient = await this.pool.connect();
      try { await client.query('BEGIN'); const result = await fn(async (s, p) => (await client.query(s, p)).rows); await client.query('COMMIT'); return result; }
      catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
    }
    return this.local!.transaction(async tx => fn(async (s, p) => (await tx.query<any>(s, p)).rows));
  }
  async doc(id: string) { return (await this.query('SELECT * FROM documents WHERE id=$1', [id]))[0]; }
  async docs(kind: string) { return this.query('SELECT * FROM documents WHERE kind=$1 ORDER BY updated_at DESC', [kind]); }
  async put(id: string, kind: string, data: any, classId: string | null = null, ownerId: string | null = null, collegeId = 'gnits') {
    await this.query(`INSERT INTO documents(id,kind,data,class_id,owner_id,college_id) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(id) DO UPDATE SET data=excluded.data,class_id=excluded.class_id,owner_id=excluded.owner_id,college_id=excluded.college_id,updated_at=now()`,
      [id,kind,JSON.stringify(data),classId,ownerId,collegeId]);
  }
  beforeClose?:()=>Promise<void>;
  async onModuleDestroy() { await this.beforeClose?.(); if (this.pool) await this.pool.end(); if (this.local) await this.local.close(); }
}
