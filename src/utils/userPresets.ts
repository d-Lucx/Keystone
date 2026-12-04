import { CalculatorInputs, DEFAULT_INPUTS } from './mortgageMath';

export interface UserPreset {
  id: string;
  name: string;
  createdAt: string;
  inputs: CalculatorInputs;
}

const STORAGE_KEY = 'keystone_user_presets_v1';

export function sanitizeInputs(raw: unknown): CalculatorInputs | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CalculatorInputs>;
  const merged: CalculatorInputs = { ...DEFAULT_INPUTS };

  (Object.keys(DEFAULT_INPUTS) as (keyof CalculatorInputs)[]).forEach((key) => {
    const val = candidate[key];
    if (key === 'loanTermYears') {
      if (val === 15 || val === 20 || val === 30) {
        merged.loanTermYears = val;
      }
    } else if (key === 'includeTaxDeduction') {
      if (typeof val === 'boolean') {
        merged.includeTaxDeduction = val;
      }
    } else if (key === 'filingStatus') {
      if (val === 'single' || val === 'married') {
        merged.filingStatus = val;
      }
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      merged[key] = val;
    }
  });

  return merged;
}

export function loadUserPresets(): UserPreset[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: UserPreset[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const sanitized = sanitizeInputs((item as UserPreset).inputs);
      if (!sanitized) continue;
      valid.push({
        id:
          typeof (item as UserPreset).id === 'string' && (item as UserPreset).id
            ? (item as UserPreset).id
            : `preset-${valid.length + 1}`,
        name:
          typeof (item as UserPreset).name === 'string' && (item as UserPreset).name.trim()
            ? (item as UserPreset).name.trim()
            : `Saved Scenario ${valid.length + 1}`,
        createdAt:
          typeof (item as UserPreset).createdAt === 'string'
            ? (item as UserPreset).createdAt
            : new Date().toISOString(),
        inputs: sanitized,
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveUserPresets(presets: UserPreset[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore quota or private mode storage restrictions
  }
}

export function createUserPreset(name: string, inputs: CalculatorInputs): UserPreset {
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id: uniqueId,
    name: name.trim(),
    createdAt: new Date().toISOString(),
    inputs: { ...inputs },
  };
}
