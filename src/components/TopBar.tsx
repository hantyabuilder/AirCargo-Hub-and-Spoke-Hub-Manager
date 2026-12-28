import { ActiveView } from '../types/cargo';
import { Menu, Plus, Upload } from 'lucide-react';

interface TopBarProps {
  activeView: ActiveView;
  onOpenMobileMenu: () => void;
  onOpenAddAirport: () => void;
  onOpenCsvImporter: () => void;
  onOpenAddLane: () => void;
  onJumpToSimulator: () => void;
}

const VIEW_META: Record<ActiveView, { section: string; title: string }> = {
  overview: { section: 'Network Analytics', title: 'Overview & Gap Summary' },
  registry: { section: 'Master Data', title: 'Airport Registry & Tier Classifier' },
  topology: { section: 'Network Design', title: 'Hub-and-Spoke Topology Mapper' },
  simulator: { section: 'Operations Planning', title: 'Multi-Leg Route Simulator' },
};

export function TopBar({
  activeView,
  onOpenMobileMenu,
  onOpenAddAirport,
  onOpenCsvImporter,
  onOpenAddLane,
  onJumpToSimulator,
}: TopBarProps) {
  const meta = VIEW_META[activeView];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-1.5 -ml-1.5 rounded text-slate-600 hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500 whitespace-nowrap shrink-0">
            {meta.section}
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-bold text-slate-900 text-sm sm:text-[15px] truncate">
            {meta.title}
          </h1>
        </div>
      </div>

      {/* Right: contextual primary actions */}
      <div className="flex items-center gap-2 shrink-0">
        {activeView === 'registry' && (
          <>
            <button
              type="button"
              onClick={onOpenCsvImporter}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={onOpenAddAirport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Airport
            </button>
          </>
        )}

        {activeView === 'topology' && (
          <button
            type="button"
            onClick={onOpenAddLane}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Corridor Lane
          </button>
        )}

        {activeView === 'overview' && (
          <button
            type="button"
            onClick={onJumpToSimulator}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Simulate Route
          </button>
        )}
      </div>
    </header>
  );
}
