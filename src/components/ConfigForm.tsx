import React from 'react';
import {
  CheckCircle2,
  Hash,
  Network,
  RotateCcw,
  Sparkles,
  Ticket,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  ConnectionStatus,
  CountryNode,
  FormErrors,
  RedeemResult,
} from '../types/vpn';
import { CountrySelect } from './CountrySelect';

interface ConfigFormProps {
  countries: CountryNode[];
  selectedCountry: CountryNode | null;
  ipAddress: string;
  ipCode: string;
  redeemInput: string;
  redeemResult: RedeemResult;
  errors: FormErrors;
  status: ConnectionStatus;
  activeRedeemSampleCodes: string[];
  onSelectCountry: (country: CountryNode) => void;
  onChangeIpAddress: (value: string) => void;
  onChangeIpCode: (value: string) => void;
  onChangeRedeemInput: (value: string) => void;
  onApplyRedeem: () => void;
  onClearRedeem: () => void;
  onFillDemoPreset: () => void;
  onResetConfig: () => void;
}

export const ConfigForm: React.FC<ConfigFormProps> = ({
  countries,
  selectedCountry,
  ipAddress,
  ipCode,
  redeemInput,
  redeemResult,
  errors,
  status,
  activeRedeemSampleCodes,
  onSelectCountry,
  onChangeIpAddress,
  onChangeIpCode,
  onChangeRedeemInput,
  onApplyRedeem,
  onClearRedeem,
  onFillDemoPreset,
  onResetConfig,
}) => {
  const isLocked = status === 'connecting' || status === 'connected';

  const handleRedeemKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onApplyRedeem();
    }
  };

  return (
    <section
      className="nova-glass flex h-full flex-col rounded-2xl p-5 sm:p-6"
      aria-label="VPN demo configuration"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Connection Configuration
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Choose a region and enter simulated endpoint parameters.
          </p>
        </div>

        <button
          type="button"
          disabled={isLocked}
          onClick={onFillDemoPreset}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 transition-colors hover:border-cyan-300/45 hover:bg-cyan-500/18 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Auto-Fill Demo
        </button>
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-4">
        {/* Country Selection */}
        <CountrySelect
          countries={countries}
          selectedCountry={selectedCountry}
          onSelect={onSelectCountry}
          error={errors.country}
          disabled={isLocked}
        />

        {/* IP Address + IP Code */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="ip-address-input"
                className="text-xs font-medium tracking-[0.02em] text-slate-300"
              >
                IP Address
              </label>
              {selectedCountry && !isLocked ? (
                <button
                  type="button"
                  onClick={() => onChangeIpAddress(selectedCountry.demoIp)}
                  className="text-[11px] font-medium text-cyan-400 transition-colors hover:text-cyan-300"
                >
                  Use {selectedCountry.code} sample
                </button>
              ) : null}
            </div>
            <div className="relative">
              <Network
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="ip-address-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                disabled={isLocked}
                value={ipAddress}
                onChange={(e) => onChangeIpAddress(e.target.value)}
                placeholder="Enter IP Address"
                aria-invalid={Boolean(errors.ipAddress)}
                className={`min-h-[48px] w-full rounded-xl border bg-[#070e1d]/90 py-2.5 pl-10 pr-3.5 font-mono text-sm tabular-nums text-slate-100 placeholder:font-sans placeholder:text-slate-500 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                  errors.ipAddress
                    ? 'border-rose-500/60 focus:border-rose-400'
                    : 'border-white/[0.12] hover:border-white/[0.24] focus:border-cyan-400/60'
                }`}
              />
            </div>
            {errors.ipAddress ? (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {errors.ipAddress}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-500">
                Demo IPv4 or IPv6 format (e.g. 198.51.100.24)
              </p>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="ip-code-input"
                className="text-xs font-medium tracking-[0.02em] text-slate-300"
              >
                IP Code
              </label>
              {selectedCountry && !isLocked ? (
                <button
                  type="button"
                  onClick={() => onChangeIpCode(selectedCountry.demoIpCode)}
                  className="text-[11px] font-medium text-cyan-400 transition-colors hover:text-cyan-300"
                >
                  Use {selectedCountry.demoIpCode}
                </button>
              ) : null}
            </div>
            <div className="relative">
              <Hash
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="ip-code-input"
                type="text"
                autoComplete="off"
                spellCheck={false}
                disabled={isLocked}
                value={ipCode}
                onChange={(e) => onChangeIpCode(e.target.value)}
                placeholder="Enter IP Code"
                aria-invalid={Boolean(errors.ipCode)}
                className={`min-h-[48px] w-full rounded-xl border bg-[#070e1d]/90 py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase tracking-[0.04em] text-slate-100 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                  errors.ipCode
                    ? 'border-rose-500/60 focus:border-rose-400'
                    : 'border-white/[0.12] hover:border-white/[0.24] focus:border-cyan-400/60'
                }`}
              />
            </div>
            {errors.ipCode ? (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {errors.ipCode}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-500">
                4–14 letters, numbers, or hyphens
              </p>
            )}
          </div>
        </div>

        {/* Redeem Code */}
        <div className="border-t border-white/[0.08] pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="redeem-code-input"
              className="text-xs font-medium tracking-[0.02em] text-slate-300"
            >
              Redeem Code{' '}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            {redeemResult.status === 'valid' ? (
              <button
                type="button"
                onClick={onClearRedeem}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-rose-300"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Remove
              </button>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Ticket
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="redeem-code-input"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={redeemInput}
                onChange={(e) => onChangeRedeemInput(e.target.value)}
                onKeyDown={handleRedeemKeyDown}
                placeholder="Enter demo redeem code"
                className={`min-h-[46px] w-full rounded-xl border bg-[#070e1d]/90 py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase tracking-[0.05em] text-slate-100 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 transition-colors focus:outline-none ${
                  redeemResult.status === 'valid'
                    ? 'border-emerald-400/50 focus:border-emerald-300'
                    : redeemResult.status === 'invalid'
                      ? 'border-rose-500/60 focus:border-rose-400'
                      : 'border-white/[0.12] hover:border-white/[0.24] focus:border-cyan-400/60'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={onApplyRedeem}
              className="min-h-[46px] shrink-0 whitespace-nowrap rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              Apply
            </button>
          </div>

          {/* Inline redeem validation message */}
          {redeemResult.status === 'valid' ? (
            <p
              className="mt-2 flex items-start gap-1.5 text-xs text-emerald-300"
              role="status"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{redeemResult.message}</span>
            </p>
          ) : redeemResult.status === 'invalid' ? (
            <p
              className="mt-2 flex items-start gap-1.5 text-xs text-rose-400"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{redeemResult.message}</span>
            </p>
          ) : activeRedeemSampleCodes.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
              <span>Try demo codes:</span>
              {activeRedeemSampleCodes.slice(0, 3).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeRedeemInput(code)}
                  className="font-mono text-slate-400 underline decoration-white/15 underline-offset-2 transition-colors hover:text-cyan-300 hover:decoration-cyan-400/50"
                >
                  {code}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-slate-500">
              No active demo redeem codes available.
            </p>
          )}
        </div>

        {/* Form footer actions */}
        <div className="mt-auto flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.08] pt-3.5">
          <button
            type="button"
            onClick={onResetConfig}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.03] px-3.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/[0.26] hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Configuration
          </button>
        </div>
      </div>
    </section>
  );
};
