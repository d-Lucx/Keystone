import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ThinkingLevel } from '@google/genai';
import { getGeminiClient } from './server/geminiClient';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CachedRates {
  rate30: number;
  rate15: number;
  asOfDate: string;
  source: string;
  fetchedAt: number;
}

interface RegionalAppreciationSource {
  title: string;
  uri: string;
}

interface RegionalAppreciationResponse {
  query: string;
  resolvedRegion: string;
  annualAppreciationRate: number;
  timeframe: string;
  summary: string;
  rangeLow: number | null;
  rangeHigh: number | null;
  sources: RegionalAppreciationSource[];
}

interface CachedRegionalEntry {
  data: RegionalAppreciationResponse;
  fetchedAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const REGIONAL_CACHE_TTL_MS = 30 * 60 * 1000;
let cachedRates: CachedRates | null = null;
const regionalCache = new Map<string, CachedRegionalEntry>();

function sanitizeHttpUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through to substring extraction
  }

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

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
  app.use(express.json({ limit: '16kb' }));
  const port = Number(process.env.PORT) || 3000;

  app.post('/api/regional-appreciation', async (req, res) => {
    const rawRegion = typeof req.body?.region === 'string' ? req.body.region : '';
    const region = rawRegion.replace(/[\x00-\x1F\x7F]/g, '').trim();

    if (region.length < 2 || region.length > 100) {
      res.status(400).json({
        error: 'Please enter a city, metro area, state, or ZIP code (2–100 characters).',
      });
      return;
    }

    const cacheKey = region.toLowerCase();
    const cached = regionalCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < REGIONAL_CACHE_TTL_MS) {
      res.json(cached.data);
      return;
    }

    try {
      const ai = getGeminiClient();

      const prompt = [
        `Search for the historical average annual home price appreciation rate (compound annual growth rate or long-term average yearly % home price growth) for the residential real estate market in: "${region}".`,
        'Prioritize authoritative housing indices and market data (FHFA House Price Index, S&P CoreLogic Case-Shiller, NAR, Zillow Home Value Index, or Redfin) covering a multi-year historical window (ideally 10-year or 5–10+ year historical average, not just a single spike month).',
        'Return ONLY a single valid JSON object (no markdown fences, no commentary outside the JSON) with these exact fields:',
        '{',
        '  "resolvedRegion": "Normalized city/metro/state name, e.g. Austin, TX Metro",',
        '  "annualAppreciationRate": <number representing annual percentage e.g. 5.2>,',
        '  "timeframe": "Short label for the historical period used, e.g. 10-yr historical avg (2015–2025)",',
        '  "summary": "1 to 2 concise factual sentences describing the historical appreciation trend for this market.",',
        '  "rangeLow": <optional number for lower end of historical range or null>,',
        '  "rangeHigh": <optional number for upper end of historical range or null>',
        '}',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = response.text ?? '';
      const parsed = extractJsonObject(rawText);

      const rawRate = parsed?.annualAppreciationRate;
      const numericRate =
        typeof rawRate === 'number'
          ? rawRate
          : typeof rawRate === 'string'
          ? parseFloat(rawRate.replace(/[^0-9.-]/g, ''))
          : NaN;

      if (!parsed || !Number.isFinite(numericRate)) {
        res.status(502).json({
          error:
            'Unable to determine a reliable historical appreciation rate for that region. Try a major city, metro area, or state.',
        });
        return;
      }

      const clampedRate = Number(Math.max(-10, Math.min(25, numericRate)).toFixed(2));
      const rangeLow =
        typeof parsed.rangeLow === 'number' && Number.isFinite(parsed.rangeLow)
          ? Number(parsed.rangeLow.toFixed(2))
          : null;
      const rangeHigh =
        typeof parsed.rangeHigh === 'number' && Number.isFinite(parsed.rangeHigh)
          ? Number(parsed.rangeHigh.toFixed(2))
          : null;

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: RegionalAppreciationSource[] = [];

      for (const chunk of groundingChunks) {
        const safeUri = sanitizeHttpUrl(chunk.web?.uri);
        if (!safeUri || seenUris.has(safeUri)) continue;
        seenUris.add(safeUri);
        sources.push({
          title:
            typeof chunk.web?.title === 'string' && chunk.web.title.trim()
              ? chunk.web.title.trim()
              : new URL(safeUri).hostname,
          uri: safeUri,
        });
        if (sources.length >= 5) break;
      }

      const payload: RegionalAppreciationResponse = {
        query: region,
        resolvedRegion:
          typeof parsed.resolvedRegion === 'string' && parsed.resolvedRegion.trim()
            ? parsed.resolvedRegion.trim()
            : region,
        annualAppreciationRate: clampedRate,
        timeframe:
          typeof parsed.timeframe === 'string' && parsed.timeframe.trim()
            ? parsed.timeframe.trim()
            : 'Historical multi-year average',
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : `Estimated historical home price appreciation for ${region}.`,
        rangeLow,
        rangeHigh,
        sources,
      };

      regionalCache.set(cacheKey, { data: payload, fetchedAt: Date.now() });
      res.json(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MISSING_GEMINI_API_KEY' || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(503).json({
          error:
            'Gemini API key is missing or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'Search quota temporarily reached. Please wait a moment and try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to fetch regional appreciation data right now. Please try again.',
      });
    }
  });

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
