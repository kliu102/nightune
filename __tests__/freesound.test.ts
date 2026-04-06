// Freesound API client tests
// These test the client logic with mocked fetch responses.

import { searchSounds, getSoundById, getPreviewUrl } from '../src/services/freesound';
import { setFreesoundApiKey } from '../src/services/freesound';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

// Mock fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
  setFreesoundApiKey('test-key');
});

const mockSound = {
  id: 12345,
  name: 'Rain Sound',
  tags: ['rain', 'nature'],
  duration: 3600,
  previews: {
    'preview-hq-mp3': 'https://freesound.org/data/previews/123/12345_HQ.mp3',
    'preview-lq-mp3': 'https://freesound.org/data/previews/123/12345_LQ.mp3',
    'preview-hq-ogg': 'https://freesound.org/data/previews/123/12345_HQ.ogg',
    'preview-lq-ogg': 'https://freesound.org/data/previews/123/12345_LQ.ogg',
  },
};

describe('searchSounds', () => {
  it('returns results with preview URLs', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ count: 1, results: [mockSound], next: null }),
    });

    const results = await searchSounds('rain');
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(12345);
    expect(results[0].previews['preview-hq-mp3']).toContain('mp3');
  });

  it('handles API error gracefully', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    await expect(searchSounds('rain')).rejects.toThrow('Freesound API error: 500');
  });
});

describe('getSoundById', () => {
  it('returns correct sound', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockSound),
    });

    const sound = await getSoundById(12345);
    expect(sound).not.toBeNull();
    expect(sound!.name).toBe('Rain Sound');
  });

  it('handles 404', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
    });

    const sound = await getSoundById(99999);
    expect(sound).toBeNull();
  });
});

describe('getPreviewUrl', () => {
  it('returns HQ MP3 preview URL', () => {
    const url = getPreviewUrl(mockSound);
    expect(url).toBe('https://freesound.org/data/previews/123/12345_HQ.mp3');
  });
});
