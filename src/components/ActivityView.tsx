import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SessionRecord } from '../types/vpn';
import { formatDuration } from '../data/redeemCodes';
import { CountryFlag } from './CountryFlag';

interface ActivityViewProps {
  history: SessionRecord[];
  onClearHistory: () => void;
  onGoToDashboard: () => void;
}

export const ActivityView: React.FC<ActivityViewProps> = ({
  history,
  onClearHistory,
  onGoToDashboard,
}) => {
  return (
    <section className="space-y-6" aria-label="Demo session activity">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 sm:text-[28px]">
            Session Activity
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            In-memory log of simulated connections from this tab session. Nothing
            is saved to browser storage.
          </p>
        </div>

        {history.length > 0 ? (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Activity
          </button>
        ) : null}
      </div>

      {history.length === 0 ? (
        <div className="nova-glass flex flex-col items-center justify-center rounded-2xl px-6 py-20 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04]">
            <Clock className="h-6 w-6 text-slate-400" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-100">
            No simulated sessions yet
          </h2>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
            Run a simulated connection from the dashboard to record its outcome,
            endpoint profile, and duration here.
          </p>
          <button
            type="button"
            onClick={onGoToDashboard}
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 active:scale-[0.98]"
          >
            Open Dashboard
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="nova-glass overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                  <th className="px-5 py-3.5">Outcome</th>
                  <th className="px-5 py-3.5">Country / City</th>
                  <th className="px-5 py-3.5">IP Address / Code</th>
                  <th className="px-5 py-3.5">Redeem Tier</th>
                  <th className="px-5 py-3.5 text-right">Duration</th>
                  <th className="px-5 py-3.5 text-right">Recorded At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {history.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-3.5">
                      {item.outcome === 'connected' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Simulated Success
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300">
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Simulated Failure
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <CountryFlag
                          code={item.countryCode}
                          className="h-[15px] w-[22px] shrink-0 overflow-hidden rounded-[2px]"
                        />
                        <span className="font-medium text-slate-100">
                          {item.countryName}
                        </span>
                        <span className="text-xs text-slate-400">
                          · {item.city}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-300">
                      {item.ipAddress} · {item.ipCode}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {item.redeemTier}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-200">
                      {formatDuration(item.durationSeconds)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-400">
                      {item.startedAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
