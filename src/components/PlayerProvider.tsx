import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AudioContext } from 'react-native-audio-api';
import type { ContentRow } from '../db/queries';
import { saveBookmark, getBookmark, insertPlayHistory } from '../db/queries';
import { useSQLiteContext } from 'expo-sqlite';
import { STARTER_PACK } from '../data/starterPack';
import { getLocalUri } from '../services/downloads';
import {
  PlayerContext,
  type PlayerState,
  type PlayerContextValue,
  type FilterLevel,
  FILTER_PRESETS,
} from '../hooks/usePlayer';

interface Props {
  children: React.ReactNode;
  onPlaybackEvent?: (
    contentId: number,
    eventType: 'play' | 'pause' | 'stop' | 'skip' | 'complete',
    position: number,
  ) => void;
}

// Default filter settings
const BASS_BOOST_FREQUENCY = 200; // Hz

export function PlayerProvider({ children, onPlaybackEvent }: Props) {
  const db = useSQLiteContext();
  const [state, setState] = useState<PlayerState>({
    currentTrack: null,
    queue: [],
    queueIndex: -1,
    isPlaying: false,
    isLoading: false,
    positionSeconds: 0,
    durationSeconds: 0,
    volume: 1,
    filterLevel: 'medium',
    playbackSpeed: 1,
    skipIntroSeconds: 20,
  });

  const onPlaybackEventRef = useRef(onPlaybackEvent);
  onPlaybackEventRef.current = onPlaybackEvent;

  // Refs to avoid stale closures in callbacks
  const stateRef = useRef(state);
  stateRef.current = state;
  const loadVersionRef = useRef(0); // Race condition guard for loadAndPlay

  const audioCtxRef = useRef<any>(null);
  const sourceRef = useRef<any>(null);
  const lowpassRef = useRef<any>(null);
  const bassBoostRef = useRef<any>(null);
  const gainRef = useRef<any>(null);
  const analyserRef = useRef<any>(null);
  const preFilterAnalyserRef = useRef<any>(null);
  const bufferRef = useRef<any>(null);
  const bufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const startTimeRef = useRef<number>(0); // audioCtx time when playback started
  const offsetRef = useRef<number>(0); // offset into the buffer when started
  const fadeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-save bookmark every 10 seconds while playing
  useEffect(() => {
    if (!state.isPlaying || !state.currentTrack) {
      if (autoSaveRef.current) {
        clearInterval(autoSaveRef.current);
        autoSaveRef.current = null;
      }
      return;
    }
    autoSaveRef.current = setInterval(() => {
      const ctx = audioCtxRef.current;
      const s = stateRef.current;
      if (!ctx || !bufferRef.current || !s.currentTrack) return;
      const wallElapsed = ctx.currentTime - startTimeRef.current;
      const audioElapsed = wallElapsed * s.playbackSpeed + offsetRef.current;
      const duration = bufferRef.current.duration;
      const position = duration > 0 ? audioElapsed % duration : audioElapsed;
      saveBookmark(db, s.currentTrack.id, position, duration).catch(() => {});
    }, 10000);
    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, [state.isPlaying, state.currentTrack, db]);

  // Initialize AudioContext
  useEffect(() => {
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    return () => {
      ctx.close();
      if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, []);

  // Update position periodically
  useEffect(() => {
    if (!state.isPlaying) return;
    const interval = setInterval(() => {
      const ctx = audioCtxRef.current;
      if (!ctx || !bufferRef.current) return;
      const wallElapsed = ctx.currentTime - startTimeRef.current;
      const audioElapsed = wallElapsed * state.playbackSpeed + offsetRef.current;
      const duration = bufferRef.current.duration;
      const position = duration > 0 ? audioElapsed % duration : audioElapsed;
      setState((s) => ({
        ...s,
        positionSeconds: position,
        durationSeconds: duration,
      }));
    }, 500);
    return () => clearInterval(interval);
  }, [state.isPlaying]);

  const stopCurrentSource = useCallback(() => {
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch (e) {
        // Already stopped
      }
      sourceRef.current = null;
    }
  }, []);

  const playBuffer = useCallback((buffer: AudioBuffer, offset: number = 0) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    stopCurrentSource();

    const preset = FILTER_PRESETS[state.filterLevel];

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = state.playbackSpeed;

    // Build audio graph: source → lowpass → bassBoost → gain → destination
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = preset.lowpass;
    lowpass.Q.value = 0.7;

    const bassBoost = ctx.createBiquadFilter();
    bassBoost.type = 'lowshelf';
    bassBoost.frequency.value = BASS_BOOST_FREQUENCY;
    bassBoost.gain.value = preset.bassGain;

    const gain = ctx.createGain();
    gain.gain.value = state.volume;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;

    const preFilterAnalyser = ctx.createAnalyser();
    preFilterAnalyser.fftSize = 64;

    // Audio graph:
    // source → preFilterAnalyser → lowpass → bassBoost → gain → analyser → destination
    source.connect(preFilterAnalyser);
    preFilterAnalyser.connect(lowpass);
    lowpass.connect(bassBoost);
    bassBoost.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);

    source.start(0, offset);

    sourceRef.current = source;
    lowpassRef.current = lowpass;
    bassBoostRef.current = bassBoost;
    gainRef.current = gain;
    analyserRef.current = analyser;
    preFilterAnalyserRef.current = preFilterAnalyser;
    bufferRef.current = buffer;
    startTimeRef.current = ctx.currentTime;
    offsetRef.current = offset;
  }, [stopCurrentSource, state.filterLevel, state.volume]);

  const resolveAudioSource = useCallback(async (track: ContentRow): Promise<string | null> => {
    if (!track.preview_url) return null;
    if (track.preview_url === 'bundled') {
      const entry = STARTER_PACK.find((e) => e.id === track.external_id);
      if (!entry) return null;
      const Asset = require('expo-asset').Asset;
      const asset = Asset.fromModule(entry.asset);
      await asset.downloadAsync();
      console.log('Resolved bundled asset:', asset.localUri || asset.uri);
      return asset.localUri || asset.uri;
    }
    return getLocalUri(track.id, track.preview_url);
  }, []);

  const loadAndPlay = useCallback(async (track: ContentRow, offset: number = 0, skipBookmark: boolean = false) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    // Race condition guard — only the latest call wins
    const version = ++loadVersionRef.current;

    // Stop current playback immediately
    stopCurrentSource();
    // Save bookmark for the track we're leaving
    const s = stateRef.current;
    if (s.currentTrack && bufferRef.current) {
      const wallElapsed = ctx.currentTime - startTimeRef.current;
      const audioElapsed = wallElapsed * s.playbackSpeed + offsetRef.current;
      const dur = bufferRef.current.duration;
      const pos = dur > 0 ? audioElapsed % dur : audioElapsed;
      saveBookmark(db, s.currentTrack.id, pos, dur).catch(() => {});
    }
    setState((prev) => ({ ...prev, isLoading: true, isPlaying: false, currentTrack: track }));

    const uri = await resolveAudioSource(track);
    if (!uri || version !== loadVersionRef.current) {
      if (version === loadVersionRef.current) setState((prev) => ({ ...prev, isLoading: false }));
      return;
    }

    // Resume from bookmark or apply skip intro
    if (offset === 0) {
      if (!skipBookmark) {
        const bookmark = await getBookmark(db, track.id);
        if (bookmark && !bookmark.completed && bookmark.position_seconds > 0) {
          offset = bookmark.position_seconds;
        }
      }
      if (offset === 0 && stateRef.current.skipIntroSeconds > 0 && track.category === 'audiobooks') {
        offset = stateRef.current.skipIntroSeconds;
      }
    }

    // Check if we're still the latest load
    if (version !== loadVersionRef.current) return;

    try {
      const cacheKey = `${track.id}_${track.external_id}`;
      let buffer = bufferCacheRef.current.get(cacheKey);
      if (!buffer) {
        buffer = await ctx.decodeAudioData(uri);
        bufferCacheRef.current.set(cacheKey, buffer);
      }
      // Final race check after decode
      if (version !== loadVersionRef.current) return;

      bufferRef.current = buffer;
      playBuffer(buffer, offset);
      setState((prev) => ({
        ...prev,
        currentTrack: track,
        isPlaying: true,
        isLoading: false,
        positionSeconds: offset,
        durationSeconds: buffer.duration,
      }));
      onPlaybackEventRef.current?.(track.id, 'play', offset);
      // Log to play history (works for all tracks including Discover)
      insertPlayHistory(db, track.title, track.category, track.preview_url).catch(() => {});
    } catch (e) {
      console.warn('Failed to load audio:', e);
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, [playBuffer, resolveAudioSource]);

  const play = useCallback(
    (track?: ContentRow) => {
      if (track) {
        loadAndPlay(track);
      } else if (state.currentTrack && bufferRef.current) {
        playBuffer(bufferRef.current, state.positionSeconds);
        setState((s) => ({ ...s, isPlaying: true }));
        onPlaybackEventRef.current?.(state.currentTrack.id, 'play', state.positionSeconds);
      }
    },
    [loadAndPlay, playBuffer, state.currentTrack, state.positionSeconds],
  );

  const pause = useCallback(() => {
    const ctx = audioCtxRef.current;
    const s = stateRef.current;
    if (ctx && sourceRef.current) {
      const wallElapsed = ctx.currentTime - startTimeRef.current;
      const audioElapsed = wallElapsed * s.playbackSpeed + offsetRef.current;
      const duration = bufferRef.current?.duration || 1;
      offsetRef.current = duration > 0 ? audioElapsed % duration : audioElapsed;
      stopCurrentSource();
    }
    if (s.currentTrack) {
      saveBookmark(db, s.currentTrack.id, offsetRef.current, bufferRef.current?.duration).catch(() => {});
      onPlaybackEventRef.current?.(s.currentTrack.id, 'pause', s.positionSeconds);
    }
    setState((prev) => ({ ...prev, isPlaying: false }));
  }, [stopCurrentSource, db]);

  const resume = useCallback(() => {
    if (bufferRef.current) {
      playBuffer(bufferRef.current, offsetRef.current);
      setState((s) => {
        if (s.currentTrack) {
          onPlaybackEventRef.current?.(s.currentTrack.id, 'play', s.positionSeconds);
        }
        return { ...s, isPlaying: true };
      });
    }
  }, [playBuffer]);

  const stop = useCallback(() => {
    const s = stateRef.current;
    stopCurrentSource();
    if (s.currentTrack) {
      saveBookmark(db, s.currentTrack.id, offsetRef.current, bufferRef.current?.duration).catch(() => {});
      onPlaybackEventRef.current?.(s.currentTrack.id, 'stop', s.positionSeconds);
    }
    offsetRef.current = 0;
    setState((prev) => ({ ...prev, isPlaying: false, positionSeconds: 0, currentTrack: null }));
  }, [stopCurrentSource, db]);

  const skipNext = useCallback(() => {
    setState((s) => {
      if (s.currentTrack) {
        onPlaybackEventRef.current?.(s.currentTrack.id, 'skip', s.positionSeconds);
      }
      const nextIndex = s.queueIndex + 1;
      if (nextIndex < s.queue.length) {
        loadAndPlay(s.queue[nextIndex], 0, true);
        return { ...s, queueIndex: nextIndex };
      }
      return s;
    });
  }, [loadAndPlay]);

  const skipPrevious = useCallback(() => {
    setState((s) => {
      const prevIndex = s.queueIndex - 1;
      if (prevIndex >= 0) {
        loadAndPlay(s.queue[prevIndex], 0, true);
        return { ...s, queueIndex: prevIndex };
      }
      return s;
    });
  }, [loadAndPlay]);

  const setQueue = useCallback(
    (tracks: ContentRow[], startIndex: number = 0, fromStart: boolean = false) => {
      const track = tracks[startIndex];
      if (track) {
        loadAndPlay(track, 0, fromStart);
      }
      setState((s) => ({
        ...s,
        queue: tracks,
        queueIndex: startIndex,
      }));
    },
    [loadAndPlay],
  );

  const setVolume = useCallback(
    (volume: number) => {
      if (gainRef.current) {
        gainRef.current.gain.value = volume;
      }
      setState((s) => ({ ...s, volume }));
    },
    [],
  );

  const seekTo = useCallback(
    (seconds: number) => {
      if (bufferRef.current && state.isPlaying) {
        stopCurrentSource();
        playBuffer(bufferRef.current, seconds);
      } else {
        offsetRef.current = seconds;
      }
      setState((s) => ({ ...s, positionSeconds: seconds }));
    },
    [stopCurrentSource, playBuffer, state.isPlaying],
  );

  const fadeOut = useCallback(
    async (durationMs: number): Promise<void> => {
      return new Promise((resolve) => {
        const steps = 30;
        const stepMs = durationMs / steps;
        let step = 0;
        const startVolume = gainRef.current?.gain.value ?? 1;

        if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);

        fadeIntervalRef.current = setInterval(() => {
          step++;
          const newVolume = startVolume * (1 - step / steps);
          if (gainRef.current) {
            gainRef.current.gain.value = Math.max(0, newVolume);
          }

          if (step >= steps) {
            if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
            fadeIntervalRef.current = null;
            stopCurrentSource();
            // Reset volume for next play
            if (gainRef.current) {
              gainRef.current.gain.value = startVolume;
            }
            setState((s) => {
              if (s.currentTrack) {
                onPlaybackEventRef.current?.(s.currentTrack.id, 'stop', s.positionSeconds);
              }
              return { ...s, isPlaying: false, volume: startVolume };
            });
            resolve();
          }
        }, stepMs);
      });
    },
    [stopCurrentSource],
  );

  const setFilterLevel = useCallback(
    (level: FilterLevel) => {
      const preset = FILTER_PRESETS[level];
      if (lowpassRef.current) {
        lowpassRef.current.frequency.value = preset.lowpass;
      }
      if (bassBoostRef.current) {
        bassBoostRef.current.gain.value = preset.bassGain;
      }
      setState((s) => ({ ...s, filterLevel: level }));
    },
    [],
  );

  const setPlaybackSpeed = useCallback(
    (speed: number) => {
      const ctx = audioCtxRef.current;
      if (sourceRef.current && ctx) {
        // Recalculate offset before changing speed
        const wallElapsed = ctx.currentTime - startTimeRef.current;
        const audioElapsed = wallElapsed * state.playbackSpeed + offsetRef.current;
        const duration = bufferRef.current?.duration || 0;
        offsetRef.current = duration > 0 ? audioElapsed % duration : audioElapsed;
        startTimeRef.current = ctx.currentTime;
        sourceRef.current.playbackRate.value = speed;
      }
      setState((s) => ({ ...s, playbackSpeed: speed }));
    },
    [state.playbackSpeed],
  );

  const setSkipIntroSeconds = useCallback(
    (seconds: number) => {
      setState((s) => ({ ...s, skipIntroSeconds: seconds }));
    },
    [],
  );

  const getFrequencyData = useCallback((): Float32Array | null => {
    const analyser = analyserRef.current;
    if (!analyser) return null;
    const data = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(data);
    return data;
  }, []);

  const getPreFilterFrequencyData = useCallback((): Float32Array | null => {
    const analyser = preFilterAnalyserRef.current;
    if (!analyser) return null;
    const data = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(data);
    return data;
  }, []);

  const value: PlayerContextValue = {
    ...state,
    play,
    pause,
    resume,
    stop,
    skipNext,
    skipPrevious,
    setQueue,
    setVolume,
    seekTo,
    fadeOut,
    setFilterLevel,
    setPlaybackSpeed,
    setSkipIntroSeconds,
    getFrequencyData,
    getPreFilterFrequencyData,
  };

  return React.createElement(PlayerContext.Provider, { value }, children);
}
