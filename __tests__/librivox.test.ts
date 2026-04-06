// Test the LibriVox RSS parser and duration parsing

// We can't easily test the fetch-based functions without mocking,
// but we can test the pure parsing logic by importing the module
// and testing the exported functions.

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

// Mock fetch for searchAudiobooks
const mockFetch = jest.fn();
global.fetch = mockFetch;

import { searchAudiobooks } from '../src/services/librivox';

describe('searchAudiobooks', () => {
  beforeEach(() => mockFetch.mockReset());

  it('returns books from API response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        books: [
          {
            id: '123',
            title: 'Test Book',
            description: 'A test',
            num_sections: '5',
            url_rss: 'https://librivox.org/rss/123',
            url_librivox: 'https://librivox.org/test',
            totaltime: '1:30:00',
            authors: [{ first_name: 'John', last_name: 'Doe' }],
          },
        ],
      }),
    });

    const results = await searchAudiobooks('test', 10);
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Test Book');
    expect(results[0].totaltime).toBe('1:30:00');
  });

  it('returns empty array on 404', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 404 }) // title search
      .mockResolvedValueOnce({ ok: false, status: 404 }); // fallback search

    const results = await searchAudiobooks('nonexistent', 10);
    expect(results).toEqual([]);
  });

  it('returns empty array when no books field', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({}),
    });

    const results = await searchAudiobooks('empty', 10);
    expect(results).toEqual([]);
  });
});
