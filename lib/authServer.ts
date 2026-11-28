import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SESSION_SECRET_FILE = path.resolve(process.cwd(), '.megal-session-secret');

function resolveSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const saved = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();

export const SUPER_ADMIN_EMAIL = 'burhanuddinrony@gmail.com';
export const DEFAULT_MANAGER_EMAIL = 'atiqurrahman1913@gmail.com';
export const DEFAULT_BOSS_USERNAME = 'boss';

export interface StoredHash {
  salt: string;
  hash: string;
}

export interface UserPermissions {
  canDelete: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canRestoreDeleted: boolean;
  canManageUsers: boolean;
}

export interface AccountRecord {
  email: string;
  name: string;
  role: 'super_admin' | 'manager' | 'staff';
  passHash: StoredHash | null;
  active: boolean;
  permissions: UserPermissions;
}

export interface SessionPayload {
  email: string;
  role: 'super_admin' | 'manager' | 'staff';
  name: string;
  permissions: UserPermissions;
  exp: number;
}

export function defaultPermissionsForRole(
  role: 'super_admin' | 'manager' | 'staff'
): UserPermissions {
  if (role === 'super_admin') {
    return {
      canDelete: true,
      canViewReports: true,
      canManageSettings: true,
      canRestoreDeleted: true,
      canManageUsers: true,
    };
  }
  if (role === 'manager') {
    return {
      canDelete: true,
      canViewReports: true,
      canManageSettings: false,
      canRestoreDeleted: false,
      canManageUsers: false,
    };
  }
  return {
    canDelete: false,
    canViewReports: false,
    canManageSettings: false,
    canRestoreDeleted: false,
    canManageUsers: false,
  };
}

const ERP_ACCOUNTS_FILE = path.resolve(process.cwd(), '.megal-erp-accounts.json');

const SEED_ACCOUNTS: AccountRecord[] = [
  {
    email: SUPER_ADMIN_EMAIL,
    name: 'Burhan Uddin Rony (Owner)',
    role: 'super_admin',
    passHash: {
      salt: 'mgl_owner_2026_salt_9f3a',
      hash: 'c3439bf38276f05e3f3b9bd8f9f52856257c510c25da053753cc434c59e310640c09827e7c17433d9acc9310bd4cc99ba48b5f683aaf169264b438e96f458a30',
    },
    active: true,
    permissions: defaultPermissionsForRole('super_admin'),
  },
  {
    email: DEFAULT_MANAGER_EMAIL,
    name: 'Atiqur Rahman (Manager)',
    role: 'manager',
    passHash: {
      salt: 'mgl_mgr_2026_salt_4c8b',
      hash: 'ab2eb1be4644ae2b879a31c3e34f5c7d214350831e33ee310d555f50ba9f66680d4db9ec7107992f137a37fcd6e02afecbae38c6f59b3ef50f69d22c0717d726',
    },
    active: true,
    permissions: defaultPermissionsForRole('manager'),
  },
  {
    email: DEFAULT_BOSS_USERNAME,
    name: 'Boss (বস)',
    role: 'manager',
    passHash: {
      salt: 'mgl_boss_2026_salt_7e2d',
      hash: 'bbb85d540aefa01a46f7b16a08603a7403c3918c74c9daa3c8ed221cd8ec82ffedf312c766bf21dc11e19e75710f8bd035077ff707945f244ade36c080ec1cda',
    },
    active: true,
    permissions: defaultPermissionsForRole('manager'),
  },
];

