import {
  AirportTier,
  ComputedRoute,
  ServiceType,
  TIER_SHORT,
} from '../types/cargo';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Tag,
} from 'lucide-react';

export function IataBadge({
  iata,
  icao,
  tier,
  compact = false,
}: {
  iata: string;
  icao?: string;
  tier?: AirportTier;
  compact?: boolean;
}) {
  const accent =
    tier === 'Tier 1: Global Mega-Hub'
      ? 'bg-[#0B1526] text-white border-[#0B1526]'
      : tier === 'Tier 2: Regional Gateway Hub'
      ? 'bg-[#0258C6]/10 text-[#0247A3] border-[#0258C6]/25'
      : tier === 'Tier 3: Commercial Spoke'
      ? 'bg-slate-100 text-slate-800 border-slate-300'
      : tier === 'Tier 4: Charter/Excluded'
      ? 'bg-amber-50 text-amber-900 border-amber-300'
      : 'bg-slate-100 text-slate-900 border-slate-300';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        className={`inline-flex items-center justify-center font-mono font-semibold tracking-wide border rounded ${
          compact ? 'px-1.5 py-0.5 text-[11px] leading-none' : 'px-2 py-0.5 text-xs leading-tight'
        } ${accent}`}
      >
        {iata}
      </span>
      {icao && (
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          {icao}
        </span>
      )}
    </span>
  );
}

export function TierPill({ tier, short = false }: { tier: AirportTier; short?: boolean }) {
  const styleMap: Record<AirportTier, string> = {
    'Tier 1: Global Mega-Hub':
      'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Tier 2: Regional Gateway Hub':
      'bg-blue-50 text-blue-800 border-blue-200',
    'Tier 3: Commercial Spoke':
      'bg-slate-100 text-slate-700 border-slate-200',
    'Tier 4: Charter/Excluded':
      'bg-amber-50 text-amber-800 border-amber-200',
  };

  const label = short ? TIER_SHORT[tier] : tier;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-full whitespace-nowrap shrink-0 ${styleMap[tier]}`}
    >
      {label}
    </span>
  );
}

export function ServiceTypePill({
  serviceType,
  backhaulDiscountPct,
}: {
  serviceType: ServiceType;
  backhaulDiscountPct?: number;
}) {
  if (serviceType === 'Charter/Empty Leg' || (backhaulDiscountPct && backhaulDiscountPct > 0)) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-cyan-50 text-cyan-800 border border-cyan-200 rounded-full whitespace-nowrap shrink-0">
        <Tag className="w-3 h-3" aria-hidden="true" />
        {backhaulDiscountPct ? `Empty Leg -${backhaulDiscountPct}%` : 'Charter/Empty Leg'}
      </span>
    );
  }
  if (serviceType === 'Scheduled Freighter') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-full whitespace-nowrap shrink-0">
        Scheduled Freighter
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-full whitespace-nowrap shrink-0">
      Belly Cargo
    </span>
  );
}

export function RouteStatusPill({ status }: { status: ComputedRoute['status'] }) {
  if (status === 'Valid') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Cleared
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-full whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-red-50 text-red-800 border border-red-200 rounded-full whitespace-nowrap shrink-0">
      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
      Blocked
    </span>
  );
}

export function BoolPill({
  value,
  trueLabel = 'Yes',
  falseLabel = 'No',
}: {
  value: boolean;
  trueLabel?: string;
  falseLabel?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full border whitespace-nowrap shrink-0 ${
        value
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
          : 'bg-slate-50 text-slate-500 border-slate-200'
      }`}
    >
      {value ? trueLabel : falseLabel}
    </span>
  );
}
