import React, { useMemo, useState } from 'react';
import {
  AircraftClass,
  Airport,
  AirportTier,
  CorridorLane,
  ServiceType,
  TIER_ORDER,
  TrafficRights,
} from '../types/cargo';
import { IataBadge, ServiceTypePill, TierPill } from './StatusBadges';
import {
  ArrowRight,
  Edit3,
  Globe,
  Link2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

interface TopologyMapperProps {
  airports: Airport[];
  lanes: CorridorLane[];
  showAddLaneModal: boolean;
  prefillLaneOrigin: string | null;
  prefillLaneDest: string | null;
  onSetShowAddLaneModal: (open: boolean) => void;
  onClearPrefill: () => void;
  onUpdateParentHub: (childIata: string, parentHubIata: string | null) => void;
  onUpsertLane: (lane: CorridorLane) => void;
  onDeleteLane: (laneId: string) => void;
}

type TopologyTab = 'map' | 'hierarchy' | 'lanes';
type MapViewport = 'global' | 'apac';

const SERVICE_TYPES: ServiceType[] = [
  'Belly Cargo',
  'Scheduled Freighter',
  'Charter/Empty Leg',
];

const TRAFFIC_RIGHTS: TrafficRights[] = [
  '3rd/4th Freedom',
  '5th Freedom',
  'ASEAN Open Skies',
];

const AIRCRAFT_CLASSES: AircraftClass[] = [
  'Wide-Body B747F/B777F',
  'Narrow-Body B737F',
  'Turboprop/Belly',
];

// Clean lat/lon projection into SVG coordinate space
function projectCoord(
  lat: number,
  lon: number,
  mode: MapViewport,
  width: number,
  height: number
): { x: number; y: number } | null {
  if (mode === 'global') {
    const minLon = -165;
    const maxLon = 165;
    const minLat = -42;
    const maxLat = 68;
    const x = ((lon - minLon) / (maxLon - minLon)) * width;
    const y = ((maxLat - lat) / (maxLat - minLat)) * height;
    return { x, y };
  }
  // APAC & Indonesia zoom
  const minLon = 92;
  const maxLon = 148;
  const minLat = -14;
  const maxLat = 41;
  if (lon < minLon - 3 || lon > maxLon + 3 || lat < minLat - 3 || lat > maxLat + 3) {
    return null;
  }
  const x = ((lon - minLon) / (maxLon - minLon)) * width;
  const y = ((maxLat - lat) / (maxLat - minLat)) * height;
  return { x, y };
}

function makeCurvePath(
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): string {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy);
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2 - Math.min(72, dist * 0.16);
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(
    1
  )} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