function loadAccountsStore(): Map<string, AccountRecord> {
  const map = new Map<string, AccountRecord>();
  for (const seed of SEED_ACCOUNTS) {
    map.set(seed.email, seed);
  }
  try {
    if (fs.existsSync(ERP_ACCOUNTS_FILE)) {
      const raw = fs.readFileSync(ERP_ACCOUNTS_FILE, 'utf8');
      const arr = JSON.parse(raw) as AccountRecord[];
      if (Array.isArray(arr) && arr.length > 0) {
        map.clear();
        for (const rec of arr) {
          if (
            rec &&
            typeof rec.email === 'string' &&
            rec.email.trim().length >= 2 &&
            !/\s/.test(rec.email.trim())
          ) {
            const clean = rec.email.trim().toLowerCase();
            map.set(clean, {
              ...rec,
              email: clean,
              active: clean === SUPER_ADMIN_EMAIL ? true : Boolean(rec.active),
              role: clean === SUPER_ADMIN_EMAIL ? 'super_admin' : rec.role,
              permissions:
                clean === SUPER_ADMIN_EMAIL
                  ? defaultPermissionsForRole('super_admin')
                  : rec.permissions ?? defaultPermissionsForRole(rec.role),
            });
          }
        }
        // Always ensure super_admin exists
        if (!map.has(SUPER_ADMIN_EMAIL)) {
          map.set(SUPER_ADMIN_EMAIL, SEED_ACCOUNTS[0]);
        }
      }
    }
  } catch (err) {
    console.error('Failed to load ERP accounts store:', err);
  }
  return map;
}

export function saveAccountsStore(): void {
  try {
    fs.writeFileSync(
      ERP_ACCOUNTS_FILE,
      JSON.stringify(Array.from(accountsStore.values()), null, 2),
      { encoding: 'utf8', mode: 0o600 }
    );
  } catch (err) {
    console.error('Failed to save ERP accounts store:', err);
  }
}

export const accountsStore: Map<string, AccountRecord> = loadAccountsStore();

