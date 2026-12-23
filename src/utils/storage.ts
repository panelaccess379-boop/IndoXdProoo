import { AdminAccount, PaymentQrSource, PaymentSettings } from '../types/vpn';

export const STORAGE_KEYS = {
  vpnEntries: 'indoxdpro_vpn_entries_v1',
  ipCodes: 'indoxdpro_ip_codes_v1',
  redeemCodes: 'indoxdpro_redeem_codes_v1',
  requests: 'indoxdpro_connection_requests_v1',
  admins: 'indoxdpro_admin_accounts_v1',
  adminAuth: 'indoxdpro_admin_auth_hash_v1',
  paymentSettings: 'indoxdpro_payment_settings_v1',
  paymentRequests: 'indoxdpro_payment_requests_v1',
} as const;

const SAFE_UPLOAD_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=\s]+$/;

const BLOCKED_URL_EXTENSIONS = [
  '.html',
  '.htm',
  '.xhtml',
  '.js',
  '.mjs',
  '.cjs',
  '.php',
  '.asp',
  '.aspx',
  '.jsp',
  '.sh',
  '.exe',
  '.bat',
  '.svg',
];

export function isSafeUploadedQrDataUrl(value: string): boolean {
  return typeof value === 'string' && SAFE_UPLOAD_DATA_URL_RE.test(value);
}

export function isSafeHttpsImageUrl(value: string): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  // Reject whitespace, control characters, quotes, or angle brackets
  if (/[\s<>"'`\u0000-\u001f\u007f]/.test(trimmed)) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (!parsed.hostname || !parsed.hostname.includes('.')) return false;

  const lowerPath = parsed.pathname.toLowerCase();
  if (BLOCKED_URL_EXTENSIONS.some((ext) => lowerPath.endsWith(ext))) {
    return false;
  }

  return true;
}

export function inferQrSource(
  value: string | null | undefined
): PaymentQrSource {
  if (!value) return 'none';
  if (isSafeUploadedQrDataUrl(value)) return 'upload';
  if (isSafeHttpsImageUrl(value)) return 'url';
  return 'none';
}

export const DEFAULT_PAYMENT_INSTRUCTIONS = {
  englishHeading: 'PAYMENT INSTRUCTIONS',
  englishBody:
    'Scan the QR code below using your supported UPI payment application. Follow the payment instructions carefully before proceeding.',
  hinglishHeading: 'IMPORTANT PAYMENT INFORMATION',
  hinglishBody:
    'QR code scan karke payment details check karein. Payment se pehle amount aur recipient ki details verify zaroor karein.',
} as const;

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  qrImageDataUrl: null,
  qrFileName: '',
  qrSource: 'none',
  paymentEnabled: true,
  serviceFee: 199,
  englishInstructionsHeading: DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading,
  englishInstructionsBody: DEFAULT_PAYMENT_INSTRUCTIONS.englishBody,
  hinglishInstructionsHeading: DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading,
  hinglishInstructionsBody: DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody,
  updatedAt: '',
};

export interface StoredAdminAuth {
  adminId: string;
  username: string;
  passwordHash: string;
}

const DEFAULT_ADMIN_ACCOUNT: AdminAccount = {
  id: 'adm-default-551',
  adminId: 'admin551',
  username: 'admin551',
  role: 'Super Admin',
  active: true,
  createdAt: '2026-12-23',
};

const DEFAULT_ADMIN_SHA256 =
  '77cb00a14f6011fdf0f7b960798254092fbb83b1e50884f7a4e9cd1f674bdda3';
const DEFAULT_ADMIN_FALLBACK_HASH = 'fb-db9d6875';

export function loadStoredArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredValue<T>(
  key: string,
  value: T
): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to persist data in browser storage.',
    };
  }
}

export function loadPaymentSettings(): PaymentSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.paymentSettings);
    if (!raw) return DEFAULT_PAYMENT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PaymentSettings>;
    const rawQr =
      typeof parsed.qrImageDataUrl === 'string' ? parsed.qrImageDataUrl : null;
    const detectedSource = inferQrSource(rawQr);
    const safeQr = detectedSource === 'none' ? null : rawQr;

    const rawFee = Number(parsed.serviceFee);
    const validFee =
      Number.isFinite(rawFee) && rawFee >= 1 && rawFee <= 1000000
        ? Math.round(rawFee)
        : 199;

    const pickText = (value: unknown, fallback: string, maxLen: number) => {
      if (typeof value !== 'string') return fallback;
      const trimmed = value.trim();
      return trimmed ? trimmed.slice(0, maxLen) : fallback;
    };

    return {
      qrImageDataUrl: safeQr,
      qrFileName:
        safeQr && typeof parsed.qrFileName === 'string'
          ? parsed.qrFileName
          : '',
      qrSource: detectedSource,
      paymentEnabled:
        typeof parsed.paymentEnabled === 'boolean'
          ? parsed.paymentEnabled
          : true,
      serviceFee: validFee,
      englishInstructionsHeading: pickText(
        parsed.englishInstructionsHeading,
        DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading,
        120
      ),
      englishInstructionsBody: pickText(
        parsed.englishInstructionsBody,
        DEFAULT_PAYMENT_INSTRUCTIONS.englishBody,
        600
      ),
      hinglishInstructionsHeading: pickText(
        parsed.hinglishInstructionsHeading,
        DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading,
        120
      ),
      hinglishInstructionsBody: pickText(
        parsed.hinglishInstructionsBody,
        DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody,
        600
      ),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export function ensureDefaultAdminAccounts(): AdminAccount[] {
  const existing = loadStoredArray<AdminAccount>(STORAGE_KEYS.admins);
  const hasConfiguredAdmin = existing.some(
    (acc) => acc.username.toLowerCase() === DEFAULT_ADMIN_ACCOUNT.username
  );
  if (hasConfiguredAdmin) {
    return existing;
  }
  const next = [DEFAULT_ADMIN_ACCOUNT, ...existing];
  saveStoredValue(STORAGE_KEYS.admins, next);
  return next;
}

export function loadAdminAuthRecords(): StoredAdminAuth[] {
  const existing = loadStoredArray<StoredAdminAuth>(STORAGE_KEYS.adminAuth);
  const expectedHash = window.crypto?.subtle
    ? DEFAULT_ADMIN_SHA256
    : DEFAULT_ADMIN_FALLBACK_HASH;
  const idx = existing.findIndex(
    (rec) => rec.username.toLowerCase() === DEFAULT_ADMIN_ACCOUNT.username
  );
  if (idx !== -1) {
    return existing;
  }
  const next: StoredAdminAuth[] = [
    {
      adminId: DEFAULT_ADMIN_ACCOUNT.adminId,
      username: DEFAULT_ADMIN_ACCOUNT.username,
      passwordHash: expectedHash,
    },
    ...existing,
  ];
  saveStoredValue(STORAGE_KEYS.adminAuth, next);
  return next;
}

export async function hashSecret(input: string): Promise<string> {
  if (window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  // Deterministic fallback hash only if subtle crypto is unavailable in context
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}
