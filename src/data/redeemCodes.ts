import { RedeemResult } from '../types/vpn';

interface DemoCodeDefinition {
  tierLabel: string;
  description: string;
}

export const DEMO_REDEEM_CODES: Record<string, DemoCodeDefinition> = {
  NOVA2026: {
    tierLabel: 'Demo Pro Access',
    description: '30-day simulated Pro tunnel preview unlocked.',
  },
  SHIELDVIP: {
    tierLabel: 'Demo VIP Tier',
    description: 'Priority demo routing profile activated.',
  },
  FASTDEMO: {
    tierLabel: 'Demo Speed Pack',
    description: 'Simulated low-latency preset enabled.',
  },
};

export function validateDemoRedeemCode(rawCode: string): RedeemResult {
  const normalized = rawCode.trim().toUpperCase();

  if (!normalized) {
    return {
      status: 'invalid',
      code: '',
      tierLabel: 'Not Applied',
      message: 'Please enter a demo redeem code before applying.',
    };
  }

  const matched = DEMO_REDEEM_CODES[normalized];
  if (matched) {
    return {
      status: 'valid',
      code: normalized,
      tierLabel: matched.tierLabel,
      message: `Code accepted: ${matched.description}`,
    };
  }

  return {
    status: 'invalid',
    code: normalized,
    tierLabel: 'Invalid Code',
    message:
      'Code not recognized. Try NOVA2026, SHIELDVIP, or FASTDEMO for this demo.',
  };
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
