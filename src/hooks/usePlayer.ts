import { createContext, useContext } from 'react';
import type { ContentRow } from '../db/queries';

export type FilterLevel = 'off' | 'light' | 'medium' | 'heavy';

export const FILTER_PRESETS: Record<FilterLevel, { lowpass: number; bassGain: number; label: string; description: string }> = {
  off: { lowpass: 20000, bassGain: 0, label: 'Original', description: 'No filtering' },
  light: { lowpass: 6000, bassGain: 1, label: 'Light', description: 'Softens sharp highs' },
  medium: { lowpass: 4000, bassGain: 3, label: 'Medium', description: 'Warm and mellow' },
  heavy: { lowpass: 2500, bassGain: 5, label: 'Heavy', description: 'Deep and muffled' },
};

export interface PlayerState {
  currentTrack: ContentRow | null;
  queue: ContentRow[];
  queueIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  positionSeconds: number;
  durationSeconds: number;
  volume: number;
  filterLevel: FilterLevel;
  playbackSpeed: number;
  skipIntroSeconds: number;
}

export const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5];

export interface PlayerControls {
  play: (track?: ContentRow) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  skipNext: () => void;
  skipPrevious: () => void;
  setQueue: (tracks: ContentRow[], startIndex?: number, fromStart?: boolean) => void;
  setVolume: (volume: number) => void;
  seekTo: (seconds: number) => void;
  fadeOut: (durationMs: number) => Promise<void>;
  setFilterLevel: (level: FilterLevel) => void;
  setPlaybackSpeed: (speed: number) => void;
  setSkipIntroSeconds: (seconds: number) => void;
  getFrequencyData: () => Float32Array | null;
  getPreFilterFrequencyData: () => Float32Array | null;
}

export type PlayerContextValue = PlayerState & PlayerControls;

export const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayerContext(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayerContext must be used within PlayerProvider');
  return ctx;
}