export function hashPasscode(passcode: string): StoredHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasscodeHash(passcode: string, stored: StoredHash): boolean {
  const derived = crypto.scryptSync(passcode, stored.salt, 64);
  const target = Buffer.from(stored.hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function verifyEnvPasscode(input: string, envValue: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envValue, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload & { tokenKind?: string };
    if (parsed.tokenKind === 'worker') return null;
    if (Date.now() > parsed.exp) return null;
    if (parsed.role !== 'super_admin' && parsed.role !== 'manager' && parsed.role !== 'staff') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerUser(authHeader: string | string[] | undefined): SessionPayload | null {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return verifyToken(token);
}

export function authenticateCredentials(
  email: unknown,
  passcode: unknown
):
  | {
      ok: true;
      token: string;
      user: {
        email: string;
        role: 'super_admin' | 'manager' | 'staff';
        name: string;
        permissions: UserPermissions;
      };
    }
  | { ok: false; status: number; error: string } {
  if (typeof email !== 'string' || !email.trim()) {
    return { ok: false, status: 400, error: 'ইমেইল বা ইউজার নাম দিন।' };
  }
  if (typeof passcode !== 'string' || !passcode.trim()) {
    return { ok: false, status: 400, error: 'পাসওয়ার্ড দিন।' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const input = passcode.trim();
  const record = accountsStore.get(cleanEmail);

  if (!record || !record.active) {
    return { ok: false, status: 401, error: 'ভুল ইউজার নাম/ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' };
  }

  let valid = false;
  if (record.passHash) {
    valid = verifyPasscodeHash(input, record.passHash);
  } else if (cleanEmail === SUPER_ADMIN_EMAIL && process.env.OWNER_PASSCODE?.trim()) {
    valid = verifyEnvPasscode(input, process.env.OWNER_PASSCODE.trim());
  } else if (cleanEmail === DEFAULT_MANAGER_EMAIL && process.env.MANAGER_PASSCODE?.trim()) {
    valid = verifyEnvPasscode(input, process.env.MANAGER_PASSCODE.trim());
  }

  if (!valid) {
    return { ok: false, status: 401, error: 'ভুল ইউজার নাম/ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' };
  }

  const user: SessionPayload = {
    email: record.email,
    role: record.role,
    name: record.name,
    permissions: record.permissions ?? defaultPermissionsForRole(record.role),
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };

  return {
    ok: true,
    token: signToken(user),
    user: {
      email: user.email,
      role: user.role,
      name: user.name,
      permissions: user.permissions,
    },
  };
}

// ---------- Staff & Van Driver Portal Auth ----------

export type WorkerKind = 'staff' | 'van_driver';

export interface WorkerAccountRecord {
  userId: string;
  workerType: WorkerKind;
  workerId: string;
  displayName: string;
  passHash: StoredHash;
  active: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface WorkerSessionPayload {
  tokenKind: 'worker';
  userId: string;
  workerType: WorkerKind;
  workerId: string;
  displayName: string;
  exp: number;
}

const WORKER_STORE_FILE = path.resolve(process.cwd(), '.megal-worker-auth.json');

function loadWorkerStore(): Map<string, WorkerAccountRecord> {
  const map = new Map<string, WorkerAccountRecord>();
  try {
    if (fs.existsSync(WORKER_STORE_FILE)) {
      const raw = fs.readFileSync(WORKER_STORE_FILE, 'utf8');
      const arr = JSON.parse(raw) as WorkerAccountRecord[];
      if (Array.isArray(arr)) {
        for (const rec of arr) {
          if (rec && typeof rec.userId === 'string' && rec.workerId && rec.passHash) {
            map.set(rec.userId.toLowerCase(), {
              ...rec,
              userId: rec.userId.toLowerCase(),
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to load worker auth store:', err);
  }
  return map;
}

function saveWorkerStore(store: Map<string, WorkerAccountRecord>): void {
  try {
    fs.writeFileSync(
      WORKER_STORE_FILE,
      JSON.stringify(Array.from(store.values()), null, 2),
      'utf8'
    );
  } catch (err) {
    console.error('Failed to save worker auth store:', err);
  }
}

export const workerAccountsStore: Map<string, WorkerAccountRecord> = loadWorkerStore();

export function normalizeWorkerUserId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidWorkerUserId(userId: string): boolean {
  return /^[a-z0-9._-]{2,40}$/.test(userId);
}

export function signWorkerToken(payload: WorkerSessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyWorkerToken(token: string): WorkerSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as WorkerSessionPayload;
    if (parsed.tokenKind !== 'worker') return null;
    if (Date.now() > parsed.exp) return null;
    if (parsed.workerType !== 'staff' && parsed.workerType !== 'van_driver') return null;
    if (!parsed.workerId || !parsed.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerWorker(
  authHeader: string | string[] | undefined
): WorkerSessionPayload | null {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return verifyWorkerToken(token);
}

export function authenticateWorkerCredentials(
  userId: unknown,
  passcode: unknown
):
  | {
      ok: true;
      token: string;
      worker: {
        userId: string;
        workerType: WorkerKind;
        workerId: string;
        name: string;
        displayName: string;
      };
    }
  | { ok: false; status: number; error: string } {
  if (typeof userId !== 'string' || !userId.trim()) {
    return { ok: false, status: 400, error: 'ইউজার আইডি দিন।' };
  }
  if (typeof passcode !== 'string' || !passcode.trim()) {
    return { ok: false, status: 400, error: 'পাসওয়ার্ড দিন।' };
  }

  const cleanId = normalizeWorkerUserId(userId);
  const input = passcode.trim();
  const record = workerAccountsStore.get(cleanId);

  if (!record || !record.active) {
    return { ok: false, status: 401, error: 'ভুল ইউজার আইডি অথবা পাসওয়ার্ড।' };
  }

  if (!verifyPasscodeHash(input, record.passHash)) {
    return { ok: false, status: 401, error: 'ভুল ইউজার আইডি অথবা পাসওয়ার্ড।' };
  }

  const payload: WorkerSessionPayload = {
    tokenKind: 'worker',
    userId: record.userId,
    workerType: record.workerType,
    workerId: record.workerId,
    displayName: record.displayName,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };

  return {
    ok: true,
    token: signWorkerToken(payload),
    worker: {
      userId: payload.userId,
      workerType: payload.workerType,
      workerId: payload.workerId,
      name: payload.displayName,
      displayName: payload.displayName,
    },
  };
}

export function listWorkerAccounts() {
  return Array.from(workerAccountsStore.values()).map((a) => ({
    userId: a.userId,
    workerType: a.workerType,
    workerId: a.workerId,
    name: a.displayName,
    displayName: a.displayName,
    active: a.active,
    updatedAt: a.updatedAt,
    updatedBy: a.updatedBy,
    hasPassword: Boolean(a.passHash),
  }));
}

export function upsertWorkerAccount(params: {
  workerType: WorkerKind;
  workerId: string;
  displayName: string;
  userId: string;
  password?: string;
  active?: boolean;
  updatedBy: string;
}):
  | {
      ok: true;
      account: ReturnType<typeof listWorkerAccounts>[number];
      accounts: ReturnType<typeof listWorkerAccounts>;
    }
  | { ok: false; status: number; error: string } {
  const cleanUserId = normalizeWorkerUserId(params.userId);
  if (!isValidWorkerUserId(cleanUserId)) {
    return {
      ok: false,
      status: 400,
      error: 'ইউজার আইডি শুধু ইংরেজি অক্ষর, সংখ্যা, ডট (.), আন্ডারস্কোর (_) বা হাইফেন (-) দিয়ে ২ থেকে ৪০ অক্ষরের হতে হবে।',
    };
  }

  const conflict = workerAccountsStore.get(cleanUserId);
  if (conflict && (conflict.workerId !== params.workerId || conflict.workerType !== params.workerType)) {
    return {
      ok: false,
      status: 409,
      error: `"${cleanUserId}" ইউজার আইডি অন্য একজন স্টাফ/ড্রাইভারের জন্য ব্যবহৃত হচ্ছে।`,
    };
  }

  // Find existing record for this worker (in case userId is being renamed)
  let existingKey: string | null = null;
  let existingRecord: WorkerAccountRecord | null = null;
  for (const [key, rec] of workerAccountsStore.entries()) {
    if (rec.workerId === params.workerId && rec.workerType === params.workerType) {
      existingKey = key;
      existingRecord = rec;
      break;
    }
  }

  const cleanPass = typeof params.password === 'string' ? params.password.trim() : '';
  let nextHash = existingRecord?.passHash ?? null;
  if (cleanPass) {
    if (cleanPass.length < 4) {
      return { ok: false, status: 400, error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' };
    }
    nextHash = hashPasscode(cleanPass);
  }

  if (!nextHash) {
    return { ok: false, status: 400, error: 'নতুন একাউন্টের জন্য কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।' };
  }

  if (existingKey && existingKey !== cleanUserId) {
    workerAccountsStore.delete(existingKey);
  }

  const saved: WorkerAccountRecord = {
    userId: cleanUserId,
    workerType: params.workerType,
    workerId: params.workerId,
    displayName: params.displayName.trim() || existingRecord?.displayName || cleanUserId,
    passHash: nextHash,
    active: typeof params.active === 'boolean' ? params.active : (existingRecord?.active ?? true),
    updatedAt: new Date().toISOString(),
    updatedBy: params.updatedBy,
  };
  workerAccountsStore.set(cleanUserId, saved);

  saveWorkerStore(workerAccountsStore);
  const account = {
    userId: saved.userId,
    workerType: saved.workerType,
    workerId: saved.workerId,
    name: saved.displayName,
    displayName: saved.displayName,
    active: saved.active,
    updatedAt: saved.updatedAt,
    updatedBy: saved.updatedBy,
    hasPassword: true,
  };
  return { ok: true, account, accounts: listWorkerAccounts() };
}
