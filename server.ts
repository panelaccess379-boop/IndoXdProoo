import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Cookie & session configuration
const SESSION_COOKIE_NAME = 'indoxdpro_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const SESSION_SECRET: string = (() => {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  return crypto.randomBytes(32).toString('hex');
})();

const DATA_DIR = path.resolve(__dirname, '.data');
const AUTH_STORE_FILE = path.join(DATA_DIR, 'admin-auth.json');
const REVOKED_STORE_FILE = path.join(DATA_DIR, 'revoked-sessions.json');

interface ClaimedAdminRecord {
  adminId: string;
  passwordHash: string;
  claimedAt: string;
}

interface SessionPayload {
  sid: string;
  adminId: string;
  username: string;
  role: 'Super Admin';
  exp: number;
}

interface RateLimitEntry {
  failures: number;
  resetAt: number;
  blockedUntil: number;
}

const loginRateLimits = new Map<string, RateLimitEntry>();
const revokedSessions = new Map<string, number>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function loadRevokedSessions(): void {
  try {
    if (!fs.existsSync(REVOKED_STORE_FILE)) return;
    const raw = fs.readFileSync(REVOKED_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, number>;
    const now = Date.now();
    for (const [sid, exp] of Object.entries(parsed)) {
      if (typeof exp === 'number' && exp > now) {
        revokedSessions.set(sid, exp);
      }
    }
  } catch {
    // Ignore unreadable store
  }
}

function persistRevokedSessions(): void {
  try {
    ensureDataDir();
    const now = Date.now();
    const obj: Record<string, number> = {};
    for (const [sid, exp] of revokedSessions.entries()) {
      if (exp > now) obj[sid] = exp;
    }
    fs.writeFileSync(REVOKED_STORE_FILE, JSON.stringify(obj), {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // Ignore persistence failure
  }
}

loadRevokedSessions();

function hashPasswordScrypt(password: string, existingSaltHex?: string): string {
  const saltHex = existingSaltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, saltHex, 64).toString('hex');
  return `scrypt$${saltHex}$${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex) return false;
  const derivedHex = crypto.scryptSync(password, saltHex, 64).toString('hex');
  const a = Buffer.from(derivedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Per-boot hashed representation if ADMIN_PASSWORD is provided via process.env
let cachedEnvPlaintext: string | null = null;
let cachedEnvHash: string | null = null;

function readClaimedRecord(): ClaimedAdminRecord | null {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) return null;
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ClaimedAdminRecord>;
    if (
      typeof parsed.adminId === 'string' &&
      typeof parsed.passwordHash === 'string' &&
      parsed.passwordHash.startsWith('scrypt$')
    ) {
      return {
        adminId: parsed.adminId,
        passwordHash: parsed.passwordHash,
        claimedAt:
          typeof parsed.claimedAt === 'string'
            ? parsed.claimedAt
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeClaimedRecord(record: ClaimedAdminRecord): void {
  ensureDataDir();
  fs.writeFileSync(AUTH_STORE_FILE, JSON.stringify(record), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function getConfiguredCredential(): {
  adminId: string;
  passwordHash: string;
  source: 'env' | 'claimed';
} | null {
  const envAdminId = (process.env.ADMIN_ID || 'sagar551').trim();
  const envHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const envPlain = process.env.ADMIN_PASSWORD;

  if (envHash && envHash.startsWith('scrypt$')) {
    return { adminId: envAdminId, passwordHash: envHash, source: 'env' };
  }

  if (typeof envPlain === 'string' && envPlain.length > 0) {
    if (cachedEnvPlaintext !== envPlain || !cachedEnvHash) {
      cachedEnvPlaintext = envPlain;
      cachedEnvHash = hashPasswordScrypt(envPlain);
    }
    return { adminId: envAdminId, passwordHash: cachedEnvHash, source: 'env' };
  }

  const claimed = readClaimedRecord();
  if (claimed) {
    return {
      adminId: claimed.adminId,
      passwordHash: claimed.passwordHash,
      source: 'claimed',
    };
  }

  return null;
}

function timingSafeTextEqual(aStr: string, bStr: string): boolean {
  const aHash = crypto.createHash('sha256').update(aStr).digest();
  const bHash = crypto.createHash('sha256').update(bStr).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function signSessionToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (
      !decoded ||
      typeof decoded.sid !== 'string' ||
      typeof decoded.adminId !== 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }
    if (decoded.exp <= Date.now()) return null;
    if (revokedSessions.has(decoded.sid)) return null;

    const configured = getConfiguredCredential();
    if (!configured) return null;
    if (
      !timingSafeTextEqual(
        decoded.adminId.toLowerCase(),
        configured.adminId.toLowerCase()
      )
    ) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(headerValue: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headerValue) return result;
  for (const part of headerValue.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractSessionFromRequest(req: Request): SessionPayload | null {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    const parsedBearer = verifySessionToken(bearer);
    if (parsedBearer) return parsedBearer;
  }
  const cookies = parseCookies(req.get('cookie'));
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(
      token
    )}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSec}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
  );
}

function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  const origin = req.get('origin');
  const forwardedHost = req.get('x-forwarded-host');
  const host = forwardedHost || req.get('host');
  const xRequestedWith = req.get('x-requested-with');

  let originMatchesHost = false;
  if (origin && host) {
    try {
      const parsed = new URL(origin);
      originMatchesHost = parsed.host === host;
    } catch {
      originMatchesHost = false;
    }
  }

  if (originMatchesHost || xRequestedWith === 'XMLHttpRequest') {
    next();
    return;
  }

  res.status(403).json({
    ok: false,
    error: 'Forbidden: cross-origin state-changing request rejected.',
  });
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const session = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({
      authenticated: false,
      error: 'Unauthorized: valid admin session required.',
    });
    return;
  }
  (req as Request & { adminSession?: SessionPayload }).adminSession = session;
  next();
}

function getClientKey(req: Request): string {
  const forwarded = req.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.ip || 'unknown';
}

function formatAdminProfile(adminId: string) {
  return {
    id: 'adm-primary-551',
    adminId: adminId.toUpperCase(),
    username: adminId,
    role: 'Super Admin' as const,
    active: true,
    createdAt: '2026-12-23',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // ------------------------------------------------------------------
  // Public Auth Status & First-Run Claim (locked once claimed/configured)
  // ------------------------------------------------------------------
  app.get('/api/admin/auth-status', (_req, res) => {
    const configured = getConfiguredCredential();
    res.json({
      setupRequired: configured === null,
      defaultAdminId: (process.env.ADMIN_ID || 'sagar551').trim(),
    });
  });

  app.post('/api/admin/claim', verifyCsrf, (req, res) => {
    if (getConfiguredCredential() !== null) {
      res.status(409).json({
        ok: false,
        error: 'Admin credentials are already configured.',
      });
      return;
    }

    const body = req.body as { adminId?: unknown; password?: unknown };
    const adminId =
      typeof body?.adminId === 'string' ? body.adminId.trim() : '';
    const password =
      typeof body?.password === 'string' ? body.password : '';

    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(adminId)) {
      res.status(400).json({
        ok: false,
        error: 'Admin ID must be 3–32 letters, numbers, underscores, or hyphens.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }

    const expectedEnvId = process.env.ADMIN_ID?.trim();
    if (
      expectedEnvId &&
      adminId.toLowerCase() !== expectedEnvId.toLowerCase()
    ) {
      res.status(400).json({
        ok: false,
        error: `Admin ID must match configured ADMIN_ID (${expectedEnvId}).`,
      });
      return;
    }

    const passwordHash = hashPasswordScrypt(password);
    writeClaimedRecord({
      adminId,
      passwordHash,
      claimedAt: new Date().toISOString(),
    });

    const sid = crypto.randomBytes(24).toString('hex');
    const token = signSessionToken({
      sid,
      adminId,
      username: adminId,
      role: 'Super Admin',
      exp: Date.now() + SESSION_TTL_MS,
    });
    setSessionCookie(res, token);

    res.status(201).json({
      authenticated: true,
      admin: formatAdminProfile(adminId),
    });
  });

  // ------------------------------------------------------------------
  // Admin Login, Session Validation & Logout
  // ------------------------------------------------------------------
  app.post('/api/admin/login', verifyCsrf, (req, res) => {
    const clientKey = getClientKey(req);
    const now = Date.now();
    const rate = loginRateLimits.get(clientKey);
    if (rate && rate.blockedUntil > now) {
      res.status(429).json({
        authenticated: false,
        error: 'Too many failed login attempts. Please wait a few minutes.',
      });
      return;
    }

    const configured = getConfiguredCredential();
    if (!configured) {
      res.status(409).json({
        authenticated: false,
        setupRequired: true,
        error: 'Complete initial admin setup before signing in.',
      });
      return;
    }

    const body = req.body as { adminId?: unknown; password?: unknown };
    const adminId =
      typeof body?.adminId === 'string' ? body.adminId.trim() : '';
    const password =
      typeof body?.password === 'string' ? body.password : '';

    if (!adminId || !password) {
      res.status(400).json({
        authenticated: false,
        error: 'Please enter both Admin ID and Password.',
      });
      return;
    }

    const idMatches = timingSafeTextEqual(
      adminId.toLowerCase(),
      configured.adminId.toLowerCase()
    );
    const passwordMatches = verifyPasswordScrypt(
      password,
      configured.passwordHash
    );

    if (!idMatches || !passwordMatches) {
      const current =
        rate && rate.resetAt > now
          ? rate
          : { failures: 0, resetAt: now + 10 * 60 * 1000, blockedUntil: 0 };
      current.failures += 1;
      if (current.failures >= 10) {
        current.blockedUntil = now + 5 * 60 * 1000;
      }
      loginRateLimits.set(clientKey, current);

      res.status(401).json({
        authenticated: false,
        error: 'Invalid Admin ID or Password.',
      });
      return;
    }

    loginRateLimits.delete(clientKey);

    const sid = crypto.randomBytes(24).toString('hex');
    const token = signSessionToken({
      sid,
      adminId: configured.adminId,
      username: configured.adminId,
      role: 'Super Admin',
      exp: Date.now() + SESSION_TTL_MS,
    });
    setSessionCookie(res, token);

    res.json({
      authenticated: true,
      admin: formatAdminProfile(configured.adminId),
    });
  });

  app.get('/api/admin/session', (req, res) => {
    const session = extractSessionFromRequest(req);
    if (!session) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      admin: formatAdminProfile(session.adminId),
    });
  });

  app.post('/api/admin/logout', verifyCsrf, (req, res) => {
    const session = extractSessionFromRequest(req);
    if (session) {
      revokedSessions.set(session.sid, session.exp);
      persistRevokedSessions();
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Protected admin verification route (blocks any unauthorized callers)
  app.get('/api/admin/protected-check', requireAdminAuth, (req, res) => {
    const adminSession = (req as Request & { adminSession?: SessionPayload })
      .adminSession;
    res.json({
      ok: true,
      adminId: adminSession?.adminId ?? null,
    });
  });

  // Catch-all guard for any unknown /api/admin/* endpoints
  app.use('/api/admin', requireAdminAuth, (_req, res) => {
    res.status(404).json({ ok: false, error: 'Admin endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
