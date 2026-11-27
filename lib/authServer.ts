import crypto from 'node:crypto';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export const SUPER_ADMIN_EMAIL = 'burhanuddinrony@gmail.com';
export const DEFAULT_MANAGER_EMAIL = 'atiqurrahman1913@gmail.com';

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

export const accountsStore: Map<string, AccountRecord> = new Map([
  [
    SUPER_ADMIN_EMAIL,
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
  ],
  [
    DEFAULT_MANAGER_EMAIL,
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
  ],
]);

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
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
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
    return { ok: false, status: 400, error: 'ইমেইল ঠিকানা দিন।' };
  }
  if (typeof passcode !== 'string' || !passcode.trim()) {
    return { ok: false, status: 400, error: 'পাসওয়ার্ড দিন।' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const input = passcode.trim();
  const record = accountsStore.get(cleanEmail);

  if (!record || !record.active) {
    return { ok: false, status: 401, error: 'ভুল ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' };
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
    return { ok: false, status: 401, error: 'ভুল ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' };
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
