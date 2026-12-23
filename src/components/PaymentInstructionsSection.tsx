import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  QrCode,
  RotateCcw,
  Save,
  X,
  ZoomIn,
} from 'lucide-react';
import { AdminAccount, PaymentSettings, SaveResult } from '../types/vpn';
import {
  DEFAULT_PAYMENT_INSTRUCTIONS,
  inferQrSource,
} from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface PaymentInstructionsSectionProps {
  currentAdmin: AdminAccount;
  paymentSettings: PaymentSettings;
  onSaveSettings: (next: PaymentSettings) => SaveResult;
}

const MAX_HEADING_LEN = 120;
const MAX_BODY_LEN = 600;

export const PaymentInstructionsSection: React.FC<
  PaymentInstructionsSectionProps
> = ({ currentAdmin, paymentSettings, onSaveSettings }) => {
  const savedEnglishHeading =
    paymentSettings.englishInstructionsHeading?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading;
  const savedEnglishBody =
    paymentSettings.englishInstructionsBody?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.englishBody;
  const savedHinglishHeading =
    paymentSettings.hinglishInstructionsHeading?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading;
  const savedHinglishBody =
    paymentSettings.hinglishInstructionsBody?.trim() ||
    DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody;

  const [englishHeading, setEnglishHeading] = useState(savedEnglishHeading);
  const [englishBody, setEnglishBody] = useState(savedEnglishBody);
  const [hinglishHeading, setHinglishHeading] = useState(savedHinglishHeading);
  const [hinglishBody, setHinglishBody] = useState(savedHinglishBody);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Sync draft when persisted settings update externally
  useEffect(() => {
    setEnglishHeading(savedEnglishHeading);
    setEnglishBody(savedEnglishBody);
    setHinglishHeading(savedHinglishHeading);
    setHinglishBody(savedHinglishBody);
  }, [
    savedEnglishHeading,
    savedEnglishBody,
    savedHinglishHeading,
    savedHinglishBody,
  ]);

  const hasUnsavedChanges =
    englishHeading !== savedEnglishHeading ||
    englishBody !== savedEnglishBody ||
    hinglishHeading !== savedHinglishHeading ||
    hinglishBody !== savedHinglishBody;

  const canEdit = currentAdmin.active;
  const qrSource = inferQrSource(paymentSettings.qrImageDataUrl);
  const safeQrSrc =
    qrSource === 'none' ? null : paymentSettings.qrImageDataUrl;
  const fee = paymentSettings.serviceFee || 199;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!canEdit) {
      setErrorMsg('Only active authorized admins can edit payment instructions.');
      return;
    }

    const eHeading = englishHeading.trim();
    const eBody = englishBody.trim();
    const hHeading = hinglishHeading.trim();
    const hBody = hinglishBody.trim();

    if (!eHeading || !eBody) {
      setErrorMsg('English heading and description are both required.');
      return;
    }
    if (!hHeading || !hBody) {
      setErrorMsg('Hinglish heading and description are both required.');
      return;
    }

    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: safeQrSrc,
      qrSource,
      serviceFee: fee,
      englishInstructionsHeading: eHeading.slice(0, MAX_HEADING_LEN),
      englishInstructionsBody: eBody.slice(0, MAX_BODY_LEN),
      hinglishInstructionsHeading: hHeading.slice(0, MAX_HEADING_LEN),
      hinglishInstructionsBody: hBody.slice(0, MAX_BODY_LEN),
      updatedAt: new Date().toISOString(),
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to save payment instructions.');
      return;
    }

    setSuccessMsg(
      'Payment instructions saved and updated on the customer payment page.'
    );
  };

  const handleConfirmReset = () => {
    setConfirmResetOpen(false);
    setErrorMsg('');
    setSuccessMsg('');

    if (!canEdit) {
      setErrorMsg(
        'Only active authorized admins can reset payment instructions.'
      );
      return;
    }

    const res = onSaveSettings({
      ...paymentSettings,
      qrImageDataUrl: safeQrSrc,
      qrSource,
      serviceFee: fee,
      englishInstructionsHeading: DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading,
      englishInstructionsBody: DEFAULT_PAYMENT_INSTRUCTIONS.englishBody,
      hinglishInstructionsHeading: DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading,
      hinglishInstructionsBody: DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody,
      updatedAt: new Date().toISOString(),
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to reset payment instructions.');
      return;
    }

    setEnglishHeading(DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading);
    setEnglishBody(DEFAULT_PAYMENT_INSTRUCTIONS.englishBody);
    setHinglishHeading(DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading);
    setHinglishBody(DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody);
    setSuccessMsg('Payment instructions reset to defaults and saved.');
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-violet-500/18 bg-[#0b0814] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Payment Instructions
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Edit the English instructions shown above the QR code and the
              Hinglish information shown below it. Synced across all devices via
              the cloud database.
            </p>
          </div>
          {hasUnsavedChanges ? (
            <span className="inline-flex items-center rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200">
              Unsaved changes
            </span>
          ) : null}
        </div>

        {!canEdit ? (
          <div
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            role="alert"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              Your admin account is currently inactive. Only active authorized
              admins can modify payment instructions.
            </span>
          </div>
        ) : null}

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          {/* English Instructions */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#06040a] p-4 sm:p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                English Instructions
              </h3>
              <span className="rounded-md border border-violet-400/30 bg-violet-500/12 px-2 py-0.5 text-[10.5px] font-medium text-violet-200">
                Shown above QR
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="pi-english-heading"
                    className="text-xs font-semibold text-slate-200"
                  >
                    English Heading
                  </label>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {englishHeading.length}/{MAX_HEADING_LEN}
                  </span>
                </div>
                <input
                  id="pi-english-heading"
                  type="text"
                  maxLength={MAX_HEADING_LEN}
                  disabled={!canEdit}
                  value={englishHeading}
                  onChange={(e) => {
                    setEnglishHeading(e.target.value);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  placeholder={DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading}
                  className="min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#0b0814] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="pi-english-body"
                    className="text-xs font-semibold text-slate-200"
                  >
                    English Description
                  </label>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {englishBody.length}/{MAX_BODY_LEN}
                  </span>
                </div>
                <textarea
                  id="pi-english-body"
                  rows={3}
                  maxLength={MAX_BODY_LEN}
                  disabled={!canEdit}
                  value={englishBody}
                  onChange={(e) => {
                    setEnglishBody(e.target.value);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  placeholder={DEFAULT_PAYMENT_INSTRUCTIONS.englishBody}
                  className="w-full resize-y rounded-xl border border-white/[0.12] bg-[#0b0814] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                />
              </div>
            </div>
          </div>

          {/* Hinglish Instructions */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#06040a] p-4 sm:p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Hinglish Instructions
              </h3>
              <span className="rounded-md border border-sky-400/30 bg-sky-500/12 px-2 py-0.5 text-[10.5px] font-medium text-sky-200">
                Shown below QR
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="pi-hinglish-heading"
                    className="text-xs font-semibold text-slate-200"
                  >
                    Hinglish Heading
                  </label>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {hinglishHeading.length}/{MAX_HEADING_LEN}
                  </span>
                </div>
                <input
                  id="pi-hinglish-heading"
                  type="text"
                  maxLength={MAX_HEADING_LEN}
                  disabled={!canEdit}
                  value={hinglishHeading}
                  onChange={(e) => {
                    setHinglishHeading(e.target.value);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  placeholder={DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading}
                  className="min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#0b0814] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="pi-hinglish-body"
                    className="text-xs font-semibold text-slate-200"
                  >
                    Hinglish Description
                  </label>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {hinglishBody.length}/{MAX_BODY_LEN}
                  </span>
                </div>
                <textarea
                  id="pi-hinglish-body"
                  rows={3}
                  maxLength={MAX_BODY_LEN}
                  disabled={!canEdit}
                  value={hinglishBody}
                  onChange={(e) => {
                    setHinglishBody(e.target.value);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  placeholder={DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody}
                  className="w-full resize-y rounded-xl border border-white/[0.12] bg-[#0b0814] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                />
              </div>
            </div>
          </div>

          {errorMsg ? (
            <p
              className="flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              role="alert"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </p>
          ) : null}

          {successMsg ? (
            <p
              className="flex items-start gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#10B981]"
              role="status"
            >
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{successMsg}</span>
            </p>
          ) : null}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-rose-400/40 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset to Default
            </button>

            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-900/50"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview
            </button>

            <button
              type="submit"
              disabled={!canEdit || !hasUnsavedChanges}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#9333ea] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Changes
            </button>
          </div>
        </form>
      </section>

      {/* Live Customer Payment Layout Preview Modal */}
      {previewOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Preview customer payment instructions"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="relative w-full max-w-[420px] max-h-[90vh] overflow-y-auto rounded-[28px] border border-violet-500/35 bg-[#090611] px-5 py-6 shadow-[0_0_65px_rgba(124,58,237,0.24)] sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <span className="text-xs font-semibold text-violet-300">
                Customer Payment Preview
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 1. Back + Demo label */}
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#120d1d] px-3 py-1.5 text-xs text-slate-300">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back
              </span>
              <span className="rounded-lg border border-violet-400/25 bg-violet-500/10 px-2.5 py-1 text-[10.5px] font-medium text-violet-200">
                Demo
              </span>
            </div>

            {/* 2. Countdown timer preview */}
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-violet-500/25 bg-[#100a1e] px-4 py-3">
              <div>
                <p className="text-[11px] text-slate-300">
                  Payment Session Expires In
                </p>
                <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white">
                  05:00
                </p>
              </div>
              <Clock className="h-5 w-5 text-violet-300" aria-hidden="true" />
            </div>

            {/* 3. English Payment Instructions */}
            <div className="mt-4 rounded-2xl border border-violet-500/22 bg-[#100a1b] px-4 py-3.5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-violet-300">
                {englishHeading.trim() ||
                  DEFAULT_PAYMENT_INSTRUCTIONS.englishHeading}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {englishBody.trim() || DEFAULT_PAYMENT_INSTRUCTIONS.englishBody}
              </p>
            </div>

            {/* 4–6. QR Code + Amount + Download/Zoom */}
            <div className="mt-4 flex flex-col items-center rounded-2xl border border-violet-500/35 bg-[#0c0718] p-4 text-center">
              {safeQrSrc ? (
                <div className="rounded-2xl border border-violet-400/45 bg-white p-2.5">
                  <img
                    src={safeQrSrc}
                    alt="QR preview"
                    referrerPolicy="no-referrer"
                    className="h-40 w-40 object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-40 w-40 flex-col items-center justify-center rounded-2xl border border-dashed border-violet-500/30 bg-[#06040a] text-[11px] text-slate-500">
                  <QrCode
                    className="mb-1.5 h-7 w-7 text-violet-400/50"
                    aria-hidden="true"
                  />
                  <span>QR Code</span>
                </div>
              )}

              <p className="mt-3 font-mono text-2xl font-extrabold tabular-nums text-[#10B981]">
                ₹{fee.toLocaleString('en-IN')}
              </p>

              <div className="mt-2.5 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-[#1b0f35] px-3 py-1.5 text-[11px] font-semibold text-violet-100">
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Download QR
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#13101d] px-3 py-1.5 text-[11px] font-medium text-slate-200">
                  <ZoomIn className="h-3 w-3" aria-hidden="true" />
                  Zoom QR
                </span>
              </div>
            </div>

            {/* 7. Hinglish Payment Instructions */}
            <div className="mt-4 rounded-2xl border border-violet-500/22 bg-[#100a1b] px-4 py-3.5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-violet-300">
                {hinglishHeading.trim() ||
                  DEFAULT_PAYMENT_INSTRUCTIONS.hinglishHeading}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {hinglishBody.trim() ||
                  DEFAULT_PAYMENT_INSTRUCTIONS.hinglishBody}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Payment Instructions"
        description="Reset both English and Hinglish payment instructions back to their default wording? This will save immediately."
        confirmLabel="Reset to Default"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
