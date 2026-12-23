import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ImageOff,
  Info,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
  ZoomIn,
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
  onGenerateNewSession: () => void;
  onProceedToSimulatedConnection: () => void;
  onBack: () => void;
}

const SESSION_DURATION_SECONDS = 5 * 60; // 05:00
const TIMER_RADIUS = 22;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PaymentScreen: React.FC<PaymentScreenProps> = ({
  orderId,
  country,
  paymentSettings,
  submittedRequest,
  onSubmitPaymentReference,
  onGenerateNewSession,
  onProceedToSimulatedConnection,
  onBack,
}) => {
  const [referenceId, setReferenceId] = useState('');
  const [refError, setRefError] = useState('');
  const [submitNotice, setSubmitNotice] = useState('');
  const [qrLoadError, setQrLoadError] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  // 5-minute countdown anchored to a monotonic end timestamp per order session
  const expiresAtRef = useRef<number>(Date.now() + SESSION_DURATION_SECONDS * 1000);
  const [secondsLeft, setSecondsLeft] = useState<number>(SESSION_DURATION_SECONDS);

  const fee = paymentSettings.serviceFee || 199;
  const effectiveStatus = submittedRequest?.status ?? 'Pending';
  const isPaid = effectiveStatus === 'PAID';
  const isRejected = effectiveStatus === 'Rejected';
  const hasSubmittedPending = Boolean(submittedRequest) && effectiveStatus === 'Pending';

  const qrSource = useMemo(
    () => inferQrSource(paymentSettings.qrImageDataUrl),
    [paymentSettings.qrImageDataUrl]
  );
  const safeQrSrc = qrSource === 'none' ? null : paymentSettings.qrImageDataUrl;
  const hasQr = Boolean(safeQrSrc);
  const paymentsDisabled = !paymentSettings.paymentEnabled;

  // Expire only when the timer reaches 00:00 and payment has not been submitted or approved
  const isExpired = !isPaid && !hasSubmittedPending && secondsLeft <= 0;
  const isLowTime = !isExpired && !isPaid && !hasSubmittedPending && secondsLeft <= 60;

  // Reset countdown and local input whenever a new order session begins
  useEffect(() => {
    expiresAtRef.current = Date.now() + SESSION_DURATION_SECONDS * 1000;
    setSecondsLeft(SESSION_DURATION_SECONDS);
    setReferenceId('');
    setRefError('');
    setSubmitNotice('');
    setDownloadNotice('');
    setZoomOpen(false);
  }, [orderId]);

  // Reset QR error state whenever admin updates QR image or URL
  useEffect(() => {
    setQrLoadError(false);
    setDownloadNotice('');
  }, [safeQrSrc]);

  // Tick every second using real clock delta to avoid timer drift
  useEffect(() => {
    if (isPaid || hasSubmittedPending) return;

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((expiresAtRef.current - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [orderId, isPaid, hasSubmittedPending]);

  const progressRatio = Math.max(
    0,
    Math.min(1, secondsLeft / SESSION_DURATION_SECONDS)
  );
  const strokeDashoffset = TIMER_CIRCUMFERENCE * (1 - progressRatio);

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

    if (isExpired) {
      setRefError(
        'This payment session has expired. Generate a new payment session to continue.'
      );
      return;
    }

    if (!paymentSettings.paymentEnabled) {
      setRefError('Payments are currently disabled by an administrator.');
      return;
    }

    if (!hasQr || qrLoadError) {
      setRefError('No valid payment QR code is currently available.');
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
      'Payment reference submitted. Verification stays Pending until approved by an authorized admin.'
    );
  };

  const canSubmit =
    !isExpired &&
    !isPaid &&
    paymentSettings.paymentEnabled &&
    hasQr &&
    !qrLoadError;

  const badgeClass = isPaid
    ? 'border-[#10B981]/45 bg-[#10B981]/15 text-[#10B981]'
    : isExpired
      ? 'border-rose-500/45 bg-rose-500/12 text-rose-300'
      : isRejected
        ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
        : 'border-amber-400/35 bg-amber-500/10 text-amber-200';

  const badgeLabel = isPaid
    ? 'Verified · PAID'
    : isExpired
      ? 'Session Expired'
      : isRejected
        ? 'Rejected'
        : 'Pending Verification';

  return (
    <>
      <section
        className="relative w-full max-w-[440px] rounded-[28px] border border-violet-500/30 bg-[#090611] px-5 py-6 shadow-[0_0_70px_rgba(124,58,237,0.22),0_28px_70px_rgba(0,0,0,0.9)] transition-all duration-300 sm:px-7 sm:py-7"
        aria-label="Direct QR payment screen"
      >
        {/* Top electric violet glow accent line */}
        <div
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/80 to-transparent"
          aria-hidden="true"
        />

        {/* Top Bar: Back + Live Status Badge */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#120d1d] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-violet-400/45 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold ${badgeClass}`}
          >
            {isPaid ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : isExpired || isRejected ? (
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {badgeLabel}
          </span>
        </div>

        {/* 5-Minute Circular + Digital Countdown Timer */}
        {!isPaid ? (
          <div
            className={`mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
              isExpired
                ? 'border-rose-500/40 bg-rose-950/25'
                : isLowTime
                  ? 'border-amber-400/40 bg-amber-950/20'
                  : 'border-violet-500/25 bg-[#100a1e]'
            }`}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-[0.02em] text-slate-300">
                {hasSubmittedPending
                  ? 'Verification In Progress'
                  : 'Payment Session Expires In'}
              </p>
              <p
                className={`mt-0.5 font-mono text-2xl font-bold tracking-[0.08em] tabular-nums ${
                  isExpired
                    ? 'text-rose-400'
                    : isLowTime
                      ? 'animate-pulse text-amber-300'
                      : hasSubmittedPending
                        ? 'text-violet-300'
                        : 'text-white'
                }`}
                aria-live="polite"
              >
                {hasSubmittedPending
                  ? 'Submitted'
                  : isExpired
                    ? '00:00'
                    : formatTimer(secondsLeft)}
              </p>
            </div>

            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
              <svg
                className="h-14 w-14 -rotate-90"
                viewBox="0 0 56 56"
                aria-hidden="true"
              >
                <circle
                  cx="28"
                  cy="28"
                  r={TIMER_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="4"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={TIMER_RADIUS}
                  fill="none"
                  stroke={
                    isExpired
                      ? '#f43f5e'
                      : isLowTime
                        ? '#fbbf24'
                        : hasSubmittedPending
                          ? '#a855f7'
                          : '#8b3dff'
                  }
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={TIMER_CIRCUMFERENCE}
                  strokeDashoffset={
                    hasSubmittedPending ? 0 : strokeDashoffset
                  }
                  className="transition-[stroke-dashoffset,stroke] duration-700 ease-linear"
                />
              </svg>
              <Clock
                className={`absolute h-4 w-4 ${
                  isExpired
                    ? 'text-rose-400'
                    : isLowTime
                      ? 'text-amber-300'
                      : 'text-violet-300'
                }`}
                aria-hidden="true"
              />
            </div>
          </div>
        ) : null}

        {/* Professional English Heading (Above QR) */}
        <div className="mt-5 text-center">
          <h1 className="text-[22px] font-bold leading-snug tracking-tight text-white sm:text-[24px]">
            Complete Your Payment &amp; Get Connected
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Complete the payment to proceed with your VPN service and redeem code
            assistance.
          </p>
        </div>

        {/* Clear upfront demo disclosure */}
        <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-violet-500/20 bg-[#130d24] px-3 py-2 text-[10.5px] leading-relaxed text-violet-200/85">
          <Info
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400"
            aria-hidden="true"
          />
          <span>
            Demo payment notice: This VPN portal is simulated and does not create
            a real VPN tunnel. Do not transfer real funds for a non-operational
            service.
          </span>
        </div>

        {/* Paid State */}
        {isPaid ? (
          <div className="mt-5 space-y-4">
            <div
              className="flex flex-col items-center rounded-2xl border border-[#10B981]/45 bg-[#071c15] px-5 py-6 text-center shadow-[0_0_32px_rgba(16,185,129,0.16)]"
              role="status"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981]">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-bold text-white">
                Payment Verified
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-emerald-100/85">
                Order <span className="font-mono font-semibold text-[#10B981]">{orderId}</span>{' '}
                is confirmed as <strong className="text-[#10B981]">PAID</strong>.
                You can now start the simulated connection state.
              </p>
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
        ) : isExpired ? (
          /* Session Expired State */
          <div className="mt-5 space-y-4">
            <div
              className="flex flex-col items-center rounded-2xl border border-rose-500/40 bg-[#170912] px-5 py-7 text-center shadow-[0_0_36px_rgba(244,63,94,0.14)]"
              role="alert"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
                <XCircle className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-bold text-white">
                Session Expired
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-rose-100/80">
                Your 5-minute payment session has expired. Payment has not been
                marked successful. Generate a new session to get a fresh timer
                and Order ID.
              </p>
              <p className="mt-2 font-mono text-[11px] text-slate-400">
                Expired Order: {orderId}
              </p>
            </div>

            <button
              type="button"
              onClick={onGenerateNewSession}
              className="flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#8b3dff] via-[#a855f7] to-[#9333ea] px-6 text-sm font-bold tracking-[0.03em] text-white shadow-[0_0_30px_rgba(168,85,247,0.48)] transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Generate New Payment Session
            </button>
          </div>
        ) : (
          /* Active Direct QR Payment State */
          <>
            {/* QR Code Section */}
            <div className="mt-4 flex flex-col items-center rounded-2xl border border-violet-500/35 bg-[#0c0718] p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_0_36px_rgba(139,61,255,0.16)]">
              <div className="mb-3 flex w-full items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <CountryFlag
                    code={country.code}
                    className="h-[13px] w-[19px] shrink-0 overflow-hidden rounded-[2px]"
                  />
                  {country.name}
                </span>
                <span className="font-mono text-violet-300">{orderId}</span>
              </div>

              {safeQrSrc && !qrLoadError ? (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom QR code"
                  className="group relative rounded-2xl border border-violet-400/50 bg-white p-3 shadow-[0_0_38px_rgba(139,61,255,0.32)] transition-transform duration-200 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-violet-400"
                >
                  <img
                    src={safeQrSrc}
                    alt="Payment QR code"
                    referrerPolicy="no-referrer"
                    onError={() => setQrLoadError(true)}
                    className="h-56 w-56 object-contain sm:h-60 sm:w-60"
                  />
                  <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-[#0b0814]/85 px-2 py-1 text-[10px] font-medium text-violet-200 opacity-90 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                    <ZoomIn className="h-3 w-3" aria-hidden="true" />
                    Zoom
                  </span>
                </button>
              ) : safeQrSrc && qrLoadError ? (
                <div
                  className="flex h-52 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-amber-400/35 bg-[#06040a] p-4 text-xs text-amber-200"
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
                <div className="flex h-52 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-violet-500/30 bg-[#06040a] p-4 text-xs text-slate-400">
                  <QrCode
                    className="mb-2 h-8 w-8 text-violet-400/50"
                    aria-hidden="true"
                  />
                  <span>
                    {paymentsDisabled
                      ? 'Payments are currently disabled by an administrator.'
                      : 'No payment QR code configured yet. An admin must upload a QR image or URL.'}
                  </span>
                </div>
              )}

              {/* Amount */}
              <div className="mt-4 flex items-baseline justify-center gap-1.5">
                <span className="text-xs font-medium uppercase tracking-[0.06em] text-slate-400">
                  Amount
                </span>
                <span className="font-mono text-2xl font-extrabold tabular-nums text-[#10B981]">
                  ₹{fee.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Download QR + Zoom QR Controls */}
              {safeQrSrc && !qrLoadError ? (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    disabled={isDownloading}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-400/40 bg-[#1b0f35] px-4 py-1.5 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-900/60 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {isDownloading ? 'Preparing...' : 'Download QR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/45 hover:text-white"
                  >
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Zoom QR
                  </button>
                </div>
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

            {/* Professional Hinglish Payment Instructions (Below QR) */}
            <div className="mt-4 rounded-2xl border border-violet-500/20 bg-[#100a1b] px-4 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.06em] text-violet-300">
                Payment Instructions
              </h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-200">
                ₹{fee.toLocaleString('en-IN')} ka payment complete karke apni
                connection request submit karein. Payment verification ke baad
                aapki VPN service aur redeem code se judi problem ki assistance
                process ki jayegi.
              </p>
            </div>

            {paymentsDisabled ? (
              <div
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Payments are currently disabled by an administrator.</span>
              </div>
            ) : null}

            {isRejected ? (
              <div
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
                role="alert"
              >
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  This payment was rejected during verification. Please check
                  your reference ID and resubmit or contact an administrator.
                </span>
              </div>
            ) : null}

            {hasSubmittedPending ? (
              <div
                className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-100"
                role="status"
              >
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-amber-200">
                    Pending Admin Verification
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-amber-100/85">
                    {submitNotice ||
                      'Your payment reference has been received and awaits review by an authorized administrator.'}
                  </p>
                  {submittedRequest?.referenceId ? (
                    <p className="mt-1 font-mono text-[11px] text-white">
                      Ref ID: {submittedRequest.referenceId}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Payment Reference Section */}
            <form
              onSubmit={handleSubmit}
              className="mt-4 space-y-3 border-t border-white/[0.08] pt-4"
            >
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
                  disabled={!canSubmit}
                  className="min-h-[46px] w-full rounded-xl border border-white/[0.12] bg-[#06040a] px-3.5 font-mono text-sm uppercase text-white placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500">
                  Scan using any supported UPI app. Never share your UPI PIN or
                  banking password. Submissions stay Pending until verified by an
                  authorized administrator.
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

              <button
                type="submit"
                disabled={!canSubmit}
                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#8b3dff] via-[#a855f7] to-[#9333ea] px-6 text-sm font-bold tracking-[0.04em] text-white shadow-[0_0_30px_rgba(168,85,247,0.48),0_10px_24px_rgba(124,58,237,0.38)] transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {hasSubmittedPending ? 'Update Reference ID' : 'Submit Payment'}
              </button>
            </form>
          </>
        )}
      </section>

      {/* Enlarged QR Zoom Modal */}
      {zoomOpen && safeQrSrc && !qrLoadError ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed payment QR code"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl border border-violet-500/40 bg-[#0b0814] p-5 text-center shadow-[0_0_65px_rgba(139,61,255,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="text-left">
                <h3 className="text-sm font-bold text-white">
                  Scan &amp; Pay ₹{fee.toLocaleString('en-IN')}
                </h3>
                <p className="font-mono text-[11px] text-violet-300">
                  {orderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Close zoomed QR modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex justify-center">
              <div className="rounded-2xl border border-violet-400/40 bg-white p-3.5 shadow-[0_0_32px_rgba(139,61,255,0.25)]">
                <img
                  src={safeQrSrc}
                  alt="Zoomed payment QR code"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    setQrLoadError(true);
                    setZoomOpen(false);
                  }}
                  className="h-72 w-72 max-w-[75vw] max-h-[60vh] object-contain"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={isDownloading}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-900/60 disabled:opacity-55"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download QR
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 hover:border-violet-400/40"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
