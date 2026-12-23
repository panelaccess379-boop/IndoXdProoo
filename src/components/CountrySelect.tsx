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
        className="mb-2 block text-[13px] font-semibold tracking-[0.01em] text-violet-100/90"
      >
        Country
      </label>

      <button
        id="country-selector-trigger"
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`flex h-[56px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 text-left transition-all duration-150 focus:border-[#a855f7] focus:shadow-[0_0_20px_rgba(168,85,247,0.38)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? 'border-rose-500/75 bg-rose-950/20'
            : isOpen || selectedCountry
              ? 'border-[#a855f7] bg-[#0e0919] shadow-[0_0_20px_rgba(168,85,247,0.36)]'
              : 'border-[#a855f7]/75 bg-[#0c0815] shadow-[0_0_16px_rgba(168,85,247,0.22)] hover:border-[#b56dff] hover:shadow-[0_0_22px_rgba(168,85,247,0.36)]'
        }`}
      >
        {selectedCountry ? (
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-11 shrink-0 items-center justify-center rounded-lg border border-violet-400/20 bg-[#1c1134]">
              <Globe
                className="h-[17px] w-[17px] text-violet-200"
                aria-hidden="true"
              />
            </span>
            <CountryFlag
              code={selectedCountry.code}
              className="h-[16px] w-[24px] shrink-0 overflow-hidden rounded-[3px]"
            />
            <span className="min-w-0 truncate text-[15px] font-medium text-white">
              {selectedCountry.name}
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-3 text-[15px] text-slate-300/80">
            <span className="flex h-8 w-11 shrink-0 items-center justify-center rounded-lg border border-violet-400/20 bg-[#1c1134]">
              <Globe
                className="h-[17px] w-[17px] text-violet-200"
                aria-hidden="true"
              />
            </span>
            <span>Select Country</span>
          </span>
        )}

        <ChevronDown
          className={`mr-1 h-4 w-4 shrink-0 text-slate-300/80 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-violet-300' : ''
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
          className="absolute z-40 mt-2 w-full overflow-hidden rounded-2xl border border-violet-400/35 bg-[#110922]/98 shadow-2xl shadow-black/80 backdrop-blur-2xl"
          role="listbox"
          aria-label="Available demo countries"
        >
          <div className="border-b border-violet-500/20 p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-violet-400/70"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country or city..."
                className="w-full rounded-xl border border-violet-500/25 bg-[#090514] py-2 pl-8 pr-3 text-xs text-white placeholder:text-violet-200/40 focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {filteredCountries.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-violet-200/50">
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
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-violet-600/25 text-violet-100'
                        : 'text-slate-200 hover:bg-violet-500/12'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <CountryFlag
                        code={country.code}
                        className="h-[16px] w-[24px] shrink-0 overflow-hidden rounded-[2px]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white">
                          {country.name}
                        </span>
                        <span className="block text-[11px] text-violet-200/55">
                          {country.city}
                        </span>
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-violet-200/50">
                        {country.demoIp}
                      </span>
                      {isSelected ? (
                        <Check
                          className="h-4 w-4 text-violet-300"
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
