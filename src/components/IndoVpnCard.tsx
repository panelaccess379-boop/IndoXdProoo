import React from 'react';
import {
  AlertCircle,
  Check,
  KeyRound,
  Loader2,
  Network,
  ShieldCheck,
  Ticket,
  Wallet,
} from 'lucide-react';
import {
  ConnectionStatus,
  CountryNode,
  FormErrors,
  IpCodeResult,
  RedeemResult,
} from '../types/vpn';
import { formatBalanceLabel, formatDuration } from '../data/redeemCodes';
import { CountrySelect } from './CountrySelect';

interface IndoVpnCardProps {
  countries: CountryNode[];
  selectedCountry: CountryNode | null;
  ipAddress: string;
  redeemInput: string;
  redeemResult: RedeemResult;
  isValidatingRedeem: boolean;
  ipCode: string;
  ipCodeResult: IpCodeResult;
  isValidatingIpCode: boolean;
  errors: FormErrors;
  status: ConnectionStatus;
  connectingStep: string;
  durationSeconds: number;
  failureReason: string;
  onBrandClick: () => void;
  onSelectCountry: (country: CountryNode) => void;
  onChangeIpAddress: (value: string) => void;
  onChangeRedeemInput: (value: string) => void;
  onApplyRedeem: () => void;
  onChangeIpCode: (value: string) => void;
  onConnectToggle: () => void;
}

