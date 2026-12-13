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
CREATE TABLE IF NOT EXISTS login_events (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL, role TEXT NOT NULL,
 session_id TEXT NOT NULL, ip TEXT, peer TEXT, reported_ip TEXT,
 ip_source TEXT NOT NULL, agent TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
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
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
`;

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
    if (this.pool) await this.pool.query(SCHEMA); else await this.local!.exec(SCHEMA);
  }
  query: Query = async <T = any>(sql: string, params: any[] = []) => {
    await this.ensure();
    if (this.pool) return (await this.pool.query(sql, params)).rows as T[];
    return (await this.local!.query<T>(sql, params)).rows;
  };
  async transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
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
  async onModuleDestroy() { if (this.pool) await this.pool.end(); if (this.local) await this.local.close(); }
}
