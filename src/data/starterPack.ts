import type { Category } from '../db/schema';

export interface StarterPackEntry {
  source: 'bundled';
  id: string;
  title: string;
  category: Category;
  durationSeconds: number;
  asset: number; // require() returns a number (Metro asset ID)
}

export const STARTER_PACK: StarterPackEntry[] = [
  // Rain
  { source: 'bundled', id: 'rain_storm', title: 'Rain Storm', category: 'rain', durationSeconds: 37, asset: require('../../assets/audio/rain_storm.mp3') },
  { source: 'bundled', id: 'rain_thunder_forest', title: 'Thunder & Rain in Forest', category: 'rain', durationSeconds: 118, asset: require('../../assets/audio/rain_thunder_forest.mp3') },
  { source: 'bundled', id: 'rain_thunder_highveld', title: 'Thunder and Rain', category: 'rain', durationSeconds: 75, asset: require('../../assets/audio/rain_thunder_highveld.mp3') },
  { source: 'bundled', id: 'rain_inside_car', title: 'Rain from Inside Car', category: 'rain', durationSeconds: 150, asset: require('../../assets/audio/rain_inside_car.mp3') },
  { source: 'bundled', id: 'rain_rolling_thunder', title: 'Rolling Thunder', category: 'rain', durationSeconds: 475, asset: require('../../assets/audio/rain_rolling_thunder.mp3') },

  // Ocean
  { source: 'bundled', id: 'ocean_waves_closeup', title: 'Waves Close-Up', category: 'ocean', durationSeconds: 215, asset: require('../../assets/audio/ocean_waves_closeup.mp3') },
  { source: 'bundled', id: 'ocean_waves_coast', title: 'Ocean Waves on Coast', category: 'ocean', durationSeconds: 80, asset: require('../../assets/audio/ocean_waves_coast.mp3') },
  { source: 'bundled', id: 'ocean_wind', title: 'Winter Wind & Ocean', category: 'ocean', durationSeconds: 495, asset: require('../../assets/audio/ocean_wind.mp3') },
  { source: 'bundled', id: 'ocean_rocks', title: 'Waves Crashing on Rocks', category: 'ocean', durationSeconds: 212, asset: require('../../assets/audio/ocean_rocks.mp3') },

  // Forest / Night
  { source: 'bundled', id: 'forest_night_ambient', title: 'Night Ambient', category: 'forest', durationSeconds: 306, asset: require('../../assets/audio/forest_night_ambient.mp3') },
  { source: 'bundled', id: 'forest_night_river', title: 'Night on the River', category: 'forest', durationSeconds: 239, asset: require('../../assets/audio/forest_night_river.mp3') },
  { source: 'bundled', id: 'forest_evening_woods', title: 'Evening Woods', category: 'forest', durationSeconds: 181, asset: require('../../assets/audio/forest_evening_woods.mp3') },
  { source: 'bundled', id: 'forest_cicadas', title: 'Cicadas at Night', category: 'forest', durationSeconds: 41, asset: require('../../assets/audio/forest_cicadas.mp3') },

  // White Noise
  { source: 'bundled', id: 'white_noise_pure', title: 'Pure White Noise', category: 'white_noise', durationSeconds: 30, asset: require('../../assets/audio/white_noise_pure.mp3') },
  { source: 'bundled', id: 'white_noise_vhs', title: 'VHS White Noise', category: 'white_noise', durationSeconds: 54, asset: require('../../assets/audio/white_noise_vhs.mp3') },
  { source: 'bundled', id: 'white_noise_radio', title: 'Radio White Noise', category: 'white_noise', durationSeconds: 36, asset: require('../../assets/audio/white_noise_radio.mp3') },

  // Audiobooks (LibriVox - public domain)
  { source: 'bundled', id: 'story_little_mermaid', title: 'The Little Mermaid', category: 'audiobooks', durationSeconds: 555, asset: require('../../assets/audio/story_little_mermaid.mp3') },
  { source: 'bundled', id: 'story_thumbelina', title: 'Thumbelina', category: 'audiobooks', durationSeconds: 410, asset: require('../../assets/audio/story_thumbelina.mp3') },
  { source: 'bundled', id: 'story_wild_swans', title: 'The Wild Swans', category: 'audiobooks', durationSeconds: 660, asset: require('../../assets/audio/story_wild_swans.mp3') },
  { source: 'bundled', id: 'story_sinking_ship', title: 'The Sinking Ship', category: 'audiobooks', durationSeconds: 265, asset: require('../../assets/audio/story_sinking_ship.mp3') },
  { source: 'bundled', id: 'story_two_matches', title: 'The Two Matches', category: 'audiobooks', durationSeconds: 135, asset: require('../../assets/audio/story_two_matches.mp3') },
  { source: 'bundled', id: 'story_bedtime_poem', title: 'Bedtime Poem', category: 'audiobooks', durationSeconds: 86, asset: require('../../assets/audio/story_bedtime_poem.mp3') },
];
