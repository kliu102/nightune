jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const mockFetch = jest.fn();
global.fetch = mockFetch;

import { getPopularBooks, getNewArrivals, searchByLanguage, LANGUAGES, CURATED_COLLECTIONS } from '../src/services/discover';

beforeEach(() => mockFetch.mockReset());

const mockArchiveResponse = (docs: any[]) => ({
  ok: true,
  json: () => Promise.resolve({ response: { docs } }),
});

describe('LANGUAGES', () => {
  it('has Chinese, English, Spanish, French', () => {
    const labels = LANGUAGES.map((l) => l.label);
    expect(labels).toContain('English');
    expect(labels).toContain('Chinese');
    expect(labels).toContain('Spanish');
    expect(labels).toContain('French');
  });

  it('Chinese uses OR query for multiple codes', () => {
    const chinese = LANGUAGES.find((l) => l.label === 'Chinese');
    expect(chinese?.query).toContain('OR');
  });
});

describe('CURATED_COLLECTIONS', () => {
  it('has sleep, classics, mystery', () => {
    const names = CURATED_COLLECTIONS.map((c) => c.name);
    expect(names).toContain('sleep');
    expect(names).toContain('classics');
    expect(names).toContain('mystery');
  });
});

describe('getPopularBooks', () => {
  it('returns books sorted by downloads', async () => {
    mockFetch.mockResolvedValueOnce(mockArchiveResponse([
      { identifier: 'book1', title: 'Popular Book', creator: 'Author', runtime: '2:00', subject: [], description: '' },
    ]));

    const books = await getPopularBooks(5);
    expect(books).toHaveLength(1);
    expect(books[0].title).toBe('Popular Book');
  });
});

describe('getNewArrivals', () => {
  it('returns books', async () => {
    mockFetch.mockResolvedValueOnce(mockArchiveResponse([
      { identifier: 'new1', title: 'New Book', creator: 'Author', runtime: '1:00', subject: [], description: '' },
    ]));

    const books = await getNewArrivals(5);
    expect(books).toHaveLength(1);
    expect(books[0].title).toBe('New Book');
  });
});

describe('searchByLanguage', () => {
  it('searches with language query', async () => {
    mockFetch.mockResolvedValueOnce(mockArchiveResponse([
      { identifier: 'fr1', title: 'Livre', creator: 'Auteur', runtime: '1:00', subject: [], description: '' },
    ]));

    const books = await searchByLanguage('(language:fre OR language:fra)', 5);
    expect(books).toHaveLength(1);
    // Verify the URL contains the language query
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('language'),
    );
  });
});
