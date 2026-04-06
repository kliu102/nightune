import { cacheGet, cacheSet, CACHE_TTL } from './cache';
import type { ArchiveBook } from './archive';

const ARCHIVE_API = 'https://archive.org/advancedsearch.php';
const ARCHIVE_DL = 'https://archive.org/download';

function buildArchiveBook(d: any): ArchiveBook {
  return {
    identifier: d.identifier,
    title: d.title || 'Untitled',
    creator: typeof d.creator === 'string' ? d.creator : Array.isArray(d.creator) ? d.creator[0] : 'Unknown',
    description: d.description || '',
    runtime: d.runtime || '',
    subject: Array.isArray(d.subject) ? d.subject : typeof d.subject === 'string' ? [d.subject] : [],
    coverUrl: `${ARCHIVE_DL}/${d.identifier}/__ia_thumb.jpg`,
  };
}

async function archiveSearch(query: string, sort: string, limit: number, cacheKey: string): Promise<ArchiveBook[]> {
  const cached = await cacheGet<ArchiveBook[]>(cacheKey);
  if (cached) return cached;

  const url = `${ARCHIVE_API}?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=runtime&fl[]=subject&fl[]=description&fl[]=downloads&rows=${limit}&output=json&sort=${sort.replace(' ', '+')}`;

  const response = await fetch(url);
  if (!response.ok) return [];

  const data = await response.json();
  const docs = data?.response?.docs || [];
  const books = docs
    .filter((d: any) => d.identifier)
    .map(buildArchiveBook);

  await cacheSet(cacheKey, books, CACHE_TTL.searchResults);
  return books;
}

export async function archiveSearchPaginated(query: string, sort: string, limit: number, offset: number): Promise<ArchiveBook[]> {
  const url = `${ARCHIVE_API}?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=runtime&fl[]=subject&fl[]=description&fl[]=downloads&rows=${limit}&start=${offset}&output=json&sort=${sort.replace(' ', '+')}`;

  const response = await fetch(url);
  if (!response.ok) return [];

  const data = await response.json();
  const docs = data?.response?.docs || [];
  const seen = new Set<string>();
  return docs
    .filter((d: any) => {
      if (!d.identifier || seen.has(d.identifier)) return false;
      seen.add(d.identifier);
      return true;
    })
    .map(buildArchiveBook);
}

export async function getPopularBooks(limit: number = 15): Promise<ArchiveBook[]> {
  return archiveSearch(
    'collection:librivoxaudio AND mediatype:audio',
    'downloads desc',
    limit,
    'discover:popular',
  );
}

export async function getNewArrivals(limit: number = 15): Promise<ArchiveBook[]> {
  return archiveSearch(
    'collection:librivoxaudio AND mediatype:audio',
    'addeddate desc',
    limit,
    'discover:new',
  );
}

export async function searchByAuthor(author: string, limit: number = 15): Promise<ArchiveBook[]> {
  return archiveSearch(
    `collection:librivoxaudio AND creator:"${author}"`,
    'downloads desc',
    limit,
    `discover:author:${author}`,
  );
}

export async function searchByLanguage(languageQuery: string, limit: number = 15): Promise<ArchiveBook[]> {
  return archiveSearch(
    `collection:librivoxaudio AND ${languageQuery}`,
    'downloads desc',
    limit,
    `discover:lang:${languageQuery}`,
  );
}

export const LANGUAGES = [
  { label: 'English', query: 'language:eng' },
  { label: 'Chinese', query: '(language:chi OR language:zho)' },
  { label: 'Spanish', query: 'language:spa' },
  { label: 'German', query: '(language:ger OR language:deu)' },
  { label: 'French', query: '(language:fre OR language:fra)' },
  { label: 'Japanese', query: 'language:jpn' },
  { label: 'Dutch', query: '(language:dut OR language:nld)' },
  { label: 'Portuguese', query: 'language:por' },
  { label: 'Italian', query: 'language:ita' },
  { label: 'Russian', query: 'language:rus' },
  { label: 'Swedish', query: 'language:swe' },
  { label: 'Latin', query: 'language:lat' },
];

export const CURATED_COLLECTIONS = [
  {
    name: 'sleep',
    label: 'Best for Sleep',
    query: 'collection:librivoxaudio AND (subject:"bedtime stories" OR subject:"fairy tales" OR subject:"children")',
  },
  {
    name: 'classics',
    label: 'Timeless Classics',
    query: 'collection:librivoxaudio AND (subject:"literature" OR subject:"classics")',
  },
  {
    name: 'mystery',
    label: 'Mystery & Detective',
    query: 'collection:librivoxaudio AND (subject:"mystery" OR subject:"detective")',
  },
];

export async function getCuratedCollection(name: string, query: string, limit: number = 15): Promise<ArchiveBook[]> {
  return archiveSearch(query, 'downloads desc', limit, `discover:curated:${name}`);
}
