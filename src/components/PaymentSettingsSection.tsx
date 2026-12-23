import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  ImageOff,
  ImagePlus,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  PaymentQrSource,
  PaymentRequest,
  PaymentSettings,
  PaymentStatus,
  SaveResult,
} from '../types/vpn';
import {
  inferQrSource,
  isSafeHttpsImageUrl,
  isSafeUploadedQrDataUrl,
} from '../utils/storage';
import { CountryFlag } from './CountryFlag';
import { ConfirmDialog } from './ConfirmDialog';

interface PaymentSettingsSectionProps {
  currentAdmin: AdminAccount;
  paymentSettings: PaymentSettings;
  paymentRequests: PaymentRequest[];
  onSaveSettings: (next: PaymentSettings) => SaveResult;
  onApprovePayment: (id: string) => SaveResult;
  onRejectPayment: (id: string) => SaveResult;
}

type QrMethodTab = 'upload' | 'url';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_QR_BYTES = 2 * 1024 * 1024; // 2 MB limit for browser storage safety
const URL_PREVIEW_TIMEOUT_MS = 10000;

const SOURCE_LABELS: Record<PaymentQrSource, string> = {
  upload: 'Uploaded Image',
  url: 'URL',
  none: 'None',
};

const STATUS_BADGE: Record<PaymentStatus, string> = {
  Pending: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
  PAID: 'border-[#10B981]/40 bg-[#10B981]/12 text-[#10B981]',
  Rejected: 'border-rose-400/35 bg-rose-500/10 text-rose-300',
};

