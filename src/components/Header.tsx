import React from 'react';
import { RotateCcw } from 'lucide-react';
import { AppView } from '../types/vpn';
import { NovaLogo } from './NovaLogo';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onResetAll: () => void;
  activityCount: number;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'locations', label: 'Locations' },
  { id: 'activity', label: 'Activity' },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onChangeView,
  onResetAll,
  activityCount,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#050914]/82 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onChangeView('dashboard')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
        >
          <NovaLogo size={30} />
          <span className="text-[17px] font-bold tracking-[0.04em] text-slate-100">
            NOVA VPN
          </span>
        </button>

        {/* Zone 2: Navigation links */}
        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 ${
                  isActive
                    ? 'text-cyan-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {item.id === 'activity' && activityCount > 0 ? (
                  <span className="ml-1.5 font-mono text-xs tabular-nums text-slate-500">
                    ({activityCount})
                  </span>
                ) : null}
                {isActive ? (
                  <span
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-gradient-to-r from-blue-500 to-cyan-400"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition-all duration-150 hover:border-cyan-400/40 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Demo
          </button>
        </div>
      </div>

      {/* Compact mobile view switcher */}
      <div className="flex items-center justify-around border-t border-white/[0.06] px-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative min-h-[42px] flex-1 whitespace-nowrap px-2 text-xs font-medium transition-colors ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
              {item.id === 'activity' && activityCount > 0 ? (
                <span className="ml-1 font-mono tabular-nums text-slate-500">
                  ({activityCount})
                </span>
              ) : null}
              {isActive ? (
                <span
                  className="absolute inset-x-4 bottom-0 h-[2px] bg-gradient-to-r from-blue-500 to-cyan-400"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </header>
  );
};
