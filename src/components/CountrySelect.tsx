import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import { CountryNode } from '../types/vpn';
import { CountryFlag } from './CountryFlag';

interface CountrySelectProps {
  countries: CountryNode[];
  selectedCountry: CountryNode | null;
  onSelect: (country: CountryNode) => void;
  error?: string;
  disabled?: boolean;
}

export const CountrySelect: React.FC<CountrySelectProps> = ({
  countries,
  selectedCountry,
  onSelect,
  error,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleEscape);
      window.setTimeout(() => searchInputRef.current?.focus(), 30);
    }

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      if (!prev) setSearchQuery('');
      return !prev;
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor="country-selector-trigger"
        className="mb-2 block text-xs font-medium tracking-[0.02em] text-slate-300"
      >
        Country Selection
      </label>

      <button
        id="country-selector-trigger"
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? 'border-rose-500/60 bg-rose-950/20'
            : isOpen
              ? 'border-cyan-400/60 bg-[#0d1830]'
              : 'border-white/[0.12] bg-[#070e1d]/90 hover:border-white/[0.24]'
        }`}
      >
        {selectedCountry ? (
          <span className="flex min-w-0 items-center gap-3">
            <CountryFlag code={selectedCountry.code} className="h-[18px] w-[27px] shrink-0 overflow-hidden rounded-[3px]" />
            <span className="min-w-0 truncate text-sm font-medium text-slate-100">
              {selectedCountry.name}
            </span>
            <span className="hidden shrink-0 text-xs text-slate-400 sm:inline">
              · {selectedCountry.city}
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-2.5 text-sm text-slate-500">
            <Globe className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Select a country node
          </span>
        )}

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-cyan-300' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {error ? (
        <p className="mt-1.5 text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : null}

      {isOpen ? (
        <div
          className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-white/[0.14] bg-[#091224]/98 shadow-2xl shadow-black/60 backdrop-blur-2xl"
          role="listbox"
          aria-label="Available demo countries"
        >
          <div className="border-b border-white/[0.08] p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country or city..."
                className="w-full rounded-lg border border-white/[0.08] bg-[#050a16] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {filteredCountries.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                No matching countries found.
              </div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = selectedCountry?.code === country.code;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(country);
                      setIsOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/12 text-cyan-200'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <CountryFlag
                        code={country.code}
                        className="h-[16px] w-[24px] shrink-0 overflow-hidden rounded-[2px]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {country.name}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {country.city} · {country.region}
                        </span>
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-2.5">
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {country.demoIp}
                      </span>
                      {isSelected ? (
                        <Check
                          className="h-4 w-4 text-cyan-300"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
