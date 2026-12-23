/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdminAccount,
  CodeValidationBadge,
  ConnectionRequest,
  ConnectionStatus,
  CountryNode,
  FormErrors,
  IpCodeResult,
  ManagedIpCode,
  ManagedRedeemCode,
  PaymentAuditEntry,
  PaymentRequest,
  PaymentSettings,
  RedeemResult,
  RequestStatus,
  SaveResult,
  ScreenMode,
  ToastItem,
  ToastType,
  VpnEntry,
} from './types/vpn';
import { DEMO_COUNTRIES } from './data/countries';
import {
  isRedeemCodeExpired,
  isValidIpAddress,
  validateDemoRedeemCode,
  validateManagedIpCode,
} from './data/redeemCodes';
import {
  ensureDefaultAdminAccounts,
  loadPaymentSettings,
  loadStoredArray,
  saveStoredValue,
  STORAGE_KEYS,
} from './utils/storage';
import { IndoVpnCard } from './components/IndoVpnCard';
import { PaymentScreen } from './components/PaymentScreen';
import { ToastContainer } from './components/ToastContainer';
import { AdminLogin } from './components/AdminLogin';
import { AdminDashboard } from './components/AdminDashboard';

const INITIAL_REDEEM: RedeemResult = {
  status: 'none',
  code: '',
  tierLabel: 'Not Applied',
  message: '',
};

