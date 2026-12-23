import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Globe,
  KeyRound,
  LogOut,
  Network,
  Pencil,
  Plus,
  QrCode,
  Search,
  Shield,
  Sparkles,
  Ticket,
  Trash2,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  CodeValidationBadge,
  ConnectionRequest,
  CountryCode,
  ManagedIpCode,
  ManagedRedeemCode,
  PaymentRequest,
  PaymentSettings,
  RequestStatus,
  SaveResult,
  VpnEntry,
} from '../types/vpn';
import { DEMO_COUNTRIES } from '../data/countries';
import {
  formatBalanceLabel,
  isRedeemCodeExpired,
  isValidIpAddress,
  isValidIpCode,
} from '../data/redeemCodes';
import { generateRandomRedeemCode } from '../data/adminSeeds';
import { CountryFlag } from './CountryFlag';
import { ConfirmDialog } from './ConfirmDialog';
import { AdminIdsSection } from './AdminIdsSection';
import { PaymentSettingsSection } from './PaymentSettingsSection';
import { PaymentInstructionsSection } from './PaymentInstructionsSection';

type AdminTab =
  | 'vpn'
  | 'countries'
  | 'ip'
  | 'redeem'
  | 'requests'
  | 'payments'
  | 'payment-instructions';
type EntryFilter = 'all' | 'active' | 'inactive';

interface AdminDashboardProps {
  currentAdmin: AdminAccount;
  adminAccounts: AdminAccount[];
  vpnEntries: VpnEntry[];
  redeemCodes: ManagedRedeemCode[];
  ipCodes: ManagedIpCode[];
  connectionRequests: ConnectionRequest[];
  // VPN Entry CRUD
  onAddVpnEntry: (
    entry: Omit<VpnEntry, 'id' | 'createdAt'>,
    alsoSaveIpCode: boolean
  ) => void;
  onUpdateVpnEntry: (id: string, patch: Omit<VpnEntry, 'id' | 'createdAt'>) => void;
  onToggleVpnEntry: (id: string) => void;
  onDeleteVpnEntry: (id: string) => void;
  // Redeem Code CRUD
  onAddRedeemCode: (
    entry: Omit<ManagedRedeemCode, 'id' | 'createdAt' | 'used' | 'usedCount'>
  ) => SaveResult;
  onBulkAddRedeemCodes: (
    entries: Omit<ManagedRedeemCode, 'id' | 'createdAt' | 'used' | 'usedCount'>[]
  ) => SaveResult;
  onUpdateRedeemCode: (
    id: string,
    patch: {
      code: string;
      balance?: number;
      expiryDate?: string;
      tierLabel: string;
      description: string;
      enabled: boolean;
    }
  ) => SaveResult;
  onToggleRedeemCode: (id: string) => void;
  onDeleteRedeemCode: (id: string) => void;
  // IP Code CRUD
  onAddIpCode: (entry: Omit<ManagedIpCode, 'id' | 'createdAt'>) => void;
  onUpdateIpCode: (id: string, patch: Omit<ManagedIpCode, 'id' | 'createdAt'>) => void;
  onToggleIpCode: (id: string) => void;
  onDeleteIpCode: (id: string) => void;
  // Admin Account CRUD
  onAddAdmin: (entry: Omit<AdminAccount, 'id' | 'createdAt'>) => void;
  onUpdateAdmin: (id: string, patch: Omit<AdminAccount, 'id' | 'createdAt'>) => void;
  onToggleAdmin: (id: string) => void;
  onDeleteAdmin: (id: string) => void;
  // Connection Requests
  onUpdateRequestStatus: (id: string, status: RequestStatus) => void;
  onDeleteRequest: (id: string) => void;
  // Payment Settings & Verification
  paymentSettings: PaymentSettings;
  paymentRequests: PaymentRequest[];
  onSavePaymentSettings: (next: PaymentSettings) => SaveResult;
  onApprovePayment: (id: string) => SaveResult;
  onRejectPayment: (id: string) => SaveResult;
  // Cloud sync status notice
  cloudSyncWarning?: string | null;
  // Navigation
  onBackToSite: () => void;
  onLogout: () => void;
}

interface PendingDelete {
  kind: 'vpn' | 'redeem' | 'ip' | 'admin' | 'request';
  id: string;
  label: string;
}

const VALIDATION_STYLES: Record<CodeValidationBadge, string> = {
  Valid: 'text-emerald-300',
  Invalid: 'text-rose-400',
  Disabled: 'text-amber-300',
  None: 'text-slate-500',
};

