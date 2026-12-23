import React from 'react';
import {
  AlertTriangle,
  Loader2,
  Power,
  ShieldCheck,
  ShieldOff,
  Timer,
} from 'lucide-react';
import {
  ConnectionStatus,
  CountryNode,
  SimulationOutcome,
} from '../types/vpn';
import { formatDuration } from '../data/redeemCodes';
import { CountryFlag } from './CountryFlag';

interface ConnectionStageProps {
  status: ConnectionStatus;
  connectingStep: string;
  durationSeconds: number;
  selectedCountry: CountryNode | null;
  ipAddress: string;
  simulationOutcome: SimulationOutcome;
  onChangeSimulationOutcome: (outcome: SimulationOutcome) => void;
  onPrimaryAction: () => void;
  failureReason: string;
}

export const ConnectionStage: React.FC<ConnectionStageProps> = ({
  status,
  connectingStep,
  durationSeconds,
  selectedCountry,
  ipAddress,
  simulationOutcome,
  onChangeSimulationOutcome,
  onPrimaryAction,
  failureReason,
}) => {
  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';
  const isFailed = status === 'failed';

  const statusMeta = {
    disconnected: {
      title: 'Ready to simulate',
      subtitle: selectedCountry
        ? `Target profile set to ${selectedCountry.name} (${selectedCountry.city})`
        : 'Configure a country, IP address, and IP code to begin',
      accentClass: 'text-slate-300',
      icon: <ShieldOff className="h-4 w-4 text-slate-400" aria-hidden="true" />,
      ringBorder: 'border-white/[0.12]',
      glowBg: 'from-blue-600/18 via-cyan-500/8 to-transparent',
    },
    connecting: {
      title: 'Connecting simulation…',
      subtitle: connectingStep || 'Validating demo configuration',
      accentClass: 'text-cyan-300',
      icon: <Loader2 className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />,
      ringBorder: 'border-cyan-400/50',
      glowBg: 'from-blue-500/28 via-cyan-400/18 to-transparent',
    },
    connected: {
      title: 'Demo tunnel active',
      subtitle: selectedCountry
        ? `Simulated route via ${selectedCountry.name} · No real IP changed`
        : 'Simulated connection active · No real IP changed',
      accentClass: 'text-emerald-300',
      icon: <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />,
      ringBorder: 'border-emerald-400/45',
      glowBg: 'from-emerald-500/22 via-cyan-500/16 to-transparent',
    },
    failed: {
      title: 'Simulation failed',
      subtitle:
        failureReason || 'Simulated handshake rejected. Review fields and retry.',
      accentClass: 'text-rose-300',
      icon: <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />,
      ringBorder: 'border-rose-500/45',
      glowBg: 'from-rose-600/20 via-blue-600/10 to-transparent',
    },
  }[status];

  const buttonLabel = isConnected
    ? 'DISCONNECT'
    : isConnecting
      ? 'CONNECTING'
      : isFailed
        ? 'RETRY CONNECT'
        : 'CONNECT VPN';

  const buttonSubLabel = isConnected
    ? 'End demo session'
    : isConnecting
      ? 'Please wait'
      : 'Start simulation';

  return (
    <section
      className="nova-glass relative flex h-full flex-col items-center justify-between overflow-hidden rounded-2xl px-6 py-8 sm:px-8 sm:py-10"
      aria-label="VPN connection control"
    >
      {/* Subtle radial glow tuned to current simulated state */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-500"
        style={{
          background: isConnected
            ? 'radial-gradient(circle, rgba(16,185,129,0.18) 0%, rgba(34,211,238,0.09) 42%, transparent 72%)'
            : isFailed
              ? 'radial-gradient(circle, rgba(244,63,94,0.18) 0%, rgba(37,99,235,0.06) 46%, transparent 72%)'
              : isConnecting
                ? 'radial-gradient(circle, rgba(34,211,238,0.24) 0%, rgba(37,99,235,0.14) 44%, transparent 72%)'
                : 'radial-gradient(circle, rgba(37,99,235,0.20) 0%, rgba(6,182,212,0.08) 44%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* Top status line */}
      <div className="relative z-10 flex w-full flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 text-sm font-semibold tracking-[0.01em]">
          {statusMeta.icon}
          <span className={statusMeta.accentClass}>{statusMeta.title}</span>
        </div>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
          {statusMeta.subtitle}
        </p>
      </div>

      {/* Dominant animated orbital button */}
      <div className="relative z-10 my-9 flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
        {/* Expanding ripple rings while active or connecting */}
        {isConnected || isConnecting ? (
          <>
            <span
              className={`animate-nova-ripple pointer-events-none absolute inset-3 rounded-full border ${
                isConnected ? 'border-emerald-400/35' : 'border-cyan-400/35'
              }`}
              aria-hidden="true"
            />
          </>
        ) : null}

        {/* Outer dashed rotating orbital ring */}
        <svg
          className={`pointer-events-none absolute inset-0 h-full w-full ${
            isConnecting
              ? 'animate-nova-spin'
              : isConnected
                ? 'animate-nova-spin-slow'
                : 'animate-nova-spin-reverse opacity-65'
          }`}
          viewBox="0 0 240 240"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="120"
            cy="120"
            r="112"
            stroke="url(#novaOrbitOuter)"
            strokeWidth="1.25"
            strokeDasharray={isConnecting ? '56 26 24 22' : '4 10'}
            strokeLinecap="round"
          />
          <defs>
            <linearGradient
              id="novaOrbitOuter"
              x1="0"
              y1="0"
              x2="240"
              y2="240"
              gradientUnits="userSpaceOnUse"
            >
              <stop
                offset="0%"
                stopColor={
                  isConnected ? '#34D399' : isFailed ? '#FB7185' : '#38BDF8'
                }
              />
              <stop
                offset="100%"
                stopColor={
                  isConnected ? '#06B6D4' : isFailed ? '#2563EB' : '#2563EB'
                }
                stopOpacity="0.2"
              />
            </linearGradient>
          </defs>
        </svg>

        {/* Secondary crisp ring */}
        <div
          className={`pointer-events-none absolute inset-5 rounded-full border transition-colors duration-300 ${statusMeta.ringBorder}`}
          aria-hidden="true"
        />

        {/* Primary interactive button */}
        <button
          type="button"
          onClick={onPrimaryAction}
          disabled={isConnecting}
          aria-label={buttonLabel}
          className={`group relative flex h-40 w-40 flex-col items-center justify-center rounded-full border text-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 active:scale-[0.96] disabled:cursor-wait sm:h-44 sm:w-44 ${
            isConnected
              ? 'border-emerald-400/55 bg-gradient-to-b from-[#0b2a27] to-[#07161a] shadow-[0_0_45px_rgba(16,185,129,0.22)] hover:border-rose-400/60 hover:from-[#26111c] hover:to-[#120911] hover:shadow-[0_0_45px_rgba(244,63,94,0.25)]'
              : isConnecting
                ? 'border-cyan-300/60 bg-gradient-to-b from-[#0d2748] to-[#071226] shadow-[0_0_48px_rgba(34,211,238,0.28)]'
                : isFailed
                  ? 'border-rose-400/55 bg-gradient-to-b from-[#2a1220] to-[#110a18] shadow-[0_0_40px_rgba(244,63,94,0.2)] hover:border-cyan-300/60 hover:from-[#0f2b5c] hover:to-[#071530]'
                  : 'border-cyan-400/45 bg-gradient-to-b from-[#11316b] via-[#0c214a] to-[#071329] shadow-[0_0_46px_rgba(37,99,235,0.34)] hover:scale-[1.02] hover:border-cyan-300/75 hover:shadow-[0_0_56px_rgba(34,211,238,0.36)]'
          }`}
        >
          <span
            className={`mb-2.5 flex h-11 w-11 items-center justify-center rounded-full border transition-colors duration-200 ${
              isConnected
                ? 'border-emerald-300/40 bg-emerald-400/10 text-emerald-300 group-hover:border-rose-300/40 group-hover:bg-rose-400/10 group-hover:text-rose-300'
                : isConnecting
                  ? 'border-cyan-300/45 bg-cyan-400/12 text-cyan-200'
                  : isFailed
                    ? 'border-rose-300/40 bg-rose-400/10 text-rose-300 group-hover:border-cyan-300/40 group-hover:text-cyan-200'
                    : 'border-cyan-300/35 bg-cyan-400/10 text-cyan-200 group-hover:border-cyan-200/60 group-hover:text-white'
            }`}
          >
            {isConnecting ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <Power className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <span className="text-[13px] font-bold tracking-[0.08em] text-white sm:text-sm">
            {buttonLabel}
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-slate-300/80">
            {buttonSubLabel}
          </span>
        </button>
      </div>

      {/* Live timer + target summary */}
      <div className="relative z-10 w-full space-y-5">
        <div className="flex flex-col items-center justify-center border-t border-white/[0.08] pt-5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] text-slate-400">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            Session Duration
          </span>
          <span
            className={`mt-1 font-mono text-3xl font-semibold tabular-nums tracking-[0.06em] ${
              isConnected ? 'text-emerald-300' : 'text-slate-100'
            }`}
            aria-live="off"
          >
            {formatDuration(durationSeconds)}
          </span>

          {selectedCountry && ipAddress.trim() ? (
            <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-400">
              <CountryFlag
                code={selectedCountry.code}
                className="h-[13px] w-[19px] overflow-hidden rounded-[2px]"
              />
              <span>{selectedCountry.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {ipAddress.trim()}
              </span>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              No active target endpoint configured
            </p>
          )}
        </div>

        {/* Simulation outcome mode control */}
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
          <span className="text-xs text-slate-400">Demo Outcome</span>
          <div
            className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#050b17] p-0.5"
            role="group"
            aria-label="Simulated connection outcome"
          >
            <button
              type="button"
              onClick={() => onChangeSimulationOutcome('success')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                simulationOutcome === 'success'
                  ? 'bg-blue-600/30 text-cyan-200 ring-1 ring-cyan-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Success
            </button>
            <button
              type="button"
              onClick={() => onChangeSimulationOutcome('failure')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                simulationOutcome === 'failure'
                  ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Failure
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
