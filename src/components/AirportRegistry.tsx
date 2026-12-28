import React, { useMemo, useState } from 'react';
import {
  AircraftClass,
  Airport,
  AirportTier,
  ClassifierRules,
  TIER_ORDER,
} from '../types/cargo';
import { classifyAirport, parseAirportCsv } from '../utils/classifier';
import { SAMPLE_OURAIRPORTS_CSV } from '../data/seedData';
import { BoolPill, IataBadge, TierPill } from './StatusBadges';
import {
  ArrowUpDown,
  Edit3,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface AirportRegistryProps {
  airports: Airport[];
  classifierRules: ClassifierRules;
  initialTierFilter: AirportTier | 'ALL';
  onClearInitialTierFilter: () => void;
  showAddModal: boolean;
  onSetShowAddModal: (open: boolean) => void;
  showCsvModal: boolean;
  onSetShowCsvModal: (open: boolean) => void;
  onUpsertAirport: (airport: Airport, originalIata?: string) => void;
  onDeleteAirport: (iata: string) => void;
  onBulkImportAirports: (incoming: Airport[]) => void;
  onUpdateClassifierRules: (rules: ClassifierRules, reclassifyAll: boolean) => void;
}

type SortKey = 'iata' | 'tier' | 'runwayLengthM' | 'cargoMctMins' | 'country';

const ALL_TIERS: AirportTier[] = [
  'Tier 1: Global Mega-Hub',
  'Tier 2: Regional Gateway Hub',
  'Tier 3: Commercial Spoke',
  'Tier 4: Charter/Excluded',
];

const AIRCRAFT_CLASSES: AircraftClass[] = [
  'Wide-Body B747F/B777F',
  'Narrow-Body B737F',
  'Turboprop/Belly',
];

export function AirportRegistry({
  airports,
  classifierRules,
  initialTierFilter,
  onClearInitialTierFilter,
  showAddModal,
  onSetShowAddModal,
  showCsvModal,
  onSetShowCsvModal,
  onUpsertAirport,
  onDeleteAirport,
  onBulkImportAirports,
  onUpdateClassifierRules,
}: AirportRegistryProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<AirportTier | 'ALL'>(
    initialTierFilter
  );
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [aircraftFilter, setAircraftFilter] = useState<AircraftClass | 'ALL'>('ALL');
  const [coldChainOnly, setColdChainOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('tier');
  const [sortAsc, setSortAsc] = useState(true);
  const [editingAirport, setEditingAirport] = useState<Airport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Airport | null>(null);

  // Sync external filter jump from Overview
  React.useEffect(() => {
    if (initialTierFilter !== 'ALL') {
      setTierFilter(initialTierFilter);
      onClearInitialTierFilter();
    }
  }, [initialTierFilter, onClearInitialTierFilter]);

  const regions = useMemo(
    () => Array.from(new Set(airports.map((a) => a.region))).sort(),
    [airports]
  );

  const hubOptions = useMemo(
    () =>
      airports
        .filter(
          (a) =>
            a.tier === 'Tier 1: Global Mega-Hub' ||
            a.tier === 'Tier 2: Regional Gateway Hub'
        )
        .sort((a, b) => a.iata.localeCompare(b.iata)),
    [airports]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = airports.filter((a) => {
      if (tierFilter !== 'ALL' && a.tier !== tierFilter) return false;
      if (regionFilter !== 'ALL' && a.region !== regionFilter) return false;
      if (aircraftFilter !== 'ALL' && a.maxAircraftClass !== aircraftFilter)
        return false;
      if (coldChainOnly && !a.coldChain) return false;
      if (q) {
        const hay = `${a.iata} ${a.icao} ${a.name} ${a.city} ${a.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'tier') cmp = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
      else if (sortKey === 'runwayLengthM') cmp = a.runwayLengthM - b.runwayLengthM;
      else if (sortKey === 'cargoMctMins') cmp = a.cargoMctMins - b.cargoMctMins;
      else if (sortKey === 'country') cmp = a.country.localeCompare(b.country);
      else cmp = a.iata.localeCompare(b.iata);
      if (cmp === 0) cmp = a.iata.localeCompare(b.iata);
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    airports,
    search,
    tierFilter,
    regionFilter,
    aircraftFilter,
    coldChainOnly,
    sortKey,
    sortAsc,
  ]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'runwayLengthM' ? false : true);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        {/* Tier Segmented Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter by airport tier"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md"
          >
            {(['ALL', ...ALL_TIERS] as const).map((tier) => {
              const active = tierFilter === tier;
              const label =
                tier === 'ALL'
                  ? `All (${airports.length})`
                  : `${tier.split(':')[0]} (${
                      airports.filter((a) => a.tier === tier).length
                    })`;
              return (
                <button
                  key={tier}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTierFilter(tier)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Showing {filtered.length} of {airports.length} airports
          </div>
        </div>

        {/* Search + Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search IATA, ICAO, airport name, city, or country..."
              aria-label="Search airports"
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30 focus:border-[#0258C6]"
            />
          </div>

          <select
            aria-label="Filter by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30 focus:border-[#0258C6]"
          >
            <option value="ALL">All Regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by aircraft class"
            value={aircraftFilter}
            onChange={(e) =>
              setAircraftFilter(e.target.value as AircraftClass | 'ALL')
            }
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30 focus:border-[#0258C6]"
          >
            <option value="ALL">All Aircraft Classes</option>
            {AIRCRAFT_CLASSES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={coldChainOnly}
              onChange={(e) => setColdChainOnly(e.target.checked)}
              className="rounded border-slate-300 text-[#0258C6] focus:ring-[#0258C6]"
            />
            Cold Chain Only
          </label>
        </div>
      </div>

      {/* Master Registry Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto ops-scroll">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                <th className="py-2.5 px-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('iata')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 uppercase"
                  >
                    IATA / ICAO
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5">Airport &amp; City</th>
                <th className="py-2.5 px-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('country')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 uppercase"
                  >
                    Country
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-2">
                  <button
                    type="button"
                    onClick={() => toggleSort('tier')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 uppercase"
                  >
                    Tier
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-2 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('runwayLengthM')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 uppercase"
                  >
                    Runway
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-2">Aircraft</th>
                <th className="py-2.5 px-2 text-center">Customs</th>
                <th className="py-2.5 px-2 text-center">Cold</th>
                <th className="py-2.5 px-2 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('cargoMctMins')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 uppercase"
                  >
                    MCT
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-2 text-center">Parent</th>
                <th className="py-2.5 px-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 px-4 text-center text-slate-500">
                    No airports match your current filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const shortAircraft =
                    a.maxAircraftClass === 'Wide-Body B747F/B777F'
                      ? 'Wide B747F/777F'
                      : a.maxAircraftClass === 'Narrow-Body B737F'
                      ? 'Narrow B737F'
                      : 'Turboprop/Belly';
                  return (
                    <tr
                      key={a.iata}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        <IataBadge iata={a.iata} icao={a.icao} tier={a.tier} compact />
                      </td>
                      <td className="py-2 px-2.5 max-w-[205px]">
                        <div className="font-semibold text-slate-900 leading-tight truncate" title={a.name}>
                          {a.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {a.city}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        <div className="text-slate-800">{a.country}</div>
                        <div className="text-[11px] text-slate-500">{a.region}</div>
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <TierPill tier={a.tier} short />
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[11.5px] text-slate-800 tabular-nums whitespace-nowrap">
                        {a.runwayLengthM.toLocaleString()} m
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap text-[11.5px] text-slate-700" title={a.maxAircraftClass}>
                        {shortAircraft}
                      </td>
                      <td className="py-2 px-2 text-center whitespace-nowrap">
                        <BoolPill value={a.customs247} trueLabel="24/7" falseLabel="Ltd" />
                      </td>
                      <td className="py-2 px-2 text-center whitespace-nowrap">
                        <BoolPill value={a.coldChain} trueLabel="Yes" falseLabel="No" />
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[11.5px] text-slate-800 tabular-nums whitespace-nowrap">
                        {a.cargoMctMins}m
                      </td>
                      <td className="py-2 px-2 text-center whitespace-nowrap">
                        {a.parentHubIata ? (
                          <span className="font-mono text-[11px] font-semibold text-slate-800 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                            {a.parentHubIata}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {a.tier === 'Tier 1: Global Mega-Hub' ? 'Root' : '—'}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setEditingAirport(a)}
                            aria-label={`Edit ${a.iata}`}
                            className="p-1.5 text-slate-500 hover:text-[#0258C6] hover:bg-blue-50 rounded transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(a)}
                            aria-label={`Delete ${a.iata}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Airport Modal */}
      {(showAddModal || editingAirport) && (
        <AirportFormModal
          initial={editingAirport}
          hubOptions={hubOptions}
          classifierRules={classifierRules}
          onClose={() => {
            onSetShowAddModal(false);
            setEditingAirport(null);
          }}
          onSave={(airport, originalIata) => {
            onUpsertAirport(airport, originalIata);
            onSetShowAddModal(false);
            setEditingAirport(null);
          }}
        />
      )}

      {/* CSV Bulk Importer + Auto-Tier Classifier Modal */}
      {showCsvModal && (
        <CsvImporterModal
          rules={classifierRules}
          existingCount={airports.length}
          onClose={() => onSetShowCsvModal(false)}
          onImport={(incoming) => {
            onBulkImportAirports(incoming);
            onSetShowCsvModal(false);
          }}
          onUpdateRules={(nextRules, reclassifyAll) => {
            onUpdateClassifierRules(nextRules, reclassifyAll);
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm airport deletion"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Delete {deleteTarget.iata} ({deleteTarget.city})?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Removing {deleteTarget.name} will also unlink any corridor lanes originating from or terminating at {deleteTarget.iata}.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteAirport(deleteTarget.iata);
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
              >
                Delete Airport
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   Airport Add / Edit Modal
   ========================================================================= */
function AirportFormModal({
  initial,
  hubOptions,
  classifierRules,
  onClose,
  onSave,
}: {
  initial: Airport | null;
  hubOptions: Airport[];
  classifierRules: ClassifierRules;
  onClose: () => void;
  onSave: (airport: Airport, originalIata?: string) => void;
}) {
  const [form, setForm] = useState<Airport>(
    initial ?? {
      iata: '',
      icao: '',
      name: '',
      city: '',
      country: 'Indonesia',
      region: 'Indonesia',
      tier: 'Tier 3: Commercial Spoke',
      runwayLengthM: 2500,
      maxAircraftClass: 'Narrow-Body B737F',
      customs247: false,
      coldChain: false,
      cargoMctMins: 130,
      scheduledService: true,
      parentHubIata: 'CGK',
      lat: -6.2,
      lon: 106.8,
      notes: '',
    }
  );
  const [error, setError] = useState('');

  const suggested = useMemo(
    () =>
      classifyAirport(
        {
          runwayLengthM: form.runwayLengthM,
          scheduledService: form.scheduledService,
          customs247: form.customs247,
          coldChain: form.coldChain,
        },
        classifierRules
      ),
    [
      form.runwayLengthM,
      form.scheduledService,
      form.customs247,
      form.coldChain,
      classifierRules,
    ]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const iata = form.iata.trim().toUpperCase();
    const icao = form.icao.trim().toUpperCase();
    if (!/^[A-Z0-9]{3}$/.test(iata)) {
      setError('IATA code must be exactly 3 letters/digits.');
      return;
    }
    if (!form.name.trim()) {
      setError('Airport name is required.');
      return;
    }
    onSave(
      {
        ...form,
        iata,
        icao: icao || 'XXXX',
        name: form.name.trim(),
        city: form.city.trim() || 'Unknown',
        parentHubIata: form.parentHubIata || null,
      },
      initial?.iata
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initial ? `Edit airport ${initial.iata}` : 'Add new airport'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto ops-scroll shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {initial ? `Edit ${initial.iata} — ${initial.name}` : 'Add Airport to Registry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3 py-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                IATA Code *
              </label>
              <input
                type="text"
                maxLength={3}
                value={form.iata}
                onChange={(e) =>
                  setForm({ ...form, iata: e.target.value.toUpperCase() })
                }
                placeholder="e.g. KDI"
                className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded-md uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ICAO Code
              </label>
              <input
                type="text"
                maxLength={4}
                value={form.icao}
                onChange={(e) =>
                  setForm({ ...form, icao: e.target.value.toUpperCase() })
                }
                placeholder="e.g. WAWW"
                className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded-md uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Airport Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Haluoleo Airport"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                City
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Country
              </label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Region
              </label>
              <input
                type="text"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Runway Length (m)
              </label>
              <input
                type="number"
                min={600}
                max={6000}
                value={form.runwayLengthM}
                onChange={(e) =>
                  setForm({
                    ...form,
                    runwayLengthM: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded-md tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cargo MCT (mins)
              </label>
              <input
                type="number"
                min={30}
                max={600}
                value={form.cargoMctMins}
                onChange={(e) =>
                  setForm({
                    ...form,
                    cargoMctMins: Number(e.target.value) || 120,
                  })
                }
                className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded-md tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Max Aircraft Class
              </label>
              <select
                value={form.maxAircraftClass}
                onChange={(e) =>
                  setForm({
                    ...form,
                    maxAircraftClass: e.target.value as AircraftClass,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              >
                {AIRCRAFT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Routing Tier
              </label>
              <select
                value={form.tier}
                onChange={(e) =>
                  setForm({ ...form, tier: e.target.value as AirportTier })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              >
                {ALL_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Parent Hub (Optional)
              </label>
              <select
                value={form.parentHubIata ?? ''}
                onChange={(e) =>
                  setForm({ ...form, parentHubIata: e.target.value || null })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              >
                <option value="">None (Root / Unassigned)</option>
                {hubOptions
                  .filter((h) => h.iata !== form.iata)
                  .map((h) => (
                    <option key={h.iata} value={h.iata}>
                      {h.iata} — {h.city} ({h.tier.split(':')[0]})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.scheduledService}
                onChange={(e) =>
                  setForm({ ...form, scheduledService: e.target.checked })
                }
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Scheduled Service
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.customs247}
                onChange={(e) =>
                  setForm({ ...form, customs247: e.target.checked })
                }
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Customs 24/7
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.coldChain}
                onChange={(e) =>
                  setForm({ ...form, coldChain: e.target.checked })
                }
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Cold Chain Certified
            </label>
          </div>

          {/* Live Auto-Tier Classifier Suggestion */}
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-700">
                Auto-Tier Classifier Suggestion: <span className="text-slate-900">{suggested.tier}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {suggested.reasons.join(' · ')}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  tier: suggested.tier,
                  maxAircraftClass: suggested.maxAircraftClass,
                })
              }
              className="px-2.5 py-1 text-[11px] font-semibold text-[#0258C6] bg-white border border-[#0258C6]/30 hover:bg-blue-50 rounded whitespace-nowrap shrink-0"
            >
              Apply Rule Result
            </button>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {initial ? 'Save Changes' : 'Add Airport'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =========================================================================
   CSV Bulk Importer + Auto-Tier Classifier Rule Engine Modal
   ========================================================================= */
function CsvImporterModal({
  rules,
  existingCount,
  onClose,
  onImport,
  onUpdateRules,
}: {
  rules: ClassifierRules;
  existingCount: number;
  onClose: () => void;
  onImport: (incoming: Airport[]) => void;
  onUpdateRules: (rules: ClassifierRules, reclassifyAll: boolean) => void;
}) {
  const [draftRules, setDraftRules] = useState<ClassifierRules>(rules);
  const [csvText, setCsvText] = useState('');
  const [autoClassify, setAutoClassify] = useState(true);

  const preview = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseAirportCsv(csvText, draftRules, autoClassify);
  }, [csvText, draftRules, autoClassify]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CSV Bulk Importer and Auto-Tier Classifier"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#0258C6]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                CSV Bulk Importer &amp; Auto-Tier Classifier
              </h2>
              <p className="text-xs text-slate-500">
                Compatible with OurAirports columns (<code className="font-mono text-[11px]">iata_code</code>, <code className="font-mono text-[11px]">ident</code>, <code className="font-mono text-[11px]">length_ft</code> or <code className="font-mono text-[11px]">runway_length_m</code>, <code className="font-mono text-[11px]">scheduled_service</code>).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close importer"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto ops-scroll space-y-5 flex-1">
          {/* Rule Engine Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900">
                Auto-Tier Classifier Rule Engine
              </div>
              <button
                type="button"
                onClick={() => onUpdateRules(draftRules, true)}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#0258C6] bg-white border border-[#0258C6]/30 hover:bg-blue-50 rounded"
              >
                Re-classify All {existingCount} Existing Airports
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="block">
                <span className="text-slate-600 font-medium">
                  Tier 1 Min Runway (m)
                </span>
                <input
                  type="number"
                  value={draftRules.tier1MinRunwayM}
                  onChange={(e) =>
                    setDraftRules({
                      ...draftRules,
                      tier1MinRunwayM: Number(e.target.value) || 3600,
                    })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-slate-600 font-medium">
                  Tier 2 Min Runway (m)
                </span>
                <input
                  type="number"
                  value={draftRules.tier2MinRunwayM}
                  onChange={(e) =>
                    setDraftRules({
                      ...draftRules,
                      tier2MinRunwayM: Number(e.target.value) || 2800,
                    })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-slate-600 font-medium">
                  Tier 3 Min Runway (m)
                </span>
                <input
                  type="number"
                  value={draftRules.tier3MinRunwayM}
                  onChange={(e) =>
                    setDraftRules({
                      ...draftRules,
                      tier3MinRunwayM: Number(e.target.value) || 1800,
                    })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded tabular-nums"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftRules.tier1RequiresCustoms247}
                  onChange={(e) =>
                    setDraftRules({
                      ...draftRules,
                      tier1RequiresCustoms247: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 text-[#0258C6]"
                />
                T1 requires 24/7 Customs
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftRules.tier1RequiresColdChain}
                  onChange={(e) =>
                    setDraftRules({
                      ...draftRules,
                      tier1RequiresColdChain: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 text-[#0258C6]"
                />
                T1 requires Cold Chain
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftRules.tier2RequiresCustoms247}
                  onChange={(e) =>
                    setDraftRules({
                      ...draftRules,
                      tier2RequiresCustoms247: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 text-[#0258C6]"
                />
                T2 requires 24/7 Customs
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoClassify}
                  onChange={(e) => setAutoClassify(e.target.checked)}
                  className="rounded border-slate-300 text-[#0258C6]"
                />
                Override CSV tier with classifier
              </label>
            </div>
          </div>

          {/* CSV Input */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-900">
                Upload or Paste CSV Dataset
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_OURAIRPORTS_CSV)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                >
                  Load Sample OurAirports CSV
                </button>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0258C6] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Choose File
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
            </div>
            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={5}
              placeholder="Paste OurAirports or exported AirCargo CSV rows here..."
              className="w-full p-3 font-mono text-[11px] bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
            />
          </div>

          {/* Live Classification Preview */}
          {preview && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  Classification Preview ({preview.airports.length} valid
                  {preview.skippedRows > 0
                    ? `, ${preview.skippedRows} skipped`
                    : ''}
                  )
                </span>
              </div>
              {preview.errors.length > 0 && (
                <div className="px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md space-y-0.5">
                  {preview.errors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}
              {preview.airports.length > 0 && (
                <div className="border border-slate-200 rounded-md overflow-x-auto max-h-56 ops-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">IATA / ICAO</th>
                        <th className="py-2 px-3">Airport</th>
                        <th className="py-2 px-3 text-right">Runway</th>
                        <th className="py-2 px-3">Assigned Tier</th>
                        <th className="py-2 px-3">Rule Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {preview.airports.map((a) => (
                        <tr key={a.iata}>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <IataBadge iata={a.iata} icao={a.icao} tier={a.tier} compact />
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-medium text-slate-900">{a.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {a.city}, {a.country}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {a.runwayLengthM.toLocaleString()} m
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <TierPill tier={a.tier} short />
                          </td>
                          <td className="py-2 px-3 text-[11px] text-slate-600">
                            {preview.classifications[a.iata]?.reasons.join(' · ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!preview || preview.airports.length === 0}
            onClick={() => {
              if (preview && preview.airports.length > 0) {
                onUpdateRules(draftRules, false);
                onImport(preview.airports);
              }
            }}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] disabled:opacity-40 disabled:cursor-not-allowed rounded-md"
          >
            Import {preview?.airports.length ?? 0} Airports
          </button>
        </div>
      </div>
    </div>
  );
}
