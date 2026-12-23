import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminAccount,
  ConnectionRequest,
  CountryCode,
  ManagedIpCode,
  ManagedRedeemCode,
  PaymentRequest,
  PaymentSettings,
  RedeemResult,
  RequestStatus,
  VpnEntry,
} from '../types/vpn';
import {
  formatBalanceLabel,
  isRedeemCodeExpired,
} from '../data/redeemCodes';
import {
  DEFAULT_PAYMENT_INSTRUCTIONS,
  DEFAULT_PAYMENT_SETTINGS,
  inferQrSource,
} from '../utils/storage';
import { db, handleFirestoreError, OperationType } from './firebase';

export const COLLECTIONS = {
  admins: 'admins',
  redeemCodes: 'redeemCodes',
  ipCodes: 'ipCodes',
  vpnEntries: 'vpnEntries',
  connectionRequests: 'connectionRequests',
  paymentSettings: 'paymentSettings',
  paymentRequests: 'paymentRequests',
} as const;

export const MAX_QR_FIRESTORE_CHARS = 740000;

const REDEEM_CODE_ID_RE = /^[A-Z0-9_-]{1,64}$/;
const IP_CODE_ID_RE = /^[A-Z0-9-]{4,14}$/;
const SAFE_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function clamp(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function normalizeRedeemCodeId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function normalizeIpCodeId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidRedeemCodeId(code: string): boolean {
  return REDEEM_CODE_ID_RE.test(code);
}

export function isValidIpCodeId(code: string): boolean {
  return IP_CODE_ID_RE.test(code);
}

function mapDocToRedeemCode(
  id: string,
  data: Record<string, unknown>
): ManagedRedeemCode {
  return {
    id,
    code: typeof data.code === 'string' ? data.code : id,
    balance:
      typeof data.balance === 'number' && Number.isFinite(data.balance)
        ? data.balance
        : undefined,
    expiryDate:
      typeof data.expiryDate === 'string' ? data.expiryDate : undefined,
    tierLabel: typeof data.tierLabel === 'string' ? data.tierLabel : '',
    description: typeof data.description === 'string' ? data.description : '',
    enabled: Boolean(data.enabled),
    used: Boolean(data.used),
    usedCount:
      typeof data.usedCount === 'number' && Number.isFinite(data.usedCount)
        ? data.usedCount
        : 0,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
  };
}

function mapDocToIpCode(
  id: string,
  data: Record<string, unknown>
): ManagedIpCode {
  return {
    id,
    code: typeof data.code === 'string' ? data.code : id,
    countryCode: (data.countryCode as CountryCode) || 'US',
    label: typeof data.label === 'string' ? data.label : '',
    enabled: Boolean(data.enabled),
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
  };
}

function mapDocToPaymentSettings(
  data: Record<string, unknown>
): PaymentSettings {
  const rawQr =
    typeof data.qrImageDataUrl === 'string' ? data.qrImageDataUrl : null;
  const detectedSource = inferQrSource(rawQr);
  const safeQr = detectedSource === 'none' ? null : rawQr;
  const rawFee = Number(data.serviceFee);
  const serviceFee =
    Number.isFinite(rawFee) && rawFee >= 1 && rawFee <= 1000000
      ? Math.round(rawFee)
      : 199;

  const pick = (val: unknown, fallback: string, max: number) => {
    if (typeof val !== 'string') return fallback;
    const t = val.trim();
    return t ? t.slice(0, max) : fallback;
  };

  return {
    qrImageDataUrl: safeQr,
    qrFileName:
      safeQr && typeof data.qrFileName === 'string' ? data.qrFileName : '',
    qrSource: detectedSource,
    paymentEnabled:
      typeof data.paymentEnabled === 'boolean' ? data.paymentEnabled : true,
    serviceFee,
    englishInstructionsHeading: pick(
      data.englishInstructionsHeading,
      DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading,
      120
    ),
    englishInstructionsBody: pick(
      data.englishInstructionsBody,
      DEFAULT_PAYMENT_INSTRUCTIONS.englishBody,
      600
    ),
    hinglishInstructionsHeading: pick(
      data.hinglishInstructionsHeading,
      DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading,
      120
    ),
    hinglishInstructionsBody: pick(
      data.hinglishInstructionsBody,
      DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody,
      600
    ),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

export function evaluateRedeemRecord(
  normalizedCode: string,
  record: ManagedRedeemCode | null
): RedeemResult {
  if (!record) {
    return {
      status: 'invalid',
      code: normalizedCode,
      tierLabel: 'Invalid Code',
      message: 'Code not recognized. Please enter a valid active redeem code.',
    };
  }
  if (!record.enabled) {
    return {
      status: 'invalid',
      code: record.code,
      tierLabel: 'Code Disabled',
      message: 'This redeem code has been disabled by an administrator.',
    };
  }
  if (isRedeemCodeExpired(record.expiryDate)) {
    return {
      status: 'invalid',
      code: record.code,
      tierLabel: 'Code Expired',
      message: `This redeem code expired on ${record.expiryDate}.`,
    };
  }
  const balanceLabel = formatBalanceLabel(record.balance, record.tierLabel);
  return {
    status: 'valid',
    code: record.code,
    tierLabel: balanceLabel,
    balance: record.balance,
    message: record.description
      ? `Code accepted (${balanceLabel}): ${record.description}`
      : `Code accepted (${balanceLabel}).`,
  };
}

export function evaluateIpRecord(
  normalizedCode: string,
  record: ManagedIpCode | null
): { valid: boolean; error?: string; matched?: ManagedIpCode } {
  if (!record) {
    return {
      valid: false,
      error: 'IP code not recognized. Use an active admin-approved IP code.',
    };
  }
  if (!record.enabled) {
    return {
      valid: false,
      error: 'This IP code is currently disabled by an administrator.',
    };
  }
  return { valid: true, matched: record };
}

// ------------------------------------------------------------------
// Public Cross-Device Single-Document Verification
// ------------------------------------------------------------------
export async function verifyRedeemCodeFromDb(
  rawCode: string
): Promise<RedeemResult> {
  const normalized = normalizeRedeemCodeId(rawCode);
  if (!normalized) {
    return {
      status: 'invalid',
      code: '',
      tierLabel: 'Not Applied',
      message: 'Please enter a redeem code before applying.',
    };
  }
  if (!isValidRedeemCodeId(normalized)) {
    return {
      status: 'invalid',
      code: normalized,
      tierLabel: 'Invalid Code',
      message: 'Use letters, numbers, underscores, or hyphens only.',
    };
  }

  const path = `${COLLECTIONS.redeemCodes}/${normalized}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.redeemCodes, normalized));
    if (!snap.exists()) {
      return evaluateRedeemRecord(normalized, null);
    }
    const record = mapDocToRedeemCode(
      snap.id,
      snap.data() as Record<string, unknown>
    );
    return evaluateRedeemRecord(normalized, record);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeRedeemCodeFromDb(
  normalizedCode: string,
  onUpdate: (result: RedeemResult) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isValidRedeemCodeId(normalizedCode)) {
    return () => {};
  }
  const path = `${COLLECTIONS.redeemCodes}/${normalizedCode}`;
  return onSnapshot(
    doc(db, COLLECTIONS.redeemCodes, normalizedCode),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(evaluateRedeemRecord(normalizedCode, null));
        return;
      }
      const record = mapDocToRedeemCode(
        snap.id,
        snap.data() as Record<string, unknown>
      );
      onUpdate(evaluateRedeemRecord(normalizedCode, record));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.error('Redeem sync error:', path, error);
      }
    }
  );
}

export async function verifyIpCodeFromDb(
  rawCode: string
): Promise<{ valid: boolean; error?: string; matched?: ManagedIpCode }> {
  const normalized = normalizeIpCodeId(rawCode);
  if (!normalized) {
    return { valid: false, error: 'IP code is required.' };
  }
  if (!isValidIpCodeId(normalized)) {
    return { valid: false, error: 'Use 4–14 letters, numbers, or hyphens.' };
  }

  const path = `${COLLECTIONS.ipCodes}/${normalized}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.ipCodes, normalized));
    if (!snap.exists()) {
      return evaluateIpRecord(normalized, null);
    }
    const record = mapDocToIpCode(
      snap.id,
      snap.data() as Record<string, unknown>
    );
    return evaluateIpRecord(normalized, record);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeIpCodeFromDb(
  normalizedCode: string,
  onUpdate: (res: {
    valid: boolean;
    error?: string;
    matched?: ManagedIpCode;
  }) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isValidIpCodeId(normalizedCode)) {
    return () => {};
  }
  const path = `${COLLECTIONS.ipCodes}/${normalizedCode}`;
  return onSnapshot(
    doc(db, COLLECTIONS.ipCodes, normalizedCode),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(evaluateIpRecord(normalizedCode, null));
        return;
      }
      const record = mapDocToIpCode(
        snap.id,
        snap.data() as Record<string, unknown>
      );
      onUpdate(evaluateIpRecord(normalizedCode, record));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.error('IP code sync error:', path, error);
      }
    }
  );
}

