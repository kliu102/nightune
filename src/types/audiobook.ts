// Unified types for audiobook content from any source (LibriVox, Archive.org, etc.)

export interface AudiobookChapter {
  title: string;
  url: string;
  duration: number;
}

export interface AudiobookInfo {
  id: string;
  title: string;
  author: string;
  description: string;
  totalTime: string;
  coverUrl: string | null;
  chapters: AudiobookChapter[];
  source: 'librivox' | 'archive';
}
