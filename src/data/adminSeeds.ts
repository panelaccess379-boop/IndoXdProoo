import { AdminAccount, VpnEntry } from '../types/vpn';

// Starts completely empty; no sample VPN entries or hardcoded demo admins.
export const INITIAL_VPN_ENTRIES: VpnEntry[] = [];

export const INITIAL_ADMIN_ACCOUNTS: AdminAccount[] = [];

export function generateRandomRedeemCode(prefix = 'INDO'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${suffix}`;
}