export function subscribePaymentSettingsFromDb(
  onUpdate: (settings: PaymentSettings) => void
): () => void {
  return onSnapshot(
    doc(db, COLLECTIONS.paymentSettings, 'default'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_PAYMENT_SETTINGS);
        return;
      }
      onUpdate(
        mapDocToPaymentSettings(snap.data() as Record<string, unknown>)
      );
    },
    (error) => {
      console.error('Payment settings sync error:', error);
    }
  );
}

// ------------------------------------------------------------------
// Public Customer Connection Request Logging
// ------------------------------------------------------------------
export async function logConnectionRequestToDb(
  req: ConnectionRequest
): Promise<void> {
  if (!SAFE_DOC_ID_RE.test(req.id)) return;
  const path = `${COLLECTIONS.connectionRequests}/${req.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.connectionRequests, req.id), {
      id: req.id,
      countryCode: req.countryCode ?? null,
      countryName: clamp(req.countryName, 80) || 'Not Selected',
      ipAddress: clamp(req.ipAddress, 64),
      redeemCode: clamp(req.redeemCode, 64),
      redeemValidation: req.redeemValidation,
      ipCode: clamp(req.ipCode, 32),
      ipCodeValidation: req.ipCodeValidation,
      requestedAt: clamp(req.requestedAt, 40),
      status: req.status === 'Connected' ? 'Connected' : 'Rejected',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Could not log connection request:', path, error);
  }
}

// ------------------------------------------------------------------
// Password-Based Admin Auth Sync Helpers (Direct Firebase Auth)
// ------------------------------------------------------------------
export function adminIdToFirebaseEmail(adminId: string): string {
  const trimmed = adminId.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const clean = trimmed.replace(/[^a-z0-9._-]/g, '');
  return `${clean || 'sagar551'}@indoxdpro.local`;
}

export async function signInAdminWithFirebase(
  adminId: string,
  password: string
): Promise<{ ok: true; admin: AdminAccount } | { ok: false; error: string }> {
  const {
    browserLocalPersistence,
    setPersistence,
    signInWithEmailAndPassword,
    signOut,
  } = await import('firebase/auth');
  const { auth } = await import('./firebase');

  const trimmedId = adminId.trim();
  const email = adminIdToFirebaseEmail(trimmedId);
  const displayUsername = trimmedId.includes('@')
    ? trimmedId.split('@')[0]
    : trimmedId;

  try {
    await setPersistence(auth, browserLocalPersistence);
    const cred = await signInWithEmailAndPassword(auth, email, password);

    try {
      const profile = await ensurePasswordAdminProfile(
        cred.user.uid,
        displayUsername,
        cred.user.email
      );
      if (!profile || !profile.active) {
        await signOut(auth);
        return {
          ok: false,
          error: 'This administrator account is disabled or unauthorized.',
        };
      }
      return { ok: true, admin: profile };
    } catch {
      await signOut(auth).catch(() => {});
      return {
        ok: false,
        error:
          'Account authenticated, but Firestore Security Rules denied admin access. Verify this user is authorized in Firestore.',
      };
    }
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';

    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      return {
        ok: false,
        error: 'Invalid Admin ID or Password.',
      };
    }
    if (code === 'auth/user-disabled') {
      return {
        ok: false,
        error: 'This administrator account has been disabled.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        ok: false,
        error:
          'Email/Password login is not enabled in Firebase Console (Authentication → Sign-in method).',
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        error:
          'This domain is not listed under Firebase Console → Authentication → Settings → Authorized domains.',
      };
    }
    if (code === 'auth/too-many-requests') {
      return {
        ok: false,
        error: 'Too many failed login attempts. Please wait a few minutes and try again.',
      };
    }
    if (code === 'auth/network-request-failed') {
      return {
        ok: false,
        error: 'Network error reaching Firebase Authentication. Check your connection and try again.',
      };
    }

    return {
      ok: false,
      error: 'Unable to sign in with Firebase Authentication. Please try again.',
    };
  }
}

export async function ensurePasswordAdminProfile(
  uid: string,
  adminId: string,
  email: string | null | undefined
): Promise<AdminAccount | null> {
  const adminRef = doc(db, COLLECTIONS.admins, uid);
  const cleanAdminId = clamp(adminId || 'sagar551', 64);
  try {
    const snap = await getDoc(adminRef);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        id: snap.id,
        adminId:
          typeof data.adminId === 'string'
            ? data.adminId
            : cleanAdminId.toUpperCase(),
        username:
          typeof data.username === 'string' ? data.username : cleanAdminId,
        role: (data.role as AdminAccount['role']) || 'Super Admin',
        active: data.active !== false,
        createdAt:
          typeof data.createdAt === 'string'
            ? data.createdAt
            : new Date().toISOString().slice(0, 10),
      };
    }
    const profile: AdminAccount = {
      id: uid,
      adminId: cleanAdminId.toUpperCase(),
      username: cleanAdminId,
      role: 'Super Admin',
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await setDoc(adminRef, {
      ...profile,
      email: (email || adminIdToFirebaseEmail(cleanAdminId)).slice(0, 160),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `${COLLECTIONS.admins}/${uid}`
    );
  }
}

// ------------------------------------------------------------------
// Admin Live Collection Subscriptions (called ONLY when admin authenticated)
// ------------------------------------------------------------------
export function subscribeAdminCollections(callbacks: {
  onRedeemCodes: (items: ManagedRedeemCode[]) => void;
  onIpCodes: (items: ManagedIpCode[]) => void;
  onVpnEntries: (items: VpnEntry[]) => void;
  onConnectionRequests: (items: ConnectionRequest[]) => void;
  onAdmins: (items: AdminAccount[]) => void;
  onPaymentRequests: (items: PaymentRequest[]) => void;
  onError?: (err: unknown) => void;
}): () => void {
  const errHandler = (path: string) => (err: unknown) => {
    console.error(`Admin listener error at ${path}:`, err);
    callbacks.onError?.(err);
  };

  const unsubs = [
    onSnapshot(
      query(collection(db, COLLECTIONS.redeemCodes), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) =>
            mapDocToRedeemCode(d.id, d.data() as Record<string, unknown>)
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onRedeemCodes(list);
      },
      errHandler(COLLECTIONS.redeemCodes)
    ),
    onSnapshot(
      query(collection(db, COLLECTIONS.ipCodes), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) =>
            mapDocToIpCode(d.id, d.data() as Record<string, unknown>)
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onIpCodes(list);
      },
      errHandler(COLLECTIONS.ipCodes)
    ),
    onSnapshot(
      query(collection(db, COLLECTIONS.vpnEntries), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              countryCode: (data.countryCode as CountryCode) || 'US',
              countryName:
                typeof data.countryName === 'string' ? data.countryName : '',
              city: typeof data.city === 'string' ? data.city : '',
              ipAddress:
                typeof data.ipAddress === 'string' ? data.ipAddress : '',
              ipCode: typeof data.ipCode === 'string' ? data.ipCode : '',
              enabled: Boolean(data.enabled),
              createdAt:
                typeof data.createdAt === 'string' ? data.createdAt : '',
            } satisfies VpnEntry;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onVpnEntries(list);
      },
      errHandler(COLLECTIONS.vpnEntries)
    ),
    onSnapshot(
      query(collection(db, COLLECTIONS.connectionRequests), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              countryCode: (data.countryCode as CountryCode | null) ?? null,
              countryName:
                typeof data.countryName === 'string' ? data.countryName : '',
              ipAddress:
                typeof data.ipAddress === 'string' ? data.ipAddress : '',
              redeemCode:
                typeof data.redeemCode === 'string' ? data.redeemCode : '',
              redeemValidation:
                (data.redeemValidation as ConnectionRequest['redeemValidation']) ||
                'None',
              ipCode: typeof data.ipCode === 'string' ? data.ipCode : '',
              ipCodeValidation:
                (data.ipCodeValidation as ConnectionRequest['ipCodeValidation']) ||
                'None',
              requestedAt:
                typeof data.requestedAt === 'string' ? data.requestedAt : '',
              status: (data.status as RequestStatus) || 'Rejected',
            } satisfies ConnectionRequest;
          })
          .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
        callbacks.onConnectionRequests(list);
      },
      errHandler(COLLECTIONS.connectionRequests)
    ),
    onSnapshot(
      query(collection(db, COLLECTIONS.admins), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            adminId: typeof data.adminId === 'string' ? data.adminId : d.id,
            username:
              typeof data.username === 'string' ? data.username : 'Admin',
            role: (data.role as AdminAccount['role']) || 'Operator',
            active: Boolean(data.active),
            createdAt:
              typeof data.createdAt === 'string' ? data.createdAt : '',
          } satisfies AdminAccount;
        });
        callbacks.onAdmins(list);
      },
      errHandler(COLLECTIONS.admins)
    ),
    onSnapshot(
      query(collection(db, COLLECTIONS.paymentRequests), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PaymentRequest)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        callbacks.onPaymentRequests(list);
      },
      errHandler(COLLECTIONS.paymentRequests)
    ),
  ];

  return () => {
    unsubs.forEach((unsub) => unsub());
  };
}

// ------------------------------------------------------------------
// Admin Write Helpers (all synced to Firestore)
// ------------------------------------------------------------------
function buildRedeemPayload(entry: ManagedRedeemCode, codeId: string) {
  return {
    id: codeId,
    code: codeId,
    balance:
      typeof entry.balance === 'number' && Number.isFinite(entry.balance)
        ? Math.max(0, Math.min(100000000, entry.balance))
        : null,
    expiryDate: clamp(entry.expiryDate, 16),
    tierLabel: clamp(entry.tierLabel, 80),
    description: clamp(entry.description, 300),
    enabled: Boolean(entry.enabled),
    used: Boolean(entry.used),
    usedCount: Math.max(0, Math.floor(entry.usedCount || 0)),
    createdAt: clamp(entry.createdAt, 32),
    updatedAt: serverTimestamp(),
  };
}

export async function saveRedeemCodeToDb(
  entry: ManagedRedeemCode
): Promise<void> {
  const codeId = normalizeRedeemCodeId(entry.code);
  if (!isValidRedeemCodeId(codeId)) {
    throw new Error('Redeem code must use letters, numbers, underscores, or hyphens (max 64 chars).');
  }
  const path = `${COLLECTIONS.redeemCodes}/${codeId}`;
  try {
    await setDoc(
      doc(db, COLLECTIONS.redeemCodes, codeId),
      buildRedeemPayload(entry, codeId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bulkSaveRedeemCodesToDb(
  entries: ManagedRedeemCode[]
): Promise<void> {
  const batch = writeBatch(db);
  for (const entry of entries) {
    const codeId = normalizeRedeemCodeId(entry.code);
    if (!isValidRedeemCodeId(codeId)) continue;
    batch.set(
      doc(db, COLLECTIONS.redeemCodes, codeId),
      buildRedeemPayload(entry, codeId)
    );
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.redeemCodes);
  }
}

export async function updateRedeemCodeInDb(
  previousCode: string,
  entry: ManagedRedeemCode
): Promise<void> {
  const prevId = normalizeRedeemCodeId(previousCode);
  const nextId = normalizeRedeemCodeId(entry.code);
  if (!isValidRedeemCodeId(nextId)) {
    throw new Error('Redeem code must use letters, numbers, underscores, or hyphens (max 64 chars).');
  }
  try {
    if (prevId === nextId) {
      await updateDoc(doc(db, COLLECTIONS.redeemCodes, prevId), {
        balance:
          typeof entry.balance === 'number' && Number.isFinite(entry.balance)
            ? Math.max(0, Math.min(100000000, entry.balance))
            : null,
        expiryDate: clamp(entry.expiryDate, 16),
        tierLabel: clamp(entry.tierLabel, 80),
        description: clamp(entry.description, 300),
        enabled: Boolean(entry.enabled),
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(
        doc(db, COLLECTIONS.redeemCodes, nextId),
        buildRedeemPayload(entry, nextId)
      );
      batch.delete(doc(db, COLLECTIONS.redeemCodes, prevId));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${COLLECTIONS.redeemCodes}/${nextId}`
    );
  }
}

