import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../constants/theme';

interface Props {
  isPlaying: boolean;
  getFrequencyData: () => Float32Array | null;
  getPreFilterFrequencyData: () => Float32Array | null;
  barCount?: number;
  height?: number;
}

const BAR_COUNT = 24;
const HEIGHT = 48;
const UPDATE_INTERVAL = 80;

interface BarData {
  original: number;
  filtered: number;
}

export function SoundWave({
  isPlaying,
  getFrequencyData,
  getPreFilterFrequencyData,
  barCount = BAR_COUNT,
  height = HEIGHT,
}: Props) {
  const [bars, setBars] = useState<BarData[]>(
    new Array(barCount).fill({ original: 0.05, filtered: 0.05 }),
  );
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setBars(new Array(barCount).fill({ original: 0.05, filtered: 0.05 }));
      return;
    }

    intervalRef.current = setInterval(() => {
      const filteredData = getFrequencyData();
      const originalData = getPreFilterFrequencyData();
      if (!filteredData || !originalData) return;

      const newBars: BarData[] = [];
      const binCount = filteredData.length;

      for (let i = 0; i < barCount; i++) {
        const startBin = Math.floor((i / barCount) * binCount);
        const endBin = Math.min(startBin + Math.max(1, Math.floor(binCount / barCount)), binCount);

        let origSum = 0;
        let filtSum = 0;
        for (let j = startBin; j < endBin; j++) {
          const origDb = originalData[j] ?? -100;
          const filtDb = filteredData[j] ?? -100;
          origSum += Math.max(0, (origDb + 80) / 80);
          filtSum += Math.max(0, (filtDb + 80) / 80);
        }
        const count = endBin - startBin;
        newBars.push({
          original: Math.max(0.05, Math.min(1, origSum / count)),
          filtered: Math.max(0.05, Math.min(1, filtSum / count)),
        });
      }

      setBars(newBars);
    }, UPDATE_INTERVAL);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isPlaying, getFrequencyData, getPreFilterFrequencyData, barCount]);

  return (
    <View style={[styles.container, { height }]}>
      {bars.map((bar, i) => (
        <View key={i} style={[styles.barWrapper, { height }]}>
          {/* Original signal (dim, background) */}
          <View
            style={[
              styles.bar,
              styles.barOriginal,
              { height: bar.original * height },
            ]}
          />
          {/* Filtered signal (bright, foreground) */}
          <View
            style={[
              styles.bar,
              styles.barFiltered,
              { height: bar.filtered * height },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    width: '100%',
  },
  barWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 2,
    maxWidth: 6,
  },
  bar: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    borderRadius: 1.5,
  },
  barOriginal: {
    backgroundColor: colors.textSecondary,
    opacity: 0.4,
  },
  barFiltered: {
    backgroundColor: colors.accent,
  },
});