export const PaymentSettingsSection: React.FC<PaymentSettingsSectionProps> = ({
  currentAdmin,
  paymentSettings,
  paymentRequests,
  onSaveSettings,
  onApprovePayment,
  onRejectPayment,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorPanelRef = useRef<HTMLDivElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const previewTokenRef = useRef(0);
  const previewTimerRef = useRef<number | null>(null);

  const savedSource: PaymentQrSource = useMemo(
    () => inferQrSource(paymentSettings.qrImageDataUrl),
    [paymentSettings.qrImageDataUrl]
  );
  const savedQrValue =
    savedSource === 'none' ? null : paymentSettings.qrImageDataUrl;

  const [activeTab, setActiveTab] = useState<QrMethodTab>(() =>
    savedSource === 'url' ? 'url' : 'upload'
  );

  // Upload tab draft state
  const [uploadDraftDataUrl, setUploadDraftDataUrl] = useState<string | null>(
    savedSource === 'upload' ? savedQrValue : null
  );
  const [uploadDraftFileName, setUploadDraftFileName] = useState<string>(
    savedSource === 'upload' ? paymentSettings.qrFileName : ''
  );

  // URL tab draft state
  const [urlInput, setUrlInput] = useState<string>(
    savedSource === 'url' && savedQrValue ? savedQrValue : ''
  );
  const [verifiedUrl, setVerifiedUrl] = useState<string | null>(
    savedSource === 'url' ? savedQrValue : null
  );
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // Saved-image broken load tracking
  const [savedQrLoadError, setSavedQrLoadError] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [modalQrLoadError, setModalQrLoadError] = useState(false);

  // Configurable service fee state
  const currentFee = paymentSettings.serviceFee || 199;
  const [feeInput, setFeeInput] = useState<string>(String(currentFee));

  // Feedback & confirmation
  const [qrError, setQrError] = useState('');
  const [qrSuccess, setQrSuccess] = useState('');
  const [confirmDeleteQr, setConfirmDeleteQr] = useState(false);

  // Payment requests table state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [viewingRequestId, setViewingRequestId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setSavedQrLoadError(false);
    setModalQrLoadError(false);
  }, [savedQrValue]);

  useEffect(() => {
    setFeeInput(String(currentFee));
  }, [currentFee]);

  useEffect(() => {
    return () => {
      previewTokenRef.current += 1;
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  const cancelPendingUrlPreview = () => {
    previewTokenRef.current += 1;
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setIsPreviewLoading(false);
  };

  const viewingRequest = useMemo(
    () => paymentRequests.find((r) => r.id === viewingRequestId) ?? null,
    [paymentRequests, viewingRequestId]
  );

  const hasUploadChanges =
    uploadDraftDataUrl !== (savedSource === 'upload' ? savedQrValue : null) ||
    (uploadDraftDataUrl !== null &&
      uploadDraftFileName !== paymentSettings.qrFileName);

  const trimmedUrlInput = urlInput.trim();
  const urlMatchesVerified =
    Boolean(verifiedUrl) && trimmedUrlInput === verifiedUrl;
  const hasUrlChangesToSave =
    urlMatchesVerified && verifiedUrl !== savedQrValue;

  const stats = useMemo(() => {
    const pending = paymentRequests.filter((r) => r.status === 'Pending').length;
    const paidList = paymentRequests.filter((r) => r.status === 'PAID');
    const rejected = paymentRequests.filter((r) => r.status === 'Rejected').length;
    const totalVerifiedAmount = paidList.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    return {
      total: paymentRequests.length,
      pending,
      verified: paidList.length,
      rejected,
      totalVerifiedAmount,
    };
  }, [paymentRequests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return paymentRequests.filter((req) => {
      const matchesStatus =
        statusFilter === 'all' || req.status === statusFilter;
      const matchesQuery =
        !q ||
        req.orderId.toLowerCase().includes(q) ||
        req.referenceId.toLowerCase().includes(q) ||
        req.countryName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [paymentRequests, searchQuery, statusFilter]);

  const handleSwitchTab = (tab: QrMethodTab) => {
    setActiveTab(tab);
    setQrError('');
    setQrSuccess('');
    if (tab !== 'url') {
      cancelPendingUrlPreview();
    }
  };

  const handleToggleQrEnabled = (enabled: boolean) => {
    setQrError('');
    setQrSuccess('');
    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: savedQrValue,
      qrSource: savedSource,
      paymentEnabled: enabled,
      serviceFee: currentFee,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok) {
      setQrError(res.error || 'Failed to update QR status.');
      return;
    }
    setQrSuccess(
      enabled
        ? 'Payment QR is now enabled on the customer portal.'
        : 'Payment QR is now disabled on the customer portal.'
    );
  };

  const handleSaveServiceFee = (e: React.FormEvent) => {
    e.preventDefault();
    setQrError('');
    setQrSuccess('');
    const parsed = Number(feeInput.trim());
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1 || parsed > 1000000) {
      setQrError('Enter a valid whole rupee amount between ₹1 and ₹10,00,000.');
      return;
    }
    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: savedQrValue,
      qrSource: savedSource,
      serviceFee: parsed,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok) {
      setQrError(res.error || 'Failed to update payment amount.');
      return;
    }
    setQrSuccess(`Payment amount updated to ₹${parsed.toLocaleString('en-IN')}.`);
  };

  const handleUpdateQrScroll = () => {
    setQrError('');
    setQrSuccess('');
    editorPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
    if (activeTab === 'url') {
      window.setTimeout(() => urlInputRef.current?.focus(), 200);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQrError('');
    setQrSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const validType =
      ALLOWED_IMAGE_TYPES.includes(file.type) ||
      ['png', 'jpg', 'jpeg'].includes(ext);

    if (!validType || file.type === 'image/svg+xml' || ext === 'svg') {
      setQrError('Only PNG, JPG, and JPEG images are supported.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_QR_BYTES) {
      setQrError('Image must be 2 MB or smaller so it saves reliably.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (
        typeof reader.result !== 'string' ||
        !isSafeUploadedQrDataUrl(reader.result)
      ) {
        setQrError('Invalid image data. Please choose a valid PNG or JPG file.');
        return;
      }

      const rawDataUrl = reader.result;
      if (rawDataUrl.length <= 680000) {
        setUploadDraftDataUrl(rawDataUrl);
        setUploadDraftFileName(file.name);
        setQrSuccess('Preview ready. Click "Save QR Image" to apply changes.');
        return;
      }

      // Compress oversized QR uploads on-device so they sync reliably to cloud storage
      const img = new Image();
      img.onload = () => {
        const maxSide = 760;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setQrError('Could not process image. Try a smaller PNG or JPG file.');
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        if (compressed.length > 740000 || !isSafeUploadedQrDataUrl(compressed)) {
          setQrError('Image is still too large after compression. Try a smaller QR image or use an HTTPS URL.');
          return;
        }
        setUploadDraftDataUrl(compressed);
        setUploadDraftFileName(file.name);
        setQrSuccess('Image optimized for cloud sync. Click "Save QR Image" to apply.');
      };
      img.onerror = () => {
        setQrError('Could not read image dimensions.');
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => {
      setQrError('Failed to read selected image.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveUploadDraft = () => {
    setUploadDraftDataUrl(null);
    setUploadDraftFileName('');
    setQrError('');
    setQrSuccess('');
  };

  const handleSaveUploadedQr = () => {
    setQrError('');
    setQrSuccess('');
    if (!uploadDraftDataUrl) {
      if (savedSource === 'upload') {
        setConfirmDeleteQr(true);
      } else {
        setQrError('Please upload a PNG, JPG, or JPEG image before saving.');
      }
      return;
    }
    if (!isSafeUploadedQrDataUrl(uploadDraftDataUrl)) {
      setQrError('Only valid PNG, JPG, or JPEG image uploads are allowed.');
      return;
    }
    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: uploadDraftDataUrl,
      qrFileName: uploadDraftFileName || 'uploaded-qr.png',
      qrSource: 'upload',
      paymentEnabled: paymentSettings.paymentEnabled,
      serviceFee: currentFee,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok) {
      setQrError(res.error || 'Failed to save uploaded QR code.');
      return;
    }
    setVerifiedUrl(null);
    setUrlInput('');
    setQrSuccess('Uploaded QR image saved and active on the customer portal.');
  };

  const handlePreviewUrl = () => {
    setQrError('');
    setQrSuccess('');
    cancelPendingUrlPreview();

    const candidate = urlInput.trim();
    if (!candidate) {
      setVerifiedUrl(null);
      setQrError('Please enter a QR code image URL.');
      return;
    }

    if (!isSafeHttpsImageUrl(candidate)) {
      setVerifiedUrl(null);
      setQrError(
        'Enter a valid HTTPS image URL (non-HTTPS, script, data, or SVG URLs are blocked).'
      );
      return;
    }

    const token = ++previewTokenRef.current;
    setIsPreviewLoading(true);
    setVerifiedUrl(null);

    const img = new Image();
    img.referrerPolicy = 'no-referrer';

    previewTimerRef.current = window.setTimeout(() => {
      if (previewTokenRef.current !== token) return;
      img.src = '';
      setIsPreviewLoading(false);
      setVerifiedUrl(null);
      setQrError(
        'Timed out while loading the image URL. Check that the link is accessible and points directly to an image.'
      );
    }, URL_PREVIEW_TIMEOUT_MS);

    img.onload = () => {
      if (previewTokenRef.current !== token) return;
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      setIsPreviewLoading(false);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        setVerifiedUrl(candidate);
        setQrSuccess('Image URL verified. Click "Save QR URL" to apply it.');
      } else {
        setVerifiedUrl(null);
        setQrError('The URL did not return a valid displayable image.');
      }
    };

    img.onerror = () => {
      if (previewTokenRef.current !== token) return;
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      setIsPreviewLoading(false);
      setVerifiedUrl(null);
      setQrError(
        'Unable to load an image from this URL. Verify the direct image link and that the host allows display.'
      );
    };

    img.src = candidate;
  };

  const handleSaveQrUrl = () => {
    setQrError('');
    setQrSuccess('');

    if (!verifiedUrl || urlInput.trim() !== verifiedUrl) {
      setQrError('Please click "Preview" to verify the image URL before saving.');
      return;
    }

    if (!isSafeHttpsImageUrl(verifiedUrl)) {
      setVerifiedUrl(null);
      setQrError('Only valid HTTPS image URLs can be saved.');
      return;
    }

    let hostname = '';
    try {
      hostname = new URL(verifiedUrl).hostname;
    } catch {
      hostname = 'External URL';
    }

    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: verifiedUrl,
      qrFileName: hostname,
      qrSource: 'url',
      paymentEnabled: paymentSettings.paymentEnabled,
      serviceFee: currentFee,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok) {
      setQrError(res.error || 'Failed to save QR image URL.');
      return;
    }
    setUploadDraftDataUrl(null);
    setUploadDraftFileName('');
    setQrSuccess('QR code URL saved and active on the customer portal.');
  };

  const handleCancelUrl = () => {
    cancelPendingUrlPreview();
    setQrError('');
    setQrSuccess('');
    setUrlInput(savedSource === 'url' && savedQrValue ? savedQrValue : '');
    setVerifiedUrl(savedSource === 'url' ? savedQrValue : null);
  };

  const handleConfirmDeleteQr = () => {
    setConfirmDeleteQr(false);
    cancelPendingUrlPreview();
    setQrError('');
    setQrSuccess('');
    setUploadDraftDataUrl(null);
    setUploadDraftFileName('');
    setUrlInput('');
    setVerifiedUrl(null);
    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: null,
      qrFileName: '',
      qrSource: 'none',
      paymentEnabled: paymentSettings.paymentEnabled,
      serviceFee: currentFee,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok) {
      setQrError(res.error || 'Failed to delete QR code.');
      return;
    }
    setQrSuccess('QR code deleted.');
  };

  const handleApprove = (id: string) => {
    setActionError('');
    if (!currentAdmin.active) {
      setActionError('Only active authorized admins can verify payments.');
      return;
    }
    const res = onApprovePayment(id);
    if (!res.ok) {
      setActionError(res.error || 'Could not approve payment.');
    }
  };

  const handleReject = (id: string) => {
    setActionError('');
    if (!currentAdmin.active) {
      setActionError('Only active authorized admins can reject payments.');
      return;
    }
    const res = onRejectPayment(id);
    if (!res.ok) {
      setActionError(res.error || 'Could not reject payment.');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. QR Code Management Card */}
      <section className="rounded-2xl border border-violet-500/18 bg-[#0b0814] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              QR Code Management
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Upload a PNG, JPG, or JPEG image or link a direct HTTPS QR image
              URL for the ₹{currentFee.toLocaleString('en-IN')} direct QR
              payment screen. Synced across all devices via the cloud database.
            </p>
          </div>

          {/* Enable / Disable QR Toggle */}
          <div
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#06040a] p-1"
            role="group"
            aria-label="Enable or disable payment QR code"
          >
            <button
              type="button"
              onClick={() => {
                if (!paymentSettings.paymentEnabled) handleToggleQrEnabled(true);
              }}
              aria-pressed={paymentSettings.paymentEnabled}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all ${
                paymentSettings.paymentEnabled
                  ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Enabled
            </button>
            <button
              type="button"
              onClick={() => {
                if (paymentSettings.paymentEnabled) handleToggleQrEnabled(false);
              }}
              aria-pressed={!paymentSettings.paymentEnabled}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all ${
                !paymentSettings.paymentEnabled
                  ? 'border border-rose-400/45 bg-rose-500/15 text-rose-300'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Disabled
            </button>
          </div>
        </div>

        {/* Configurable Payment Amount (₹) */}
        <form
          onSubmit={handleSaveServiceFee}
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#06040a] px-4 py-3"
        >
          <div>
            <label
              htmlFor="payment-service-fee"
              className="block text-xs font-semibold text-white"
            >
              Payment Amount (₹)
            </label>
            <p className="text-[11px] text-slate-400">
              Shown on the customer direct QR payment screen.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-400">
                ₹
              </span>
              <input
                id="payment-service-fee"
                type="number"
                min={1}
                max={1000000}
                step={1}
                inputMode="numeric"
                value={feeInput}
                onChange={(e) => {
                  setFeeInput(e.target.value);
                  setQrError('');
                  setQrSuccess('');
                }}
                className="h-9 w-28 rounded-lg border border-white/[0.12] bg-[#0b0814] pl-7 pr-2.5 font-mono text-xs font-semibold tabular-nums text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={feeInput.trim() === String(currentFee)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_16px_rgba(147,51,234,0.38)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Amount
            </button>
          </div>
        </form>

        {/* Current QR Code Summary */}
        <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#06040a] p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[128px_1fr] sm:items-center">
            <div className="flex h-[128px] w-[128px] items-center justify-center overflow-hidden rounded-xl border border-violet-500/25 bg-[#0b0814] p-1.5">
              {savedQrValue && !savedQrLoadError ? (
                <img
                  src={savedQrValue}
                  alt="Current active payment QR code"
                  referrerPolicy="no-referrer"
                  onError={() => setSavedQrLoadError(true)}
                  className="h-full w-full rounded-lg bg-white object-contain p-1"
                />
              ) : savedQrValue && savedQrLoadError ? (
                <div className="flex flex-col items-center px-2 text-center text-[10.5px] text-amber-300">
                  <ImageOff className="mb-1 h-6 w-6" aria-hidden="true" />
                  <span>Load failed</span>
                </div>
              ) : (
                <div className="flex flex-col items-center px-2 text-center text-[11px] text-slate-500">
                  <QrCode className="mb-1.5 h-7 w-7 text-violet-400/45" aria-hidden="true" />
                  <span>No QR set</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5 text-xs">
                <h3 className="text-sm font-semibold text-white">
                  Current QR Code
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="text-slate-400">
                    QR Source:{' '}
                    <span
                      className={`ml-0.5 inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        savedSource === 'upload'
                          ? 'border-violet-400/35 bg-violet-500/12 text-violet-200'
                          : savedSource === 'url'
                            ? 'border-sky-400/35 bg-sky-500/12 text-sky-200'
                            : 'border-white/[0.1] bg-white/[0.03] text-slate-400'
                      }`}
                    >
                      {SOURCE_LABELS[savedSource]}
                    </span>
                  </span>
                  <span className="text-slate-400">
                    Status:{' '}
                    <span
                      className={`font-medium ${
                        paymentSettings.paymentEnabled
                          ? 'text-[#10B981]'
                          : 'text-rose-300'
                      }`}
                    >
                      {paymentSettings.paymentEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </span>
                </div>

                {savedQrValue ? (
                  <p className="truncate font-mono text-[11px] text-slate-400">
                    {savedSource === 'url'
                      ? savedQrValue
                      : paymentSettings.qrFileName || 'Uploaded image'}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    No active QR code configured yet. Choose a method below to
                    add one.
                  </p>
                )}

                {savedQrValue && savedQrLoadError ? (
                  <p className="text-[11px] text-amber-300">
                    The current QR image could not be loaded. Update or replace
                    it below.
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {savedQrValue ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalQrLoadError(false);
                      setPreviewModalOpen(true);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-400/45 hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview QR
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={handleUpdateQrScroll}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-3 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-900/50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Update QR
                </button>

                {savedQrValue ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteQr(true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-500/25 bg-[#1b0d14] px-3 py-1.5 text-xs font-medium text-rose-200 hover:border-rose-400/50 hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete QR
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Two-Method Tabs: Upload QR Image / QR Code Image URL */}
        <div ref={editorPanelRef} className="mt-5">
          <div
            className="grid w-full grid-cols-1 gap-1.5 rounded-xl border border-white/[0.08] bg-[#06040a] p-1 sm:inline-flex sm:w-auto"
            role="tablist"
            aria-label="QR code input method"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'upload'}
              onClick={() => handleSwitchTab('upload')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition-all ${
                activeTab === 'upload'
                  ? 'bg-[#8b3dff] text-white shadow-[0_0_16px_rgba(139,61,255,0.4)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload QR Image
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'url'}
              onClick={() => handleSwitchTab('url')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition-all ${
                activeTab === 'url'
                  ? 'bg-[#8b3dff] text-white shadow-[0_0_16px_rgba(139,61,255,0.4)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              QR Code Image URL
            </button>
          </div>

          {/* Option 1: Upload QR Image */}
          {activeTab === 'upload' ? (
            <div
              role="tabpanel"
              aria-label="Upload QR Image"
              className="mt-4 grid grid-cols-1 gap-5 rounded-2xl border border-white/[0.07] bg-[#08050f] p-4 sm:grid-cols-[180px_1fr] sm:items-center sm:p-5"
            >
              <div className="flex h-[180px] w-full max-w-[180px] items-center justify-center overflow-hidden rounded-2xl border border-violet-500/25 bg-[#06040a] p-2">
                {uploadDraftDataUrl ? (
                  <img
                    src={uploadDraftDataUrl}
                    alt="Uploaded payment QR preview"
                    className="h-full w-full rounded-xl bg-white object-contain p-1.5"
                  />
                ) : (
                  <div className="flex flex-col items-center px-4 text-center text-xs text-slate-500">
                    <ImagePlus
                      className="mb-2 h-8 w-8 text-violet-400/45"
                      aria-hidden="true"
                    />
                    <span>PNG, JPG, or JPEG</span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  onChange={handleFileChange}
                  className="hidden"
                  aria-label="Upload payment QR code image"
                />

                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-200">
                    Upload from phone or computer (PNG, JPG, JPEG · max 2 MB)
                  </p>
                  <p className="text-xs text-slate-400">
                    Selected file:{' '}
                    <span className="font-mono text-violet-200">
                      {uploadDraftFileName || 'None selected'}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-3.5 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-900/50"
                  >
                    {uploadDraftDataUrl ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Replace Image
                      </>
                    ) : (
                      <>
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Choose Image
                      </>
                    )}
                  </button>

                  {uploadDraftDataUrl ? (
                    <button
                      type="button"
                      onClick={handleRemoveUploadDraft}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-rose-400/40 hover:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleSaveUploadedQr}
                    disabled={!uploadDraftDataUrl || !hasUploadChanges}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save QR Image
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Option 2: QR Code Image URL */
            <div
              role="tabpanel"
              aria-label="QR Code Image URL"
              className="mt-4 grid grid-cols-1 gap-5 rounded-2xl border border-white/[0.07] bg-[#08050f] p-4 sm:grid-cols-[180px_1fr] sm:items-start sm:p-5"
            >
              <div className="flex h-[180px] w-full max-w-[180px] items-center justify-center overflow-hidden rounded-2xl border border-violet-500/25 bg-[#06040a] p-2">
                {isPreviewLoading ? (
                  <div className="flex flex-col items-center px-3 text-center text-xs text-violet-300">
                    <Loader2
                      className="mb-2 h-7 w-7 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Checking image...</span>
                  </div>
                ) : verifiedUrl ? (
                  <img
                    src={verifiedUrl}
                    alt="QR code URL preview"
                    referrerPolicy="no-referrer"
                    onError={() => {
                      setVerifiedUrl(null);
                      setQrError(
                        'The previewed image URL failed to render. Verify the direct image link.'
                      );
                    }}
                    className="h-full w-full rounded-xl bg-white object-contain p-1.5"
                  />
                ) : (
                  <div className="flex flex-col items-center px-4 text-center text-xs text-slate-500">
                    <QrCode
                      className="mb-2 h-8 w-8 text-violet-400/45"
                      aria-hidden="true"
                    />
                    <span>Preview will appear here</span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="qr-image-url-input"
                    className="mb-1.5 block text-xs font-semibold text-slate-200"
                  >
                    Enter QR Code Image URL
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      ref={urlInputRef}
                      id="qr-image-url-input"
                      type="url"
                      autoComplete="off"
                      spellCheck={false}
                      value={urlInput}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setUrlInput(nextVal);
                        setQrError('');
                        setQrSuccess('');
                        if (isPreviewLoading) {
                          cancelPendingUrlPreview();
                        }
                        if (verifiedUrl && nextVal.trim() !== verifiedUrl) {
                          setVerifiedUrl(null);
                        }
                      }}
                      placeholder="https://example.com/payment-qr.png"
                      className="min-h-[42px] flex-1 rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handlePreviewUrl}
                      disabled={isPreviewLoading}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-900/50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isPreviewLoading ? (
                        <>
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                          Previewing...
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Preview
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Accepts direct HTTPS image URLs only. HTTP, scripts, data
                    URIs, and SVG links are rejected.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1 sm:justify-start">
                  <button
                    type="button"
                    onClick={handleCancelUrl}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-400/40"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveQrUrl}
                    disabled={!hasUrlChangesToSave || isPreviewLoading}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save QR URL
                  </button>
                </div>
              </div>
            </div>
          )}

          {qrError ? (
            <p
              className="mt-3 flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              role="alert"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{qrError}</span>
            </p>
          ) : null}

          {qrSuccess ? (
            <p
              className="mt-3 flex items-start gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#10B981]"
              role="status"
            >
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{qrSuccess}</span>
            </p>
          ) : null}
        </div>
      </section>

      {/* Enlarged Current QR Preview Modal */}
      {previewModalOpen && savedQrValue ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Current payment QR code preview"
          onClick={() => setPreviewModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-violet-500/35 bg-[#0b0814] p-5 shadow-2xl shadow-black/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Current QR Code
                </h3>
                <p className="text-[11px] text-slate-400">
                  QR Source: {SOURCE_LABELS[savedSource]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                aria-label="Close QR preview modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center">
              {!modalQrLoadError ? (
                <div className="rounded-2xl border border-violet-400/30 bg-white p-3">
                  <img
                    src={savedQrValue}
                    alt="Current payment QR code enlarged preview"
                    referrerPolicy="no-referrer"
                    onError={() => setModalQrLoadError(true)}
                    className="h-60 w-60 object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-52 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-amber-400/35 bg-[#06040a] p-4 text-center text-xs text-amber-300">
                  <ImageOff className="mb-2 h-8 w-8" aria-hidden="true" />
                  <span>
                    Unable to display this QR image. Update the image or URL.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="mt-4 min-h-[38px] w-full rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-400/40"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 2. Payment Management Statistics */}
      <section className="rounded-2xl border border-violet-500/18 bg-[#0b0814] p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px]">
          <span className="text-slate-400">
            Total Payment Requests:{' '}
            <span className="ml-0.5 font-mono font-semibold tabular-nums text-white">
              {stats.total}
            </span>
          </span>
          <span className="text-slate-400">
            Pending Payments:{' '}
            <span className="ml-0.5 font-mono font-semibold tabular-nums text-amber-300">
              {stats.pending}
            </span>
          </span>
          <span className="text-slate-400">
            Verified Payments:{' '}
            <span className="ml-0.5 font-mono font-semibold tabular-nums text-[#10B981]">
              {stats.verified}
            </span>
          </span>
          <span className="text-slate-400">
            Rejected Payments:{' '}
            <span className="ml-0.5 font-mono font-semibold tabular-nums text-rose-400">
              {stats.rejected}
            </span>
          </span>
          <span className="text-slate-400">
            Total Verified Amount:{' '}
            <span className="ml-0.5 font-mono font-semibold tabular-nums text-violet-300">
              ₹{stats.totalVerifiedAmount.toLocaleString('en-IN')}
            </span>
          </span>
        </div>
      </section>

      {/* 3. Search & Filter for Payment Requests */}
      <section className="rounded-2xl border border-violet-500/18 bg-[#0b0814] p-3.5 sm:p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search payments by order ID, reference ID, or country..."
            className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#06040a] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/70 focus:outline-none"
          />
        </div>

        <div className="mt-2.5 flex w-full flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#06040a] p-1 sm:w-fit">
          {(['all', 'Pending', 'PAID', 'Rejected'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStatusFilter(mode)}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-medium transition-all ${
                statusFilter === mode
                  ? 'bg-[#8b3dff] text-white shadow-[0_0_16px_rgba(139,61,255,0.4)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {mode === 'all' ? 'All' : mode}
            </button>
          ))}
        </div>

        {actionError ? (
          <p
            className="mt-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            role="alert"
          >
            {actionError}
          </p>
        ) : null}
      </section>

      {/* 4. Payment Requests Table */}
      <section className="overflow-hidden rounded-2xl border border-violet-500/18 bg-[#0b0814]">
        {filteredRequests.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-semibold text-white">
              {paymentRequests.length === 0
                ? 'No payment requests submitted yet'
                : 'No matching payment requests'}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              {paymentRequests.length === 0
                ? 'Customer payment submissions will appear here for authorized verification.'
                : 'Adjust your search term or status filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.07] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                  <th className="px-5 py-3.5">Order ID</th>
                  <th className="px-5 py-3.5">Reference ID</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {filteredRequests.map((req) => {
                  const isPending = req.status === 'Pending';
                  return (
                    <tr
                      key={req.id}
                      className="transition-colors hover:bg-violet-500/[0.05]"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-violet-300">
                        {req.orderId}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-200">
                        {req.referenceId}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold tabular-nums text-white">
                        ₹{req.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-400">
                        {req.createdAt}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${STATUS_BADGE[req.status]}`}
                        >
                          {req.status === 'PAID' ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : req.status === 'Rejected' ? (
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Clock className="h-3 w-3" aria-hidden="true" />
                          )}
                          {req.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingRequestId(req.id)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/[0.12] bg-[#13101d] px-2.5 text-[11px] font-medium text-slate-200 hover:border-violet-400/50 hover:text-white"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            View Details
                          </button>
                          <button
                            type="button"
                            disabled={!isPending}
                            onClick={() => handleApprove(req.id)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 text-[11px] font-medium text-[#10B981] hover:bg-[#10B981]/20 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={!isPending}
                            onClick={() => handleReject(req.id)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-rose-500/25 bg-[#1b0d14] px-2.5 text-[11px] font-medium text-rose-200 hover:border-rose-400/50 hover:bg-rose-950/60 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* View Payment Details + Audit Trail Modal */}
      {viewingRequest ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewingRequestId(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-violet-500/35 bg-[#0b0814] p-6 shadow-2xl shadow-black/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <h3 className="text-base font-bold text-white">
                  Payment Request Details
                </h3>
                <p className="font-mono text-xs text-violet-300">
                  {viewingRequest.orderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRequestId(null)}
                aria-label="Close details modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#06040a] p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Reference ID</span>
                <span className="font-mono font-semibold text-white">
                  {viewingRequest.referenceId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Amount</span>
                <span className="font-mono font-semibold text-[#10B981]">
                  ₹{viewingRequest.amount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Country</span>
                <span className="inline-flex items-center gap-1.5 text-white">
                  <CountryFlag
                    code={viewingRequest.countryCode}
                    className="h-[13px] w-[19px] overflow-hidden rounded-[2px]"
                  />
                  {viewingRequest.countryName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Submitted IP</span>
                <span className="font-mono text-slate-200">
                  {viewingRequest.ipAddress}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">IP Code</span>
                <span className="font-mono text-slate-200">
                  {viewingRequest.ipCode}
                </span>
              </div>
              {viewingRequest.redeemCode ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Redeem Code</span>
                  <span className="font-mono text-slate-200">
                    {viewingRequest.redeemCode}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Status</span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[viewingRequest.status]}`}
                >
                  {viewingRequest.status}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase tracking-[0.04em] text-slate-400">
                Audit History
              </h4>
              <div className="mt-2 space-y-2">
                {viewingRequest.auditLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-white/[0.07] bg-[#06040a] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-white">
                        {entry.action}
                      </span>
                      <span className="font-mono text-[10.5px] text-slate-500">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Status: {entry.status} · By: {entry.actor}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              {viewingRequest.status === 'Pending' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleReject(viewingRequest.id)}
                    className="min-h-[38px] rounded-xl border border-rose-500/30 bg-[#1b0d14] px-4 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(viewingRequest.id)}
                    className="min-h-[38px] rounded-xl bg-gradient-to-r from-[#10B981] to-emerald-600 px-4 py-1.5 text-xs font-bold text-[#03140e] hover:brightness-110"
                  >
                    Approve Payment
                  </button>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => setViewingRequestId(null)}
                className="min-h-[38px] rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-400/40"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDeleteQr}
        title="Delete Payment QR Code"
        description="Are you sure you want to remove the current payment QR code? Customers will not be able to pay until a new QR image or URL is saved."
        confirmLabel="Delete QR"
        onConfirm={handleConfirmDeleteQr}
        onCancel={() => setConfirmDeleteQr(false)}
      />
    </div>
  );
};
