import React, { useRef } from 'react';
import { ActiveView } from '../types/cargo';
import {
  BarChart3,
  Database,
  Download,
  GitBranch,
  Plane,
  RotateCcw,
  Route,
  Upload,
  X,
} from 'lucide-react';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  airportCount: number;
  laneCount: number;
  gapCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onExportJson: () => void;
  onExportAirportsCsv: () => void;
  onExportLanesCsv: () => void;
  onImportJsonFile: (content: string) => void;
  onResetSeed: () => void;
}

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'overview',
    label: 'Network Overview',
    description: 'Analytics & Gap Summary',
    icon: BarChart3,
  },
  {
    id: 'registry',
    label: 'Airport Registry',
    description: 'Master Data & Classifier',
    icon: Database,
  },
  {
    id: 'topology',
    label: 'Topology Mapper',
    description: 'Hub Hierarchy & Lanes',
    icon: GitBranch,
  },
  {
    id: 'simulator',
    label: 'Route Simulator',
    description: 'Multi-Leg & Bottlenecks',
    icon: Route,
  },
];

export function Sidebar({
  activeView,
  onSelectView,
  airportCount,
  laneCount,
  gapCount,
  mobileOpen,
  onCloseMobile,
  onExportJson,
  onExportAirportsCsv,
  onExportLanesCsv,
  onImportJsonFile,
  onResetSeed,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJsonFile(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const countFor = (id: ActiveView) => {
    if (id === 'registry') return airportCount;
    if (id === 'topology') return laneCount;
    if (id === 'overview' && gapCount > 0) return gapCount;
    return null;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1526] text-slate-200 select-none">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-md bg-[#0258C6] flex items-center justify-center shrink-0">
            <Plane className="w-4 h-4 text-white -rotate-45" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white truncate">
              AirCargo Network
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Hub &amp; Spoke Ops Control
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main modules" className="flex-1 overflow-y-auto sidebar-scroll px-3 py-5 space-y-1">
        <div className="px-2.5 pb-2 text-[11px] font-medium text-slate-400 tracking-wide">
          Control Modules
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const count = countFor(item.id);
          const isGap = item.id === 'overview' && gapCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition-colors ${
                active
                  ? 'bg-[#0258C6] text-white'
                  : 'text-slate-300 hover:bg-[#14223A] hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-white' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold leading-tight truncate">
                  {item.label}
                </div>
                <div
                  className={`text-[11px] leading-tight mt-0.5 truncate ${
                    active ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {item.description}
                </div>
              </div>
              {count !== null && (
                <span
                  className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : isGap
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {isGap ? `${count}!` : count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Data Persistence & Backup */}
      <div className="px-3 py-4 border-t border-white/10 space-y-1.5 shrink-0">
        <div className="px-2 pb-1 text-[11px] font-medium text-slate-400">
          Workspace Data (Local Storage)
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onExportJson}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-slate-200 bg-[#14223A] hover:bg-[#1D3152] border border-white/10 rounded transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-slate-200 bg-[#14223A] hover:bg-[#1D3152] border border-white/10 rounded transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Restore
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onExportAirportsCsv}
            className="flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-transparent hover:bg-white/5 border border-white/10 rounded transition-colors whitespace-nowrap"
          >
            Airports CSV
          </button>
          <button
            type="button"
            onClick={onExportLanesCsv}
            className="flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white bg-transparent hover:bg-white/5 border border-white/10 rounded transition-colors whitespace-nowrap"
          >
            Lanes CSV
          </button>
        </div>
        <button
          type="button"
          onClick={onResetSeed}
          className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-slate-400 hover:text-amber-200 hover:bg-amber-500/10 rounded transition-colors"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          Reset Seed Database
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 h-screen sticky top-0 border-r border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close overlay"
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
