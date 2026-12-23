import {
  ManagedIpCode,
  ManagedRedeemCode,
  RedeemResult,
} from '../types/vpn';

// Starts completely empty; admin manually adds and manages all codes.
export const INITIAL_REDEEM_CODES: ManagedRedeemCode[] = [];

export const INITIAL_IP_CODES: ManagedIpCode[] = [];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isRedeemCodeExpired(expiryDate?: string): boolean {
  const trimmed = (expiryDate ?? '').trim();
  if (!trimmed) return false;
  return trimmed < getTodayDateKey();
}

export function formatBalanceLabel(balance?: number, fallback?: string): string {
  if (typeof balance === 'number' && Number.isFinite(balance) && balance > 0) {
    return `₹${balance.toLocaleString('en-IN')}`;
  }
  return fallback || '—';
}

export function validateDemoRedeemCode(
  rawCode: string,
  managedCodes: ManagedRedeemCode[]
): RedeemResult {
  const normalized = rawCode.trim().toUpperCase();

  if (!normalized) {
    return {
      status: 'invalid',
      code: '',
      tierLabel: 'Not Applied',
      message: 'Please enter a demo redeem code before applying.',
    };
  }

  const matched = managedCodes.find(
    (entry) => entry.code.trim().toUpperCase() === normalized
  );

  if (!matched) {
    return {
      status: 'invalid',
      code: normalized,
      tierLabel: 'Invalid Code',
      message: 'Code not recognized. Please enter a valid active redeem code.',
    };
  }

  if (!matched.enabled) {
    return {
      status: 'invalid',
      code: normalized,
      tierLabel: 'Code Disabled',
      message: 'This redeem code has been disabled by an administrator.',
    };
  }

  if (isRedeemCodeExpired(matched.expiryDate)) {
    return {
      status: 'invalid',
      code: normalized,
      tierLabel: 'Code Expired',
      message: `This redeem code expired on ${matched.expiryDate}.`,
    };
  }

  const balanceLabel = formatBalanceLabel(matched.balance, matched.tierLabel);

  return {
    status: 'valid',
    code: matched.code,
    tierLabel: balanceLabel,
    balance: matched.balance,
    message: matched.description
      ? `Code accepted (${balanceLabel}): ${matched.description}`
      : `Code accepted (${balanceLabel}).`,
  };
}

export function validateManagedIpCode(
  rawCode: string,
  managedIpCodes: ManagedIpCode[]
): { valid: boolean; error?: string; matched?: ManagedIpCode } {
  const normalized = rawCode.trim().toUpperCase();

  if (!normalized) {
    return { valid: false, error: 'IP code is required to run the demo.' };
  }

  if (!isValidIpCode(normalized)) {
    return { valid: false, error: 'Use 4–14 letters, numbers, or hyphens.' };
  }

  const matched = managedIpCodes.find(
    (entry) => entry.code.trim().toUpperCase() === normalized
  );

  if (!matched) {
    return {
      valid: false,
      error: 'IP code not recognized. Use an active admin-approved IP code.',
    };
  }

  if (!matched.enabled) {
    return {
      valid: false,
      error: 'This IP code is currently disabled by an administrator.',
    };
  }

  return { valid: true, matched };
}

export function isValidIpAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  // IPv4 validation: 4 octets, 0-255 each
  const ipv4Parts = trimmed.split('.');
  if (ipv4Parts.length === 4) {
    return ipv4Parts.every((part) => {
      if (!/^\d{1,3}$/.test(part)) return false;
      const num = Number(part);
      return num >= 0 && num <= 255 && (part === '0' || !part.startsWith('0'));
    });
  }

  // Basic compressed/full IPv6 check
  const ipv6Regex =
    /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
  return ipv6Regex.test(trimmed);
}

export function isValidIpCode(value: string): boolean {
  const trimmed = value.trim();
  return /^[A-Za-z0-9-]{4,14}$/.test(trimmed);
}

export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
}