const INITIAL_IP_CODE_RESULT: IpCodeResult = {
  status: 'none',
  code: '',
  message: '',
};

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatRequestTimestamp(): string {
  const now = new Date();
  return `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function App() {
  // Screen navigation & demo admin session state (strictly in React memory)
  const [screenMode, setScreenMode] = useState<ScreenMode>('site');
  const [currentAdmin, setCurrentAdmin] = useState<AdminAccount | null>(null);

  // Admin-managed registries loaded strictly from storage (start completely empty)
  const [vpnEntries, setVpnEntries] = useState<VpnEntry[]>(() =>
    loadStoredArray<VpnEntry>(STORAGE_KEYS.vpnEntries)
  );
  const [redeemCodes, setRedeemCodes] = useState<ManagedRedeemCode[]>(() =>
    loadStoredArray<ManagedRedeemCode>(STORAGE_KEYS.redeemCodes)
  );
  const [ipCodes, setIpCodes] = useState<ManagedIpCode[]>(() =>
    loadStoredArray<ManagedIpCode>(STORAGE_KEYS.ipCodes)
  );
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>(() =>
    ensureDefaultAdminAccounts()
  );
  const [connectionRequests, setConnectionRequests] = useState<
    ConnectionRequest[]
  >(() => loadStoredArray<ConnectionRequest>(STORAGE_KEYS.requests));
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() =>
    loadPaymentSettings()
  );
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>(() =>
    loadStoredArray<PaymentRequest>(STORAGE_KEYS.paymentRequests)
  );
  const [activeOrder, setActiveOrder] = useState<{
    orderId: string;
    country: CountryNode;
    ipAddress: string;
    redeemCode: string;
    ipCode: string;
  } | null>(null);

  // Demo configuration state (strictly in React memory; never written to localStorage)
  const [selectedCountry, setSelectedCountry] = useState<CountryNode | null>(
    null
  );
  const [ipAddress, setIpAddress] = useState<string>('');
  const [ipCode, setIpCode] = useState<string>('');
  const [ipCodeResult, setIpCodeResult] = useState<IpCodeResult>(
    INITIAL_IP_CODE_RESULT
  );
  const [isValidatingIpCode, setIsValidatingIpCode] = useState<boolean>(false);
  const [redeemInput, setRedeemInput] = useState<string>('');
  const [redeemResult, setRedeemResult] = useState<RedeemResult>(INITIAL_REDEEM);
  const [isValidatingRedeem, setIsValidatingRedeem] = useState<boolean>(false);
  const [errors, setErrors] = useState<FormErrors>({});

  // Connection simulation state
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [connectingStep, setConnectingStep] = useState<string>('');
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [failureReason, setFailureReason] = useState<string>('');

  // UX feedback state
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Refs for cleanup of async timers
  const connectTimersRef = useRef<number[]>([]);
  const toastTimersRef = useRef<Record<string, number>>({});
  const redeemDebounceRef = useRef<number | null>(null);
  const redeemCheckTimerRef = useRef<number | null>(null);
  const lastValidatedRedeemRef = useRef<string>('');
  const inFlightRedeemRef = useRef<string>('');
  const ipDebounceRef = useRef<number | null>(null);
  const ipCheckTimerRef = useRef<number | null>(null);
  const lastValidatedIpRef = useRef<string>('');
  const inFlightIpRef = useRef<string>('');

  const clearConnectTimers = useCallback(() => {
    connectTimersRef.current.forEach((id) => window.clearTimeout(id));
    connectTimersRef.current = [];
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = createId();
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
      toastTimersRef.current[id] = timer;
    },
    [dismissToast]
  );

  const commitStoredArray = useCallback(
    <T,>(
      storageKey: string,
      next: T[],
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ): boolean => {
      const result = saveStoredValue(storageKey, next);
      if (!result.ok) {
        addToast(
          'error',
          'Save failed',
          result.error || 'Could not persist changes to browser storage.'
        );
        return false;
      }
      setter(next);
      return true;
    },
    [addToast]
  );

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearConnectTimers();
      if (redeemDebounceRef.current) {
        window.clearTimeout(redeemDebounceRef.current);
      }
      if (redeemCheckTimerRef.current) {
        window.clearTimeout(redeemCheckTimerRef.current);
      }
      if (ipDebounceRef.current) {
        window.clearTimeout(ipDebounceRef.current);
      }
      if (ipCheckTimerRef.current) {
        window.clearTimeout(ipCheckTimerRef.current);
      }
      Object.values(toastTimersRef.current).forEach((timer) =>
        window.clearTimeout(timer)
      );
    };
  }, [clearConnectTimers]);

  // Increment live duration timer when simulated connection is active
  useEffect(() => {
    if (status !== 'connected') return;
    const interval = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const handleSelectCountry = useCallback(
    (country: CountryNode) => {
      setSelectedCountry(country);
      setErrors((prev) => ({ ...prev, country: undefined }));
      if (status === 'failed') {
        setStatus('disconnected');
        setFailureReason('');
      }
      addToast(
        'info',
        `${country.name} selected`,
        `Sample profile: ${country.city} · ${country.demoIp}`
      );
    },
    [addToast, status]
  );

  const handleChangeIpAddress = useCallback(
    (value: string) => {
      setIpAddress(value);
      if (errors.ipAddress) {
        setErrors((prev) => ({ ...prev, ipAddress: undefined }));
      }
      if (status === 'failed') {
        setStatus('disconnected');
        setFailureReason('');
      }
    },
    [errors.ipAddress, status]
  );

  const runIpCodeValidation = useCallback(
    (rawValue: string) => {
      const normalized = rawValue.trim().toUpperCase();
      if (!normalized) {
        setIsValidatingIpCode(false);
        inFlightIpRef.current = '';
        lastValidatedIpRef.current = '';
        setIpCodeResult(INITIAL_IP_CODE_RESULT);
        return;
      }

      if (
        inFlightIpRef.current === normalized ||
        lastValidatedIpRef.current === normalized
      ) {
        return;
      }

      if (ipCheckTimerRef.current) {
        window.clearTimeout(ipCheckTimerRef.current);
      }

      inFlightIpRef.current = normalized;
      setIsValidatingIpCode(true);

      ipCheckTimerRef.current = window.setTimeout(() => {
        const check = validateManagedIpCode(normalized, ipCodes);
        inFlightIpRef.current = '';
        lastValidatedIpRef.current = normalized;
        setIsValidatingIpCode(false);

        if (check.valid && check.matched) {
          setIpCodeResult({
            status: 'valid',
            code: check.matched.code,
            message: '',
          });
          setErrors((prev) => ({ ...prev, ipCode: undefined }));
        } else {
          setIpCodeResult({
            status: 'invalid',
            code: normalized,
            message: check.error || 'Invalid or inactive IP code.',
          });
        }
      }, 260);
    },
    [ipCodes]
  );

  const handleChangeIpCode = useCallback(
    (value: string) => {
      setIpCode(value);
      const normalized = value.trim().toUpperCase();

      if (ipDebounceRef.current) {
        window.clearTimeout(ipDebounceRef.current);
        ipDebounceRef.current = null;
      }
      if (ipCheckTimerRef.current) {
        window.clearTimeout(ipCheckTimerRef.current);
        ipCheckTimerRef.current = null;
        inFlightIpRef.current = '';
        setIsValidatingIpCode(false);
      }

      if (errors.ipCode) {
        setErrors((prev) => ({ ...prev, ipCode: undefined }));
      }
      if (status === 'failed') {
        setStatus('disconnected');
        setFailureReason('');
      }

      if (!normalized) {
        lastValidatedIpRef.current = '';
        setIpCodeResult(INITIAL_IP_CODE_RESULT);
        return;
      }

      if (normalized !== lastValidatedIpRef.current) {
        setIpCodeResult(INITIAL_IP_CODE_RESULT);
      }

      if (normalized.length >= 4) {
        ipDebounceRef.current = window.setTimeout(() => {
          runIpCodeValidation(normalized);
        }, 420);
      }
    },
    [errors.ipCode, runIpCodeValidation, status]
  );

  // Immediately revalidate a verified IP code if admin disables, edits, or deletes it
  useEffect(() => {
    if (ipCodeResult.status !== 'valid' || !ipCodeResult.code) return;
    const latest = validateManagedIpCode(ipCodeResult.code, ipCodes);
    if (!latest.valid) {
      setIpCodeResult({
        status: 'invalid',
        code: ipCodeResult.code,
        message: latest.error || 'This IP code is no longer active.',
      });
    }
  }, [ipCodeResult, ipCodes]);

  const runRedeemValidation = useCallback(
    (rawValue: string, showToast: boolean) => {
      const normalized = rawValue.trim().toUpperCase();
      if (!normalized) {
        setIsValidatingRedeem(false);
        inFlightRedeemRef.current = '';
        lastValidatedRedeemRef.current = '';
        setRedeemResult(INITIAL_REDEEM);
        if (showToast) {
          addToast(
            'error',
            'Redeem code required',
            'Please enter a redeem code before applying.'
          );
        }
        return;
      }

      // Prevent duplicate concurrent validation requests for the same code
      if (inFlightRedeemRef.current === normalized) {
        return;
      }
      // Skip duplicate automatic validation if already validated unchanged
      if (!showToast && lastValidatedRedeemRef.current === normalized) {
        return;
      }

      if (redeemCheckTimerRef.current) {
        window.clearTimeout(redeemCheckTimerRef.current);
      }

      inFlightRedeemRef.current = normalized;
      setIsValidatingRedeem(true);

      redeemCheckTimerRef.current = window.setTimeout(() => {
        const result = validateDemoRedeemCode(normalized, redeemCodes);
        inFlightRedeemRef.current = '';
        lastValidatedRedeemRef.current = normalized;
        setIsValidatingRedeem(false);
        setRedeemResult(result);

        if (result.status === 'valid') {
          setRedeemInput(result.code);
          if (showToast) {
            addToast(
              'success',
              'Redeem code verified',
              `Available balance: ${result.tierLabel}`
            );
          }
        } else if (showToast) {
          addToast('error', 'Redeem code invalid', result.message);
        }
      }, 280);
    },
    [addToast, redeemCodes]
  );

  const handleChangeRedeemInput = useCallback(
    (value: string) => {
      setRedeemInput(value);
      const normalized = value.trim().toUpperCase();

      if (redeemDebounceRef.current) {
        window.clearTimeout(redeemDebounceRef.current);
        redeemDebounceRef.current = null;
      }
      if (redeemCheckTimerRef.current) {
        window.clearTimeout(redeemCheckTimerRef.current);
        redeemCheckTimerRef.current = null;
        inFlightRedeemRef.current = '';
        setIsValidatingRedeem(false);
      }

      if (!normalized) {
        lastValidatedRedeemRef.current = '';
        setRedeemResult(INITIAL_REDEEM);
        return;
      }

      if (normalized !== lastValidatedRedeemRef.current) {
        setRedeemResult(INITIAL_REDEEM);
      }

      if (normalized.length >= 3) {
        redeemDebounceRef.current = window.setTimeout(() => {
          runRedeemValidation(normalized, false);
        }, 420);
      }
    },
    [runRedeemValidation]
  );

  // Immediately revalidate an applied redeem code if admin disables, edits, expires, or deletes it
  useEffect(() => {
    if (redeemResult.status !== 'valid' || !redeemResult.code) return;
    const latest = validateDemoRedeemCode(redeemResult.code, redeemCodes);
    if (
      latest.status !== redeemResult.status ||
      latest.tierLabel !== redeemResult.tierLabel ||
      latest.balance !== redeemResult.balance ||
      latest.message !== redeemResult.message
    ) {
      setRedeemResult(latest);
    }
  }, [redeemCodes, redeemResult]);

  const handleApplyRedeem = useCallback(() => {
    if (redeemDebounceRef.current) {
      window.clearTimeout(redeemDebounceRef.current);
      redeemDebounceRef.current = null;
    }
    runRedeemValidation(redeemInput, true);
  }, [redeemInput, runRedeemValidation]);

  const validateBeforeConnect = useCallback((): boolean => {
    const nextErrors: FormErrors = {};

    if (!selectedCountry) {
      nextErrors.country = 'Please select a country before connecting.';
    }

    const trimmedIp = ipAddress.trim();
    if (!trimmedIp) {
      nextErrors.ipAddress = 'IP address is required to connect.';
    } else if (!isValidIpAddress(trimmedIp)) {
      nextErrors.ipAddress = 'Enter a valid IPv4 or IPv6 address.';
    }

    // Validate redeem code live against Admin Panel config when entered
    const trimmedRedeem = redeemInput.trim();
    if (trimmedRedeem) {
      const redeemCheck = validateDemoRedeemCode(trimmedRedeem, redeemCodes);
      lastValidatedRedeemRef.current = trimmedRedeem.toUpperCase();
      setRedeemResult(redeemCheck);
      if (redeemCheck.status !== 'valid') {
        nextErrors.redeemCode = redeemCheck.message;
      }
    } else if (redeemResult.status === 'invalid') {
      lastValidatedRedeemRef.current = '';
      setRedeemResult(INITIAL_REDEEM);
    }

    const normalizedIpCode = ipCode.trim().toUpperCase();
    const ipCodeCheck = validateManagedIpCode(normalizedIpCode, ipCodes);
    if (!ipCodeCheck.valid) {
      nextErrors.ipCode = ipCodeCheck.error;
      setIpCodeResult({
        status: 'invalid',
        code: normalizedIpCode,
        message: ipCodeCheck.error || 'Invalid IP code.',
      });
      lastValidatedIpRef.current = normalizedIpCode;
    } else if (ipCodeCheck.matched) {
      setIpCodeResult({
        status: 'valid',
        code: ipCodeCheck.matched.code,
        message: '',
      });
      lastValidatedIpRef.current = ipCodeCheck.matched.code;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }, [ipAddress, ipCode, ipCodes, redeemCodes, redeemInput, redeemResult.status, selectedCountry]);

  const handlePrimaryConnectionAction = useCallback(() => {
    if (status === 'connecting') return;

    if (status === 'connected') {
      clearConnectTimers();
      const finishedDuration = durationSeconds;
      setStatus('disconnected');
      setConnectingStep('');
      setDurationSeconds(0);
      addToast(
        'info',
        'Demo session disconnected',
        `Ended simulated session after ${finishedDuration}s.`
      );
      return;
    }

    const evaluateValidationBadges = (): {
      redeemBadge: CodeValidationBadge;
      ipCodeBadge: CodeValidationBadge;
    } => {
      const trimmedRedeem = redeemInput.trim().toUpperCase();
      let redeemBadge: CodeValidationBadge = 'None';
      if (trimmedRedeem) {
        const matchedRedeem = redeemCodes.find(
          (c) => c.code.trim().toUpperCase() === trimmedRedeem
        );
        if (!matchedRedeem) redeemBadge = 'Invalid';
        else if (!matchedRedeem.enabled) redeemBadge = 'Disabled';
        else if (isRedeemCodeExpired(matchedRedeem.expiryDate))
          redeemBadge = 'Invalid';
        else redeemBadge = 'Valid';
      }

      const trimmedIpCode = ipCode.trim().toUpperCase();
      let ipCodeBadge: CodeValidationBadge = 'Invalid';
      const matchedIp = ipCodes.find(
        (c) => c.code.trim().toUpperCase() === trimmedIpCode
      );
      if (matchedIp) {
        ipCodeBadge = matchedIp.enabled ? 'Valid' : 'Disabled';
      }

      return { redeemBadge, ipCodeBadge };
    };

    const isValidSubmission = validateBeforeConnect();
    const { redeemBadge, ipCodeBadge } = evaluateValidationBadges();

    // Always capture real customer submission in Connection Requests
    const newRequest: ConnectionRequest = {
      id: `req-${createId()}`,
      countryCode: selectedCountry ? selectedCountry.code : null,
      countryName: selectedCountry ? selectedCountry.name : 'Not Selected',
      ipAddress: ipAddress.trim(),
      redeemCode: redeemInput.trim().toUpperCase(),
      redeemValidation: redeemBadge,
      ipCode: ipCode.trim().toUpperCase(),
      ipCodeValidation: ipCodeBadge,
      requestedAt: formatRequestTimestamp(),
      status: isValidSubmission && selectedCountry ? 'Connected' : 'Rejected',
    };
    const nextRequests = [newRequest, ...connectionRequests];
    if (saveStoredValue(STORAGE_KEYS.requests, nextRequests).ok) {
      setConnectionRequests(nextRequests);
    }

    if (!isValidSubmission || !selectedCountry) {
      addToast(
        'error',
        'Check your configuration',
        'Complete all required demo fields with valid values.'
      );
      return;
    }

    // Track actual redeem code usage when configuration passes validation
    if (redeemBadge === 'Valid') {
      const upperRedeem = redeemInput.trim().toUpperCase();
      const nextCodes = redeemCodes.map((item) =>
        item.code.trim().toUpperCase() === upperRedeem
          ? { ...item, used: true, usedCount: item.usedCount + 1 }
          : item
      );
      if (saveStoredValue(STORAGE_KEYS.redeemCodes, nextCodes).ok) {
        setRedeemCodes(nextCodes);
      }
    }

    // Open Payment Screen before proceeding to simulated tunnel state
    const orderId = `INDX-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    setActiveOrder({
      orderId,
      country: selectedCountry,
      ipAddress: ipAddress.trim(),
      redeemCode: redeemInput.trim().toUpperCase(),
      ipCode: ipCode.trim().toUpperCase(),
    });
  }, [
    addToast,
    clearConnectTimers,
    connectionRequests,
    durationSeconds,
    ipAddress,
    ipCode,
    ipCodes,
    redeemCodes,
    redeemInput,
    selectedCountry,
    status,
    validateBeforeConnect,
  ]);

  const handleBrandClick = useCallback(() => {
    if (currentAdmin) {
      setScreenMode(screenMode === 'admin-dashboard' ? 'site' : 'admin-dashboard');
    } else {
      setScreenMode(screenMode === 'admin-login' ? 'site' : 'admin-login');
    }
  }, [currentAdmin, screenMode]);

  const handleAdminLoginSuccess = useCallback(
    (admin: AdminAccount) => {
      setCurrentAdmin(admin);
      setScreenMode('admin-dashboard');
      addToast(
        'success',
        `Welcome, ${admin.username}`,
        'Changes made here immediately update VPN portal validation.'
      );
    },
    [addToast]
  );

  const handleSetupFirstAdmin = useCallback(
    (account: AdminAccount) => {
      if (!commitStoredArray(STORAGE_KEYS.admins, [account], setAdminAccounts)) {
        return;
      }
      setCurrentAdmin(account);
      setScreenMode('admin-dashboard');
      addToast(
        'success',
        'Admin account created',
        `Signed in as ${account.username} (${account.adminId}).`
      );
    },
    [addToast, commitStoredArray]
  );

  const handleAdminLogout = useCallback(() => {
    setCurrentAdmin(null);
    setScreenMode('site');
    addToast('info', 'Signed out', 'Returned to the customer portal.');
  }, [addToast]);

  // Admin VPN Entry CRUD handlers
  const handleAddVpnEntry = useCallback(
    (entry: Omit<VpnEntry, 'id' | 'createdAt'>, alsoSaveIpCode: boolean) => {
      const created: VpnEntry = {
        ...entry,
        id: `vpn-${createId()}`,
        createdAt: todayDateString(),
      };
      const nextEntries = [created, ...vpnEntries];
      if (!commitStoredArray(STORAGE_KEYS.vpnEntries, nextEntries, setVpnEntries)) {
        return;
      }

      if (alsoSaveIpCode) {
        const upperCode = created.ipCode.trim().toUpperCase();
        const exists = ipCodes.some(
          (item) => item.code.trim().toUpperCase() === upperCode
        );
        if (!exists) {
          const syncedIpCode: ManagedIpCode = {
            id: `ipc-${createId()}`,
            code: upperCode,
            countryCode: created.countryCode,
            label: `${created.countryName} Entry`,
            enabled: created.enabled,
            createdAt: todayDateString(),
          };
          commitStoredArray(
            STORAGE_KEYS.ipCodes,
            [syncedIpCode, ...ipCodes],
            setIpCodes
          );
        }
      }

      addToast(
        'success',
        'VPN entry added',
        `${created.countryName} (${created.ipAddress}) saved.`
      );
    },
    [addToast, commitStoredArray, ipCodes, vpnEntries]
  );

  const handleUpdateVpnEntry = useCallback(
    (id: string, patch: Omit<VpnEntry, 'id' | 'createdAt'>) => {
      const nextEntries = vpnEntries.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      );
      if (!commitStoredArray(STORAGE_KEYS.vpnEntries, nextEntries, setVpnEntries)) {
        return;
      }
      addToast(
        'success',
        'VPN entry updated',
        `${patch.countryName} (${patch.ipAddress}) saved.`
      );
    },
    [addToast, commitStoredArray, vpnEntries]
  );

  const handleToggleVpnEntry = useCallback(
    (id: string) => {
      const target = vpnEntries.find((item) => item.id === id);
      if (!target) return;
      const nextEntries = vpnEntries.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      );
      if (!commitStoredArray(STORAGE_KEYS.vpnEntries, nextEntries, setVpnEntries)) {
        return;
      }
      addToast(
        'info',
        target.enabled ? 'VPN entry deactivated' : 'VPN entry activated',
        `${target.countryName} (${target.ipAddress}) updated.`
      );
    },
    [addToast, commitStoredArray, vpnEntries]
  );

  const handleDeleteVpnEntry = useCallback(
    (id: string) => {
      const target = vpnEntries.find((item) => item.id === id);
      if (!target) return;
      const nextEntries = vpnEntries.filter((item) => item.id !== id);
      if (!commitStoredArray(STORAGE_KEYS.vpnEntries, nextEntries, setVpnEntries)) {
        return;
      }
      addToast(
        'info',
        'VPN entry deleted',
        `${target.countryName} (${target.ipAddress}) removed.`
      );
    },
    [addToast, commitStoredArray, vpnEntries]
  );

  // Admin Redeem Code CRUD handlers
  const handleAddRedeemCode = useCallback(
    (
      entry: Omit<ManagedRedeemCode, 'id' | 'createdAt' | 'used' | 'usedCount'>
    ): SaveResult => {
      const normalizedCode = entry.code.trim().toUpperCase();
      const duplicate = redeemCodes.some(
        (item) => item.code.trim().toUpperCase() === normalizedCode
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'That redeem code already exists.',
        };
      }
      const created: ManagedRedeemCode = {
        ...entry,
        code: normalizedCode,
        id: `rc-${createId()}`,
        used: false,
        usedCount: 0,
        createdAt: todayDateString(),
      };
      const nextCodes = [created, ...redeemCodes];
      const saveResult = saveStoredValue(STORAGE_KEYS.redeemCodes, nextCodes);
      if (!saveResult.ok) {
        const msg =
          saveResult.error || 'Could not persist redeem code to storage.';
        addToast('error', 'Save failed', msg);
        return { ok: false, error: msg };
      }
      setRedeemCodes(nextCodes);
      addToast(
        'success',
        'Redeem code added',
        `${created.code} is now ${created.enabled ? 'active' : 'inactive'}.`
      );
      return { ok: true };
    },
    [addToast, redeemCodes]
  );

  const handleBulkAddRedeemCodes = useCallback(
    (
      entries: Omit<
        ManagedRedeemCode,
        'id' | 'createdAt' | 'used' | 'usedCount'
      >[]
    ): SaveResult => {
      const created: ManagedRedeemCode[] = entries.map((entry, idx) => ({
        ...entry,
        code: entry.code.trim().toUpperCase(),
        id: `rc-${createId()}-${idx}`,
        used: false,
        usedCount: 0,
        createdAt: todayDateString(),
      }));
      const nextCodes = [...created, ...redeemCodes];
      const saveResult = saveStoredValue(STORAGE_KEYS.redeemCodes, nextCodes);
      if (!saveResult.ok) {
        const msg =
          saveResult.error || 'Could not persist redeem codes to storage.';
        addToast('error', 'Save failed', msg);
        return { ok: false, error: msg };
      }
      setRedeemCodes(nextCodes);
      addToast(
        'success',
        `${created.length} redeem codes added`,
        'All new codes are ready for live portal validation.'
      );
      return { ok: true };
    },
    [addToast, redeemCodes]
  );

  const handleUpdateRedeemCode = useCallback(
    (
      id: string,
      patch: {
        code: string;
        balance?: number;
        expiryDate?: string;
        tierLabel: string;
        description: string;
        enabled: boolean;
      }
    ): SaveResult => {
      const normalizedCode = patch.code.trim().toUpperCase();
      const duplicate = redeemCodes.some(
        (item) =>
          item.id !== id && item.code.trim().toUpperCase() === normalizedCode
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'Another redeem code already uses that code.',
        };
      }
      const nextCodes = redeemCodes.map((item) =>
        item.id === id ? { ...item, ...patch, code: normalizedCode } : item
      );
      const saveResult = saveStoredValue(STORAGE_KEYS.redeemCodes, nextCodes);
      if (!saveResult.ok) {
        const msg =
          saveResult.error || 'Could not update redeem code in storage.';
        addToast('error', 'Update failed', msg);
        return { ok: false, error: msg };
      }
      setRedeemCodes(nextCodes);
      addToast('success', 'Redeem code updated', `${normalizedCode} saved.`);
      return { ok: true };
    },
    [addToast, redeemCodes]
  );

  const handleToggleRedeemCode = useCallback(
    (id: string) => {
      const target = redeemCodes.find((item) => item.id === id);
      if (!target) return;
      const nextCodes = redeemCodes.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      );
      if (
        !commitStoredArray(STORAGE_KEYS.redeemCodes, nextCodes, setRedeemCodes)
      ) {
        return;
      }
      addToast(
        'info',
        target.enabled ? 'Redeem code disabled' : 'Redeem code enabled',
        `${target.code} updated immediately.`
      );
    },
    [addToast, commitStoredArray, redeemCodes]
  );

  const handleDeleteRedeemCode = useCallback(
    (id: string) => {
      const target = redeemCodes.find((item) => item.id === id);
      if (!target) return;
      const nextCodes = redeemCodes.filter((item) => item.id !== id);
      if (
        !commitStoredArray(STORAGE_KEYS.redeemCodes, nextCodes, setRedeemCodes)
      ) {
        return;
      }
      addToast('info', 'Redeem code deleted', `${target.code} removed.`);
    },
    [addToast, commitStoredArray, redeemCodes]
  );

  // Admin IP Code CRUD handlers
  const handleAddIpCode = useCallback(
    (entry: Omit<ManagedIpCode, 'id' | 'createdAt'>) => {
      const created: ManagedIpCode = {
        ...entry,
        id: `ipc-${createId()}`,
        createdAt: todayDateString(),
      };
      const nextIpCodes = [created, ...ipCodes];
      if (!commitStoredArray(STORAGE_KEYS.ipCodes, nextIpCodes, setIpCodes)) {
        return;
      }
      addToast(
        'success',
        'IP code added',
        `${created.code} is now ${created.enabled ? 'active' : 'disabled'}.`
      );
    },
    [addToast, commitStoredArray, ipCodes]
  );

  const handleUpdateIpCode = useCallback(
    (id: string, patch: Omit<ManagedIpCode, 'id' | 'createdAt'>) => {
      const nextIpCodes = ipCodes.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      );
      if (!commitStoredArray(STORAGE_KEYS.ipCodes, nextIpCodes, setIpCodes)) {
        return;
      }
      addToast('success', 'IP code updated', `${patch.code} saved.`);
    },
    [addToast, commitStoredArray, ipCodes]
  );

  const handleToggleIpCode = useCallback(
    (id: string) => {
      const target = ipCodes.find((item) => item.id === id);
      if (!target) return;
      const nextIpCodes = ipCodes.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      );
      if (!commitStoredArray(STORAGE_KEYS.ipCodes, nextIpCodes, setIpCodes)) {
        return;
      }
      addToast(
        'info',
        target.enabled ? 'IP code disabled' : 'IP code enabled',
        `${target.code} updated immediately.`
      );
    },
    [addToast, commitStoredArray, ipCodes]
  );

  const handleDeleteIpCode = useCallback(
    (id: string) => {
      const target = ipCodes.find((item) => item.id === id);
      if (!target) return;
      const nextIpCodes = ipCodes.filter((item) => item.id !== id);
      if (!commitStoredArray(STORAGE_KEYS.ipCodes, nextIpCodes, setIpCodes)) {
        return;
      }
      addToast('info', 'IP code deleted', `${target.code} removed.`);
    },
    [addToast, commitStoredArray, ipCodes]
  );

  // Admin Accounts CRUD handlers
  const handleAddAdmin = useCallback(
    (entry: Omit<AdminAccount, 'id' | 'createdAt'>) => {
      const created: AdminAccount = {
        ...entry,
        id: `adm-${createId()}`,
        createdAt: todayDateString(),
      };
      const nextAdmins = [...adminAccounts, created];
      if (!commitStoredArray(STORAGE_KEYS.admins, nextAdmins, setAdminAccounts)) {
        return;
      }
      addToast(
        'success',
        'Admin account added',
        `${created.adminId} (${created.username}) created.`
      );
    },
    [addToast, adminAccounts, commitStoredArray]
  );

  const handleUpdateAdmin = useCallback(
    (id: string, patch: Omit<AdminAccount, 'id' | 'createdAt'>) => {
      const nextAdmins = adminAccounts.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      );
      if (!commitStoredArray(STORAGE_KEYS.admins, nextAdmins, setAdminAccounts)) {
        return;
      }
      if (currentAdmin?.id === id) {
        setCurrentAdmin((prev) => (prev ? { ...prev, ...patch } : prev));
      }
      addToast('success', 'Admin account updated', `${patch.username} saved.`);
    },
    [addToast, adminAccounts, commitStoredArray, currentAdmin?.id]
  );

  const handleToggleAdmin = useCallback(
    (id: string) => {
      if (currentAdmin?.id === id) return;
      const target = adminAccounts.find((a) => a.id === id);
      if (!target) return;
      const nextAdmins = adminAccounts.map((item) =>
        item.id === id ? { ...item, active: !item.active } : item
      );
      if (!commitStoredArray(STORAGE_KEYS.admins, nextAdmins, setAdminAccounts)) {
        return;
      }
      addToast(
        'info',
        target.active ? 'Admin disabled' : 'Admin activated',
        `${target.username} updated.`
      );
    },
    [addToast, adminAccounts, commitStoredArray, currentAdmin?.id]
  );

  const handleDeleteAdmin = useCallback(
    (id: string) => {
      if (currentAdmin?.id === id) return;
      const target = adminAccounts.find((a) => a.id === id);
      if (!target) return;
      const nextAdmins = adminAccounts.filter((item) => item.id !== id);
      if (!commitStoredArray(STORAGE_KEYS.admins, nextAdmins, setAdminAccounts)) {
        return;
      }
      addToast('info', 'Admin removed', `${target.username} removed.`);
    },
    [addToast, adminAccounts, commitStoredArray, currentAdmin?.id]
  );

  // Connection Requests handlers
  const handleUpdateRequestStatus = useCallback(
    (id: string, nextStatus: RequestStatus) => {
      const nextRequests = connectionRequests.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item
      );
      if (
        !commitStoredArray(
          STORAGE_KEYS.requests,
          nextRequests,
          setConnectionRequests
        )
      ) {
        return;
      }
      addToast('info', 'Request updated', `Status set to ${nextStatus}.`);
    },
    [addToast, commitStoredArray, connectionRequests]
  );

  const handleDeleteRequest = useCallback(
    (id: string) => {
      const nextRequests = connectionRequests.filter((item) => item.id !== id);
      if (
        !commitStoredArray(
          STORAGE_KEYS.requests,
          nextRequests,
          setConnectionRequests
        )
      ) {
        return;
      }
      addToast('info', 'Request removed', 'Connection request deleted.');
    },
    [addToast, commitStoredArray, connectionRequests]
  );

  // Payment Settings & Verification Handlers
  const handleSavePaymentSettings = useCallback(
    (next: PaymentSettings): SaveResult => {
      const res = saveStoredValue(STORAGE_KEYS.paymentSettings, next);
      if (!res.ok) {
        const msg = res.error || 'Could not save payment settings.';
        addToast('error', 'Save failed', msg);
        return { ok: false, error: msg };
      }
      setPaymentSettings(next);
      addToast(
        'success',
        'Payment settings saved',
        next.qrImageDataUrl
          ? 'Updated QR code is now active on the customer payment screen.'
          : 'Payment configuration updated.'
      );
      return { ok: true };
    },
    [addToast]
  );

  const handleSubmitPaymentReference = useCallback(
    (referenceId: string): SaveResult => {
      if (!activeOrder) {
        return { ok: false, error: 'No active order found.' };
      }
      if (!paymentSettings.paymentEnabled) {
        return {
          ok: false,
          error: 'Payments are currently disabled by an administrator.',
        };
      }
      if (!paymentSettings.qrImageDataUrl) {
        return {
          ok: false,
          error: 'No payment QR code is currently configured.',
        };
      }

      const normalizedRef = referenceId.trim().toUpperCase();
      // Prevent duplicate reference ID submission across pending or verified orders
      const duplicateRef = paymentRequests.some(
        (req) =>
          req.orderId !== activeOrder.orderId &&
          req.status !== 'Rejected' &&
          req.referenceId.trim().toUpperCase() === normalizedRef
      );
      if (duplicateRef) {
        return {
          ok: false,
          error: 'This payment reference ID has already been submitted.',
        };
      }

      // Prevent duplicate processing on an already paid order
      const existingOrder = paymentRequests.find(
        (req) => req.orderId === activeOrder.orderId
      );
      if (existingOrder?.status === 'PAID') {
        return {
          ok: false,
          error: 'This order is already verified and marked PAID.',
        };
      }

      const timestamp = formatRequestTimestamp();
      const auditEntry: PaymentAuditEntry = {
        id: `aud-${createId()}`,
        action: existingOrder
          ? 'Resubmitted payment reference'
          : 'Payment reference submitted',
        status: 'Pending',
        actor: 'Customer',
        timestamp,
      };

      const nextList: PaymentRequest[] = existingOrder
        ? paymentRequests.map((req) =>
            req.orderId === activeOrder.orderId
              ? {
                  ...req,
                  referenceId: normalizedRef,
                  status: 'Pending',
                  updatedAt: timestamp,
                  auditLog: [auditEntry, ...req.auditLog],
                }
              : req
          )
        : [
            {
              id: `pay-${createId()}`,
              orderId: activeOrder.orderId,
              countryCode: activeOrder.country.code,
              countryName: activeOrder.country.name,
              ipAddress: activeOrder.ipAddress,
              redeemCode: activeOrder.redeemCode,
              ipCode: activeOrder.ipCode,
              amount: paymentSettings.serviceFee || 199,
              referenceId: normalizedRef,
              status: 'Pending',
              createdAt: timestamp,
              updatedAt: timestamp,
              auditLog: [auditEntry],
            },
            ...paymentRequests,
          ];

      const saveRes = saveStoredValue(STORAGE_KEYS.paymentRequests, nextList);
      if (!saveRes.ok) {
        const msg = saveRes.error || 'Could not submit payment request.';
        addToast('error', 'Submission failed', msg);
        return { ok: false, error: msg };
      }

      setPaymentRequests(nextList);
      addToast(
        'info',
        'Payment submitted for review',
        `Order ${activeOrder.orderId} is Pending admin verification.`
      );
      return { ok: true };
    },
    [activeOrder, addToast, paymentRequests, paymentSettings]
  );

  const handleApprovePayment = useCallback(
    (id: string): SaveResult => {
      if (!currentAdmin || !currentAdmin.active) {
        return {
          ok: false,
          error: 'Only active authorized admins can approve payments.',
        };
      }
      const target = paymentRequests.find((r) => r.id === id);
      if (!target) return { ok: false, error: 'Payment request not found.' };
      if (target.status === 'PAID') {
        return { ok: false, error: 'Payment is already verified as PAID.' };
      }
      if (target.status !== 'Pending') {
        return {
          ok: false,
          error: 'Only Pending payment requests can be approved.',
        };
      }

      const timestamp = formatRequestTimestamp();
      const auditEntry: PaymentAuditEntry = {
        id: `aud-${createId()}`,
        action: 'Verified & approved payment',
        status: 'PAID',
        actor: `${currentAdmin.username} (${currentAdmin.adminId})`,
        timestamp,
      };
      const nextList = paymentRequests.map((req) =>
        req.id === id
          ? {
              ...req,
              status: 'PAID' as const,
              updatedAt: timestamp,
              auditLog: [auditEntry, ...req.auditLog],
            }
          : req
      );
      const saveRes = saveStoredValue(STORAGE_KEYS.paymentRequests, nextList);
      if (!saveRes.ok) {
        return { ok: false, error: saveRes.error || 'Could not save approval.' };
      }
      setPaymentRequests(nextList);
      addToast(
        'success',
        'Payment verified',
        `Order ${target.orderId} marked as PAID.`
      );
      return { ok: true };
    },
    [addToast, currentAdmin, paymentRequests]
  );

  const handleRejectPayment = useCallback(
    (id: string): SaveResult => {
      if (!currentAdmin || !currentAdmin.active) {
        return {
          ok: false,
          error: 'Only active authorized admins can reject payments.',
        };
      }
      const target = paymentRequests.find((r) => r.id === id);
      if (!target) return { ok: false, error: 'Payment request not found.' };
      if (target.status === 'PAID') {
        return {
          ok: false,
          error: 'Approved PAID orders cannot be rejected here.',
        };
      }
      if (target.status === 'Rejected') {
        return { ok: false, error: 'Payment request is already rejected.' };
      }

      const timestamp = formatRequestTimestamp();
      const auditEntry: PaymentAuditEntry = {
        id: `aud-${createId()}`,
        action: 'Rejected payment request',
        status: 'Rejected',
        actor: `${currentAdmin.username} (${currentAdmin.adminId})`,
        timestamp,
      };
      const nextList = paymentRequests.map((req) =>
        req.id === id
          ? {
              ...req,
              status: 'Rejected' as const,
              updatedAt: timestamp,
              auditLog: [auditEntry, ...req.auditLog],
            }
          : req
      );
      const saveRes = saveStoredValue(STORAGE_KEYS.paymentRequests, nextList);
      if (!saveRes.ok) {
        return {
          ok: false,
          error: saveRes.error || 'Could not save rejection.',
        };
      }
      setPaymentRequests(nextList);
      addToast(
        'info',
        'Payment rejected',
        `Order ${target.orderId} marked as Rejected.`
      );
      return { ok: true };
    },
    [addToast, currentAdmin, paymentRequests]
  );

  const activePaymentRequest = activeOrder
    ? paymentRequests.find((r) => r.orderId === activeOrder.orderId) ?? null
    : null;

  const handleRegeneratePaymentSession = useCallback(() => {
    setActiveOrder((prev) => {
      if (!prev) return null;
      const newOrderId = `INDX-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
      return {
        ...prev,
        orderId: newOrderId,
      };
    });
    addToast(
      'info',
      'New payment session created',
      'A fresh 5-minute payment countdown has started.'
    );
  }, [addToast]);

  const handleProceedToSimulatedConnection = useCallback(() => {
    if (!activeOrder || activePaymentRequest?.status !== 'PAID') return;
    const orderCountry = activeOrder.country;
    const orderIp = activeOrder.ipAddress;
    setActiveOrder(null);

    clearConnectTimers();
    setFailureReason('');
    setDurationSeconds(0);
    setStatus('connecting');
    setConnectingStep('Simulating demo handshake…');

    const t1 = window.setTimeout(() => {
      setConnectingStep('Finalizing simulated state…');
    }, 800);
    const t2 = window.setTimeout(() => {
      setStatus('connected');
      setConnectingStep('');
      addToast(
        'success',
        'Simulated connection active',
        `Demo state for ${orderCountry.name} (${orderIp}). No real VPN tunnel created.`
      );
    }, 1600);
    connectTimersRef.current = [t1, t2];
  }, [activeOrder, activePaymentRequest?.status, addToast, clearConnectTimers]);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#050409] text-slate-100">
      {/* Subtle deep black + dark purple ambient backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 65% 45% at 50% 24%, rgba(124, 58, 237, 0.14) 0%, transparent 68%), #050409',
          }}
        />
      </div>

      {/* Foreground application shell */}
      <div className="relative z-10 flex min-h-screen flex-col">
        {screenMode === 'site' ? (
          <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
            {activeOrder ? (
              <PaymentScreen
                orderId={activeOrder.orderId}
                country={activeOrder.country}
                ipAddress={activeOrder.ipAddress}
                redeemCode={activeOrder.redeemCode}
                ipCode={activeOrder.ipCode}
                paymentSettings={paymentSettings}
                submittedRequest={activePaymentRequest}
                onSubmitPaymentReference={handleSubmitPaymentReference}
                onGenerateNewSession={handleRegeneratePaymentSession}
                onProceedToSimulatedConnection={
                  handleProceedToSimulatedConnection
                }
                onBack={() => setActiveOrder(null)}
              />
            ) : (
              <IndoVpnCard
                countries={DEMO_COUNTRIES}
                selectedCountry={selectedCountry}
                ipAddress={ipAddress}
                redeemInput={redeemInput}
                redeemResult={redeemResult}
                isValidatingRedeem={isValidatingRedeem}
                ipCode={ipCode}
                ipCodeResult={ipCodeResult}
                isValidatingIpCode={isValidatingIpCode}
                errors={errors}
                status={status}
                connectingStep={connectingStep}
                durationSeconds={durationSeconds}
                failureReason={failureReason}
                onBrandClick={handleBrandClick}
                onSelectCountry={handleSelectCountry}
                onChangeIpAddress={handleChangeIpAddress}
                onChangeRedeemInput={handleChangeRedeemInput}
                onApplyRedeem={handleApplyRedeem}
                onChangeIpCode={handleChangeIpCode}
                onConnectToggle={handlePrimaryConnectionAction}
              />
            )}
          </main>
        ) : null}

        {screenMode === 'admin-login' ? (
          <AdminLogin
            adminAccounts={adminAccounts}
            onSetupFirstAdmin={handleSetupFirstAdmin}
            onSuccess={handleAdminLoginSuccess}
            onBackToSite={() => setScreenMode('site')}
          />
        ) : null}

        {screenMode === 'admin-dashboard' && currentAdmin ? (
          <AdminDashboard
            currentAdmin={currentAdmin}
            adminAccounts={adminAccounts}
            vpnEntries={vpnEntries}
            redeemCodes={redeemCodes}
            ipCodes={ipCodes}
            connectionRequests={connectionRequests}
            onAddVpnEntry={handleAddVpnEntry}
            onUpdateVpnEntry={handleUpdateVpnEntry}
            onToggleVpnEntry={handleToggleVpnEntry}
            onDeleteVpnEntry={handleDeleteVpnEntry}
            onAddRedeemCode={handleAddRedeemCode}
            onBulkAddRedeemCodes={handleBulkAddRedeemCodes}
            onUpdateRedeemCode={handleUpdateRedeemCode}
            onToggleRedeemCode={handleToggleRedeemCode}
            onDeleteRedeemCode={handleDeleteRedeemCode}
            onAddIpCode={handleAddIpCode}
            onUpdateIpCode={handleUpdateIpCode}
            onToggleIpCode={handleToggleIpCode}
            onDeleteIpCode={handleDeleteIpCode}
            onAddAdmin={handleAddAdmin}
            onUpdateAdmin={handleUpdateAdmin}
            onToggleAdmin={handleToggleAdmin}
            onDeleteAdmin={handleDeleteAdmin}
            onUpdateRequestStatus={handleUpdateRequestStatus}
            onDeleteRequest={handleDeleteRequest}
            paymentSettings={paymentSettings}
            paymentRequests={paymentRequests}
            onSavePaymentSettings={handleSavePaymentSettings}
            onApprovePayment={handleApprovePayment}
            onRejectPayment={handleRejectPayment}
            onBackToSite={() => setScreenMode('site')}
            onLogout={handleAdminLogout}
          />
        ) : null}
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
