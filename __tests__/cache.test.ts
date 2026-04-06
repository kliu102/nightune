import { cacheGet, cacheSet, CACHE_TTL } from '../src/services/cache';

// Mock AsyncStorage
const store: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(store[key] || null)),
  setItem: jest.fn((key: string, value: string) => { store[key] = value; return Promise.resolve(); }),
  removeItem: jest.fn((key: string) => { delete store[key]; return Promise.resolve(); }),
}));

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
});

describe('cacheSet and cacheGet', () => {
  it('stores and retrieves a value', async () => {
    await cacheSet('test-key', { foo: 'bar' }, 3600);
    const result = await cacheGet<{ foo: string }>('test-key');
    expect(result).toEqual({ foo: 'bar' });
  });

  it('returns null for missing key', async () => {
    const result = await cacheGet('nonexistent');
    expect(result).toBeNull();
  });

  it('returns null for expired entry', async () => {
    // Set with 0 TTL (expires immediately)
    await cacheSet('expired', 'data', 0);
    // Small delay to ensure expiry
    await new Promise((r) => setTimeout(r, 10));
    const result = await cacheGet('expired');
    expect(result).toBeNull();
  });

  it('handles corrupted JSON gracefully', async () => {
    store['cache:corrupt'] = 'not valid json{{{';
    const result = await cacheGet('corrupt');
    expect(result).toBeNull();
  });
});

describe('CACHE_TTL', () => {
  it('has correct values', () => {
    expect(CACHE_TTL.streamUrl).toBe(4 * 60 * 60);
    expect(CACHE_TTL.searchResults).toBe(24 * 60 * 60);
  });
});
