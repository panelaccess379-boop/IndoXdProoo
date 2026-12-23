export type CountryCode =
  | 'US'
  | 'GB'
  | 'IN'
  | 'DE'
  | 'SG'
  | 'JP'
  | 'CA'
  | 'FR'
  | 'NL'
  | 'AU';

export type RegionName = 'Americas' | 'Europe' | 'Asia-Pacific';

export interface CountryNode {
  code: CountryCode;
  name: string;
  city: string;
  region: RegionName;
  demoIp: string;
  demoIpCode: string;
  simulatedPingMs: number;
}

export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'failed';

export type RedeemStatus = 'none' | 'valid' | 'invalid';

export interface RedeemResult {
  status: RedeemStatus;
  code: string;
  tierLabel: string;
  message: string;
}

export type SimulationOutcome = 'success' | 'failure';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export type AppView = 'dashboard' | 'locations' | 'activity';

export interface SessionRecord {
  id: string;
  countryCode: CountryCode;
  countryName: string;
  city: string;
  ipAddress: string;
  ipCode: string;
  outcome: 'connected' | 'failed';
  startedAt: string;
  durationSeconds: number;
  redeemTier: string;
}

export interface FormErrors {
  country?: string;
  ipAddress?: string;
  ipCode?: string;
  redeemCode?: string;
}
