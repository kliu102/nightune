import { cacheGet, cacheSet, CACHE_TTL } from './cache';

const API_BASE = 'https://librivox.org/api/feed';

export interface LibrivoxBook {
  id: string;
  title: string;
  description: string;
  num_sections: string;
  url_rss: string;
  url_librivox: string;
  totaltime: string;
  authors: Array<{ first_name: string; last_name: string }>;
}

export interface LibrivoxChapter {
  title: string;
  url: string;
  duration: number;
}

export interface LibrivoxRssResult {
  chapters: LibrivoxChapter[];
  coverUrl: string | null;
}

interface AudiobooksResponse {
  books: LibrivoxBook[];
}

export async function searchAudiobooks(
  query: string,
  limit: number = 10,
): Promise<LibrivoxBook[]> {
  const cacheKey = `librivox:search:v2:${query}`;
  const cached = await cacheGet<LibrivoxBook[]>(cacheKey);
  if (cached) return cached;

  // Try title prefix match first (more relevant results)
  const titleParams = new URLSearchParams({
    format: 'json',
    title: `^${query}`,
    limit: String(limit),
  });

  let response = await fetch(`${API_BASE}/audiobooks/?${titleParams}`);

  // If no title match, try author search as fallback
  if (response.status === 404) {
    const authorParams = new URLSearchParams({
      format: 'json',
      author: `^${query}`,
      limit: String(limit),
    });
    response = await fetch(`${API_BASE}/audiobooks/?${authorParams}`);
  }

  if (response.status === 404) {
    return [];
  }
  if (!response.ok) {
    throw new Error(`LibriVox API error: ${response.status}`);
  }

  const data: AudiobooksResponse = await response.json();
  const books = data.books || [];
  await cacheSet(cacheKey, books, CACHE_TTL.searchResults);
  return books;
}

export async function getChapters(rssUrl: string): Promise<LibrivoxRssResult> {
  const cacheKey = `librivox:chapters:v4:${rssUrl}`;
  const cached = await cacheGet<LibrivoxRssResult>(cacheKey);
  if (cached) return cached;

  const response = await fetch(rssUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch RSS: ${response.status}`);
  }

  const xml = await response.text();
  const chapters = parseRssForChapters(xml);
  const coverUrl = extractCoverUrl(xml);
  const result = { chapters, coverUrl };
  await cacheSet(cacheKey, result, CACHE_TTL.searchResults);
  return result;
}

function parseRssForChapters(xml: string): LibrivoxChapter[] {
  const chapters: LibrivoxChapter[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const itemXml = match[1];
    const title = extractTag(itemXml, 'title') || 'Untitled';
    const url = extractEnclosureUrl(itemXml);
    const durationStr = extractTag(itemXml, 'itunes:duration') || '0';

    if (url) {
      chapters.push({
        title,
        url,
        duration: parseDuration(durationStr),
      });
    }
  }

  return chapters;
}

function extractTag(xml: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>|<${tag}[^>]*>([^<]*)</${tag}>`);
  const match = regex.exec(xml);
  if (!match) return null;
  return (match[1] || match[2] || '').trim();
}

function extractEnclosureUrl(xml: string): string | null {
  const match = /url="([^"]+)"/.exec(xml);
  return match ? match[1] : null;
}

function extractCoverUrl(xml: string): string | null {
  // Look for itunes:image in channel (not inside items)
  const channelMatch = xml.match(/<channel>([\s\S]*?)<item>/);
  if (!channelMatch) return null;
  const channelXml = channelMatch[1];
  const imgMatch = channelXml.match(/<itunes:image\s+href="([^"]+)"/);
  return imgMatch ? imgMatch[1] : null;
}

function parseDuration(str: string): number {
  const trimmed = str.trim();
  const parts = trimmed.split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(trimmed) || 0;
}
