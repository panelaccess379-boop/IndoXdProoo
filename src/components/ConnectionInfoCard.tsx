import React from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  ShieldCheck,
  ShieldOff,
  Ticket,
} from 'lucide-react';
import {
  ConnectionStatus,
  CountryNode,
  RedeemResult,
} from '../types/vpn';
import { formatDuration } from '../data/redeemCodes';
import { CountryFlag } from './CountryFlag';

interface ConnectionInfoCardProps {
  selectedCountry: CountryNode | null;
  ipAddress: string;
  ipCode: string;
  status: ConnectionStatus;
  durationSeconds: number;
  redeemResult: RedeemResult;
  copiedIp: boolean;
  onCopyIp: () => void;
}

export const ConnectionInfoCard: React.FC<ConnectionInfoCardProps> = ({
  selectedCountry,
  ipAddress,
  ipCode,
  status,
  durationSeconds,
  redeemResult,
  copiedIp,
  onCopyIp,
}) => {
  const statusDisplay = {
    disconnected: {
      label: 'Disconnected',
      textClass: 'text-slate-300',
      icon: <ShieldOff className="h-4 w-4 text-slate-400" aria-hidden="true" />,
    },
    connecting: {
      label: 'Connecting…',
      textClass: 'text-cyan-300',
      icon: <Loader2 className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />,
    },
    connected: {
      label: 'Simulated Connected',
      textClass: 'text-emerald-300',
      icon: <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />,
    },
    failed: {
      label: 'Connection Failed',
      textClass: 'text-rose-300',
      icon: <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />,
    },
  }[status];

  const trimmedIp = ipAddress.trim();

  return (
    <section
      className="nova-glass rounded-2xl p-5 sm:p-7"
      aria-label="Connection information"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Connection Information
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Live readout of your current demo session parameters.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-medium">
          {statusDisplay.icon}
          <span className={statusDisplay.textClass}>{statusDisplay.label}</span>
        </div>
      </div>

      <dl className="mt-1 divide-y divide-white/[0.07]">
        {/* Selected Country */}
        <div className="flex flex-col justify-between gap-1.5 py-4 sm:flex-row sm:items-center">
          <dt className="text-xs font-medium text-slate-400">
            Selected Country
          </dt>
          <dd className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
            {selectedCountry ? (
              <>
                <CountryFlag
                  code={selectedCountry.code}
                  className="h-[16px] w-[24px] shrink-0 overflow-hidden rounded-[2px]"
                />
                <span>{selectedCountry.name}</span>
                <span className="text-xs font-normal text-slate-400">
                  · {selectedCountry.city}
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-normal text-slate-500">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                None selected
              </span>
            )}
          </dd>
        </div>

        {/* Selected IP Address */}
        <div className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center">
          <dt className="text-xs font-medium text-slate-400">
            Selected IP Address
          </dt>
          <dd className="flex flex-wrap items-center gap-2.5">
            {trimmedIp ? (
              <>
                <span className="font-mono text-sm font-medium tabular-nums text-cyan-200">
                  {trimmedIp}
                </span>
                {ipCode.trim() ? (
                  <span className="font-mono text-[11px] uppercase text-slate-400">
                    ({ipCode.trim().toUpperCase()})
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={onCopyIp}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-400/45 hover:bg-cyan-500/10 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
                  aria-label="Copy IP address"
                >
                  {copiedIp ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy IP
                    </>
                  )}
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-500">Not configured</span>
            )}
          </dd>
        </div>

        {/* Connection Status */}
        <div className="flex flex-col justify-between gap-1.5 py-4 sm:flex-row sm:items-center">
          <dt className="text-xs font-medium text-slate-400">
            Connection Status
          </dt>
          <dd className={`inline-flex items-center gap-2 text-sm font-medium ${statusDisplay.textClass}`}>
            {statusDisplay.icon}
            <span>{statusDisplay.label}</span>
          </dd>
        </div>

        {/* Connection Duration */}
        <div className="flex flex-col justify-between gap-1.5 py-4 sm:flex-row sm:items-center">
          <dt className="text-xs font-medium text-slate-400">
            Connection Duration
          </dt>
          <dd className="font-mono text-sm font-medium tabular-nums text-slate-100">
            {formatDuration(durationSeconds)}
          </dd>
        </div>

        {/* Redeem Code Status */}
        <div className="flex flex-col justify-between gap-1.5 py-4 sm:flex-row sm:items-center">
          <dt className="text-xs font-medium text-slate-400">
            Redeem Code Status
          </dt>
          <dd className="flex items-center gap-2 text-sm font-medium">
            {redeemResult.status === 'valid' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{redeemResult.tierLabel}</span>
                <span className="font-mono text-xs text-slate-400">
                  ({redeemResult.code})
                </span>
              </span>
            ) : redeemResult.status === 'invalid' ? (
              <span className="inline-flex items-center gap-1.5 text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Invalid Code</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-normal text-slate-500">
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                Not Applied
              </span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
};
