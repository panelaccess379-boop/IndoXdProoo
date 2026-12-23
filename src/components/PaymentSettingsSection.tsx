import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  ImagePlus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminAccount,
  PaymentRequest,
  PaymentSettings,
  PaymentStatus,
  SaveResult,
} from '../types/vpn';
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

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_QR_BYTES = 2 * 1024 * 1024; // 2 MB limit for browser storage safety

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

  const [draftQrUrl, setDraftQrUrl] = useState<string | null>(
    paymentSettings.qrImageDataUrl
  );
  const [draftFileName, setDraftFileName] = useState<string>(
    paymentSettings.qrFileName
  );
  const [draftEnabled, setDraftEnabled] = useState<boolean>(
    paymentSettings.paymentEnabled
  );
  const [qrError, setQrError] = useState('');
  const [qrSuccess, setQrSuccess] = useState('');
  const [confirmDeleteQr, setConfirmDeleteQr] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [viewingRequestId, setViewingRequestId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const viewingRequest = useMemo(
    () => paymentRequests.find((r) => r.id === viewingRequestId) ?? null,
    [paymentRequests, viewingRequestId]
  );

  const hasUnsavedChanges =
    draftQrUrl !== paymentSettings.qrImageDataUrl ||
    draftFileName !== paymentSettings.qrFileName ||
    draftEnabled !== paymentSettings.paymentEnabled;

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQrError('');
    setQrSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const validType =
      ALLOWED_IMAGE_TYPES.includes(file.type) ||
      ['png', 'jpg', 'jpeg'].includes(ext);

    if (!validType) {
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
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        setDraftQrUrl(reader.result);
        setDraftFileName(file.name);
        setQrSuccess('Preview ready. Click "Save QR Code" to apply changes.');
      } else {
        setQrError('Could not read image file.');
      }
    };
    reader.onerror = () => {
      setQrError('Failed to read selected image.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveSettings = () => {
    setQrError('');
    setQrSuccess('');
    const res = onSaveSettings({
      qrImageDataUrl: draftQrUrl,
      qrFileName: draftFileName,
      paymentEnabled: draftEnabled,
      serviceFee: 199,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok) {
      setQrError(res.error || 'Failed to save payment settings.');
      return;
    }
    setQrSuccess('Payment settings saved and active on the customer portal.');
  };

  const handleConfirmDeleteQr = () => {
    setConfirmDeleteQr(false);
    setQrError('');
    setQrSuccess('');
    setDraftQrUrl(null);
    setDraftFileName('');
    const res = onSaveSettings({
      qrImageDataUrl: null,
      qrFileName: '',
      paymentEnabled: draftEnabled,
      serviceFee: 199,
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
              Upload a PNG, JPG, or JPEG payment QR code for the ₹199 checkout
              screen. Stored in browser storage for this demo.
            </p>
          </div>

          {/* Enable / Disable Payment Option Toggle */}
          <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#06040a] p-1">
            <button
              type="button"
              onClick={() => {
                setDraftEnabled(true);
                setQrSuccess('');
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all ${
                draftEnabled
                  ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Enabled
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftEnabled(false);
                setQrSuccess('');
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-all ${
                !draftEnabled
                  ? 'border border-rose-400/45 bg-rose-500/15 text-rose-300'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Disabled
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-[200px_1fr] sm:items-center">
          {/* QR Preview */}
          <div className="flex h-[200px] w-full max-w-[200px] items-center justify-center overflow-hidden rounded-2xl border border-violet-500/25 bg-[#06040a] p-2">
            {draftQrUrl ? (
              <img
                src={draftQrUrl}
                alt="Payment QR preview"
                className="h-full w-full rounded-xl bg-white object-contain p-1.5"
              />
            ) : (
              <div className="flex flex-col items-center px-4 text-center text-xs text-slate-500">
                <QrCode className="mb-2 h-8 w-8 text-violet-400/45" aria-hidden="true" />
                <span>No QR uploaded</span>
              </div>
            )}
          </div>

          {/* Upload / Replace / Delete / Save Controls */}
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload payment QR code image"
            />

            <div className="text-xs text-slate-300">
              <span className="text-slate-400">Current file: </span>
              <span className="font-mono text-violet-200">
                {draftFileName || 'None uploaded'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-3.5 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-900/50"
              >
                {draftQrUrl ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Replace QR Code
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload QR Code
                  </>
                )}
              </button>

              {draftQrUrl ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteQr(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/25 bg-[#1b0d14] px-3.5 py-2 text-xs font-medium text-rose-200 hover:border-rose-400/50 hover:bg-rose-950/60"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete QR Code
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={!hasUnsavedChanges}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save QR Code
              </button>
            </div>

            {qrError ? (
              <p
                className="flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{qrError}</span>
              </p>
            ) : null}

            {qrSuccess ? (
              <p
                className="flex items-start gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#10B981]"
                role="status"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{qrSuccess}</span>
              </p>
            ) : null}
          </div>
        </div>
      </section>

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
        description="Are you sure you want to remove the uploaded payment QR code? Customers will not be able to pay until a new QR code is uploaded."
        confirmLabel="Delete QR"
        onConfirm={handleConfirmDeleteQr}
        onCancel={() => setConfirmDeleteQr(false)}
      />
    </div>
  );
};
