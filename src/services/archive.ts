import { cacheGet, cacheSet, CACHE_TTL } from './cache';

const ARCHIVE_API = 'https://archive.org/advancedsearch.php';
const ARCHIVE_META = 'https://archive.org/metadata';
const ARCHIVE_DL = 'https://archive.org/download';

export interface ArchiveBook {
  identifier: string;
  title: string;
  creator: string;
  description: string;
  runtime: string;
  subject: string[];
  coverUrl: string | null;
}

export interface ArchiveChapter {
  title: string;
  url: string;
  duration: number;
}

export const GENRES = [
  { label: 'Bedtime', subject: 'bedtime stories' },
  { label: 'Children', subject: 'children' },
  { label: 'Fairy Tales', subject: 'fairy tales' },
  { label: 'Poetry', subject: 'poetry' },
  { label: 'Adventure', subject: 'adventure' },
  { label: 'Mystery', subject: 'mystery' },
  { label: 'Horror', subject: 'horror' },
  { label: 'Fantasy', subject: 'fantasy' },
  { label: 'Romance', subject: 'romance' },
  { label: 'Humor', subject: 'humor' },
  { label: 'Nature', subject: 'nature' },
  { label: 'History', subject: 'history' },
  { label: 'Philosophy', subject: 'philosophy' },
  { label: 'Drama', subject: 'drama' },
  { label: 'Detective', subject: 'detective' },
  { label: 'Mythology', subject: 'mythology' },
];

export async function browseByGenre(
  subject: string,
  limit: number = 15,
): Promise<ArchiveBook[]> {
  const cacheKey = `archive:genre:${subject}`;
  const cached = await cacheGet<ArchiveBook[]>(cacheKey);
  if (cached) return cached;

  const query = `collection:librivoxaudio AND subject:"${subject}"`;
  const url = `${ARCHIVE_API}?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=runtime&fl[]=subject&fl[]=description&rows=${limit}&output=json&sort=downloads+desc`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Archive.org error: ${response.status}`);

  const data = await response.json();
  const docs = data?.response?.docs || [];

  const books: ArchiveBook[] = docs
    .filter((d: any) => d.identifier && d.runtime && d.runtime !== '0')
    .map((d: any) => ({
      identifier: d.identifier,
      title: d.title || 'Untitled',
      creator: typeof d.creator === 'string' ? d.creator : Array.isArray(d.creator) ? d.creator[0] : 'Unknown',
      description: d.description || '',
      runtime: d.runtime || '',
      subject: Array.isArray(d.subject) ? d.subject : typeof d.subject === 'string' ? [d.subject] : [],
      coverUrl: `${ARCHIVE_DL}/${d.identifier}/__ia_thumb.jpg`,
    }));

  await cacheSet(cacheKey, books, CACHE_TTL.searchResults);
  return books;
}

function parseLength(value: any): number {
  if (typeof value === 'number') return Math.round(value);
  if (typeof value !== 'string') return 0;
  const str = value.trim();
  // Format: "HH:MM:SS" or "MM:SS" or seconds
  const parts = str.split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + Math.round(parts[2]);
  if (parts.length === 2) return parts[0] * 60 + Math.round(parts[1]);
  return Math.round(parseFloat(str)) || 0;
}

export async function getArchiveChapters(
  identifier: string,
): Promise<ArchiveChapter[]> {
  const cacheKey = `archive:chapters:v2:${identifier}`;
  const cached = await cacheGet<ArchiveChapter[]>(cacheKey);
  if (cached) return cached;

  const response = await fetch(`${ARCHIVE_META}/${identifier}/files`);
  if (!response.ok) throw new Error(`Archive.org error: ${response.status}`);

  const data = await response.json();
  const files = data?.result || [];

  const chapters: ArchiveChapter[] = files
    .filter((f: any) => f.name?.endsWith('64kb.mp3'))
    .sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''))
    .map((f: any, i: number) => {
      let name = f.title || '';
      if (!name || name === f.name) {
        // Clean up filename: "fairytales_03_andersen_64kb" → "Chapter 3"
        name = f.name?.replace(/_64kb\.mp3$/, '').replace(/\.mp3$/, '') || '';
        // Try to extract chapter number
        const numMatch = name.match(/[_-](\d+)[_-]/);
        if (numMatch) {
          name = `Chapter ${parseInt(numMatch[1])}`;
        } else {
          name = name.replace(/_/g, ' ').trim();
        }
      }
      if (!name) name = `Chapter ${i + 1}`;
      return {
        title: name,
        url: `${ARCHIVE_DL}/${identifier}/${f.name}`,
        duration: parseLength(f.length),
      };
    });

  if (chapters.length > 0) {
    await cacheSet(cacheKey, chapters, CACHE_TTL.searchResults);
  }
  return chapters;
}

export function getArchiveCoverUrl(identifier: string): string {
  return `${ARCHIVE_DL}/${identifier}/__ia_thumb.jpg`;
}