export async function toggleRedeemCodeInDb(
  code: string,
  enabled: boolean
): Promise<void> {
  const codeId = normalizeRedeemCodeId(code);
  const path = `${COLLECTIONS.redeemCodes}/${codeId}`;
  try {
    await updateDoc(doc(db, COLLECTIONS.redeemCodes, codeId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRedeemCodeFromDb(code: string): Promise<void> {
  const codeId = normalizeRedeemCodeId(code);
  const path = `${COLLECTIONS.redeemCodes}/${codeId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.redeemCodes, codeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildIpCodePayload(entry: ManagedIpCode, codeId: string) {
  return {
    id: codeId,
    code: codeId,
    countryCode: entry.countryCode,
    label: clamp(entry.label, 120),
    enabled: Boolean(entry.enabled),
    createdAt: clamp(entry.createdAt, 32),
    updatedAt: serverTimestamp(),
  };
}

export async function saveIpCodeToDb(entry: ManagedIpCode): Promise<void> {
  const codeId = normalizeIpCodeId(entry.code);
  if (!isValidIpCodeId(codeId)) {
    throw new Error('IP code must be 4–14 uppercase letters, numbers, or hyphens.');
  }
  const path = `${COLLECTIONS.ipCodes}/${codeId}`;
  try {
    await setDoc(
      doc(db, COLLECTIONS.ipCodes, codeId),
      buildIpCodePayload(entry, codeId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateIpCodeInDb(
  previousCode: string,
  entry: ManagedIpCode
): Promise<void> {
  const prevId = normalizeIpCodeId(previousCode);
  const nextId = normalizeIpCodeId(entry.code);
  if (!isValidIpCodeId(nextId)) {
    throw new Error('IP code must be 4–14 uppercase letters, numbers, or hyphens.');
  }
  try {
    if (prevId === nextId) {
      await updateDoc(doc(db, COLLECTIONS.ipCodes, prevId), {
        countryCode: entry.countryCode,
        label: clamp(entry.label, 120),
        enabled: Boolean(entry.enabled),
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(
        doc(db, COLLECTIONS.ipCodes, nextId),
        buildIpCodePayload(entry, nextId)
      );
      batch.delete(doc(db, COLLECTIONS.ipCodes, prevId));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${COLLECTIONS.ipCodes}/${nextId}`
    );
  }
}

export async function toggleIpCodeInDb(
  code: string,
  enabled: boolean
): Promise<void> {
  const codeId = normalizeIpCodeId(code);
  const path = `${COLLECTIONS.ipCodes}/${codeId}`;
  try {
    await updateDoc(doc(db, COLLECTIONS.ipCodes, codeId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteIpCodeFromDb(code: string): Promise<void> {
  const codeId = normalizeIpCodeId(code);
  const path = `${COLLECTIONS.ipCodes}/${codeId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.ipCodes, codeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveVpnEntryToDb(entry: VpnEntry): Promise<void> {
  const path = `${COLLECTIONS.vpnEntries}/${entry.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.vpnEntries, entry.id), {
      id: entry.id,
      countryCode: entry.countryCode,
      countryName: clamp(entry.countryName, 80),
      city: clamp(entry.city, 80),
      ipAddress: clamp(entry.ipAddress, 64),
      ipCode: normalizeIpCodeId(entry.ipCode),
      enabled: Boolean(entry.enabled),
      createdAt: clamp(entry.createdAt, 32),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateVpnEntryInDb(entry: VpnEntry): Promise<void> {
  const path = `${COLLECTIONS.vpnEntries}/${entry.id}`;
  try {
    await updateDoc(doc(db, COLLECTIONS.vpnEntries, entry.id), {
      countryCode: entry.countryCode,
      countryName: clamp(entry.countryName, 80),
      city: clamp(entry.city, 80),
      ipAddress: clamp(entry.ipAddress, 64),
      ipCode: normalizeIpCodeId(entry.ipCode),
      enabled: Boolean(entry.enabled),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVpnEntryFromDb(id: string): Promise<void> {
  const path = `${COLLECTIONS.vpnEntries}/${id}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.vpnEntries, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateConnectionRequestStatusInDb(
  id: string,
  status: RequestStatus
): Promise<void> {
  const path = `${COLLECTIONS.connectionRequests}/${id}`;
  try {
    await updateDoc(doc(db, COLLECTIONS.connectionRequests, id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConnectionRequestFromDb(id: string): Promise<void> {
  const path = `${COLLECTIONS.connectionRequests}/${id}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.connectionRequests, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAdminAccountToDb(
  account: AdminAccount
): Promise<void> {
  const path = `${COLLECTIONS.admins}/${account.id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.admins, account.id), {
      id: account.id,
      adminId: clamp(account.adminId, 64),
      username: clamp(account.username, 80),
      role: account.role,
      active: Boolean(account.active),
      createdAt: clamp(account.createdAt, 32),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdminAccountFromDb(id: string): Promise<void> {
  const path = `${COLLECTIONS.admins}/${id}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.admins, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePaymentSettingsToDb(
  next: PaymentSettings
): Promise<void> {
  const detectedSource = inferQrSource(next.qrImageDataUrl);
  const qrValue = detectedSource === 'none' ? null : next.qrImageDataUrl;
  if (qrValue && qrValue.length > MAX_QR_FIRESTORE_CHARS) {
    throw new Error(
      'Uploaded QR image is too large for cloud sync. Please upload a smaller image or paste an HTTPS URL.'
    );
  }
  const path = `${COLLECTIONS.paymentSettings}/default`;
  try {
    await setDoc(doc(db, COLLECTIONS.paymentSettings, 'default'), {
      qrImageDataUrl: qrValue,
      qrFileName: clamp(next.qrFileName, 255),
      qrSource: detectedSource,
      paymentEnabled: Boolean(next.paymentEnabled),
      serviceFee: Math.max(
        1,
        Math.min(1000000, Math.round(Number(next.serviceFee) || 199))
      ),
      englishInstructionsHeading:
        clamp(next.englishInstructionsHeading, 120) ||
        DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading,
      englishInstructionsBody:
        clamp(next.englishInstructionsBody, 600) ||
        DEFAULT_PAYMENT_INSTRUCTIONS.englishBody,
      hinglishInstructionsHeading:
        clamp(next.hinglishInstructionsHeading, 120) ||
        DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading,
      hinglishInstructionsBody:
        clamp(next.hinglishInstructionsBody, 600) ||
        DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody,
      updatedAt: clamp(next.updatedAt || new Date().toISOString(), 40),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updatePaymentRequestInDb(
  req: PaymentRequest
): Promise<void> {
  const path = `${COLLECTIONS.paymentRequests}/${req.id}`;
  try {
    await updateDoc(doc(db, COLLECTIONS.paymentRequests, req.id), {
      status: req.status,
      updatedAt: clamp(req.updatedAt, 40),
      auditLog: req.auditLog.slice(0, 50),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
