import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CachedRates {
  rate30: number;
  rate15: number;
  asOfDate: string;
  source: string;
  fetchedAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
let cachedRates: CachedRates | null = null;

function parseLatestFredObservation(csvText: string): { date: string; value: number } {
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

  throw new Error('No valid numeric observation found in FRED CSV response');
}

async function fetchFredSeries(seriesId: string): Promise<{ date: string; value: number }> {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Keystone-Mortgage-Calculator/1.0',
      Accept: 'text/csv,text/plain,*/*',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`FRED returned HTTP ${response.status} for ${seriesId}`);
  }

  const csvText = await response.text();
  return parseLatestFredObservation(csvText);
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/live-mortgage-rates', async (_req, res) => {
    try {
      if (cachedRates && Date.now() - cachedRates.fetchedAt < CACHE_TTL_MS) {
        res.json({
          rate30: cachedRates.rate30,
          rate15: cachedRates.rate15,
          asOfDate: cachedRates.asOfDate,
          source: cachedRates.source,
        });
        return;
      }

      const [obs30, obs15] = await Promise.all([
        fetchFredSeries('MORTGAGE30US'),
        fetchFredSeries('MORTGAGE15US'),
      ]);

      cachedRates = {
        rate30: obs30.value,
        rate15: obs15.value,
        asOfDate: obs30.date >= obs15.date ? obs30.date : obs15.date,
        source: 'Freddie Mac PMMS (via FRED)',
        fetchedAt: Date.now(),
      };

      res.json({
        rate30: cachedRates.rate30,
        rate15: cachedRates.rate15,
        asOfDate: cachedRates.asOfDate,
        source: cachedRates.source,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch live mortgage rates';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Keystone server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