const REQUEST_STATUS_STYLES: Record<RequestStatus, string> = {
  Connected: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
  Approved: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
  Rejected: 'border-rose-400/30 bg-rose-500/10 text-rose-300',
  Flagged: 'border-amber-400/30 bg-amber-500/10 text-amber-200',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentAdmin,
  adminAccounts,
  vpnEntries,
  redeemCodes,
  ipCodes,
  connectionRequests,
  onAddVpnEntry,
  onUpdateVpnEntry,
  onToggleVpnEntry,
  onDeleteVpnEntry,
  onAddRedeemCode,
  onBulkAddRedeemCodes,
  onUpdateRedeemCode,
  onToggleRedeemCode,
  onDeleteRedeemCode,
  onAddIpCode,
  onUpdateIpCode,
  onToggleIpCode,
  onDeleteIpCode,
  onAddAdmin,
  onUpdateAdmin,
  onToggleAdmin,
  onDeleteAdmin,
  onUpdateRequestStatus,
  onDeleteRequest,
  paymentSettings,
  paymentRequests,
  onSavePaymentSettings,
  onApprovePayment,
  onRejectPayment,
  cloudSyncWarning,
  onBackToSite,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('vpn');
  const [showAdminIds, setShowAdminIds] = useState(false);

  // Unified search + All / Active / Inactive filter matching screenshot layout
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<EntryFilter>('all');

  // Add/Edit VPN Entry Modal
  const [vpnFormOpen, setVpnFormOpen] = useState(false);
  const [editingVpnId, setEditingVpnId] = useState<string | null>(null);
  const [vfCountry, setVfCountry] = useState<CountryCode>('US');
  const [vfIpAddress, setVfIpAddress] = useState('');
  const [vfIpCode, setVfIpCode] = useState('');
  const [vfEnabled, setVfEnabled] = useState(true);
  const [vfSyncIpCode, setVfSyncIpCode] = useState(true);
  const [vfError, setVfError] = useState('');

  // Add/Edit Redeem Code Modal
  const [redeemFormOpen, setRedeemFormOpen] = useState(false);
  const [redeemBulkMode, setRedeemBulkMode] = useState(false);
  const [editingRedeemId, setEditingRedeemId] = useState<string | null>(null);
  const [rcCode, setRcCode] = useState('');
  const [rcBalance, setRcBalance] = useState('');
  const [rcExpiry, setRcExpiry] = useState('');
  const [rcBulkText, setRcBulkText] = useState('');
  const [rcBulkCount, setRcBulkCount] = useState(3);
  const [rcDesc, setRcDesc] = useState('');
  const [rcEnabled, setRcEnabled] = useState(true);
  const [rcError, setRcError] = useState('');

  // Add/Edit IP Code Modal
  const [ipFormOpen, setIpFormOpen] = useState(false);
  const [editingIpId, setEditingIpId] = useState<string | null>(null);
  const [ipcCode, setIpcCode] = useState('');
  const [ipcCountry, setIpcCountry] = useState<CountryCode>('US');
  const [ipcLabel, setIpcLabel] = useState('');
  const [ipcEnabled, setIpcEnabled] = useState(true);
  const [ipcError, setIpcError] = useState('');

  // Confirmation dialog
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  // Live statistics computed strictly from real persisted records (all 0 when empty)
  const stats = useMemo(() => {
    const activeCountrySet = new Set(
      vpnEntries.filter((e) => e.enabled).map((e) => e.countryCode)
    );
    const usedRedeem = redeemCodes.filter((c) => c.used || c.usedCount > 0).length;
    const unusedRedeem = redeemCodes.length - usedRedeem;
    return {
      vpnTotal: vpnEntries.length,
      activeCountries: activeCountrySet.size,
      ipTotal: ipCodes.length,
      redeemTotal: redeemCodes.length,
      redeemUsed: usedRedeem,
      redeemUnused: unusedRedeem,
      requestsTotal: connectionRequests.length,
    };
  }, [connectionRequests.length, ipCodes.length, redeemCodes, vpnEntries]);

  // Filtered lists sharing the exact Search + All/Active/Inactive controls
  const filteredVpnEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vpnEntries.filter((entry) => {
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? entry.enabled : !entry.enabled);
      const matchesQuery =
        !q ||
        entry.countryName.toLowerCase().includes(q) ||
        entry.city.toLowerCase().includes(q) ||
        entry.ipAddress.toLowerCase().includes(q) ||
        entry.ipCode.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [searchQuery, statusFilter, vpnEntries]);

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DEMO_COUNTRIES.filter((country) => {
      const hasActiveEntry = vpnEntries.some(
        (e) => e.countryCode === country.code && e.enabled
      );
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? hasActiveEntry : !hasActiveEntry);
      const matchesQuery =
        !q ||
        country.name.toLowerCase().includes(q) ||
        country.city.toLowerCase().includes(q) ||
        country.region.toLowerCase().includes(q) ||
        country.code.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [searchQuery, statusFilter, vpnEntries]);

  const filteredIpCodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ipCodes.filter((item) => {
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? item.enabled : !item.enabled);
      const matchesQuery =
        !q ||
        item.code.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.countryCode.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [ipCodes, searchQuery, statusFilter]);

  const filteredRedeemCodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return redeemCodes.filter((item) => {
      const expired = isRedeemCodeExpired(item.expiryDate);
      const isEffectivelyActive = item.enabled && !expired;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active'
          ? isEffectivelyActive
          : !isEffectivelyActive);
      const matchesQuery =
        !q ||
        item.code.toLowerCase().includes(q) ||
        item.tierLabel.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        String(item.balance ?? '').includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [redeemCodes, searchQuery, statusFilter]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return connectionRequests.filter((req) => {
      const isActiveOutcome =
        req.status === 'Connected' || req.status === 'Approved';
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? isActiveOutcome : !isActiveOutcome);
      const matchesQuery =
        !q ||
        req.countryName.toLowerCase().includes(q) ||
        req.ipAddress.toLowerCase().includes(q) ||
        req.ipCode.toLowerCase().includes(q) ||
        req.redeemCode.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [connectionRequests, searchQuery, statusFilter]);

  const searchPlaceholder = {
    vpn: 'Search VPN entries by country, IP address, or IP code...',
    countries: 'Search countries by name, city, or region...',
    ip: 'Search IP codes by code, country, or label...',
    redeem: 'Search redeem codes by code or tier...',
    requests: 'Search requests by country, IP address, or code...',
    payments: 'Search payments by order ID or reference ID...',
    'payment-instructions': 'Edit payment instructions...',
  }[activeTab];

  // Modal openers
  const openAddVpn = (presetCountry?: CountryCode) => {
    const targetCountry = presetCountry ?? 'US';
    setEditingVpnId(null);
    setVfCountry(targetCountry);
    setVfIpAddress('');
    setVfIpCode('');
    setVfEnabled(true);
    setVfSyncIpCode(true);
    setVfError('');
    setVpnFormOpen(true);
  };

  const openEditVpn = (entry: VpnEntry) => {
    setEditingVpnId(entry.id);
    setVfCountry(entry.countryCode);
    setVfIpAddress(entry.ipAddress);
    setVfIpCode(entry.ipCode);
    setVfEnabled(entry.enabled);
    setVfSyncIpCode(false);
    setVfError('');
    setVpnFormOpen(true);
  };

  const handleSaveVpn = (e: React.FormEvent) => {
    e.preventDefault();
    const country = DEMO_COUNTRIES.find((c) => c.code === vfCountry);
    if (!country) {
      setVfError('Select a valid country.');
      return;
    }
    const cleanIp = vfIpAddress.trim();
    if (!isValidIpAddress(cleanIp)) {
      setVfError('Enter a valid IPv4 or IPv6 address.');
      return;
    }
    const cleanCode = vfIpCode.trim().toUpperCase();
    if (!isValidIpCode(cleanCode)) {
      setVfError('IP code must be 4–14 letters, numbers, or hyphens.');
      return;
    }

    const duplicate = vpnEntries.some(
      (item) =>
        item.id !== editingVpnId &&
        item.ipAddress.trim() === cleanIp &&
        item.ipCode.trim().toUpperCase() === cleanCode
    );
    if (duplicate) {
      setVfError('An identical VPN entry already exists.');
      return;
    }

    const payload = {
      countryCode: country.code,
      countryName: country.name,
      city: country.city,
      ipAddress: cleanIp,
      ipCode: cleanCode,
      enabled: vfEnabled,
    };

    if (editingVpnId) {
      onUpdateVpnEntry(editingVpnId, payload);
    } else {
      onAddVpnEntry(payload, vfSyncIpCode);
    }
    setVpnFormOpen(false);
  };

  const openAddRedeem = (bulk = false) => {
    setEditingRedeemId(null);
    setRedeemBulkMode(bulk);
    setRcCode('');
    setRcBalance('');
    setRcExpiry('');
    setRcBulkText('');
    setRcDesc('');
    setRcEnabled(true);
    setRcError('');
    setRedeemFormOpen(true);
  };

  const openEditRedeem = (entry: ManagedRedeemCode) => {
    setEditingRedeemId(entry.id);
    setRedeemBulkMode(false);
    setRcCode(entry.code);
    setRcBalance(
      typeof entry.balance === 'number' && Number.isFinite(entry.balance)
        ? String(entry.balance)
        : ''
    );
    setRcExpiry(entry.expiryDate ?? '');
    setRcDesc(entry.description);
    setRcEnabled(entry.enabled);
    setRcError('');
    setRedeemFormOpen(true);
  };

  const handleGenerateBulkIntoBox = () => {
    const count = Math.min(20, Math.max(1, rcBulkCount));
    const existing = new Set(redeemCodes.map((c) => c.code.toUpperCase()));
    const generated: string[] = [];
    let guard = 0;
    while (generated.length < count && guard < 200) {
      guard += 1;
      const candidate = generateRandomRedeemCode('INDOX');
      if (!existing.has(candidate) && !generated.includes(candidate)) {
        generated.push(candidate);
      }
    }
    setRcBulkText(generated.join('\n'));
    setRcError('');
  };

  const handleSaveRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBalance = Number(rcBalance.trim());
    if (!rcBalance.trim() || !Number.isFinite(parsedBalance) || parsedBalance <= 0) {
      setRcError('Enter a valid positive balance amount.');
      return;
    }

    const cleanExpiry = rcExpiry.trim();
    const tierLabel = `₹${parsedBalance.toLocaleString('en-IN')}`;
    const cleanNotes = rcDesc.trim();

    if (redeemBulkMode && !editingRedeemId) {
      const tokens = rcBulkText
        .split(/[\n,;]+/)
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean);

      if (tokens.length === 0) {
        setRcError('Enter or generate at least one code.');
        return;
      }

      const unique = Array.from(new Set(tokens));
      const invalid = unique.find((code) => !/^[A-Z0-9_-]{3,24}$/.test(code));
      if (invalid) {
        setRcError(`Invalid code format: "${invalid}" (use 3–24 chars).`);
        return;
      }

      const existing = new Set(redeemCodes.map((c) => c.code.toUpperCase()));
      const fresh = unique.filter((code) => !existing.has(code));
      if (fresh.length === 0) {
        setRcError('All entered codes already exist.');
        return;
      }

      const bulkResult = onBulkAddRedeemCodes(
        fresh.map((code) => ({
          code,
          balance: parsedBalance,
          expiryDate: cleanExpiry || undefined,
          tierLabel,
          description: cleanNotes,
          enabled: rcEnabled,
        }))
      );
      if (!bulkResult.ok) {
        setRcError(bulkResult.error || 'Failed to save redeem codes.');
        return;
      }
      setRedeemFormOpen(false);
      return;
    }

    const normalized = rcCode.trim().toUpperCase();
    if (!normalized) {
      setRcError('Redeem code is required.');
      return;
    }
    if (!/^[A-Z0-9_-]{3,24}$/.test(normalized)) {
      setRcError('Use 3–24 letters, numbers, hyphens, or underscores.');
      return;
    }
    const duplicate = redeemCodes.some(
      (item) =>
        item.id !== editingRedeemId &&
        item.code.trim().toUpperCase() === normalized
    );
    if (duplicate) {
      setRcError('That redeem code already exists.');
      return;
    }

    const payload = {
      code: normalized,
      balance: parsedBalance,
      expiryDate: cleanExpiry || undefined,
      tierLabel,
      description: cleanNotes,
      enabled: rcEnabled,
    };

    const result = editingRedeemId
      ? onUpdateRedeemCode(editingRedeemId, payload)
      : onAddRedeemCode(payload);

    if (!result.ok) {
      setRcError(result.error || 'Failed to save redeem code. Please try again.');
      return;
    }

    setRedeemFormOpen(false);
  };

  const openAddIp = () => {
    setEditingIpId(null);
    setIpcCode('');
    setIpcCountry('US');
    setIpcLabel('');
    setIpcEnabled(true);
    setIpcError('');
    setIpFormOpen(true);
  };

  const openEditIp = (entry: ManagedIpCode) => {
    setEditingIpId(entry.id);
    setIpcCode(entry.code);
    setIpcCountry(entry.countryCode);
    setIpcLabel(entry.label);
    setIpcEnabled(entry.enabled);
    setIpcError('');
    setIpFormOpen(true);
  };

  const handleSaveIp = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = ipcCode.trim().toUpperCase();
    if (!isValidIpCode(normalized)) {
      setIpcError('Use 4–14 letters, numbers, or hyphens.');
      return;
    }
    if (!ipcLabel.trim()) {
      setIpcError('Enter a label for this IP code.');
      return;
    }
    const duplicate = ipCodes.some(
      (item) =>
        item.id !== editingIpId &&
        item.code.trim().toUpperCase() === normalized
    );
    if (duplicate) {
      setIpcError('That IP code already exists.');
      return;
    }

    const payload = {
      code: normalized,
      countryCode: ipcCountry,
      label: ipcLabel.trim(),
      enabled: ipcEnabled,
    };

    if (editingIpId) {
      onUpdateIpCode(editingIpId, payload);
    } else {
      onAddIpCode(payload);
    }
    setIpFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    switch (pendingDelete.kind) {
      case 'vpn':
        onDeleteVpnEntry(pendingDelete.id);
        break;
      case 'redeem':
        onDeleteRedeemCode(pendingDelete.id);
        break;
      case 'ip':
        onDeleteIpCode(pendingDelete.id);
        break;
      case 'admin':
        onDeleteAdmin(pendingDelete.id);
        break;
      case 'request':
        onDeleteRequest(pendingDelete.id);
        break;
    }
    setPendingDelete(null);
  };

  const TAB_ITEMS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'vpn',
      label: 'VPN Entries',
      icon: <Network className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'countries',
      label: 'Country List',
      icon: <Globe className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'ip',
      label: 'IP Codes',
      icon: <KeyRound className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'redeem',
      label: 'Redeem Codes',
      icon: <Ticket className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'requests',
      label: 'Connection Requests',
      icon: <Activity className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'payments',
      label: 'Payment Settings',
      icon: <QrCode className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'payment-instructions',
      label: 'Payment Instructions',
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-[#06040a] text-slate-100">
      {/* 1. Top Admin Header — exact match to reference screenshot */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#06040a]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/35 bg-[#1b0f35]">
              <Shield className="h-[18px] w-[18px] text-violet-300" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="truncate text-[17px] font-bold tracking-tight text-white">
              IndoXDPro Admin
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/[0.12] bg-[#0e0b16] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/40 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Portal
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-4 sm:px-6 sm:py-6">
        {cloudSyncWarning ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200"
          >
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{cloudSyncWarning}</span>
          </div>
        ) : null}

        {/* 2. Main Dashboard Card — exact ordering from screenshot */}
        <section className="rounded-2xl border border-violet-500/18 bg-[#0b0814] p-5 sm:p-6">
          {/* Kicker: Shield icon + IndoXDPro Admin · Authorized Admin */}
          <div className="flex items-center gap-2 text-xs text-slate-300/80">
            <Shield className="h-3.5 w-3.5 shrink-0 text-violet-300/80" aria-hidden="true" />
            <span>IndoXDPro Admin</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400">Authorized Admin</span>
          </div>

          {/* Heading */}
          <h1 className="mt-2 text-[22px] font-bold tracking-tight text-white sm:text-[26px]">
            VPN Portal Management
          </h1>

          {/* Three Action Buttons in exact order */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openAddVpn()}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(147,51,234,0.5)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add VPN Entry
            </button>

            <button
              type="button"
              onClick={() => setShowAdminIds((prev) => !prev)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                showAdminIds
                  ? 'border-violet-400/60 bg-violet-600/25 text-white'
                  : 'border-white/[0.12] bg-[#13101d] text-slate-100 hover:border-violet-400/40'
              }`}
            >
              <UserCog className="h-4 w-4 text-violet-300" aria-hidden="true" />
              Admin IDs
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-rose-500/25 bg-[#1b0d14] px-4 py-2.5 text-sm font-medium text-rose-100 transition-colors hover:border-rose-400/45 hover:bg-rose-950/50"
            >
              <LogOut className="h-4 w-4 text-rose-300" aria-hidden="true" />
              Sign Out
            </button>
          </div>

          {/* Hairline divider */}
          <div className="my-5 border-t border-white/[0.07]" aria-hidden="true" />

          {/* 3. Statistics Section — exact inline typographic layout */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-[13px]">
            <span className="text-slate-400">
              VPN Entries:{' '}
              <span className="ml-0.5 font-mono font-semibold tabular-nums text-white">
                {stats.vpnTotal}
              </span>
            </span>
            <span className="text-slate-400">
              Active Countries:{' '}
              <span className="ml-0.5 font-mono font-semibold tabular-nums text-emerald-400">
                {stats.activeCountries}
              </span>
            </span>
            <span className="text-slate-400">
              IP Codes:{' '}
              <span className="ml-0.5 font-mono font-semibold tabular-nums text-violet-400">
                {stats.ipTotal}
              </span>
            </span>
            <span className="text-slate-400">
              Redeem Codes:{' '}
              <span className="ml-0.5 font-mono font-semibold tabular-nums text-violet-400">
                {stats.redeemTotal}
              </span>
            </span>
            <span className="text-slate-400">
              Submitted Requests:{' '}
              <span className="ml-0.5 font-mono font-semibold tabular-nums text-white">
                {stats.requestsTotal}
              </span>
            </span>
          </div>

          {/* 4. Management Navigation Box (5 tabs wrapped neatly like reference) */}
          <div
            className="mt-5 rounded-2xl border border-white/[0.08] bg-[#07050c] p-2"
            role="tablist"
            aria-label="Admin management navigation"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {TAB_ITEMS.map((tab) => {
                const isActive = !showAdminIds && activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setShowAdminIds(false);
                      setActiveTab(tab.id);
                    }}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-medium transition-all ${
                      isActive
                        ? 'bg-[#8b3dff] text-white shadow-[0_0_20px_rgba(139,61,255,0.45)]'
                        : 'text-slate-300/80 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Admin IDs View OR Search/Filter + Data Listing */}
        {showAdminIds ? (
          <AdminIdsSection
            currentAdmin={currentAdmin}
            adminAccounts={adminAccounts}
            onAddAdmin={onAddAdmin}
            onUpdateAdmin={onUpdateAdmin}
            onToggleAdmin={onToggleAdmin}
            onRequestDeleteAdmin={(acc) =>
              setPendingDelete({
                kind: 'admin',
                id: acc.id,
                label: `${acc.adminId} (${acc.username})`,
              })
            }
            onClose={() => setShowAdminIds(false)}
          />
        ) : activeTab === 'payments' ? (
          <PaymentSettingsSection
            currentAdmin={currentAdmin}
            paymentSettings={paymentSettings}
            paymentRequests={paymentRequests}
            onSaveSettings={onSavePaymentSettings}
            onApprovePayment={onApprovePayment}
            onRejectPayment={onRejectPayment}
          />
        ) : activeTab === 'payment-instructions' ? (
          <PaymentInstructionsSection
            currentAdmin={currentAdmin}
            paymentSettings={paymentSettings}
            onSaveSettings={onSavePaymentSettings}
          />
        ) : (
          <>
            {/* 5. Separate Search and Filter Card — exact match to screenshot */}
            <section
              className="rounded-2xl border border-violet-500/18 bg-[#0b0814] p-3.5 sm:p-4"
              aria-label="Search and filter"
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#06040a] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-violet-400/70 focus:outline-none"
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div
                  className="flex w-full items-center gap-1 rounded-xl border border-white/[0.08] bg-[#06040a] p-1 sm:w-auto"
                  role="group"
                  aria-label="Status filter"
                >
                  {(['all', 'active', 'inactive'] as EntryFilter[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setStatusFilter(mode)}
                        className={`min-h-[34px] rounded-lg px-3.5 text-xs font-medium capitalize transition-all ${
                          statusFilter === mode
                            ? 'bg-[#8b3dff] text-white shadow-[0_0_16px_rgba(139,61,255,0.4)]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>

                {/* Contextual quick-add actions for IP Codes & Redeem Codes tabs */}
                {activeTab === 'ip' ? (
                  <button
                    type="button"
                    onClick={openAddIp}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add IP Code
                  </button>
                ) : null}

                {activeTab === 'redeem' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-slate-400">
                      {stats.redeemUnused} unused · {stats.redeemUsed} used
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddRedeem(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-900/50"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Multiple
                    </button>
                    <button
                      type="button"
                      onClick={() => openAddRedeem(false)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] hover:brightness-110"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Redeem Code
                    </button>
                  </div>
                ) : null}
              </div>
            </section>

            {/* 6. Separate Data Listing Card — exact match to screenshot */}
            <section
              className="overflow-hidden rounded-2xl border border-violet-500/18 bg-[#0b0814]"
              aria-label="Records listing"
            >
              {/* Tab 1: VPN Entries */}
              {activeTab === 'vpn' ? (
                filteredVpnEntries.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-base font-semibold text-white">
                      {vpnEntries.length === 0
                        ? 'No VPN entries added yet'
                        : 'No matching VPN entries'}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {vpnEntries.length === 0
                        ? 'Click "+ Add VPN Entry" above to create your first entry.'
                        : 'Try adjusting your search term or status filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-white/[0.07] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                          <th className="px-5 py-3.5">Country / City</th>
                          <th className="px-5 py-3.5">IP Address</th>
                          <th className="px-5 py-3.5">IP Code</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-sm">
                        {filteredVpnEntries.map((entry) => (
                          <tr
                            key={entry.id}
                            className="transition-colors hover:bg-violet-500/[0.05]"
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <CountryFlag
                                  code={entry.countryCode}
                                  className="h-[16px] w-[24px] shrink-0 overflow-hidden rounded-[2px]"
                                />
                                <div>
                                  <div className="font-medium text-white">
                                    {entry.countryName}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {entry.city}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-200">
                              {entry.ipAddress}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs font-semibold text-violet-300">
                              {entry.ipCode}
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => onToggleVpnEntry(entry.id)}
                                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                  entry.enabled
                                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                    : 'border-white/[0.12] bg-white/[0.04] text-slate-400 hover:text-white'
                                }`}
                              >
                                {entry.enabled ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Active
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Inactive
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditVpn(entry)}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/[0.12] bg-[#13101d] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'vpn',
                                      id: entry.id,
                                      label: `${entry.countryName} (${entry.ipAddress})`,
                                    })
                                  }
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-500/25 bg-[#1b0d14] px-2.5 text-xs font-medium text-rose-200 transition-colors hover:border-rose-400/50 hover:bg-rose-950/60"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}

              {/* Tab 2: Country List */}
              {activeTab === 'countries' ? (
                filteredCountries.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-base font-semibold text-white">
                      No countries match filter
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      Switch back to All to browse all supported countries.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 divide-y divide-white/[0.06] sm:grid-cols-2 sm:divide-y-0">
                    {filteredCountries.map((country) => {
                      const totalEntries = vpnEntries.filter(
                        (e) => e.countryCode === country.code
                      ).length;
                      const activeEntries = vpnEntries.filter(
                        (e) => e.countryCode === country.code && e.enabled
                      ).length;
                      const activeCodes = ipCodes.filter(
                        (c) => c.countryCode === country.code && c.enabled
                      ).length;

                      return (
                        <div
                          key={country.code}
                          className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4 transition-colors hover:bg-violet-500/[0.04] sm:odd:border-r"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <CountryFlag
                              code={country.code}
                              className="h-[18px] w-[27px] shrink-0 overflow-hidden rounded-[3px]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-white">
                                {country.name}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {activeEntries}/{totalEntries} active · {activeCodes} codes
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openAddVpn(country.code)}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-violet-400/30 bg-[#1b0f35] px-2.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-900/50"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Add
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : null}

              {/* Tab 3: IP Codes */}
              {activeTab === 'ip' ? (
                filteredIpCodes.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-base font-semibold text-white">
                      {ipCodes.length === 0
                        ? 'No IP codes added yet'
                        : 'No matching IP codes'}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {ipCodes.length === 0
                        ? 'Click "Add IP Code" above to register your first IP code.'
                        : 'Adjust your search term or status filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-white/[0.07] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                          <th className="px-5 py-3.5">IP Code</th>
                          <th className="px-5 py-3.5">Country</th>
                          <th className="px-5 py-3.5">Label</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-sm">
                        {filteredIpCodes.map((entry) => (
                          <tr
                            key={entry.id}
                            className="transition-colors hover:bg-violet-500/[0.05]"
                          >
                            <td className="px-5 py-3.5 font-mono text-sm font-semibold text-violet-300">
                              {entry.code}
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="inline-flex items-center gap-2 text-xs text-slate-200">
                                <CountryFlag
                                  code={entry.countryCode}
                                  className="h-[15px] w-[22px] shrink-0 overflow-hidden rounded-[2px]"
                                />
                                {entry.countryCode}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-slate-300">
                              {entry.label}
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => onToggleIpCode(entry.id)}
                                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                  entry.enabled
                                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                    : 'border-white/[0.12] bg-white/[0.04] text-slate-400 hover:text-white'
                                }`}
                              >
                                {entry.enabled ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Active
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Inactive
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditIp(entry)}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/[0.12] bg-[#13101d] px-2.5 text-xs font-medium text-slate-200 hover:border-violet-400/50 hover:text-white"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'ip',
                                      id: entry.id,
                                      label: entry.code,
                                    })
                                  }
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-500/25 bg-[#1b0d14] px-2.5 text-xs font-medium text-rose-200 hover:border-rose-400/50 hover:bg-rose-950/60"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}

              {/* Tab 4: Redeem Codes */}
              {activeTab === 'redeem' ? (
                filteredRedeemCodes.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-base font-semibold text-white">
                      {redeemCodes.length === 0
                        ? 'No redeem codes added yet'
                        : 'No matching redeem codes'}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {redeemCodes.length === 0
                        ? 'Click "Add Redeem Code" or "Add Multiple" above to add redeem codes.'
                        : 'Adjust your search term or status filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-white/[0.07] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                          <th className="px-5 py-3.5">Code</th>
                          <th className="px-5 py-3.5">Balance (₹)</th>
                          <th className="px-5 py-3.5">Expiry</th>
                          <th className="px-5 py-3.5">Usage</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-sm">
                        {filteredRedeemCodes.map((entry) => {
                          const expired = isRedeemCodeExpired(entry.expiryDate);
                          return (
                            <tr
                              key={entry.id}
                              className="transition-colors hover:bg-violet-500/[0.05]"
                            >
                              <td className="px-5 py-3.5">
                                <div className="font-mono text-sm font-semibold text-violet-300">
                                  {entry.code}
                                </div>
                                {entry.description ? (
                                  <div className="max-w-[200px] truncate text-[11px] text-slate-400">
                                    {entry.description}
                                  </div>
                                ) : null}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs font-semibold tabular-nums text-white">
                                {formatBalanceLabel(entry.balance, entry.tierLabel)}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                                {entry.expiryDate ? (
                                  <span
                                    className={
                                      expired ? 'text-rose-400' : 'text-slate-300'
                                    }
                                  >
                                    {entry.expiryDate}
                                  </span>
                                ) : (
                                  <span className="text-slate-500">No expiry</span>
                                )}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                                <span
                                  className={
                                    entry.used || entry.usedCount > 0
                                      ? 'text-violet-300'
                                      : 'text-slate-400'
                                  }
                                >
                                  {entry.used || entry.usedCount > 0
                                    ? `Used (${entry.usedCount})`
                                    : 'Unused'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5">
                                {expired ? (
                                  <span className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Expired
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onToggleRedeemCode(entry.id)}
                                    className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                      entry.enabled
                                        ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                        : 'border-white/[0.12] bg-white/[0.04] text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {entry.enabled ? (
                                      <>
                                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        Active
                                      </>
                                    ) : (
                                      <>
                                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        Inactive
                                      </>
                                    )}
                                  </button>
                                )}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditRedeem(entry)}
                                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/[0.12] bg-[#13101d] px-2.5 text-xs font-medium text-slate-200 hover:border-violet-400/50 hover:text-white"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'redeem',
                                        id: entry.id,
                                        label: entry.code,
                                      })
                                    }
                                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-500/25 bg-[#1b0d14] px-2.5 text-xs font-medium text-rose-200 hover:border-rose-400/50 hover:bg-rose-950/60"
                                  >
                                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}

              {/* Tab 5: Connection Requests */}
              {activeTab === 'requests' ? (
                filteredRequests.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-base font-semibold text-white">
                      {connectionRequests.length === 0
                        ? 'No connection requests submitted yet'
                        : 'No matching connection requests'}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {connectionRequests.length === 0
                        ? 'Submissions from the customer VPN portal will appear here live.'
                        : 'Adjust your search term or status filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-white/[0.07] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                          <th className="px-5 py-3.5">Country</th>
                          <th className="px-5 py-3.5">Submitted IP</th>
                          <th className="px-5 py-3.5">Redeem Code</th>
                          <th className="px-5 py-3.5">IP Code</th>
                          <th className="px-5 py-3.5">Request Date</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-sm">
                        {filteredRequests.map((req) => (
                          <tr
                            key={req.id}
                            className="transition-colors hover:bg-violet-500/[0.05]"
                          >
                            <td className="px-5 py-3.5">
                              <span className="inline-flex items-center gap-2 text-xs font-medium text-white">
                                {req.countryCode ? (
                                  <CountryFlag
                                    code={req.countryCode}
                                    className="h-[15px] w-[22px] shrink-0 overflow-hidden rounded-[2px]"
                                  />
                                ) : null}
                                {req.countryName}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-200">
                              {req.ipAddress || '—'}
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <span className="font-mono text-slate-300">
                                {req.redeemCode || '—'}
                              </span>{' '}
                              <span
                                className={`ml-1 font-medium ${VALIDATION_STYLES[req.redeemValidation]}`}
                              >
                                ({req.redeemValidation})
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              <span className="font-mono text-slate-300">
                                {req.ipCode || '—'}
                              </span>{' '}
                              <span
                                className={`ml-1 font-medium ${VALIDATION_STYLES[req.ipCodeValidation]}`}
                              >
                                ({req.ipCodeValidation})
                              </span>
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-400">
                              {req.requestedAt}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-medium ${REQUEST_STATUS_STYLES[req.status]}`}
                              >
                                {req.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateRequestStatus(
                                      req.id,
                                      req.status === 'Approved'
                                        ? 'Flagged'
                                        : 'Approved'
                                    )
                                  }
                                  className="rounded-lg border border-white/[0.12] bg-[#13101d] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-violet-400/50 hover:text-white"
                                >
                                  {req.status === 'Approved' ? 'Flag' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'request',
                                      id: req.id,
                                      label: `request for ${req.countryName}`,
                                    })
                                  }
                                  aria-label="Delete request"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/25 bg-[#1b0d14] text-rose-200 hover:border-rose-400/50 hover:bg-rose-950/60"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}
            </section>
          </>
        )}
      </div>

      {/* Add / Edit VPN Entry Modal */}
      {vpnFormOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setVpnFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-violet-500/25 bg-[#0b0814] p-6 shadow-2xl shadow-black/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <h2 className="text-base font-semibold text-white">
                {editingVpnId ? 'Edit VPN Entry' : 'Add VPN Entry'}
              </h2>
              <button
                type="button"
                onClick={() => setVpnFormOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveVpn} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Country
                </label>
                <select
                  value={vfCountry}
                  onChange={(e) => setVfCountry(e.target.value as CountryCode)}
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 text-sm text-white focus:border-violet-400 focus:outline-none"
                >
                  {DEMO_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-[#0b0814]">
                      {c.name} — {c.city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  IP Address
                </label>
                <input
                  type="text"
                  value={vfIpAddress}
                  onChange={(e) => {
                    setVfIpAddress(e.target.value);
                    if (vfError) setVfError('');
                  }}
                  placeholder="Enter IP Address"
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm tabular-nums text-white placeholder:font-sans placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  IP Code
                </label>
                <input
                  type="text"
                  list="existing-ip-codes"
                  value={vfIpCode}
                  onChange={(e) => {
                    setVfIpCode(e.target.value);
                    if (vfError) setVfError('');
                  }}
                  placeholder="Enter IP Code (4–14 chars)"
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
                <datalist id="existing-ip-codes">
                  {ipCodes.map((c) => (
                    <option key={c.id} value={c.code} />
                  ))}
                </datalist>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  Status
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVfEnabled(true)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                      vfEnabled
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/[0.1] bg-[#06040a] text-slate-400 hover:text-white'
                    }`}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setVfEnabled(false)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors ${
                      !vfEnabled
                        ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                        : 'border-white/[0.1] bg-[#06040a] text-slate-400 hover:text-white'
                    }`}
                  >
                    Inactive
                  </button>
                </div>
              </div>

              {!editingVpnId ? (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-[#06040a] px-3.5 py-2.5">
                  <span className="text-xs text-slate-300">
                    Also register IP code for portal validation
                  </span>
                  <input
                    type="checkbox"
                    checked={vfSyncIpCode}
                    onChange={(e) => setVfSyncIpCode(e.target.checked)}
                    className="h-4 w-4 accent-violet-500"
                  />
                </label>
              ) : null}

              {vfError ? (
                <p className="text-xs text-rose-400" role="alert">
                  {vfError}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setVpnFormOpen(false)}
                  className="min-h-[40px] rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-400/40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.4)] hover:brightness-110"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add / Edit Redeem Code Modal */}
      {redeemFormOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="redeem-modal-title"
          onClick={() => setRedeemFormOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border border-violet-500/35 bg-[#0b0814] p-6 shadow-[0_0_55px_rgba(139,61,255,0.22),0_28px_70px_rgba(0,0,0,0.88)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Subtle top purple glow line */}
            <div
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/70 to-transparent"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2
                id="redeem-modal-title"
                className="text-lg font-bold tracking-tight text-white"
              >
                {editingRedeemId
                  ? 'Edit Redeem Code'
                  : redeemBulkMode
                    ? 'Add Multiple Redeem Codes'
                    : 'Add Redeem Code'}
              </h2>
              <button
                type="button"
                onClick={() => setRedeemFormOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveRedeem} className="mt-5 space-y-4" noValidate>
              {/* Field 1: Redeem Code (or bulk list in Add Multiple mode) */}
              {redeemBulkMode && !editingRedeemId ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-200">
                      Redeem Codes (one per line or comma-separated)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={rcBulkCount}
                        onChange={(e) =>
                          setRcBulkCount(Number(e.target.value) || 1)
                        }
                        className="w-12 rounded-lg border border-white/[0.12] bg-[#06040a] px-1.5 py-1 text-center font-mono text-[11px] text-white focus:border-violet-400 focus:outline-none"
                        aria-label="Number of codes to generate"
                      />
                      <button
                        type="button"
                        onClick={handleGenerateBulkIntoBox}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-[#1b0f35] px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-900/50"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Generate
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={rcBulkText}
                    onChange={(e) => {
                      setRcBulkText(e.target.value);
                      if (rcError) setRcError('');
                    }}
                    placeholder="e.g. INDOX100"
                    className="w-full rounded-xl border border-white/[0.12] bg-[#06040a] p-3 font-mono text-xs uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="modal-redeem-code"
                    className="mb-1.5 block text-xs font-semibold text-slate-200"
                  >
                    Redeem Code
                  </label>
                  <input
                    id="modal-redeem-code"
                    type="text"
                    value={rcCode}
                    onChange={(e) => {
                      setRcCode(e.target.value);
                      if (rcError) setRcError('');
                    }}
                    placeholder="e.g. INDOX100"
                    className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 transition-colors focus:border-violet-400 focus:outline-none"
                  />
                </div>
              )}

              {/* Field 2: Balance (₹) */}
              <div>
                <label
                  htmlFor="modal-redeem-balance"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
                >
                  Balance (₹)
                </label>
                <input
                  id="modal-redeem-balance"
                  type="number"
                  min="0.01"
                  step="any"
                  inputMode="decimal"
                  value={rcBalance}
                  onChange={(e) => {
                    setRcBalance(e.target.value);
                    if (rcError) setRcError('');
                  }}
                  placeholder="e.g. 100"
                  className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm tabular-nums text-white placeholder:font-sans placeholder:text-slate-500 transition-colors focus:border-violet-400 focus:outline-none"
                />
              </div>

              {/* Field 3: Status two-option segmented control */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-200">
                  Status
                </span>
                <div
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.1] bg-[#06040a] p-1"
                  role="group"
                  aria-label="Redeem code status"
                >
                  <button
                    type="button"
                    onClick={() => setRcEnabled(true)}
                    className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-all ${
                      rcEnabled
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.2)]'
                        : 'border-transparent bg-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setRcEnabled(false)}
                    className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-all ${
                      !rcEnabled
                        ? 'border-white/[0.2] bg-white/[0.08] text-slate-100'
                        : 'border-transparent bg-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    Inactive
                  </button>
                </div>
              </div>

              {/* Field 4: Expiry Date (optional) */}
              <div>
                <label
                  htmlFor="modal-redeem-expiry"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
                >
                  Expiry Date <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="modal-redeem-expiry"
                  type="date"
                  value={rcExpiry}
                  onChange={(e) => {
                    setRcExpiry(e.target.value);
                    if (rcError) setRcError('');
                  }}
                  className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 text-sm text-white [color-scheme:dark] transition-colors focus:border-violet-400 focus:outline-none"
                />
              </div>

              {/* Field 5: Notes (optional) */}
              <div>
                <label
                  htmlFor="modal-redeem-notes"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
                >
                  Notes <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="modal-redeem-notes"
                  type="text"
                  value={rcDesc}
                  onChange={(e) => setRcDesc(e.target.value)}
                  placeholder="e.g. Campaign batch"
                  className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-violet-400 focus:outline-none"
                />
              </div>

              {rcError ? (
                <p
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                  role="alert"
                >
                  {rcError}
                </p>
              ) : null}

              {/* Bottom buttons aligned right */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRedeemFormOpen(false)}
                  className="min-h-[42px] rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/40 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(147,51,234,0.5)] transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  {editingRedeemId
                    ? 'Update Redeem Code'
                    : redeemBulkMode
                      ? 'Add Redeem Codes'
                      : 'Add Redeem Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add / Edit IP Code Modal */}
      {ipFormOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setIpFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-violet-500/25 bg-[#0b0814] p-6 shadow-2xl shadow-black/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <h2 className="text-base font-semibold text-white">
                {editingIpId ? 'Edit IP Code' : 'Add IP Code'}
              </h2>
              <button
                type="button"
                onClick={() => setIpFormOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveIp} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  IP Code
                </label>
                <input
                  type="text"
                  value={ipcCode}
                  onChange={(e) => {
                    setIpcCode(e.target.value);
                    if (ipcError) setIpcError('');
                  }}
                  placeholder="Enter IP Code (4–14 chars)"
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Country
                </label>
                <select
                  value={ipcCountry}
                  onChange={(e) => setIpcCountry(e.target.value as CountryCode)}
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 text-sm text-white focus:border-violet-400 focus:outline-none"
                >
                  {DEMO_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-[#0b0814]">
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Label / Note
                </label>
                <input
                  type="text"
                  value={ipcLabel}
                  onChange={(e) => {
                    setIpcLabel(e.target.value);
                    if (ipcError) setIpcError('');
                  }}
                  placeholder="Enter label"
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-[#06040a] px-3.5 py-2.5">
                <span className="text-xs font-medium text-slate-200">
                  Active for validation
                </span>
                <input
                  type="checkbox"
                  checked={ipcEnabled}
                  onChange={(e) => setIpcEnabled(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
              </label>

              {ipcError ? (
                <p className="text-xs text-rose-400" role="alert">
                  {ipcError}
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIpFormOpen(false)}
                  className="min-h-[40px] rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-400/40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.4)] hover:brightness-110"
                >
                  {editingIpId ? 'Save Changes' : 'Save IP Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Confirmation Dialog for every Delete action */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Confirm Deletion"
        description={`Are you sure you want to permanently remove "${pendingDelete?.label ?? ''}"? This cannot be undone and immediately updates the portal.`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
