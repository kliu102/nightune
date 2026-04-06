import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet } from 'react-native';
import { colors, typography } from '../constants/theme';

interface Props {
  onTimerExpired: () => void;
  isPlaying: boolean;
}

const PRESETS = [30, 60, 90];

export function SleepTimer({ onTimerExpired, isPlaying }: Props) {
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [showCustom, setShowCustom] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onExpiredRef = useRef(onTimerExpired);
  onExpiredRef.current = onTimerExpired;

  const stopInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startTimer = useCallback((minutes: number) => {
    if (minutes <= 0) return;
    stopInterval();
    const totalSeconds = minutes * 60;
    setRemainingSeconds(totalSeconds);
    setShowCustom(false);
    setCustomValue('');

    endTimeRef.current = Date.now() + totalSeconds * 1000;
    intervalRef.current = setInterval(() => {
      const left = Math.round((endTimeRef.current - Date.now()) / 1000);
      if (left <= 0) {
        setRemainingSeconds(0);
        stopInterval();
        onExpiredRef.current();
      } else {
        setRemainingSeconds(left);
      }
    }, 500);
  }, [stopInterval]);

  const clearTimer = useCallback(() => {
    stopInterval();
    setRemainingSeconds(0);
  }, [stopInterval]);

  const endTimeRef = useRef<number>(0);

  // Pause/resume countdown based on isPlaying
  useEffect(() => {
    if (!isPlaying) {
      // Pause: save remaining time and stop interval
      if (intervalRef.current && remainingSeconds > 0) {
        stopInterval();
      }
      return;
    }
    // Resume: restart interval with remaining seconds
    if (remainingSeconds > 0 && !intervalRef.current) {
      endTimeRef.current = Date.now() + remainingSeconds * 1000;
      intervalRef.current = setInterval(() => {
        const left = Math.round((endTimeRef.current - Date.now()) / 1000);
        if (left <= 0) {
          setRemainingSeconds(0);
          stopInterval();
          onExpiredRef.current();
        } else {
          setRemainingSeconds(left);
        }
      }, 500);
    }
  }, [isPlaying, remainingSeconds, stopInterval]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopInterval();
  }, [stopInterval]);

  const formatTime = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Active timer display
  if (remainingSeconds > 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.countdown}>{formatTime(remainingSeconds)}</Text>
        <Text style={styles.label}>remaining</Text>
        <Pressable onPress={clearTimer} hitSlop={12}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Sleep Timer</Text>
      <View style={styles.presets}>
        {PRESETS.map((min) => (
          <Pressable
            key={min}
            style={styles.presetPill}
            onPress={() => startTimer(min)}
            accessibilityLabel={`Set sleep timer for ${min} minutes`}
          >
            <Text style={styles.presetText}>{min}m</Text>
          </Pressable>
        ))}
        <Pressable
          style={[styles.presetPill, showCustom && styles.presetPillActive]}
          onPress={() => setShowCustom(!showCustom)}
          accessibilityLabel="Set custom timer"
        >
          <Text style={[styles.presetText, showCustom && styles.presetTextActive]}>...</Text>
        </Pressable>
      </View>

      {showCustom && (
        <View style={styles.customRow}>
          <TextInput
            style={styles.customInput}
            value={customValue}
            onChangeText={(text) => setCustomValue(text.replace(/[^0-9]/g, ''))}
            placeholder="min"
            placeholderTextColor={colors.textTertiary}
            keyboardType="number-pad"
            maxLength={3}
            autoFocus
          />
          <Pressable
            style={[styles.setButton, !customValue && styles.setButtonDisabled]}
            onPress={() => customValue && startTimer(Number(customValue))}
            disabled={!customValue}
          >
            <Text style={[styles.setButtonText, !customValue && styles.setButtonTextDisabled]}>
              Set
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  countdown: {
    color: colors.timer,
    ...typography.timerDisplay,
  },
  label: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    marginTop: 4,
  },
  cancelText: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    marginTop: 8,
  },
  presets: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 12,
  },
  presetPill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.accentDim,
  },
  presetPillActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accent + '15',
  },
  presetText: {
    color: colors.accent,
    ...typography.sourceMeta,
  },
  presetTextActive: {
    color: colors.accent,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  customInput: {
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    width: 80,
    textAlign: 'center',
    ...typography.sourceMeta,
  },
  setButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  setButtonDisabled: {
    backgroundColor: colors.textTertiary,
  },
  setButtonText: {
    color: colors.background,
    ...typography.sourceMeta,
    fontWeight: '600',
  },
  setButtonTextDisabled: {
    color: colors.textSecondary,
  },
});
