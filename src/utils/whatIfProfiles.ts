import { CalculatorInputs, DEFAULT_INPUTS } from './mortgageMath';
import { sanitizeInputs } from './userPresets';

export const MAX_WHATIF_PROFILES = 3;

export interface WhatIfProfile {
  id: string;
  name: string;
  createdAt: string;
  inputs: CalculatorInputs;
  selectedYear: number;
}

const STORAGE_KEY = 'keystone_whatif_profiles_v1';

function clampSelectedYear(year: unknown, loanTermYears: number): number {
  const num = typeof year === 'number' && Number.isFinite(year) ? Math.round(year) : 10;
  return Math.max(1, Math.min(loanTermYears, num));
}

export function loadWhatIfProfiles(): WhatIfProfile[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: WhatIfProfile[] = [];
    for (const item of parsed) {
      if (valid.length >= MAX_WHATIF_PROFILES) break;
      if (!item || typeof item !== 'object') continue;
      const candidate = item as Partial<WhatIfProfile>;
      const sanitized = sanitizeInputs(candidate.inputs);
      if (!sanitized) continue;

      valid.push({
        id:
          typeof candidate.id === 'string' && candidate.id
            ? candidate.id
            : `whatif-${valid.length + 1}`,
        name:
          typeof candidate.name === 'string' && candidate.name.trim()
            ? candidate.name.trim()
            : `What-If #${valid.length + 1}`,
        createdAt:
          typeof candidate.createdAt === 'string'
            ? candidate.createdAt
            : new Date().toISOString(),
        inputs: sanitized,
        selectedYear: clampSelectedYear(candidate.selectedYear, sanitized.loanTermYears),
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveWhatIfProfiles(profiles: WhatIfProfile[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(profiles.slice(0, MAX_WHATIF_PROFILES))
    );
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function createWhatIfProfile(
  name: string,
  inputs: CalculatorInputs,
  selectedYear: number
): WhatIfProfile {
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `whatif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const cleanInputs = sanitizeInputs(inputs) ?? { ...DEFAULT_INPUTS };

  return {
    id: uniqueId,
    name: name.trim(),
    createdAt: new Date().toISOString(),
    inputs: { ...cleanInputs },
    selectedYear: clampSelectedYear(selectedYear, cleanInputs.loanTermYears),
  };
}
