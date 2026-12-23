import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ImageOff,
  Info,
  QrCode,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  CountryNode,
  PaymentRequest,
  PaymentSettings,
  SaveResult,
} from '../types/vpn';
import { inferQrSource } from '../utils/storage';
import { CountryFlag } from './CountryFlag';

interface PaymentScreenProps {
  orderId: string;
  country: CountryNode;
  ipAddress: string;
  redeemCode: string;
  ipCode: string;
  paymentSettings: PaymentSettings;
  submittedRequest: PaymentRequest | null;
  onSubmitPaymentReference: (referenceId: string) => SaveResult;
  onProceedToSimulatedConnection: () => void;
  onBack: () => void;
}

export const PaymentScreen: React.FC<PaymentScreenProps> = ({
  orderId,
  country,
  paymentSettings,
  submittedRequest,
  onSubmitPaymentReference,
  onProceedToSimulatedConnection,
  onBack,
}) => {
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [referenceId, setReferenceId] = useState('');
  const [refError, setRefError] = useState('');
  const [submitNotice, setSubmitNotice] = useState('');
  const [qrLoadError, setQrLoadError] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  const fee = paymentSettings.serviceFee || 199;
  const effectiveStatus = submittedRequest?.status ?? 'Pending';
  const isPaid = effectiveStatus === 'PAID';
  const isRejected = effectiveStatus === 'Rejected';
  const qrSource = useMemo(
    () => inferQrSource(paymentSettings.qrImageDataUrl),
    [paymentSettings.qrImageDataUrl]
  );
  const safeQrSrc = qrSource === 'none' ? null : paymentSettings.qrImageDataUrl;
  const hasQr = Boolean(safeQrSrc);
  const paymentsDisabled = !paymentSettings.paymentEnabled;
  const canOpenQrModal = !isPaid && paymentSettings.paymentEnabled && hasQr;

  useEffect(() => {
    setQrLoadError(false);
    setDownloadNotice('');
  }, [safeQrSrc]);

  const triggerDownloadLink = (href: string, filename: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadQr = async () => {
    if (!safeQrSrc || qrLoadError || isDownloading) return;
    setDownloadNotice('');

    if (qrSource === 'upload') {
      const ext = safeQrSrc.includes('image/png') ? 'png' : 'jpg';
      triggerDownloadLink(safeQrSrc, `IndoXDPro-Payment-QR-${orderId}.${ext}`);
      return;
    }

    setIsDownloading(true);
    try {
      const response = await fetch(safeQrSrc, {
        mode: 'cors',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) {
        throw new Error('Download failed');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const ext = blob.type.includes('png') ? 'png' : 'jpg';
      triggerDownloadLink(objectUrl, `IndoXDPro-Payment-QR-${orderId}.${ext}`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      setDownloadNotice(
        'Direct download is restricted by the image host. Long-press or right-click the QR image to save it.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRefError('');
    setSubmitNotice('');

    if (!paymentSettings.paymentEnabled) {
      setRefError('Payments are currently disabled by an administrator.');
      return;
    }

    const cleaned = referenceId.trim().toUpperCase();
    if (!cleaned || cleaned.length < 6) {
      setRefError('Enter a valid payment reference / UTR ID (min 6 characters).');
      return;
    }
    if (!/^[A-Z0-9-]{6,32}$/.test(cleaned)) {
      setRefError('Use letters, numbers, or hyphens only.');
      return;
    }

    const result = onSubmitPaymentReference(cleaned);
    if (!result.ok) {
      setRefError(result.error || 'Could not submit payment reference.');
      return;
    }

    setReferenceId('');
    setSubmitNotice(
      'Payment reference submitted for verification. Status remains Pending until approved by an authorized admin.'
    );
    setQrModalOpen(false);
  };

  return (
    <>
      <section
        className="relative w-full max-w-[420px] rounded-[28px] border border-violet-500/20 bg-[#090611] px-6 py-7 shadow-[0_0_65px_rgba(124,58,237,0.16),0_28px_70px_rgba(0,0,0,0.88)] sm:px-7 sm:py-8"
        aria-label="Complete your payment"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#120d1d] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-violet-400/40 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold ${
              isPaid
                ? 'border-[#10B981]/45 bg-[#10B981]/15 text-[#10B981]'
                : isRejected
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
            }`}
          >
            {isPaid ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : isRejected ? (
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {effectiveStatus}
          </span>
        </div>

        <div className="mt-5 text-center">
          <h1 className="text-[24px] font-bold tracking-tight text-white">
            Complete Your Payment
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Review your order summary before completing payment verification.
          </p>
        </div>

        {/* Clear upfront disclosure */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-violet-500/20 bg-[#130d24] px-3.5 py-2.5 text-[11px] leading-relaxed text-violet-200/85">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" aria-hidden="true" />
          <span>
            Demo disclosure: This portal simulates a VPN interface and does not
            create a real VPN tunnel. Do not transfer real funds unless purchasing
            a verified operational service.
          </span>
        </div>

        {/* Order Details */}
        <div className="mt-5 space-y-3 rounded-2xl border border-white/[0.08] bg-[#07050d] p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">Service Fee</span>
            <span className="font-mono text-base font-bold tabular-nums text-white">
              ₹{fee.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
            <span className="text-xs text-slate-400">Payment Status</span>
            <span
              className={`font-semibold text-xs ${
                isPaid
                  ? 'text-[#10B981]'
                  : isRejected
                    ? 'text-rose-400'
                    : 'text-amber-300'
              }`}
            >
              {effectiveStatus}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
            <span className="text-xs text-slate-400">Selected Country</span>
            <span className="inline-flex items-center gap-2 text-xs font-medium text-white">
              <CountryFlag
                code={country.code}
                className="h-[14px] w-[20px] shrink-0 overflow-hidden rounded-[2px]"
              />
              {country.name}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
            <span className="text-xs text-slate-400">Order ID</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-violet-300">
              {orderId}
            </span>
          </div>

          {submittedRequest?.referenceId ? (
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
              <span className="text-xs text-slate-400">Reference ID</span>
              <span className="font-mono text-xs font-semibold text-slate-200">
                {submittedRequest.referenceId}
              </span>
            </div>
          ) : null}
        </div>

        {/* Instructions */}
        {!isPaid ? (
          <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#0d0a16] px-3.5 py-3 text-[11.5px] leading-relaxed text-slate-300">
            Tap <strong className="text-white">PAY ₹{fee}</strong> to view the
            admin-uploaded UPI QR code, submit your payment reference ID, and
            wait for authorized admin verification.
          </div>
        ) : null}

        {submitNotice && !isPaid && !isRejected ? (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
            role="status"
          >
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{submitNotice}</span>
          </div>
        ) : null}

        {paymentsDisabled && !isPaid ? (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Payments are currently disabled by an administrator.</span>
          </div>
        ) : !hasQr && !isPaid ? (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              No payment QR code has been configured yet. An administrator must
              upload a QR image or add a QR image URL in Payment Settings before
              payments can proceed.
            </span>
          </div>
        ) : null}

        {isRejected ? (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            role="alert"
          >
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              This payment request was rejected during verification. Contact an
              administrator or submit a valid reference ID below.
            </span>
          </div>
        ) : null}

        {isPaid ? (
          <div className="mt-5 space-y-3">
            <div
              className="flex items-start gap-2.5 rounded-xl border border-[#10B981]/40 bg-[#091c16] px-4 py-3 text-xs text-emerald-100"
              role="status"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]"
                aria-hidden="true"
              />
              <span>
                Payment confirmed as <strong className="text-[#10B981]">PAID</strong>.
                You may now start the simulated demo connection state (no real
                VPN tunnel is created).
              </span>
            </div>

            <button
              type="button"
              onClick={onProceedToSimulatedConnection}
              className="flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#10B981] to-emerald-600 px-6 text-sm font-bold tracking-[0.04em] text-[#03140e] shadow-[0_0_28px_rgba(16,185,129,0.42)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              START SIMULATED CONNECTION
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!canOpenQrModal}
            onClick={() => {
              setRefError('');
              setQrModalOpen(true);
            }}
            className="mt-6 flex h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#8b3dff] via-[#a855f7] to-[#9333ea] px-6 text-[15px] font-bold tracking-[0.05em] text-white shadow-[0_0_32px_rgba(168,85,247,0.52),0_10px_28px_rgba(124,58,237,0.42)] transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
            <span>PAY ₹{fee}</span>
          </button>
        )}
      </section>

      {/* QR Code Payment Modal */}
      {qrModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-payment-modal-title"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-violet-500/35 bg-[#0b0814] p-5 shadow-[0_0_55px_rgba(139,61,255,0.24),0_28px_70px_rgba(0,0,0,0.9)] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/70 to-transparent"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <h2
                  id="qr-payment-modal-title"
                  className="text-base font-bold text-white"
                >
                  Scan &amp; Pay ₹{fee}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-violet-300">
                  Order: {orderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="Close payment modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center text-center">
              {safeQrSrc && !qrLoadError ? (
                <div className="rounded-2xl border border-violet-400/30 bg-white p-3 shadow-[0_0_30px_rgba(139,61,255,0.22)]">
                  <img
                    src={safeQrSrc}
                    alt="Payment QR code"
                    referrerPolicy="no-referrer"
                    onError={() => setQrLoadError(true)}
                    className="h-52 w-52 object-contain sm:h-56 sm:w-56"
                  />
                </div>
              ) : safeQrSrc && qrLoadError ? (
                <div
                  className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-amber-400/35 bg-[#06040a] p-4 text-xs text-amber-200"
                  role="alert"
                >
                  <ImageOff
                    className="mb-2 h-8 w-8 text-amber-300/80"
                    aria-hidden="true"
                  />
                  <span>
                    Unable to load the payment QR image right now. Please ask an
                    administrator to update the QR code.
                  </span>
                </div>
              ) : (
                <div className="flex h-48 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-violet-500/30 bg-[#06040a] p-4 text-xs text-slate-400">
                  <QrCode className="mb-2 h-8 w-8 text-violet-400/50" aria-hidden="true" />
                  <span>No QR code available.</span>
                </div>
              )}

              <p className="mt-3 text-sm font-bold text-white">
                Amount: <span className="font-mono text-[#10B981]">₹{fee}</span>
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Scan the QR code using a supported UPI payment app.
              </p>

              {safeQrSrc && !qrLoadError ? (
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={isDownloading}
                  className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-4 py-1.5 text-xs font-medium text-violet-100 transition-colors hover:bg-violet-900/60 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {isDownloading ? 'Preparing...' : 'Download QR'}
                </button>
              ) : null}

              {downloadNotice ? (
                <p
                  className="mt-2.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200"
                  role="status"
                >
                  {downloadNotice}
                </p>
              ) : null}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3 border-t border-white/[0.08] pt-4">
              <div>
                <label
                  htmlFor="payment-reference-id"
                  className="mb-1.5 block text-xs font-semibold text-slate-200"
                >
                  Payment Reference ID / UTR
                </label>
                <input
                  id="payment-reference-id"
                  type="text"
                  autoComplete="off"
                  value={referenceId}
                  onChange={(e) => {
                    setReferenceId(e.target.value);
                    if (refError) setRefError('');
                  }}
                  placeholder="Enter payment reference ID"
                  className="min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
                <p className="mt-1 text-[10.5px] text-slate-500">
                  Never enter your UPI PIN or banking password. Submissions remain
                  Pending until verified by an authorized administrator.
                </p>
              </div>

              {refError ? (
                <p
                  className="flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{refError}</span>
                </p>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="min-h-[42px] rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-400/40"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={!paymentSettings.paymentEnabled || !hasQr || qrLoadError}
                  className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Submit Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
};
