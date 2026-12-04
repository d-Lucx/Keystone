export interface LiveMortgageRates {
  rate30: number;
  rate15: number;
  asOfDate: string;
  source: string;
}

function parseLatestFredCsvObservation(csvText: string): { date: string; value: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let i = lines.length - 1; i >= 1; i--) {
    const [datePart, valPart] = lines[i].split(',');
    if (!datePart || !valPart || valPart === '.') continue;
    const numeric = parseFloat(valPart);
    if (Number.isFinite(numeric)) {
      return { date: datePart, value: Number(numeric.toFixed(2)) };
    }
  }

  throw new Error('No valid observation in FRED CSV');
}

export async function fetchLiveMortgageRates(): Promise<LiveMortgageRates> {
  // Primary: same-origin server endpoint fetching live Freddie Mac PMMS series from FRED
  try {
    const apiRes = await fetch('/api/live-mortgage-rates', {
      headers: { Accept: 'application/json' },
    });
    if (apiRes.ok) {
      const data = (await apiRes.json()) as Partial<LiveMortgageRates>;
      if (
        typeof data.rate30 === 'number' &&
        typeof data.rate15 === 'number' &&
        typeof data.asOfDate === 'string'
      ) {
        return {
          rate30: data.rate30,
          rate15: data.rate15,
          asOfDate: data.asOfDate,
          source: data.source || 'Freddie Mac PMMS (via FRED)',
        };
      }
    }
  } catch {
    // Fall through to direct browser fetch attempt if server endpoint is unavailable
  }

  // Fallback: direct browser fetch to FRED CSV endpoints
  const [res30, res15] = await Promise.all([
    fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=MORTGAGE30US'),
    fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=MORTGAGE15US'),
  ]);

  if (!res30.ok || !res15.ok) {
    throw new Error('Unable to fetch current national mortgage rates.');
  }

  const [csv30, csv15] = await Promise.all([res30.text(), res15.text()]);
  const obs30 = parseLatestFredCsvObservation(csv30);
  const obs15 = parseLatestFredCsvObservation(csv15);

  return {
    rate30: obs30.value,
    rate15: obs15.value,
    asOfDate: obs30.date >= obs15.date ? obs30.date : obs15.date,
    source: 'Freddie Mac PMMS (via FRED)',
  };
}
