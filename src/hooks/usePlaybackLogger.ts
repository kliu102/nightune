import { useCallback } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { insertPlaybackEvent } from '../db/queries';

export function usePlaybackLogger() {
  const db = useSQLiteContext();

  const logEvent = useCallback(
    async (
      contentId: number,
      eventType: 'play' | 'pause' | 'stop' | 'skip' | 'complete',
      positionSeconds: number,
    ) => {
      // Skip logging for temporary tracks (from Discover, id = -1)
      if (contentId < 0) return;
      try {
        await insertPlaybackEvent(db, contentId, eventType, positionSeconds);
      } catch (e) {
        console.warn('Failed to log playback event:', e);
      }
    },
    [db],
  );

  return logEvent;
}
