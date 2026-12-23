import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { CountryNode, RegionName } from '../types/vpn';
import { CountryFlag } from './CountryFlag';

interface LocationsViewProps {
  countries: CountryNode[];
  selectedCountry: CountryNode | null;
  onSelectForDashboard: (country: CountryNode) => void;
}

const REGION_FILTERS: ('All' | RegionName)[] = [
  'All',
  'Americas',
  'Europe',
  'Asia-Pacific',
];

export const LocationsView: React.FC<LocationsViewProps> = ({
  countries,
  selectedCountry,
  onSelectForDashboard,
}) => {
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return countries.filter((country) => {
      const matchesRegion =
        regionFilter === 'All' || country.region === regionFilter;
      const matchesQuery =
        !q ||
        country.name.toLowerCase().includes(q) ||
        country.city.toLowerCase().includes(q) ||
        country.demoIp.includes(q) ||
        country.demoIpCode.toLowerCase().includes(q);
      return matchesRegion && matchesQuery;
    });
  }, [countries, regionFilter, query]);

  return (
    <section className="space-y-6" aria-label="Demo server locations">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 sm:text-[28px]">
            Demo Locations
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Browse 10 simulated regional profiles. Select any entry to load its
            sample IP address and IP code into the dashboard.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Segmented region filter */}
          <div
            className="inline-flex items-center overflow-x-auto rounded-lg border border-white/[0.08] bg-[#070e1d] p-0.5"
            role="group"
            aria-label="Filter by region"
          >
            {REGION_FILTERS.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => setRegionFilter(region)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  regionFilter === region
                    ? 'bg-blue-600/30 text-cyan-200 ring-1 ring-cyan-400/30'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {region}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search location or IP..."
              className="min-h-[38px] w-full rounded-lg border border-white/[0.12] bg-[#070e1d] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none sm:w-52"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="nova-glass flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
          <Search className="h-8 w-8 text-slate-600" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">
            No matching demo locations
          </h3>
          <p className="mt-1 max-w-xs text-xs text-slate-400">
            Adjust your region filter or clear the search field to view all 10
            simulated countries.
          </p>
          <button
            type="button"
            onClick={() => {
              setRegionFilter('All');
              setQuery('');
            }}
            className="mt-4 rounded-lg border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/40 hover:text-white"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="nova-glass overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-medium tracking-[0.03em] text-slate-400">
                  <th className="px-5 py-3.5">Country / City</th>
                  <th className="px-5 py-3.5">Region</th>
                  <th className="px-5 py-3.5">Sample Demo IP</th>
                  <th className="px-5 py-3.5">Sample IP Code</th>
                  <th className="px-5 py-3.5 text-right">Simulated Ping</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {filtered.map((country) => {
                  const isSelected = selectedCountry?.code === country.code;
                  return (
                    <tr
                      key={country.code}
                      className={`transition-colors hover:bg-white/[0.04] ${
                        isSelected ? 'bg-cyan-500/[0.06]' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <CountryFlag
                            code={country.code}
                            className="h-[18px] w-[27px] shrink-0 overflow-hidden rounded-[3px]"
                          />
                          <div>
                            <div className="font-medium text-slate-100">
                              {country.name}
                            </div>
                            <div className="text-xs text-slate-400">
                              {country.city}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {country.region}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-200">
                        {country.demoIp}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                        {country.demoIpCode}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-400">
                        {country.simulatedPingMs} ms
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectForDashboard(country)}
                          className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                            isSelected
                              ? 'border border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                              : 'border border-white/[0.12] bg-white/[0.04] text-slate-200 hover:border-cyan-400/45 hover:bg-cyan-500/10 hover:text-cyan-200'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Load Profile'}
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
