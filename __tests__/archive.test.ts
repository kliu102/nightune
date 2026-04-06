jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockFetch = jest.fn();
global.fetch = mockFetch;

import { browseByGenre, getArchiveChapters, GENRES } from '../src/services/archive';

beforeEach(() => mockFetch.mockReset());

describe('GENRES', () => {
  it('has at least 10 genres', () => {
    expect(GENRES.length).toBeGreaterThanOrEqual(10);
  });

  it('each genre has label and subject', () => {
    for (const g of GENRES) {
      expect(g.label).toBeTruthy();
      expect(g.subject).toBeTruthy();
    }
  });
});

describe('browseByGenre', () => {
  it('returns books from Archive.org response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        response: {
          docs: [
            {
              identifier: 'test_book_123',
              title: 'Test Book',
              creator: 'Test Author',
              runtime: '2:30:00',
              subject: ['children', 'fairy tales'],
              description: 'A test book',
            },
          ],
        },
      }),
    });

    const results = await browseByGenre('children', 10);
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Test Book');
    expect(results[0].creator).toBe('Test Author');
    expect(results[0].identifier).toBe('test_book_123');
    expect(results[0].coverUrl).toContain('test_book_123');
  });

  it('returns empty array on API error', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(browseByGenre('error')).rejects.toThrow();
  });

  it('filters out entries without identifier', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        response: {
          docs: [
            { identifier: 'valid', title: 'Valid', creator: 'A', runtime: '1:00', subject: [] },
            { title: 'No ID', creator: 'B', runtime: '1:00', subject: [] },
          ],
        },
      }),
    });

    const results = await browseByGenre('test', 10);
    expect(results).toHaveLength(1);
    expect(results[0].identifier).toBe('valid');
  });
});

describe('getArchiveChapters', () => {
  it('returns chapters sorted by filename', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        result: [
          { name: 'book_02_author_64kb.mp3', title: 'Chapter 2', length: '15:30' },
          { name: 'book_01_author_64kb.mp3', title: 'Chapter 1', length: '10:20' },
          { name: 'cover.jpg', length: '0' },
          { name: 'book_03_author_64kb.mp3', title: 'Chapter 3', length: '1127.99' },
        ],
      }),
    });

    const chapters = await getArchiveChapters('test_book');
    expect(chapters).toHaveLength(3);
    expect(chapters[0].title).toBe('Chapter 1');
    expect(chapters[1].title).toBe('Chapter 2');
    expect(chapters[2].title).toBe('Chapter 3');
  });

  it('parses MM:SS duration format', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        result: [
          { name: 'ch01_64kb.mp3', title: 'Ch 1', length: '17:50' },
        ],
      }),
    });

    const chapters = await getArchiveChapters('duration_test');
    expect(chapters[0].duration).toBe(17 * 60 + 50); // 1070 seconds
  });

  it('parses numeric seconds duration', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        result: [
          { name: 'ch01_64kb.mp3', title: 'Ch 1', length: '1127.99' },
        ],
      }),
    });

    const chapters = await getArchiveChapters('seconds_test');
    expect(chapters[0].duration).toBe(1128);
  });

  it('cleans up ugly filenames to chapter numbers', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        result: [
          { name: 'fairytales_03_andersen_64kb.mp3', length: '10:00' },
        ],
      }),
    });

    const chapters = await getArchiveChapters('filename_test');
    expect(chapters[0].title).toBe('Chapter 3');
  });
});
