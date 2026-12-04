export interface RegionalAppreciationSource {
  title: string;
  uri: string;
}

export interface RegionalAppreciationData {
  query: string;
  resolvedRegion: string;
  annualAppreciationRate: number;
  timeframe: string;
  summary: string;
  rangeLow: number | null;
  rangeHigh: number | null;
  sources: RegionalAppreciationSource[];
}

export async function fetchRegionalAppreciation(
  region: string
): Promise<RegionalAppreciationData> {
  const trimmed = region.trim();
  if (trimmed.length < 2) {
    throw new Error('Please enter a city, metro area, state, or ZIP code.');
  }

  const response = await fetch('/api/regional-appreciation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ region: trimmed }),
  });

  const payload = (await response.json().catch(() => null)) as
    | (RegionalAppreciationData & { error?: string })
    | null;

  if (!response.ok || !payload || typeof payload.annualAppreciationRate !== 'number') {
    throw new Error(
      payload?.error || 'Unable to fetch historical appreciation rate for that region.'
    );
  }

  return payload;
}
