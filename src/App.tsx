/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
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
import { isValidIpAddress } from './data/redeemCodes';
import { DEFAULT_PAYMENT_SETTINGS } from './utils/storage';
import { auth } from './lib/firebase';
import {
  bulkSaveRedeemCodesToDb,
  deleteAdminAccountFromDb,
  deleteConnectionRequestFromDb,
  deleteIpCodeFromDb,
  deleteRedeemCodeFromDb,
  deleteVpnEntryFromDb,
  ensurePasswordAdminProfile,
  isValidIpCodeId,
  isValidRedeemCodeId,
  logConnectionRequestToDb,
  normalizeIpCodeId,
  normalizeRedeemCodeId,
  saveAdminAccountToDb,
  saveIpCodeToDb,
  savePaymentSettingsToDb,
  saveRedeemCodeToDb,
  saveVpnEntryToDb,
  subscribeAdminCollections,
  subscribeIpCodeFromDb,
  subscribePaymentSettingsFromDb,
  subscribeRedeemCodeFromDb,
  toggleIpCodeInDb,
  toggleRedeemCodeInDb,
  updateConnectionRequestStatusInDb,
  updateIpCodeInDb,
  updatePaymentRequestInDb,
  updateRedeemCodeInDb,
  updateVpnEntryInDb,
  verifyIpCodeFromDb,
  verifyRedeemCodeFromDb,
} from './lib/firestoreSync';
import { IndoVpnCard } from './components/IndoVpnCard';
import { PaymentScreen } from './components/PaymentScreen';
import { ToastContainer } from './components/ToastContainer';
import { AdminLogin } from './components/AdminLogin';
import { AdminDashboard } from './components/AdminDashboard';

const LAST_REDEEM_KEY = 'indoxdpro_last_redeem_input_v1';
const LAST_IP_CODE_KEY = 'indoxdpro_last_ip_code_v1';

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

