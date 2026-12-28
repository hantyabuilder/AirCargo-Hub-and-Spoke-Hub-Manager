import { INITIAL_NETWORK_STATE } from '../data/seedData';
import { NetworkState } from '../types/cargo';

const STORAGE_KEY = 'aircargo_hub_spoke_state_v1';

export function loadNetworkState(): NetworkState {
  if (typeof window === 'undefined') {
    return INITIAL_NETWORK_STATE;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_NETWORK_STATE;
    const parsed = JSON.parse(raw) as Partial<NetworkState>;
    if (!Array.isArray(parsed.airports) || !Array.isArray(parsed.lanes)) {
      return INITIAL_NETWORK_STATE;
    }
    return {
      airports: parsed.airports,
      lanes: parsed.lanes,
      classifierRules:
        parsed.classifierRules ?? INITIAL_NETWORK_STATE.classifierRules,
      lastUpdatedIso: parsed.lastUpdatedIso ?? new Date().toISOString(),
    };
  } catch {
    return INITIAL_NETWORK_STATE;
  }
}

export function saveNetworkState(state: NetworkState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function triggerDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