export const IndoVpnCard: React.FC<IndoVpnCardProps> = ({
  countries,
  selectedCountry,
  ipAddress,
  redeemInput,
  redeemResult,
  isValidatingRedeem,
  ipCode,
  ipCodeResult,
  isValidatingIpCode,
  errors,
  status,
  connectingStep,
  durationSeconds,
  failureReason,
  onBrandClick,
  onSelectCountry,
  onChangeIpAddress,
  onChangeRedeemInput,
  onApplyRedeem,
  onChangeIpCode,
  onConnectToggle,
}) => {
  const isLocked = status === 'connecting' || status === 'connected';
  const isConnecting = status === 'connecting';
  const isConnected = status === 'connected';

  const handleRedeemKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onApplyRedeem();
    }
  };

  return (
    <section
      className="relative w-full max-w-[420px] rounded-[28px] border border-violet-500/20 bg-[#090611] px-6 py-8 shadow-[0_0_65px_rgba(124,58,237,0.14),0_28px_70px_rgba(0,0,0,0.88)] sm:px-7 sm:py-9"
      aria-label="IndoXDPro VPN connection card"
    >
      {/* Header: IndoXDPro + Subtitle (clickable heading preserves Admin Panel access) */}
      <div className="flex flex-col items-center text-center">
        <button
          type="button"
          onClick={onBrandClick}
          aria-label="IndoXDPro"
          className="rounded-xl px-2 py-0.5 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-400"
        >
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[30px]">
            IndoXDPro
          </h1>
        </button>

        <p className="mt-2 max-w-[320px] text-center text-[13px] leading-snug text-slate-300/80">
          Connect Your VPN &amp; Resolve Redeem Code Issues Easily.
        </p>
      </div>

      {/* Form fields in exact screenshot order: Country -> IP Address -> REDEEM CODE -> Available Balance -> IP Code */}
      <div className="mt-7 space-y-5">
        {/* 1. Country */}
        <CountrySelect
          countries={countries}
          selectedCountry={selectedCountry}
          onSelect={onSelectCountry}
          error={errors.country}
          disabled={isLocked}
        />

        {/* 2. IP Address */}
        <div>
          <label
            htmlFor="indoxd-ip-address"
            className="mb-2 block text-[13px] font-semibold tracking-[0.01em] text-slate-200"
          >
            IP Address
          </label>
          <div className="relative">
            <Network
              className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#a855f7]"
              aria-hidden="true"
            />
            <input
              id="indoxd-ip-address"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              disabled={isLocked}
              value={ipAddress}
              onChange={(e) => onChangeIpAddress(e.target.value)}
              placeholder="Enter IP Address"
              aria-invalid={Boolean(errors.ipAddress)}
              className={`h-[56px] w-full rounded-2xl border bg-[#090610] pl-12 pr-4 font-mono text-[15px] tabular-nums text-white placeholder:font-sans placeholder:text-slate-400/75 transition-all duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                errors.ipAddress
                  ? 'border-rose-500/80 focus:border-rose-400'
                  : 'border-white/[0.11] hover:border-violet-400/45 focus:border-[#a855f7] focus:shadow-[0_0_20px_rgba(168,85,247,0.28)]'
              }`}
            />
          </div>
          {errors.ipAddress ? (
            <p className="mt-1.5 text-xs text-rose-400" role="alert">
              {errors.ipAddress}
            </p>
          ) : null}
        </div>

        {/* 3. REDEEM CODE */}
        <div>
          <label
            htmlFor="indoxd-redeem-code"
            className="mb-2 block text-[12px] font-semibold uppercase tracking-[0.05em] text-slate-300"
          >
            REDEEM CODE
          </label>
          <div className="relative">
            <Ticket
              className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#a855f7]"
              aria-hidden="true"
            />
            <input
              id="indoxd-redeem-code"
              type="text"
              autoComplete="off"
              spellCheck={false}
              disabled={isLocked}
              value={redeemInput}
              onChange={(e) => onChangeRedeemInput(e.target.value)}
              onKeyDown={handleRedeemKeyDown}
              placeholder="Enter Redeem Code"
              aria-invalid={redeemResult.status === 'invalid'}
              className={`h-[56px] w-full rounded-2xl border bg-[#070a0f] pl-12 font-mono text-[14px] uppercase tracking-[0.04em] text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400/75 transition-all duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                redeemResult.status === 'valid'
                  ? 'border-[#10B981]/80 pr-[106px] shadow-[0_0_18px_rgba(16,185,129,0.2)] focus:border-[#10B981] focus:shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                  : redeemResult.status === 'invalid'
                    ? 'border-rose-500/80 pr-20 shadow-[0_0_16px_rgba(244,63,94,0.16)] focus:border-rose-400'
                    : 'border-white/[0.11] pr-20 hover:border-violet-400/45 focus:border-[#a855f7] focus:shadow-[0_0_20px_rgba(168,85,247,0.25)]'
              }`}
            />

            {isValidatingRedeem ? (
              <span
                className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center text-violet-300"
                role="status"
                aria-label="Validating redeem code"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              </span>
            ) : redeemResult.status === 'valid' ? (
              <span
                className="pointer-events-none absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-[12px] font-semibold text-[#10B981]"
                role="status"
              >
                <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#10B981]">
                  <Check
                    className="h-3 w-3 text-[#04140f]"
                    strokeWidth={3.2}
                    aria-hidden="true"
                  />
                </span>
                <span>Verified</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={isLocked}
                onClick={onApplyRedeem}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl border border-violet-400/35 bg-violet-600/25 px-3 py-1.5 text-[11px] font-semibold text-violet-100 transition-colors hover:bg-violet-500/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Apply
              </button>
            )}
          </div>

          {/* Available Balance bar immediately below verified redeem code */}
          {redeemResult.status === 'valid' &&
          typeof redeemResult.balance === 'number' &&
          Number.isFinite(redeemResult.balance) &&
          redeemResult.balance > 0 ? (
            <div
              className="mt-3 flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#100d18] px-3.5 py-2.5 text-[12.5px]"
              role="status"
            >
              <Wallet
                className="h-4 w-4 shrink-0 text-[#10B981]"
                aria-hidden="true"
              />
              <span className="text-slate-300">Available Balance:</span>
              <span className="font-mono font-bold tabular-nums text-[#10B981]">
                {formatBalanceLabel(redeemResult.balance, redeemResult.tierLabel)}
              </span>
            </div>
          ) : redeemResult.status === 'invalid' ? (
            <p
              className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400"
              role="alert"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{redeemResult.message}</span>
            </p>
          ) : null}
        </div>

        {/* 4. IP Code */}
        <div>
          <label
            htmlFor="indoxd-ip-code"
            className="mb-2 block text-[13px] font-semibold tracking-[0.01em] text-slate-200"
          >
            IP Code
          </label>
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#a855f7]"
              aria-hidden="true"
            />
            <input
              id="indoxd-ip-code"
              type="text"
              autoComplete="off"
              spellCheck={false}
              disabled={isLocked}
              value={ipCode}
              onChange={(e) => onChangeIpCode(e.target.value)}
              placeholder="Enter IP Code"
              aria-invalid={Boolean(errors.ipCode) || ipCodeResult.status === 'invalid'}
              className={`h-[56px] w-full rounded-2xl border bg-[#070a0f] pl-12 font-mono text-[15px] uppercase tracking-[0.04em] text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400/75 transition-all duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                ipCodeResult.status === 'valid'
                  ? 'border-[#10B981]/80 pr-[106px] shadow-[0_0_18px_rgba(16,185,129,0.2)] focus:border-[#10B981] focus:shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                  : errors.ipCode || ipCodeResult.status === 'invalid'
                    ? 'border-rose-500/80 pr-4 shadow-[0_0_16px_rgba(244,63,94,0.16)] focus:border-rose-400'
                    : 'border-white/[0.11] pr-4 hover:border-violet-400/45 focus:border-[#a855f7] focus:shadow-[0_0_20px_rgba(168,85,247,0.25)]'
              }`}
            />

            {isValidatingIpCode ? (
              <span
                className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center text-violet-300"
                role="status"
                aria-label="Validating IP code"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              </span>
            ) : ipCodeResult.status === 'valid' ? (
              <span
                className="pointer-events-none absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-[12px] font-semibold text-[#10B981]"
                role="status"
              >
                <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#10B981]">
                  <Check
                    className="h-3 w-3 text-[#04140f]"
                    strokeWidth={3.2}
                    aria-hidden="true"
                  />
                </span>
                <span>Verified</span>
              </span>
            ) : null}
          </div>
          {errors.ipCode || ipCodeResult.status === 'invalid' ? (
            <p
              className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400"
              role="alert"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.ipCode || ipCodeResult.message}</span>
            </p>
          ) : null}
        </div>
      </div>

      {/* Live Demo Connection Status Feedback */}
      {status !== 'disconnected' ? (
        <div
          className={`mt-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
            isConnected
              ? 'border-[#10B981]/40 bg-emerald-500/10 text-emerald-200'
              : isConnecting
                ? 'border-violet-400/40 bg-violet-500/15 text-violet-100'
                : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="flex min-w-0 items-center gap-2 font-medium">
            {isConnected ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            ) : isConnecting ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-300" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            )}
            <span className="truncate">
              {isConnected
                ? `Simulated Connected${selectedCountry ? ` · ${selectedCountry.name}` : ''}`
                : isConnecting
                  ? connectingStep || 'Simulating connection…'
                  : failureReason || 'Connection simulation failed'}
            </span>
          </span>
          {isConnected ? (
            <span className="shrink-0 font-mono text-xs tabular-nums text-[#10B981]">
              {formatDuration(durationSeconds)}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Full-width CONNECT VPN Button */}
      <button
        type="button"
        disabled={isConnecting}
        onClick={onConnectToggle}
        className={`mt-7 flex h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-[15px] font-bold tracking-[0.06em] text-white transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 active:scale-[0.98] disabled:cursor-wait ${
          isConnected
            ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-purple-700 shadow-[0_0_30px_rgba(225,29,72,0.45)] hover:brightness-110'
            : 'bg-gradient-to-r from-[#8b3dff] via-[#a855f7] to-[#9333ea] shadow-[0_0_34px_rgba(168,85,247,0.58),0_10px_28px_rgba(124,58,237,0.45)] hover:brightness-110 hover:shadow-[0_0_44px_rgba(168,85,247,0.72)]'
        }`}
      >
        {isConnecting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-white" aria-hidden="true" />
            <span>CONNECTING…</span>
          </>
        ) : isConnected ? (
          <>
            <ShieldCheck className="h-5 w-5 text-white" strokeWidth={2.2} aria-hidden="true" />
            <span>DISCONNECT</span>
          </>
        ) : (
          <>
            <ShieldCheck className="h-5 w-5 text-white" strokeWidth={2.2} aria-hidden="true" />
            <span>CONNECT VPN</span>
          </>
        )}
      </button>
    </section>
  );
};
