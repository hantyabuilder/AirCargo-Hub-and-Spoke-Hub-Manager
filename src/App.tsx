import { useEffect, useMemo, useState } from 'react';
import {
  ActiveView,
  Airport,
  AirportTier,
  ClassifierRules,
  CorridorLane,
  NetworkState,
} from './types/cargo';
import { INITIAL_NETWORK_STATE } from './data/seedData';
import {
  airportsToCsv,
  classifyAirport,
  lanesToCsv,
  validateImportedJson,
} from './utils/classifier';
import { computeNetworkAnalytics, UnderservedSpoke } from './utils/analytics';
import {
  loadNetworkState,
  saveNetworkState,
  triggerDownload,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { NetworkOverview } from './components/NetworkOverview';
import { AirportRegistry } from './components/AirportRegistry';
import { TopologyMapper } from './components/TopologyMapper';
import { RouteSimulator } from './components/RouteSimulator';
import { CheckCircle2, Info, X } from 'lucide-react';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info';
}

export default function App() {
  const [state, setState] = useState<NetworkState>(() => loadNetworkState());
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cross-module UI triggers
  const [initialTierFilter, setInitialTierFilter] = useState<AirportTier | 'ALL'>('ALL');
  const [showAddAirportModal, setShowAddAirportModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showAddLaneModal, setShowAddLaneModal] = useState(false);
  const [prefillLaneOrigin, setPrefillLaneOrigin] = useState<string | null>(null);
  const [prefillLaneDest, setPrefillLaneDest] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Persist to localStorage
  useEffect(() => {
    saveNetworkState(state);
  }, [state]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (text: string, tone: 'success' | 'info' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  };

  const analytics = useMemo(
    () => computeNetworkAnalytics(state.airports, state.lanes),
    [state.airports, state.lanes]
  );

  // =========================================================================
  // Airport Mutations
  // =========================================================================
  const handleUpsertAirport = (airport: Airport, originalIata?: string) => {
    setState((prev) => {
      const targetKey = originalIata ?? airport.iata;
      const exists = prev.airports.some((a) => a.iata === targetKey);
      const nextAirports = exists
        ? prev.airports.map((a) => (a.iata === targetKey ? airport : a))
        : [airport, ...prev.airports];

      // Update lanes if IATA code was renamed
      const nextLanes =
        originalIata && originalIata !== airport.iata
          ? prev.lanes.map((l) => ({
              ...l,
              originIata: l.originIata === originalIata ? airport.iata : l.originIata,
              destinationIata:
                l.destinationIata === originalIata ? airport.iata : l.destinationIata,
            }))
          : prev.lanes;

      return {
        ...prev,
        airports: nextAirports,
        lanes: nextLanes,
        lastUpdatedIso: new Date().toISOString(),
      };
    });
    showToast(
      originalIata
        ? `Updated ${airport.iata} (${airport.city}).`
        : `Added ${airport.iata} to Airport Registry.`
    );
  };

  const handleDeleteAirport = (iata: string) => {
    setState((prev) => ({
      ...prev,
      airports: prev.airports
        .filter((a) => a.iata !== iata)
        .map((a) => (a.parentHubIata === iata ? { ...a, parentHubIata: null } : a)),
      lanes: prev.lanes.filter(
        (l) => l.originIata !== iata && l.destinationIata !== iata
      ),
      lastUpdatedIso: new Date().toISOString(),
    }));
    showToast(`Deleted ${iata} and unlinked associated lanes.`, 'info');
  };

  const handleBulkImportAirports = (incoming: Airport[]) => {
    setState((prev) => {
      const map = new Map<string, Airport>();
      prev.airports.forEach((a) => map.set(a.iata, a));
      let added = 0;
      let updated = 0;
      for (const ap of incoming) {
        if (map.has(ap.iata)) updated++;
        else added++;
        map.set(ap.iata, ap);
      }
      showToast(`Imported ${added} new airport(s), updated ${updated}.`);
      return {
        ...prev,
        airports: Array.from(map.values()),
        lastUpdatedIso: new Date().toISOString(),
      };
    });
  };

  const handleUpdateClassifierRules = (
    rules: ClassifierRules,
    reclassifyAll: boolean
  ) => {
    setState((prev) => {
      const nextAirports = reclassifyAll
        ? prev.airports.map((a) => {
            const res = classifyAirport(
              {
                runwayLengthM: a.runwayLengthM,
                scheduledService: a.scheduledService,
                customs247: a.customs247,
                coldChain: a.coldChain,
              },
              rules
            );
            return { ...a, tier: res.tier, maxAircraftClass: res.maxAircraftClass };
          })
        : prev.airports;

      return {
        ...prev,
        classifierRules: rules,
        airports: nextAirports,
        lastUpdatedIso: new Date().toISOString(),
      };
    });
    if (reclassifyAll) {
      showToast(`Re-classified all airports using updated tier rules.`);
    }
  };

  // =========================================================================
  // Topology & Corridor Lane Mutations
  // =========================================================================
  const handleUpdateParentHub = (
    childIata: string,
    parentHubIata: string | null
  ) => {
    setState((prev) => ({
      ...prev,
      airports: prev.airports.map((a) =>
        a.iata === childIata ? { ...a, parentHubIata } : a
      ),
      lastUpdatedIso: new Date().toISOString(),
    }));
    showToast(
      parentHubIata
        ? `Linked ${childIata} to parent hub ${parentHubIata}.`
        : `Cleared parent hub assignment for ${childIata}.`
    );
  };

  const handleUpsertLane = (lane: CorridorLane) => {
    setState((prev) => {
      const exists = prev.lanes.some((l) => l.id === lane.id);
      const nextLanes = exists
        ? prev.lanes.map((l) => (l.id === lane.id ? lane : l))
        : [lane, ...prev.lanes];
      return {
        ...prev,
        lanes: nextLanes,
        lastUpdatedIso: new Date().toISOString(),
      };
    });
    showToast(`Saved corridor lane ${lane.originIata} → ${lane.destinationIata}.`);
  };

  const handleDeleteLane = (laneId: string) => {
    setState((prev) => ({
      ...prev,
      lanes: prev.lanes.filter((l) => l.id !== laneId),
      lastUpdatedIso: new Date().toISOString(),
    }));
    showToast('Removed corridor lane.', 'info');
  };

  // =========================================================================
  // Import / Export / Reset
  // =========================================================================
  const handleExportJson = () => {
    triggerDownload(
      JSON.stringify(state, null, 2),
      'aircargo-network-backup.json',
      'application/json'
    );
    showToast('Exported network JSON backup.');
  };

  const handleExportAirportsCsv = () => {
    triggerDownload(
      airportsToCsv(state.airports),
      'aircargo-airports.csv',
      'text/csv'
    );
    showToast('Exported airports CSV.');
  };

  const handleExportLanesCsv = () => {
    triggerDownload(
      lanesToCsv(state.lanes),
      'aircargo-corridor-lanes.csv',
      'text/csv'
    );
    showToast('Exported corridor lanes CSV.');
  };

  const handleImportJsonFile = (content: string) => {
    const validated = validateImportedJson(content);
    if (!validated) {
      showToast('Invalid JSON backup file. Import cancelled.', 'info');
      return;
    }
    setState(validated);
    showToast(
      `Restored ${validated.airports.length} airports and ${validated.lanes.length} lanes.`
    );
  };

  const handleResetSeed = () => {
    setState(INITIAL_NETWORK_STATE);
    showToast('Reset network to default 42-airport seed database.', 'info');
  };

  // =========================================================================
  // Cross-module navigation shortcuts
  // =========================================================================
  const handleFilterRegistryByTier = (tier: AirportTier) => {
    setInitialTierFilter(tier);
    setActiveView('registry');
  };

  const handleAssignGapSpoke = (spoke: UnderservedSpoke) => {
    if (!spoke.airport.parentHubIata) {
      handleUpdateParentHub(spoke.airport.iata, spoke.recommendedHubIata);
    }
    setPrefillLaneOrigin(spoke.airport.iata);
    setPrefillLaneDest(spoke.recommendedHubIata);
    setActiveView('topology');
    setShowAddLaneModal(true);
  };

  const handleSuggestCreateLane = (originIata: string, destIata: string) => {
    setPrefillLaneOrigin(originIata);
    setPrefillLaneDest(destIata);
    setActiveView('topology');
    setShowAddLaneModal(true);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        airportCount={state.airports.length}
        laneCount={state.lanes.length}
        gapCount={analytics.underservedSpokes.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onExportJson={handleExportJson}
        onExportAirportsCsv={handleExportAirportsCsv}
        onExportLanesCsv={handleExportLanesCsv}
        onImportJsonFile={handleImportJsonFile}
        onResetSeed={handleResetSeed}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeView={activeView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddAirport={() => setShowAddAirportModal(true)}
          onOpenCsvImporter={() => setShowCsvModal(true)}
          onOpenAddLane={() => {
            setPrefillLaneOrigin(null);
            setPrefillLaneDest(null);
            setShowAddLaneModal(true);
          }}
          onJumpToSimulator={() => setActiveView('simulator')}
        />

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'overview' && (
            <NetworkOverview
              analytics={analytics}
              airports={state.airports}
              onFilterRegistryByTier={handleFilterRegistryByTier}
              onAssignGapSpoke={handleAssignGapSpoke}
              onOpenRouteSimulator={() => setActiveView('simulator')}
            />
          )}

          {activeView === 'registry' && (
            <AirportRegistry
              airports={state.airports}
              classifierRules={state.classifierRules}
              initialTierFilter={initialTierFilter}
              onClearInitialTierFilter={() => setInitialTierFilter('ALL')}
              showAddModal={showAddAirportModal}
              onSetShowAddModal={setShowAddAirportModal}
              showCsvModal={showCsvModal}
              onSetShowCsvModal={setShowCsvModal}
              onUpsertAirport={handleUpsertAirport}
              onDeleteAirport={handleDeleteAirport}
              onBulkImportAirports={handleBulkImportAirports}
              onUpdateClassifierRules={handleUpdateClassifierRules}
            />
          )}

          {activeView === 'topology' && (
            <TopologyMapper
              airports={state.airports}
              lanes={state.lanes}
              showAddLaneModal={showAddLaneModal}
              prefillLaneOrigin={prefillLaneOrigin}
              prefillLaneDest={prefillLaneDest}
              onSetShowAddLaneModal={setShowAddLaneModal}
              onClearPrefill={() => {
                setPrefillLaneOrigin(null);
                setPrefillLaneDest(null);
              }}
              onUpdateParentHub={handleUpdateParentHub}
              onUpsertLane={handleUpsertLane}
              onDeleteLane={handleDeleteLane}
            />
          )}

          {activeView === 'simulator' && (
            <RouteSimulator
              airports={state.airports}
              lanes={state.lanes}
              onSuggestCreateLane={handleSuggestCreateLane}
            />
          )}
        </main>
      </div>

      {/* Transient Notification Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-lg border text-xs font-medium bg-[#0B1526] text-white border-slate-700"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
