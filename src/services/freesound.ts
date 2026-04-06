import { cacheGet, cacheSet, CACHE_TTL } from './cache';

const API_BASE = 'https://freesound.org/apiv2';

// User must set this via settings
let apiKey: string | null = null;

export function setFreesoundApiKey(key: string): void {
  apiKey = key;
}

export function getFreesoundApiKey(): string | null {
  return apiKey;
}

export interface FreesoundResult {
  id: number;
  name: string;
  tags: string[];
  duration: number;
  previews: {
    'preview-hq-mp3': string;
    'preview-lq-mp3': string;
    'preview-hq-ogg': string;
    'preview-lq-ogg': string;
  };
}

interface SearchResponse {
  count: number;
  results: FreesoundResult[];
  next: string | null;
}

export async function searchSounds(
  query: string,
  options?: { minDuration?: number; maxDuration?: number; pageSize?: number },
): Promise<FreesoundResult[]> {
  if (!apiKey) throw new Error('Freesound API key not set');

  const cacheKey = `freesound:search:${query}`;
  const cached = await cacheGet<FreesoundResult[]>(cacheKey);
  if (cached) return cached;

  const minDur = options?.minDuration ?? 60;
  const maxDur = options?.maxDuration ?? 7200;
  const pageSize = options?.pageSize ?? 30;

  const params = new URLSearchParams({
    query,
    filter: `duration:[${minDur} TO ${maxDur}]`,
    fields: 'id,name,tags,duration,previews',
    page_size: String(pageSize),
    token: apiKey,
  });

  const response = await fetch(`${API_BASE}/search/text/?${params}`);
  if (!response.ok) {
    throw new Error(`Freesound API error: ${response.status}`);
  }

  const data: SearchResponse = await response.json();
  await cacheSet(cacheKey, data.results, CACHE_TTL.searchResults);
  return data.results;
}

export async function getSoundById(id: number): Promise<FreesoundResult | null> {
  if (!apiKey) throw new Error('Freesound API key not set');

  const cacheKey = `freesound:sound:${id}`;
  const cached = await cacheGet<FreesoundResult>(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    fields: 'id,name,tags,duration,previews',
    token: apiKey,
  });

  const response = await fetch(`${API_BASE}/sounds/${id}/?${params}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Freesound API error: ${response.status}`);
  }

  const data: FreesoundResult = await response.json();
  await cacheSet(cacheKey, data, CACHE_TTL.searchResults);
  return data;
}

export function getPreviewUrl(sound: FreesoundResult): string {
  return sound.previews['preview-hq-mp3'];
}
