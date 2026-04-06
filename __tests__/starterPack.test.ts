import { STARTER_PACK } from '../src/data/starterPack';
import { CATEGORIES } from '../src/db/schema';

describe('starterPack', () => {
  it('has at least 15 tracks', () => {
    expect(STARTER_PACK.length).toBeGreaterThanOrEqual(15);
  });

  it('all tracks are bundled source', () => {
    for (const entry of STARTER_PACK) {
      expect(entry.source).toBe('bundled');
    }
  });

  it('all tracks have required fields', () => {
    for (const entry of STARTER_PACK) {
      expect(entry.id).toBeTruthy();
      expect(entry.title).toBeTruthy();
      expect(entry.category).toBeTruthy();
      expect(entry.durationSeconds).toBeGreaterThan(0);
      expect(entry.asset).toBeDefined();
    }
  });

  it('covers multiple categories', () => {
    const categories = new Set(STARTER_PACK.map((e) => e.category));
    expect(categories.size).toBeGreaterThanOrEqual(4);
  });

  it('has rain, ocean, forest, white_noise, and audiobooks', () => {
    const categories = new Set(STARTER_PACK.map((e) => e.category));
    expect(categories.has('rain')).toBe(true);
    expect(categories.has('ocean')).toBe(true);
    expect(categories.has('forest')).toBe(true);
    expect(categories.has('white_noise')).toBe(true);
    expect(categories.has('audiobooks')).toBe(true);
  });
});

describe('schema categories', () => {
  it('includes expected categories', () => {
    expect(CATEGORIES).toContain('rain');
    expect(CATEGORIES).toContain('ocean');
    expect(CATEGORIES).toContain('forest');
    expect(CATEGORIES).toContain('white_noise');
    expect(CATEGORIES).toContain('audiobooks');
  });

  it('has no stories category (merged into audiobooks)', () => {
    expect(CATEGORIES).not.toContain('stories');
  });
});
