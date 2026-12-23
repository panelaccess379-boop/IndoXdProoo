import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ImageOff,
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
import {
  DEFAULT_PAYMENT_INSTRUCTIONS,
  inferQrSource,
} from '../utils/storage';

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
  paymentSettings,
  submittedRequest,
  onGenerateNewSession,
  onProceedToSimulatedConnection,
  onBack,
}) => {
  const [qrLoadError, setQrLoadError] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  // 5-minute countdown anchored to a monotonic end timestamp per session
  const expiresAtRef = useRef<number>(
    Date.now() + SESSION_DURATION_SECONDS * 1000
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(
    SESSION_DURATION_SECONDS
  );

  const fee = paymentSettings.serviceFee || 199;
  const isPaid = submittedRequest?.status === 'PAID';
  const qrSource = useMemo(
    () => inferQrSource(paymentSettings.qrImageDataUrl),
    [paymentSettings.qrImageDataUrl]
  );
  const safeQrSrc =
    qrSource === 'none' ? null : paymentSettings.qrImageDataUrl;
  const paymentsDisabled = !paymentSettings.paymentEnabled;

  const englishHeading =
    paymentSettings.englishInstructionsHeading?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading;
  const englishBody =
    paymentSettings.englishInstructionsBody?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.englishBody;
  const hinglishHeading =
    paymentSettings.hinglishInstructionsHeading?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading;
  const hinglishBody =
    paymentSettings.hinglishInstructionsBody?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody;

  const isExpired = !isPaid && secondsLeft <= 0;
  const isLowTime = !isExpired && !isPaid && secondsLeft <= 60;

  // Reset countdown whenever a new payment session starts
  useEffect(() => {
    expiresAtRef.current = Date.now() + SESSION_DURATION_SECONDS * 1000;
    setSecondsLeft(SESSION_DURATION_SECONDS);
    setDownloadNotice('');
    setZoomOpen(false);
  }, [orderId]);

  // Reset QR error state whenever admin updates QR image or URL
  useEffect(() => {
    setQrLoadError(false);
    setDownloadNotice('');
  }, [safeQrSrc]);

  // Update countdown every second from real clock delta
  useEffect(() => {
    if (isPaid) return;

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
  }, [orderId, isPaid]);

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

  return (
    <>
      <section
        className="relative w-full max-w-[430px] rounded-[28px] border border-violet-500/30 bg-[#090611] px-5 py-6 shadow-[0_0_70px_rgba(124,58,237,0.22),0_28px_70px_rgba(0,0,0,0.9)] transition-all duration-300 sm:px-7 sm:py-7"
        aria-label="QR Payment Screen"
      >
        <div
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/80 to-transparent"
          aria-hidden="true"
        />

        {/* 1. Back Button (+ compact Demo label) */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#120d1d] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-violet-400/45 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>

          <span className="rounded-lg border border-violet-400/25 bg-violet-500/10 px-2.5 py-1 text-[10.5px] font-medium text-violet-200">
            Demo Interface
          </span>
        </div>

        {/* Paid State (if verified by authorized admin) */}
        {isPaid ? (
          <div className="mt-6 space-y-4">
            <div
              className="flex flex-col items-center rounded-2xl border border-[#10B981]/45 bg-[#071c15] px-5 py-7 text-center shadow-[0_0_32px_rgba(16,185,129,0.16)]"
              role="status"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981]">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-bold text-white">
                Payment Verified
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-emerald-100/85">
                Confirmed as <strong className="text-[#10B981]">PAID</strong>.
                You may now start the simulated connection.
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
        ) : (
          <>
            {/* 2. Five-Minute Countdown Timer */}
            <div
              className={`mt-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                isExpired
                  ? 'border-rose-500/40 bg-rose-950/25'
                  : isLowTime
                    ? 'border-amber-400/40 bg-amber-950/20'
                    : 'border-violet-500/25 bg-[#100a1e]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-[0.02em] text-slate-300">
                  Payment Session Expires In
                </p>
                <p
                  className={`mt-0.5 font-mono text-2xl font-bold tracking-[0.08em] tabular-nums ${
                    isExpired
                      ? 'text-rose-400'
                      : isLowTime
                        ? 'animate-pulse text-amber-300'
                        : 'text-white'
                  }`}
                  aria-live="polite"
                >
                  {isExpired ? '00:00' : formatTimer(secondsLeft)}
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
                          : '#8b3dff'
                    }
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={TIMER_CIRCUMFERENCE}
                    strokeDashoffset={strokeDashoffset}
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

            {isExpired ? (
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
                    This payment session has ended. Generate a new session to
                    continue.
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
              <>
                {/* 3. English Payment Instructions */}
                <div className="mt-4 rounded-2xl border border-violet-500/22 bg-[#100a1b] px-4 py-3.5 text-center">
                  <h1 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-violet-300">
                    {englishHeading}
                  </h1>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-200">
                    {englishBody}
                  </p>
                </div>

                {/* 4. QR Code, 5. Amount ₹199, 6. Download QR & Zoom QR */}
                <div className="mt-4 flex flex-col items-center rounded-2xl border border-violet-500/35 bg-[#0c0718] p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_0_36px_rgba(139,61,255,0.16)]">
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
                      <span>Unable to load payment QR image.</span>
                    </div>
                  ) : (
                    <div className="flex h-52 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-violet-500/30 bg-[#06040a] p-4 text-xs text-slate-400">
                      <QrCode
                        className="mb-2 h-8 w-8 text-violet-400/50"
                        aria-hidden="true"
                      />
                      <span>
                        {paymentsDisabled
                          ? 'Payments are currently disabled.'
                          : 'No payment QR code configured.'}
                      </span>
                    </div>
                  )}

                  {/* 5. Amount */}
                  <p className="mt-4 font-mono text-3xl font-extrabold tabular-nums text-[#10B981]">
                    ₹{fee.toLocaleString('en-IN')}
                  </p>

                  {/* 6. Download QR and Zoom QR buttons */}
                  {safeQrSrc && !qrLoadError ? (
                    <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleDownloadQr}
                        disabled={isDownloading}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-400/40 bg-[#1b0f35] px-4 py-2 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-900/60 disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {isDownloading ? 'Preparing...' : 'Download QR'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomOpen(true)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/45 hover:text-white"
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

                {/* 7. Hinglish Payment Instructions */}
                <div className="mt-4 rounded-2xl border border-violet-500/22 bg-[#100a1b] px-4 py-3.5 text-center">
                  <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-violet-300">
                    {hinglishHeading}
                  </h2>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-200">
                    {hinglishBody}
                  </p>
                </div>
              </>
            )}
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
              <span className="font-mono text-sm font-bold text-[#10B981]">
                ₹{fee.toLocaleString('en-IN')}
              </span>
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
