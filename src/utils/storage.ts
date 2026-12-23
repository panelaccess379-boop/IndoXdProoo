import { PaymentQrSource, PaymentSettings } from '../types/vpn';

export const STORAGE_KEYS = {
  paymentSettings: 'indoxdpro_payment_settings_v1',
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