function readPersistedInput(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writePersistedInput(key: string, value: string): void {
  try {
    const trimmed = value.trim().toUpperCase();
    if (trimmed) {
      window.localStorage.setItem(key, trimmed);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors for optional input convenience
  }
}

export default function App() {
  // Screen navigation & server-verified admin session state
  const [screenMode, setScreenMode] = useState<ScreenMode>('site');
  const [authReady, setAuthReady] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<AdminAccount | null>(null);
  const [firebaseUserUid, setFirebaseUserUid] = useState<string | null>(null);
  const [cloudSyncWarning, setCloudSyncWarning] = useState<string | null>(null);

  // Admin-managed registries synced directly from Firestore
  const [vpnEntries, setVpnEntries] = useState<VpnEntry[]>([]);
  const [redeemCodes, setRedeemCodes] = useState<ManagedRedeemCode[]>([]);
  const [ipCodes, setIpCodes] = useState<ManagedIpCode[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [connectionRequests, setConnectionRequests] = useState<
    ConnectionRequest[]
  >([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [activeOrder, setActiveOrder] = useState<{
    orderId: string;
    country: CountryNode;
    ipAddress: string;
    redeemCode: string;
    ipCode: string;
  } | null>(null);

  // Customer form inputs (persisted text only; verification is ALWAYS live from Firestore)
  const [selectedCountry, setSelectedCountry] = useState<CountryNode | null>(
    null
  );
  const [ipAddress, setIpAddress] = useState<string>('');
  const [ipCode, setIpCode] = useState<string>(() =>
    readPersistedInput(LAST_IP_CODE_KEY)
  );
  const [ipCodeResult, setIpCodeResult] = useState<IpCodeResult>(
    INITIAL_IP_CODE_RESULT
  );
  const [isValidatingIpCode, setIsValidatingIpCode] = useState<boolean>(false);
  const [redeemInput, setRedeemInput] = useState<string>(() =>
    readPersistedInput(LAST_REDEEM_KEY)
  );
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

  // Refs for cleanup of async timers & preventing race conditions
  const connectTimersRef = useRef<number[]>([]);
  const toastTimersRef = useRef<Record<string, number>>({});
  const redeemDebounceRef = useRef<number | null>(null);
  const redeemRequestTokenRef = useRef(0);
  const lastValidatedRedeemRef = useRef<string>('');
  const ipDebounceRef = useRef<number | null>(null);
  const ipRequestTokenRef = useRef(0);
  const lastValidatedIpRef = useRef<string>('');
  const isConnectingRef = useRef(false);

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

  // Live single-doc sync of Payment Settings (QR image/URL, fee, instructions) across ALL devices
  useEffect(() => {
    const unsubscribe = subscribePaymentSettingsFromDb((next) => {
      setPaymentSettings(next);
    });
    return unsubscribe;
  }, []);

  // Server-side HttpOnly session check on initial mount & page refresh
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch('/api/admin/session', {
          credentials: 'include',
        });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            admin?: AdminAccount;
          };
          setCurrentAdmin(
            data.authenticated && data.admin ? data.admin : null
          );
        } else {
          setCurrentAdmin(null);
        }
      } catch {
        if (active) setCurrentAdmin(null);
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Track Firebase Client Auth user state for Firestore read/write sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUserUid(user ? user.uid : null);
    });
    return unsubscribe;
  }, []);

  // Protect admin route & clear stale Firebase client auth if server session is missing
  useEffect(() => {
    if (!authReady) return;
    if (!currentAdmin) {
      if (screenMode === 'admin-dashboard') {
        setScreenMode('admin-login');
      }
      if (auth.currentUser) {
        void signOut(auth).catch(() => {});
      }
    }
  }, [authReady, currentAdmin, screenMode]);

  // Subscribe to Admin collections ONLY when server session AND Firebase Auth are active
  const currentAdminUsername = currentAdmin?.username ?? null;
  useEffect(() => {
    if (!authReady || !currentAdminUsername || !firebaseUserUid) {
      setVpnEntries([]);
      setRedeemCodes([]);
      setIpCodes([]);
      setAdminAccounts([]);
      setConnectionRequests([]);
      setPaymentRequests([]);
      return;
    }

    let cancelled = false;
    void ensurePasswordAdminProfile(
      firebaseUserUid,
      currentAdminUsername,
      auth.currentUser?.email
    )
      .then((profile) => {
        if (!cancelled && profile) {
          setCloudSyncWarning(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCloudSyncWarning(
            'Unable to verify admin profile in Firestore. Ensure Email/Password sign-in is enabled in Firebase Console.'
          );
        }
      });

    const unsubscribe = subscribeAdminCollections({
      onRedeemCodes: setRedeemCodes,
      onIpCodes: setIpCodes,
      onVpnEntries: setVpnEntries,
      onConnectionRequests: setConnectionRequests,
      onAdmins: setAdminAccounts,
      onPaymentRequests: setPaymentRequests,
      onError: () => {
        setCloudSyncWarning(
          'Unable to sync admin collections from Firestore. Verify Email/Password sign-in is enabled and Firestore rules are deployed.'
        );
      },
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authReady, currentAdminUsername, firebaseUserUid]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearConnectTimers();
      if (redeemDebounceRef.current) {
        window.clearTimeout(redeemDebounceRef.current);
      }
      if (ipDebounceRef.current) {
        window.clearTimeout(ipDebounceRef.current);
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

  // ------------------------------------------------------------------
  // Real-Time Firestore IP Code Verification (Cross-Device)
  // ------------------------------------------------------------------
  const runIpCodeValidation = useCallback(async (rawValue: string) => {
    const normalized = normalizeIpCodeId(rawValue);
    if (!normalized) {
      ipRequestTokenRef.current += 1;
      setIsValidatingIpCode(false);
      lastValidatedIpRef.current = '';
      setIpCodeResult(INITIAL_IP_CODE_RESULT);
      return;
    }

    const token = ++ipRequestTokenRef.current;
    setIsValidatingIpCode(true);

    try {
      const check = await verifyIpCodeFromDb(normalized);
      if (ipRequestTokenRef.current !== token) return;
      lastValidatedIpRef.current = normalized;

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
    } catch {
      if (ipRequestTokenRef.current !== token) return;
      setIpCodeResult({
        status: 'invalid',
        code: normalized,
        message: 'Could not verify IP code right now. Please try again.',
      });
    } finally {
      if (ipRequestTokenRef.current === token) {
        setIsValidatingIpCode(false);
      }
    }
  }, []);

  const handleChangeIpCode = useCallback(
    (value: string) => {
      setIpCode(value);
      writePersistedInput(LAST_IP_CODE_KEY, value);
      const normalized = normalizeIpCodeId(value);

      if (ipDebounceRef.current) {
        window.clearTimeout(ipDebounceRef.current);
        ipDebounceRef.current = null;
      }
      ipRequestTokenRef.current += 1;
      setIsValidatingIpCode(false);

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
          void runIpCodeValidation(normalized);
        }, 420);
      }
    },
    [errors.ipCode, runIpCodeValidation, status]
  );

  // Live single-document listener for the entered IP code (instant cross-device sync!)
  const normalizedIpForSub = normalizeIpCodeId(ipCode);
  useEffect(() => {
    if (!isValidIpCodeId(normalizedIpForSub)) return;
    if (ipCodeResult.status !== 'valid' && lastValidatedIpRef.current !== normalizedIpForSub) {
      return;
    }
    const unsub = subscribeIpCodeFromDb(normalizedIpForSub, (check) => {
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
          code: normalizedIpForSub,
          message: check.error || 'This IP code is no longer active.',
        });
      }
    });
    return unsub;
  }, [ipCodeResult.status, normalizedIpForSub]);

  // ------------------------------------------------------------------
  // Real-Time Firestore Redeem Code Verification (Cross-Device)
  // ------------------------------------------------------------------
  const runRedeemValidation = useCallback(
    async (rawValue: string, showToast: boolean) => {
      const normalized = normalizeRedeemCodeId(rawValue);
      if (!normalized) {
        redeemRequestTokenRef.current += 1;
        setIsValidatingRedeem(false);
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

      const token = ++redeemRequestTokenRef.current;
      setIsValidatingRedeem(true);

      try {
        const result = await verifyRedeemCodeFromDb(normalized);
        if (redeemRequestTokenRef.current !== token) return;
        lastValidatedRedeemRef.current = normalized;
        setRedeemResult(result);

        if (result.status === 'valid') {
          setRedeemInput(result.code);
          writePersistedInput(LAST_REDEEM_KEY, result.code);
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
      } catch {
        if (redeemRequestTokenRef.current !== token) return;
        const fail: RedeemResult = {
          status: 'invalid',
          code: normalized,
          tierLabel: 'Error',
          message: 'Could not verify redeem code right now. Please try again.',
        };
        setRedeemResult(fail);
        if (showToast) {
          addToast('error', 'Verification failed', fail.message);
        }
      } finally {
        if (redeemRequestTokenRef.current === token) {
          setIsValidatingRedeem(false);
        }
      }
    },
    [addToast]
  );

  const handleChangeRedeemInput = useCallback(
    (value: string) => {
      setRedeemInput(value);
      writePersistedInput(LAST_REDEEM_KEY, value);
      const normalized = normalizeRedeemCodeId(value);

      if (redeemDebounceRef.current) {
        window.clearTimeout(redeemDebounceRef.current);
        redeemDebounceRef.current = null;
      }
      redeemRequestTokenRef.current += 1;
      setIsValidatingRedeem(false);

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
          void runRedeemValidation(normalized, false);
        }, 420);
      }
    },
    [runRedeemValidation]
  );

  // Live single-document listener for the entered Redeem Code (instant cross-device sync!)
  const normalizedRedeemForSub = normalizeRedeemCodeId(redeemInput);
  useEffect(() => {
    if (!isValidRedeemCodeId(normalizedRedeemForSub)) return;
    if (
      redeemResult.status !== 'valid' &&
      lastValidatedRedeemRef.current !== normalizedRedeemForSub
    ) {
      return;
    }
    const unsub = subscribeRedeemCodeFromDb(
      normalizedRedeemForSub,
      (latest) => {
        setRedeemResult(latest);
      }
    );
    return unsub;
  }, [normalizedRedeemForSub, redeemResult.status]);

  // Re-verify persisted codes immediately against Firestore on page load/refresh
  const didInitialReverifyRef = useRef(false);
  useEffect(() => {
    if (didInitialReverifyRef.current) return;
    didInitialReverifyRef.current = true;
    const savedRedeem = readPersistedInput(LAST_REDEEM_KEY);
    const savedIp = readPersistedInput(LAST_IP_CODE_KEY);
    if (savedRedeem && isValidRedeemCodeId(savedRedeem)) {
      void runRedeemValidation(savedRedeem, false);
    }
    if (savedIp && isValidIpCodeId(savedIp)) {
      void runIpCodeValidation(savedIp);
    }
  }, [runIpCodeValidation, runRedeemValidation]);

  const handleApplyRedeem = useCallback(() => {
    if (redeemDebounceRef.current) {
      window.clearTimeout(redeemDebounceRef.current);
      redeemDebounceRef.current = null;
    }
    void runRedeemValidation(redeemInput, true);
  }, [redeemInput, runRedeemValidation]);

  // ------------------------------------------------------------------
  // Primary CONNECT VPN Action (re-verifies live against Firestore)
  // ------------------------------------------------------------------
  const handlePrimaryConnectionAction = useCallback(() => {
    if (status === 'connecting' || isConnectingRef.current) return;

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

    isConnectingRef.current = true;
    void (async () => {
      try {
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

        const trimmedRedeem = normalizeRedeemCodeId(redeemInput);
        let redeemBadge: CodeValidationBadge = 'None';
        if (trimmedRedeem) {
          setIsValidatingRedeem(true);
          const redeemCheck = await verifyRedeemCodeFromDb(trimmedRedeem);
          setIsValidatingRedeem(false);
          lastValidatedRedeemRef.current = trimmedRedeem;
          setRedeemResult(redeemCheck);
          if (redeemCheck.status === 'valid') {
            redeemBadge = 'Valid';
          } else {
            redeemBadge =
              redeemCheck.tierLabel === 'Code Disabled'
                ? 'Disabled'
                : 'Invalid';
            nextErrors.redeemCode = redeemCheck.message;
          }
        } else if (redeemResult.status === 'invalid') {
          lastValidatedRedeemRef.current = '';
          setRedeemResult(INITIAL_REDEEM);
        }

        const normalizedIp = normalizeIpCodeId(ipCode);
        setIsValidatingIpCode(true);
        const ipCheck = await verifyIpCodeFromDb(normalizedIp);
        setIsValidatingIpCode(false);
        let ipCodeBadge: CodeValidationBadge = 'Invalid';
        if (!ipCheck.valid) {
          ipCodeBadge = ipCheck.error?.toLowerCase().includes('disabled')
            ? 'Disabled'
            : 'Invalid';
          nextErrors.ipCode = ipCheck.error;
          setIpCodeResult({
            status: 'invalid',
            code: normalizedIp,
            message: ipCheck.error || 'Invalid IP code.',
          });
          lastValidatedIpRef.current = normalizedIp;
        } else if (ipCheck.matched) {
          ipCodeBadge = 'Valid';
          setIpCodeResult({
            status: 'valid',
            code: ipCheck.matched.code,
            message: '',
          });
          lastValidatedIpRef.current = ipCheck.matched.code;
        }

        setErrors(nextErrors);
        const isValidSubmission = Object.keys(nextErrors).length === 0;

        // Log submission to shared Firestore Connection Requests
        const newRequest: ConnectionRequest = {
          id: `req-${createId()}`,
          countryCode: selectedCountry ? selectedCountry.code : null,
          countryName: selectedCountry ? selectedCountry.name : 'Not Selected',
          ipAddress: trimmedIp,
          redeemCode: trimmedRedeem,
          redeemValidation: redeemBadge,
          ipCode: normalizedIp,
          ipCodeValidation: ipCodeBadge,
          requestedAt: formatRequestTimestamp(),
          status: isValidSubmission && selectedCountry ? 'Connected' : 'Rejected',
        };
        void logConnectionRequestToDb(newRequest);

        if (!isValidSubmission || !selectedCountry) {
          addToast(
            'error',
            'Check your configuration',
            'Complete all required fields with valid active codes.'
          );
          return;
        }

        const orderId = `INDX-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;

        setActiveOrder({
          orderId,
          country: selectedCountry,
          ipAddress: trimmedIp,
          redeemCode: trimmedRedeem,
          ipCode: normalizedIp,
        });
      } catch {
        setIsValidatingRedeem(false);
        setIsValidatingIpCode(false);
        addToast(
          'error',
          'Verification error',
          'Unable to reach the verification database. Please try again.'
        );
      } finally {
        isConnectingRef.current = false;
      }
    })();
  }, [
    addToast,
    clearConnectTimers,
    durationSeconds,
    ipAddress,
    ipCode,
    redeemInput,
    redeemResult.status,
    selectedCountry,
    status,
  ]);

  const handleBrandClick = useCallback(() => {
    if (currentAdmin) {
      setScreenMode(screenMode === 'admin-dashboard' ? 'site' : 'admin-dashboard');
    } else {
      setScreenMode(screenMode === 'admin-login' ? 'site' : 'admin-login');
    }
  }, [currentAdmin, screenMode]);

  const handleAdminLoginSuccess = useCallback(
    (admin: AdminAccount, syncWarning?: string | null) => {
      setCurrentAdmin(admin);
      setCloudSyncWarning(syncWarning ?? null);
      setScreenMode('admin-dashboard');
      addToast(
        'success',
        `Welcome, ${admin.username}`,
        syncWarning
          ? 'Signed in. Check the cloud sync notice in the panel.'
          : 'All changes sync in real time across every device.'
      );
    },
    [addToast]
  );

  const handleAdminLogout = useCallback(async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch {
      // Continue local logout cleanup
    }
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase sign-out error
    }
    setCurrentAdmin(null);
    setCloudSyncWarning(null);
    setScreenMode('site');
    addToast('info', 'Signed out', 'Returned to the customer portal.');
  }, [addToast]);

  // ------------------------------------------------------------------
  // Admin VPN Entry CRUD (Firestore)
  // ------------------------------------------------------------------
  const handleAddVpnEntry = useCallback(
    (entry: Omit<VpnEntry, 'id' | 'createdAt'>, alsoSaveIpCode: boolean) => {
      const created: VpnEntry = {
        ...entry,
        ipCode: normalizeIpCodeId(entry.ipCode),
        id: `vpn-${createId()}`,
        createdAt: todayDateString(),
      };
      void (async () => {
        try {
          await saveVpnEntryToDb(created);
          if (alsoSaveIpCode) {
            const upperCode = normalizeIpCodeId(created.ipCode);
            const exists = ipCodes.some(
              (item) => normalizeIpCodeId(item.code) === upperCode
            );
            if (!exists && isValidIpCodeId(upperCode)) {
              const syncedIpCode: ManagedIpCode = {
                id: upperCode,
                code: upperCode,
                countryCode: created.countryCode,
                label: `${created.countryName} Entry`,
                enabled: created.enabled,
                createdAt: todayDateString(),
              };
              await saveIpCodeToDb(syncedIpCode);
            }
          }
          addToast(
            'success',
            'VPN entry added',
            `${created.countryName} (${created.ipAddress}) saved to database.`
          );
        } catch {
          addToast('error', 'Save failed', 'Could not save VPN entry.');
        }
      })();
    },
    [addToast, ipCodes]
  );

  const handleUpdateVpnEntry = useCallback(
    (id: string, patch: Omit<VpnEntry, 'id' | 'createdAt'>) => {
      const existing = vpnEntries.find((item) => item.id === id);
      if (!existing) return;
      const updated: VpnEntry = {
        ...existing,
        ...patch,
        ipCode: normalizeIpCodeId(patch.ipCode),
      };
      void (async () => {
        try {
          await updateVpnEntryInDb(updated);
          addToast(
            'success',
            'VPN entry updated',
            `${updated.countryName} (${updated.ipAddress}) saved.`
          );
        } catch {
          addToast('error', 'Update failed', 'Could not update VPN entry.');
        }
      })();
    },
    [addToast, vpnEntries]
  );

  const handleToggleVpnEntry = useCallback(
    (id: string) => {
      const target = vpnEntries.find((item) => item.id === id);
      if (!target) return;
      void (async () => {
        try {
          await updateVpnEntryInDb({ ...target, enabled: !target.enabled });
          addToast(
            'info',
            target.enabled ? 'VPN entry deactivated' : 'VPN entry activated',
            `${target.countryName} (${target.ipAddress}) updated.`
          );
        } catch {
          addToast('error', 'Update failed', 'Could not toggle VPN entry.');
        }
      })();
    },
    [addToast, vpnEntries]
  );

  const handleDeleteVpnEntry = useCallback(
    (id: string) => {
      const target = vpnEntries.find((item) => item.id === id);
      if (!target) return;
      void (async () => {
        try {
          await deleteVpnEntryFromDb(id);
          addToast(
            'info',
            'VPN entry deleted',
            `${target.countryName} (${target.ipAddress}) removed.`
          );
        } catch {
          addToast('error', 'Delete failed', 'Could not delete VPN entry.');
        }
      })();
    },
    [addToast, vpnEntries]
  );

  // ------------------------------------------------------------------
  // Admin Redeem Code CRUD (Firestore)
  // ------------------------------------------------------------------
  const handleAddRedeemCode = useCallback(
    (
      entry: Omit<ManagedRedeemCode, 'id' | 'createdAt' | 'used' | 'usedCount'>
    ): SaveResult => {
      const normalizedCode = normalizeRedeemCodeId(entry.code);
      if (!isValidRedeemCodeId(normalizedCode)) {
        return {
          ok: false,
          error:
            'Use letters, numbers, underscores, or hyphens only (max 64 characters).',
        };
      }
      const duplicate = redeemCodes.some(
        (item) => normalizeRedeemCodeId(item.code) === normalizedCode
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
        id: normalizedCode,
        used: false,
        usedCount: 0,
        createdAt: todayDateString(),
      };
      void (async () => {
        try {
          await saveRedeemCodeToDb(created);
          addToast(
            'success',
            'Redeem code added',
            `${created.code} is now synced across all devices.`
          );
        } catch {
          addToast(
            'error',
            'Save failed',
            'Could not save redeem code to the shared database.'
          );
        }
      })();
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
      const created: ManagedRedeemCode[] = entries.map((entry) => {
        const code = normalizeRedeemCodeId(entry.code);
        return {
          ...entry,
          code,
          id: code,
          used: false,
          usedCount: 0,
          createdAt: todayDateString(),
        };
      });
      void (async () => {
        try {
          await bulkSaveRedeemCodesToDb(created);
          addToast(
            'success',
            `${created.length} redeem codes added`,
            'Synced across all devices immediately.'
          );
        } catch {
          addToast(
            'error',
            'Bulk save failed',
            'Could not save redeem codes to the shared database.'
          );
        }
      })();
      return { ok: true };
    },
    [addToast]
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
      const target = redeemCodes.find((item) => item.id === id);
      if (!target) {
        return { ok: false, error: 'Redeem code not found.' };
      }
      const normalizedCode = normalizeRedeemCodeId(patch.code);
      if (!isValidRedeemCodeId(normalizedCode)) {
        return {
          ok: false,
          error:
            'Use letters, numbers, underscores, or hyphens only (max 64 characters).',
        };
      }
      const duplicate = redeemCodes.some(
        (item) =>
          item.id !== id &&
          normalizeRedeemCodeId(item.code) === normalizedCode
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'Another redeem code already uses that code.',
        };
      }
      const updated: ManagedRedeemCode = {
        ...target,
        ...patch,
        code: normalizedCode,
        id: normalizedCode,
      };
      void (async () => {
        try {
          await updateRedeemCodeInDb(target.code, updated);
          addToast(
            'success',
            'Redeem code updated',
            `${normalizedCode} synced across all devices.`
          );
        } catch {
          addToast(
            'error',
            'Update failed',
            'Could not update redeem code in the database.'
          );
        }
      })();
      return { ok: true };
    },
    [addToast, redeemCodes]
  );

  const handleToggleRedeemCode = useCallback(
    (id: string) => {
      const target = redeemCodes.find((item) => item.id === id);
      if (!target) return;
      void (async () => {
        try {
          await toggleRedeemCodeInDb(target.code, !target.enabled);
          addToast(
            'info',
            target.enabled ? 'Redeem code disabled' : 'Redeem code enabled',
            `${target.code} updated across all devices.`
          );
        } catch {
          addToast(
            'error',
            'Update failed',
            'Could not change redeem code status.'
          );
        }
      })();
    },
    [addToast, redeemCodes]
  );

  const handleDeleteRedeemCode = useCallback(
    (id: string) => {
      const target = redeemCodes.find((item) => item.id === id);
      if (!target) return;
      void (async () => {
        try {
          await deleteRedeemCodeFromDb(target.code);
          addToast(
            'info',
            'Redeem code deleted',
            `${target.code} removed from the shared database.`
          );
        } catch {
          addToast(
            'error',
            'Delete failed',
            'Could not delete redeem code.'
          );
        }
      })();
    },
    [addToast, redeemCodes]
  );

  // ------------------------------------------------------------------
  // Admin IP Code CRUD (Firestore)
  // ------------------------------------------------------------------
  const handleAddIpCode = useCallback(
    (entry: Omit<ManagedIpCode, 'id' | 'createdAt'>) => {
      const code = normalizeIpCodeId(entry.code);
      if (!isValidIpCodeId(code)) {
        addToast(
          'error',
          'Invalid IP code',
          'Use 4–14 letters, numbers, or hyphens.'
        );
        return;
      }
      const created: ManagedIpCode = {
        ...entry,
        code,
        id: code,
        createdAt: todayDateString(),
      };
      void (async () => {
        try {
          await saveIpCodeToDb(created);
          addToast(
            'success',
            'IP code added',
            `${created.code} is now synced across all devices.`
          );
        } catch {
          addToast(
            'error',
            'Save failed',
            'Could not save IP code to the shared database.'
          );
        }
      })();
    },
    [addToast]
  );

  const handleUpdateIpCode = useCallback(
    (id: string, patch: Omit<ManagedIpCode, 'id' | 'createdAt'>) => {
      const target = ipCodes.find((item) => item.id === id);
      if (!target) return;
      const code = normalizeIpCodeId(patch.code);
      if (!isValidIpCodeId(code)) {
        addToast(
          'error',
          'Invalid IP code',
          'Use 4–14 letters, numbers, or hyphens.'
        );
        return;
      }
      const updated: ManagedIpCode = {
        ...target,
        ...patch,
        code,
        id: code,
      };
      void (async () => {
        try {
          await updateIpCodeInDb(target.code, updated);
          addToast(
            'success',
            'IP code updated',
            `${code} synced across all devices.`
          );
        } catch {
          addToast('error', 'Update failed', 'Could not update IP code.');
        }
      })();
    },
    [addToast, ipCodes]
  );

  const handleToggleIpCode = useCallback(
    (id: string) => {
      const target = ipCodes.find((item) => item.id === id);
      if (!target) return;
      void (async () => {
        try {
          await toggleIpCodeInDb(target.code, !target.enabled);
          addToast(
            'info',
            target.enabled ? 'IP code disabled' : 'IP code enabled',
            `${target.code} updated across all devices.`
          );
        } catch {
          addToast('error', 'Update failed', 'Could not toggle IP code.');
        }
      })();
    },
    [addToast, ipCodes]
  );

  const handleDeleteIpCode = useCallback(
    (id: string) => {
      const target = ipCodes.find((item) => item.id === id);
      if (!target) return;
      void (async () => {
        try {
          await deleteIpCodeFromDb(target.code);
          addToast(
            'info',
            'IP code deleted',
            `${target.code} removed from the shared database.`
          );
        } catch {
          addToast('error', 'Delete failed', 'Could not delete IP code.');
        }
      })();
    },
    [addToast, ipCodes]
  );

  // ------------------------------------------------------------------
  // Admin Accounts CRUD (Firestore)
  // ------------------------------------------------------------------
  const handleAddAdmin = useCallback(
    (entry: Omit<AdminAccount, 'id' | 'createdAt'>) => {
      const created: AdminAccount = {
        ...entry,
        id: `adm-${createId()}`,
        createdAt: todayDateString(),
      };
      void (async () => {
        try {
          await saveAdminAccountToDb(created);
          addToast(
            'success',
            'Admin account added',
            `${created.adminId} (${created.username}) saved.`
          );
        } catch {
          addToast('error', 'Save failed', 'Could not add admin account.');
        }
      })();
    },
    [addToast]
  );

  const handleUpdateAdmin = useCallback(
    (id: string, patch: Omit<AdminAccount, 'id' | 'createdAt'>) => {
      const target = adminAccounts.find((a) => a.id === id);
      if (!target) return;
      const updated = { ...target, ...patch };
      void (async () => {
        try {
          await saveAdminAccountToDb(updated);
          if (currentAdmin?.id === id) {
            setCurrentAdmin(updated);
          }
          addToast(
            'success',
            'Admin account updated',
            `${updated.username} saved.`
          );
        } catch {
          addToast('error', 'Update failed', 'Could not update admin account.');
        }
      })();
    },
    [addToast, adminAccounts, currentAdmin?.id]
  );

  const handleToggleAdmin = useCallback(
    (id: string) => {
      if (currentAdmin?.id === id) return;
      const target = adminAccounts.find((a) => a.id === id);
      if (!target) return;
      void (async () => {
        try {
          await saveAdminAccountToDb({ ...target, active: !target.active });
          addToast(
            'info',
            target.active ? 'Admin disabled' : 'Admin activated',
            `${target.username} updated.`
          );
        } catch {
          addToast('error', 'Update failed', 'Could not update admin status.');
        }
      })();
    },
    [addToast, adminAccounts, currentAdmin?.id]
  );

  const handleDeleteAdmin = useCallback(
    (id: string) => {
      if (currentAdmin?.id === id) return;
      const target = adminAccounts.find((a) => a.id === id);
      if (!target) return;
      void (async () => {
        try {
          await deleteAdminAccountFromDb(id);
          addToast('info', 'Admin removed', `${target.username} removed.`);
        } catch {
          addToast('error', 'Delete failed', 'Could not delete admin account.');
        }
      })();
    },
    [addToast, adminAccounts, currentAdmin?.id]
  );

  // ------------------------------------------------------------------
  // Connection Requests CRUD (Firestore)
  // ------------------------------------------------------------------
  const handleUpdateRequestStatus = useCallback(
    (id: string, nextStatus: RequestStatus) => {
      void (async () => {
        try {
          await updateConnectionRequestStatusInDb(id, nextStatus);
          addToast('info', 'Request updated', `Status set to ${nextStatus}.`);
        } catch {
          addToast('error', 'Update failed', 'Could not update request status.');
        }
      })();
    },
    [addToast]
  );

  const handleDeleteRequest = useCallback(
    (id: string) => {
      void (async () => {
        try {
          await deleteConnectionRequestFromDb(id);
          addToast('info', 'Request removed', 'Connection request deleted.');
        } catch {
          addToast('error', 'Delete failed', 'Could not delete request.');
        }
      })();
    },
    [addToast]
  );

  // ------------------------------------------------------------------
  // Payment Settings & Verification Handlers (Firestore)
  // ------------------------------------------------------------------
  const handleSavePaymentSettings = useCallback(
    (next: PaymentSettings): SaveResult => {
      if (!currentAdmin || !currentAdmin.active) {
        return {
          ok: false,
          error: 'Only active authorized admins can save payment settings.',
        };
      }
      const prev = paymentSettings;
      setPaymentSettings(next);
      void (async () => {
        try {
          await savePaymentSettingsToDb(next);
          addToast(
            'success',
            'Payment settings saved',
            'Synced across all customer devices.'
          );
        } catch (err) {
          setPaymentSettings(prev);
          addToast(
            'error',
            'Save failed',
            err instanceof Error
              ? err.message
              : 'Could not save payment settings to the shared database.'
          );
        }
      })();
      return { ok: true };
    },
    [addToast, currentAdmin, paymentSettings]
  );

  const handleSubmitPaymentReference = useCallback((): SaveResult => {
    return {
      ok: false,
      error: 'Payment reference submission is disabled on this screen.',
    };
  }, []);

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
      const updated: PaymentRequest = {
        ...target,
        status: 'PAID',
        updatedAt: timestamp,
        auditLog: [auditEntry, ...target.auditLog],
      };
      void (async () => {
        try {
          await updatePaymentRequestInDb(updated);
          addToast(
            'success',
            'Payment verified',
            `Order ${target.orderId} marked as PAID.`
          );
        } catch {
          addToast('error', 'Approval failed', 'Could not update payment status.');
        }
      })();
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
      const updated: PaymentRequest = {
        ...target,
        status: 'Rejected',
        updatedAt: timestamp,
        auditLog: [auditEntry, ...target.auditLog],
      };
      void (async () => {
        try {
          await updatePaymentRequestInDb(updated);
          addToast(
            'info',
            'Payment rejected',
            `Order ${target.orderId} marked as Rejected.`
          );
        } catch {
          addToast('error', 'Rejection failed', 'Could not update payment status.');
        }
      })();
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
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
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
            cloudSyncWarning={cloudSyncWarning}
            onBackToSite={() => setScreenMode('site')}
            onLogout={handleAdminLogout}
          />
        ) : null}
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
