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
  balance?: number;
  message: string;
}

export type IpCodeValidationStatus = 'none' | 'valid' | 'invalid';

export interface IpCodeResult {
  status: IpCodeValidationStatus;
  code: string;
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

export interface ManagedRedeemCode {
  id: string;
  code: string;
  balance?: number;
  expiryDate?: string;
  tierLabel: string;
  description: string;
  enabled: boolean;
  used: boolean;
  usedCount: number;
  createdAt: string;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export interface ManagedIpCode {
  id: string;
  code: string;
  countryCode: CountryCode;
  label: string;
  enabled: boolean;
  createdAt: string;
}

export interface VpnEntry {
  id: string;
  countryCode: CountryCode;
  countryName: string;
  city: string;
  ipAddress: string;
  ipCode: string;
  enabled: boolean;
  createdAt: string;
}

export type AdminRole = 'Super Admin' | 'Operator' | 'Moderator';

export interface AdminAccount {
  id: string;
  adminId: string;
  username: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
}

export type CodeValidationBadge = 'Valid' | 'Invalid' | 'Disabled' | 'None';
export type RequestStatus = 'Connected' | 'Rejected' | 'Approved' | 'Flagged';

export interface ConnectionRequest {
  id: string;
  countryCode: CountryCode | null;
  countryName: string;
  ipAddress: string;
  redeemCode: string;
  redeemValidation: CodeValidationBadge;
  ipCode: string;
  ipCodeValidation: CodeValidationBadge;
  requestedAt: string;
  status: RequestStatus;
}

export type PaymentStatus = 'Pending' | 'PAID' | 'Rejected';

export interface PaymentAuditEntry {
  id: string;
  action: string;
  status: PaymentStatus;
  actor: string;
  note?: string;
  timestamp: string;
}

export interface PaymentRequest {
  id: string;
  orderId: string;
  countryCode: CountryCode;
  countryName: string;
  ipAddress: string;
  redeemCode: string;
  ipCode: string;
  amount: number;
  referenceId: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  auditLog: PaymentAuditEntry[];
}

export type PaymentQrSource = 'none' | 'upload' | 'url';

export interface PaymentSettings {
  qrImageDataUrl: string | null;
  qrFileName: string;
  qrSource?: PaymentQrSource;
  paymentEnabled: boolean;
  serviceFee: number;
  englishInstructionsHeading?: string;
  englishInstructionsBody?: string;
  hinglishInstructionsHeading?: string;
  hinglishInstructionsBody?: string;
  updatedAt: string;
}

export type ScreenMode = 'site' | 'admin-login' | 'admin-dashboard';