export function TopologyMapper({
  airports,
  lanes,
  showAddLaneModal,
  prefillLaneOrigin,
  prefillLaneDest,
  onSetShowAddLaneModal,
  onClearPrefill,
  onUpdateParentHub,
  onUpsertLane,
  onDeleteLane,
}: TopologyMapperProps) {
  const [activeTab, setActiveTab] = useState<TopologyTab>('map');
  const [mapMode, setMapMode] = useState<MapViewport>('apac');
  const [selectedIata, setSelectedIata] = useState<string>('CGK');
  const [showHierarchyLinks, setShowHierarchyLinks] = useState(true);
  const [showCorridorLanes, setShowCorridorLanes] = useState(true);

  // Lane table filters
  const [laneSearch, setLaneSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState<ServiceType | 'ALL'>('ALL');
  const [rightsFilter, setRightsFilter] = useState<TrafficRights | 'ALL'>('ALL');
  const [backhaulOnly, setBackhaulOnly] = useState(false);

  const [editingLane, setEditingLane] = useState<CorridorLane | null>(null);

  const airportMap = useMemo(() => {
    const m = new Map<string, Airport>();
    airports.forEach((a) => m.set(a.iata, a));
    return m;
  }, [airports]);

  const sortedAirports = useMemo(
    () => [...airports].sort((a, b) => a.iata.localeCompare(b.iata)),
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
        .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.iata.localeCompare(b.iata)),
    [airports]
  );

  const selectedAirport = airportMap.get(selectedIata) ?? airports[0] ?? null;

  const selectedOutbound = useMemo(
    () => lanes.filter((l) => l.originIata === selectedAirport?.iata),
    [lanes, selectedAirport]
  );
  const selectedInbound = useMemo(
    () => lanes.filter((l) => l.destinationIata === selectedAirport?.iata),
    [lanes, selectedAirport]
  );

  const filteredLanes = useMemo(() => {
    const q = laneSearch.trim().toLowerCase();
    return lanes.filter((l) => {
      if (serviceFilter !== 'ALL' && l.serviceType !== serviceFilter) return false;
      if (rightsFilter !== 'ALL' && l.trafficRights !== rightsFilter) return false;
      if (
        backhaulOnly &&
        l.serviceType !== 'Charter/Empty Leg' &&
        !(l.backhaulDiscountPct && l.backhaulDiscountPct > 0)
      ) {
        return false;
      }
      if (q) {
        const hay = `${l.originIata} ${l.destinationIata} ${l.airline} ${l.aircraftClass}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [lanes, laneSearch, serviceFilter, rightsFilter, backhaulOnly]);

  // If external prefill triggered (e.g. from Gap Summary "Map Feeder"), open lanes modal immediately
  React.useEffect(() => {
    if (showAddLaneModal && prefillLaneOrigin) {
      setSelectedIata(prefillLaneOrigin);
    }
  }, [showAddLaneModal, prefillLaneOrigin]);

  const mapWidth = 960;
  const mapHeight = 500;

  return (
    <div className="space-y-4">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
        <div
          role="tablist"
          aria-label="Topology view mode"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
        >
          {(
            [
              { id: 'map', label: 'Visual Network Map' },
              { id: 'hierarchy', label: 'Parent-Child Hierarchy' },
              { id: 'lanes', label: `Corridor Lanes (${lanes.length})` },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'map' && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showHierarchyLinks}
                onChange={(e) => setShowHierarchyLinks(e.target.checked)}
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Parent Links
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showCorridorLanes}
                onChange={(e) => setShowCorridorLanes(e.target.checked)}
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Corridor Lanes
            </label>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => setMapMode('apac')}
                className={`px-2 py-1 text-[11px] font-semibold rounded whitespace-nowrap ${
                  mapMode === 'apac'
                    ? 'bg-[#0B1526] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Indonesia &amp; APAC
              </button>
              <button
                type="button"
                onClick={() => setMapMode('global')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded whitespace-nowrap ${
                  mapMode === 'global'
                    ? 'bg-[#0B1526] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Globe className="w-3 h-3" aria-hidden="true" />
                Global
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =================================================================
          TAB 1: VISUAL NETWORK MAP
          ================================================================= */}
      {activeTab === 'map' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch xl:h-[580px]">
          <div className="xl:col-span-8 bg-[#0B1526] border border-slate-800 rounded-lg overflow-hidden flex flex-col min-h-[420px]">
            <div className="relative flex-1 min-h-0">
              <svg
                viewBox={`0 0 ${mapWidth} ${mapHeight}`}
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full block"
                role="img"
                aria-label="Interactive hub and spoke cargo network map"
              >
                {/* Graticule grid */}
                <defs>
                  <pattern
                    id="mapGrid"
                    width="60"
                    height="60"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 60 0 L 0 0 0 60"
                      fill="none"
                      stroke="rgba(148,163,184,0.08)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width={mapWidth} height={mapHeight} fill="url(#mapGrid)" />

                {/* Subtle schematic landmass silhouettes */}
                {mapMode === 'apac' ? (
                  <g fill="rgba(30,58,102,0.34)" stroke="rgba(100,136,194,0.22)" strokeWidth="1">
                    {/* Sumatra */}
                    <polygon points="55,280 120,335 210,395 190,415 100,360 40,295" />
                    {/* Java */}
                    <polygon points="220,420 355,432 365,446 218,434" />
                    {/* Kalimantan / Borneo */}
                    <polygon points="290,315 390,265 445,295 435,375 335,392 295,355" />
                    {/* Sulawesi */}
                    <polygon points="465,330 515,318 495,352 520,382 475,388 455,350" />
                    {/* Papua */}
                    <polygon points="690,340 825,365 815,405 685,375" />
                    {/* Malay Peninsula & Indochina */}
                    <polygon points="70,135 230,130 285,195 255,255 195,240 165,315 140,310 135,235 85,200" />
                    {/* East China & Korea */}
                    <polygon points="280,10 560,10 580,95 480,155 375,180 280,135" />
                    {/* Japan */}
                    <polygon points="760,40 810,18 835,45 795,88 745,105 730,85" />
                    {/* Philippines */}
                    <polygon points="485,215 535,235 550,290 510,295 480,255" />
                  </g>
                ) : (
                  <g fill="rgba(30,58,102,0.32)" stroke="rgba(100,136,194,0.20)" strokeWidth="1">
                    {/* North America */}
                    <polygon points="20,45 270,35 280,130 225,205 170,225 120,175 45,100" />
                    {/* Europe */}
                    <polygon points="460,60 595,55 605,135 530,155 465,130" />
                    {/* Africa / Middle East */}
                    <polygon points="470,175 610,165 655,215 620,255 575,355 525,345 485,250" />
                    {/* Asia */}
                    <polygon points="595,55 880,65 895,180 835,235 760,260 680,240 610,175" />
                    {/* Maritime SE Asia */}
                    <polygon points="745,280 845,290 835,335 745,325" />
                    {/* Australia */}
                    <polygon points="805,365 910,360 925,445 815,440" />
                  </g>
                )}

                {/* Subtle equator line */}
                {(() => {
                  const eq = projectCoord(0, mapMode === 'apac' ? 110 : 0, mapMode, mapWidth, mapHeight);
                  if (!eq) return null;
                  return (
                    <g>
                      <line
                        x1={0}
                        y1={eq.y}
                        x2={mapWidth}
                        y2={eq.y}
                        stroke="rgba(148,163,184,0.18)"
                        strokeDasharray="4 6"
                      />
                      <text
                        x={12}
                        y={eq.y - 6}
                        fill="rgba(148,163,184,0.45)"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        EQ 0°
                      </text>
                    </g>
                  );
                })()}

                {/* Subtle parent-child hierarchy dashed lines */}
                {showHierarchyLinks &&
                  airports.map((ap) => {
                    if (!ap.parentHubIata) return null;
                    const parent = airportMap.get(ap.parentHubIata);
                    if (!parent) return null;
                    const p1 = projectCoord(ap.lat, ap.lon, mapMode, mapWidth, mapHeight);
                    const p2 = projectCoord(parent.lat, parent.lon, mapMode, mapWidth, mapHeight);
                    if (!p1 || !p2) return null;
                    const isHighlighted =
                      selectedIata === ap.iata || selectedIata === parent.iata;
                    return (
                      <path
                        key={`parent-${ap.iata}`}
                        d={makeCurvePath(p1, p2)}
                        fill="none"
                        stroke={
                          isHighlighted
                            ? 'rgba(56,189,248,0.55)'
                            : 'rgba(148,163,184,0.16)'
                        }
                        strokeWidth={isHighlighted ? 1.5 : 1}
                        strokeDasharray="3 4"
                      />
                    );
                  })}

                {/* Corridor lane curves */}
                {showCorridorLanes &&
                  lanes.map((lane) => {
                    const o = airportMap.get(lane.originIata);
                    const d = airportMap.get(lane.destinationIata);
                    if (!o || !d) return null;
                    const p1 = projectCoord(o.lat, o.lon, mapMode, mapWidth, mapHeight);
                    const p2 = projectCoord(d.lat, d.lon, mapMode, mapWidth, mapHeight);
                    if (!p1 || !p2) return null;

                    const isSelectedEdge =
                      lane.originIata === selectedIata ||
                      lane.destinationIata === selectedIata;
                    const isBackhaul =
                      lane.serviceType === 'Charter/Empty Leg' ||
                      (lane.backhaulDiscountPct && lane.backhaulDiscountPct > 0);
                    const isMegaTrunk =
                      o.tier === 'Tier 1: Global Mega-Hub' &&
                      d.tier === 'Tier 1: Global Mega-Hub';

                    let stroke = isBackhaul
                      ? 'rgba(34,211,238,0.55)'
                      : isMegaTrunk
                      ? 'rgba(52,211,153,0.45)'
                      : 'rgba(59,130,246,0.38)';

                    if (isSelectedEdge) {
                      stroke = isBackhaul
                        ? '#22D3EE'
                        : isMegaTrunk
                        ? '#34D399'
                        : '#60A5FA';
                    } else if (selectedIata) {
                      stroke = isBackhaul
                        ? 'rgba(34,211,238,0.18)'
                        : 'rgba(96,165,250,0.14)';
                    }

                    return (
                      <path
                        key={lane.id}
                        d={makeCurvePath(p1, p2)}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isSelectedEdge ? 2.2 : 1.1}
                        strokeDasharray={isBackhaul ? '5 4' : undefined}
                      />
                    );
                  })}

                {/* Airport Nodes */}
                {airports.map((ap) => {
                  const pt = projectCoord(ap.lat, ap.lon, mapMode, mapWidth, mapHeight);
                  if (!pt) return null;
                  const isSelected = selectedIata === ap.iata;
                  const isConnected =
                    isSelected ||
                    selectedOutbound.some((l) => l.destinationIata === ap.iata) ||
                    selectedInbound.some((l) => l.originIata === ap.iata);

                  const r =
                    ap.tier === 'Tier 1: Global Mega-Hub'
                      ? 7.5
                      : ap.tier === 'Tier 2: Regional Gateway Hub'
                      ? 5.8
                      : ap.tier === 'Tier 3: Commercial Spoke'
                      ? 4.2
                      : 3.8;

                  const fill =
                    ap.tier === 'Tier 1: Global Mega-Hub'
                      ? '#10B981'
                      : ap.tier === 'Tier 2: Regional Gateway Hub'
                      ? '#3B82F6'
                      : ap.tier === 'Tier 3: Commercial Spoke'
                      ? '#CBD5E1'
                      : '#F59E0B';

                  const showLabel =
                    isSelected ||
                    ap.tier === 'Tier 1: Global Mega-Hub' ||
                    ap.tier === 'Tier 2: Regional Gateway Hub' ||
                    mapMode === 'apac';

                  return (
                    <g
                      key={ap.iata}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      onClick={() => setSelectedIata(ap.iata)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          r={r + 6}
                          fill="rgba(59,130,246,0.22)"
                          stroke="#60A5FA"
                          strokeWidth="1.5"
                        />
                      )}
                      <circle
                        r={r}
                        fill={fill}
                        stroke="#0B1526"
                        strokeWidth={1.5}
                        opacity={isConnected || !selectedIata ? 1 : 0.72}
                      />
                      {showLabel && (
                        <text
                          y={-(r + 5)}
                          textAnchor="middle"
                          fill={isSelected ? '#FFFFFF' : isConnected ? '#E2E8F0' : '#94A3B8'}
                          fontSize={
                            isSelected
                              ? '11'
                              : ap.tier === 'Tier 1: Global Mega-Hub'
                              ? '10'
                              : '9'
                          }
                          fontWeight={isSelected || ap.tier !== 'Tier 3: Commercial Spoke' ? '600' : '400'}
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {ap.iata}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Map Legend Bar */}
            <div className="px-4 py-2.5 bg-[#08101E] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-300">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  T1 Mega-Hub
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  T2 Regional Hub
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-300" />
                  T3 Spoke
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  T4 Charter
                </span>
                <span className="inline-flex items-center gap-1.5 text-cyan-300">
                  <span className="w-4 border-t border-dashed border-cyan-400" />
                  Backhaul / Empty Leg
                </span>
              </div>
              <span className="text-slate-400">
                Click any airport node to inspect lanes &amp; parent hub
              </span>
            </div>
          </div>

          {/* Node Inspector Panel */}
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
            {selectedAirport ? (
              <>
                <div className="p-4 border-b border-slate-200 bg-slate-50/70">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <IataBadge
                          iata={selectedAirport.iata}
                          icao={selectedAirport.icao}
                          tier={selectedAirport.tier}
                        />
                        <TierPill tier={selectedAirport.tier} short />
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900 leading-snug">
                        {selectedAirport.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        {selectedAirport.city}, {selectedAirport.country} ·{' '}
                        {selectedAirport.region}
                      </p>
                    </div>
                  </div>

                  {/* Specs strip */}
                  <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-200 text-xs">
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Runway</div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums">
                        {selectedAirport.runwayLengthM.toLocaleString()}m
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Cargo MCT</div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums">
                        {selectedAirport.cargoMctMins}m
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase">Cold Chain</div>
                      <div className="font-semibold text-slate-900">
                        {selectedAirport.coldChain ? 'Yes' : 'No'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Parent Hub Assignment */}
                <div className="p-4 border-b border-slate-200">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1.5">
                    Assigned Parent Hub
                  </label>
                  <select
                    aria-label={`Assign parent hub for ${selectedAirport.iata}`}
                    value={selectedAirport.parentHubIata ?? ''}
                    onChange={(e) =>
                      onUpdateParentHub(
                        selectedAirport.iata,
                        e.target.value || null
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
                  >
                    <option value="">None (Root / Unassigned)</option>
                    {hubOptions
                      .filter((h) => h.iata !== selectedAirport.iata)
                      .map((h) => (
                        <option key={h.iata} value={h.iata}>
                          {h.iata} — {h.city} ({h.tier.split(':')[0]})
                        </option>
                      ))}
                  </select>
                </div>

                {/* Connected Outbound & Inbound Lanes */}
                <div className="p-4 flex-1 min-h-0 overflow-y-auto ops-scroll space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-900">
                        Outbound Lanes ({selectedOutbound.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLane(null);
                          onSetShowAddLaneModal(true);
                        }}
                        className="text-[11px] font-semibold text-[#0258C6] hover:underline inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        Add Lane
                      </button>
                    </div>
                    {selectedOutbound.length === 0 ? (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5">
                        No outbound corridor lanes mapped from {selectedAirport.iata}.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedOutbound.map((l) => (
                          <div
                            key={l.id}
                            className="flex items-center justify-between gap-2 text-xs p-2 rounded border border-slate-200 bg-slate-50/50"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-semibold text-slate-900 flex items-center gap-1">
                                {l.originIata}
                                <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                                {l.destinationIata}
                                <span className="font-sans font-normal text-slate-500 ml-1 truncate">
                                  {l.airline}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                ${l.baseRatePerKg.toFixed(2)}/kg · {l.transitTimeHrs}h ·{' '}
                                {l.weeklyFrequency}x/wk
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Edit lane ${l.originIata} to ${l.destinationIata}`}
                              onClick={() => setEditingLane(l)}
                              className="p-1 text-slate-400 hover:text-[#0258C6]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold text-slate-900 mb-2">
                      Inbound Feeder Lanes ({selectedInbound.length})
                    </div>
                    {selectedInbound.length === 0 ? (
                      <div className="text-xs text-slate-500">
                        No inbound corridor lanes mapped.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedInbound.slice(0, 8).map((l) => (
                          <div
                            key={l.id}
                            className="flex items-center justify-between text-xs px-2 py-1.5 rounded border border-slate-100"
                          >
                            <span className="font-mono text-slate-800">
                              {l.originIata} → {l.destinationIata}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate ml-2">
                              {l.airline}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </aside>
        </div>
      )}

      {/* =================================================================
          TAB 2: PARENT-CHILD HIERARCHY TABLE
          ================================================================= */}
      {activeTab === 'hierarchy' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Hub-and-Spoke Parent-Child Assignment
              </h2>
              <p className="text-xs text-slate-500">
                Link Tier 3 spokes to Tier 2 regional hubs, and Tier 2 hubs to Tier 1 global mega-hubs.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto ops-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  <th className="py-2.5 px-4">Airport</th>
                  <th className="py-2.5 px-4">Tier</th>
                  <th className="py-2.5 px-4">Assigned Parent Hub</th>
                  <th className="py-2.5 px-4">Mapped Outbound Lanes</th>
                  <th className="py-2.5 px-4 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[12.5px]">
                {airports
                  .filter((a) => a.tier !== 'Tier 1: Global Mega-Hub')
                  .sort(
                    (a, b) =>
                      TIER_ORDER[a.tier] - TIER_ORDER[b.tier] ||
                      a.iata.localeCompare(b.iata)
                  )
                  .map((ap) => {
                    const outCount = lanes.filter(
                      (l) => l.originIata === ap.iata
                    ).length;
                    const missingParent = !ap.parentHubIata;
                    return (
                      <tr
                        key={ap.iata}
                        className={`hover:bg-slate-50 ${
                          missingParent || outCount === 0 ? 'bg-amber-50/35' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <IataBadge
                              iata={ap.iata}
                              icao={ap.icao}
                              tier={ap.tier}
                              compact
                            />
                            <div>
                              <div className="font-semibold text-slate-900">
                                {ap.city}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {ap.country}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <TierPill tier={ap.tier} short />
                        </td>
                        <td className="py-2.5 px-4 min-w-[230px]">
                          <select
                            aria-label={`Parent hub for ${ap.iata}`}
                            value={ap.parentHubIata ?? ''}
                            onChange={(e) =>
                              onUpdateParentHub(ap.iata, e.target.value || null)
                            }
                            className={`w-full max-w-[240px] px-2.5 py-1 text-xs rounded-md border ${
                              missingParent
                                ? 'border-amber-400 bg-amber-50 text-amber-900'
                                : 'border-slate-300 bg-white text-slate-800'
                            }`}
                          >
                            <option value="">Unassigned — Needs Hub</option>
                            {hubOptions
                              .filter((h) => h.iata !== ap.iata)
                              .map((h) => (
                                <option key={h.iata} value={h.iata}>
                                  {h.iata} · {h.city} ({h.tier.split(':')[0]})
                                </option>
                              ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums">
                          {outCount > 0 ? (
                            <span className="text-emerald-800 font-semibold">
                              {outCount} lane{outCount === 1 ? '' : 's'}
                            </span>
                          ) : (
                            <span className="text-amber-700 font-medium">
                              0 lanes (gap)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIata(ap.iata);
                              setEditingLane(null);
                              onSetShowAddLaneModal(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0258C6] hover:bg-blue-50 border border-[#0258C6]/25 rounded"
                          >
                            <Link2 className="w-3 h-3" aria-hidden="true" />
                            Add Lane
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

      {/* =================================================================
          TAB 3: CORRIDOR LANES MANAGER
          ================================================================= */}
      {activeTab === 'lanes' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={laneSearch}
                onChange={(e) => setLaneSearch(e.target.value)}
                placeholder="Filter by origin, dest, airline, or aircraft..."
                aria-label="Filter corridor lanes"
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
              />
            </div>
            <select
              aria-label="Filter by service type"
              value={serviceFilter}
              onChange={(e) =>
                setServiceFilter(e.target.value as ServiceType | 'ALL')
              }
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Service Types</option>
              {SERVICE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by traffic rights"
              value={rightsFilter}
              onChange={(e) =>
                setRightsFilter(e.target.value as TrafficRights | 'ALL')
              }
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Traffic Rights</option>
              {TRAFFIC_RIGHTS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-cyan-900 bg-cyan-50 border border-cyan-200 rounded-md cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={backhaulOnly}
                onChange={(e) => setBackhaulOnly(e.target.checked)}
                className="rounded border-cyan-400 text-cyan-700"
              />
              Backhaul / Empty Leg Only
            </label>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto ops-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    <th className="py-2.5 px-3">Corridor</th>
                    <th className="py-2.5 px-3">Airline / Operator</th>
                    <th className="py-2.5 px-3">Service Type</th>
                    <th className="py-2.5 px-3">Aircraft</th>
                    <th className="py-2.5 px-3 text-right">Freq/Wk</th>
                    <th className="py-2.5 px-3 text-right">Capacity</th>
                    <th className="py-2.5 px-3 text-right">Base Rate</th>
                    <th className="py-2.5 px-3 text-right">Transit</th>
                    <th className="py-2.5 px-3">Traffic Rights</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[12.5px]">
                  {filteredLanes.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-500">
                        No corridor lanes match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredLanes.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900">
                            <span className="bg-slate-100 border border-slate-300 px-1.5 py-0.5 rounded">
                              {l.originIata}
                            </span>
                            <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                            <span className="bg-slate-100 border border-slate-300 px-1.5 py-0.5 rounded">
                              {l.destinationIata}
                            </span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                          {l.airline}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <ServiceTypePill
                            serviceType={l.serviceType}
                            backhaulDiscountPct={l.backhaulDiscountPct}
                          />
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {l.aircraftClass}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                          {l.weeklyFrequency}x
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {l.availableCapacityKg.toLocaleString()} kg
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          ${l.baseRatePerKg.toFixed(2)}/kg
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {l.transitTimeHrs.toFixed(1)}h
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {l.trafficRights}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit lane ${l.originIata} to ${l.destinationIata}`}
                              onClick={() => setEditingLane(l)}
                              className="p-1.5 text-slate-500 hover:text-[#0258C6] hover:bg-blue-50 rounded"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete lane ${l.originIata} to ${l.destinationIata}`}
                              onClick={() => onDeleteLane(l.id)}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Corridor Lane Modal */}
      {(showAddLaneModal || editingLane) && (
        <LaneFormModal
          initial={editingLane}
          airports={sortedAirports}
          defaultOrigin={prefillLaneOrigin ?? selectedAirport?.iata ?? 'SRG'}
          defaultDest={prefillLaneDest ?? 'CGK'}
          onClose={() => {
            onSetShowAddLaneModal(false);
            setEditingLane(null);
            onClearPrefill();
          }}
          onSave={(lane) => {
            onUpsertLane(lane);
            onSetShowAddLaneModal(false);
            setEditingLane(null);
            onClearPrefill();
          }}
        />
      )}
    </div>
  );
}

/* =========================================================================
   Corridor Lane Create / Edit Modal
   ========================================================================= */
function LaneFormModal({
  initial,
  airports,
  defaultOrigin,
  defaultDest,
  onClose,
  onSave,
}: {
  initial: CorridorLane | null;
  airports: Airport[];
  defaultOrigin: string;
  defaultDest: string;
  onClose: () => void;
  onSave: (lane: CorridorLane) => void;
}) {
  const [form, setForm] = useState<CorridorLane>(
    initial ?? {
      id: `lane-${Date.now()}`,
      originIata: defaultOrigin,
      destinationIata: defaultDest === defaultOrigin ? 'SIN' : defaultDest,
      airline: 'Garuda Indonesia Cargo',
      serviceType: 'Scheduled Freighter',
      aircraftClass: 'Narrow-Body B737F',
      weeklyFrequency: 5,
      availableCapacityKg: 17000,
      baseRatePerKg: 0.95,
      transitTimeHrs: 2.0,
      trafficRights: '3rd/4th Freedom',
      backhaulDiscountPct: 0,
      dangerousGoodsAllowed: true,
      coldChainCapable: true,
      transferBufferMins: 215,
    }
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.originIata === form.destinationIata) {
      setError('Origin and destination must be different airports.');
      return;
    }
    if (!form.airline.trim()) {
      setError('Airline / Operator name is required.');
      return;
    }
    onSave({
      ...form,
      airline: form.airline.trim(),
      backhaulDiscountPct:
        form.backhaulDiscountPct && form.backhaulDiscountPct > 0
          ? form.backhaulDiscountPct
          : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Edit corridor lane' : 'New corridor lane'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto ops-scroll shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {initial
              ? `Edit Lane ${initial.originIata} → ${initial.destinationIata}`
              : 'Map New Corridor Lane'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lane modal"
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="px-3 py-2 text-red-800 bg-red-50 border border-red-200 rounded">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-600">Origin IATA</span>
              <select
                value={form.originIata}
                onChange={(e) =>
                  setForm({ ...form, originIata: e.target.value })
                }
                className="mt-1 w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md"
              >
                {airports.map((a) => (
                  <option key={a.iata} value={a.iata}>
                    {a.iata} — {a.city}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Destination IATA</span>
              <select
                value={form.destinationIata}
                onChange={(e) =>
                  setForm({ ...form, destinationIata: e.target.value })
                }
                className="mt-1 w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md"
              >
                {airports.map((a) => (
                  <option key={a.iata} value={a.iata}>
                    {a.iata} — {a.city}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-600">Airline / Operator</span>
              <input
                type="text"
                value={form.airline}
                onChange={(e) => setForm({ ...form, airline: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Service Type</span>
              <select
                value={form.serviceType}
                onChange={(e) =>
                  setForm({ ...form, serviceType: e.target.value as ServiceType })
                }
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              >
                {SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-600">Aircraft Class</span>
              <select
                value={form.aircraftClass}
                onChange={(e) =>
                  setForm({
                    ...form,
                    aircraftClass: e.target.value as AircraftClass,
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              >
                {AIRCRAFT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Traffic Rights</span>
              <select
                value={form.trafficRights}
                onChange={(e) =>
                  setForm({
                    ...form,
                    trafficRights: e.target.value as TrafficRights,
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              >
                {TRAFFIC_RIGHTS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-600">Freq / Wk</span>
              <input
                type="number"
                min={1}
                value={form.weeklyFrequency}
                onChange={(e) =>
                  setForm({
                    ...form,
                    weeklyFrequency: Math.max(1, Number(e.target.value)),
                  })
                }
                className="mt-1 w-full px-2 py-1.5 font-mono border border-slate-300 rounded-md tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Cap (kg)</span>
              <input
                type="number"
                min={500}
                step={500}
                value={form.availableCapacityKg}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availableCapacityKg: Math.max(500, Number(e.target.value)),
                  })
                }
                className="mt-1 w-full px-2 py-1.5 font-mono border border-slate-300 rounded-md tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Rate ($/kg)</span>
              <input
                type="number"
                min={0.1}
                step={0.05}
                value={form.baseRatePerKg}
                onChange={(e) =>
                  setForm({
                    ...form,
                    baseRatePerKg: Math.max(0.1, Number(e.target.value)),
                  })
                }
                className="mt-1 w-full px-2 py-1.5 font-mono border border-slate-300 rounded-md tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">Transit (hrs)</span>
              <input
                type="number"
                min={0.3}
                step={0.1}
                value={form.transitTimeHrs}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transitTimeHrs: Math.max(0.3, Number(e.target.value)),
                  })
                }
                className="mt-1 w-full px-2 py-1.5 font-mono border border-slate-300 rounded-md tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-slate-600">
                Hub Transfer Buffer (mins)
              </span>
              <input
                type="number"
                min={45}
                step={5}
                value={form.transferBufferMins ?? 210}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transferBufferMins: Math.max(45, Number(e.target.value)),
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-600">
                Backhaul Discount (%)
              </span>
              <input
                type="number"
                min={0}
                max={75}
                value={form.backhaulDiscountPct ?? 0}
                onChange={(e) =>
                  setForm({
                    ...form,
                    backhaulDiscountPct: Number(e.target.value) || 0,
                  })
                }
                className="mt-1 w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.coldChainCapable}
                onChange={(e) =>
                  setForm({ ...form, coldChainCapable: e.target.checked })
                }
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Cold Chain Capable
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.dangerousGoodsAllowed}
                onChange={(e) =>
                  setForm({ ...form, dangerousGoodsAllowed: e.target.checked })
                }
                className="rounded border-slate-300 text-[#0258C6]"
              />
              Dangerous Goods (DG) Allowed
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] rounded-md"
            >
              {initial ? 'Update Lane' : 'Save Lane'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
