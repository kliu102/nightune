import React, { useCallback, useRef } from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { colors, typography } from '../constants/theme';
import { usePlayerContext } from '../hooks/usePlayer';
import { formatDuration } from '../utils/format';

interface Props {
  onPress: () => void;
}

export function MiniPlayer({ onPress }: Props) {
  const { currentTrack, isPlaying, isLoading, positionSeconds, durationSeconds, resume, pause, stop, seekTo } = usePlayerContext();
  const progressWidthRef = useRef(0);

  if (!currentTrack || isLoading) return null;

  const remaining = Math.max(0, durationSeconds - positionSeconds);

  // Extract book name and chapter name
  const colonIdx = currentTrack.title.indexOf(':');
  const bookName = colonIdx > 0 ? currentTrack.title.substring(0, colonIdx).trim() : currentTrack.title;
  const chapterName = colonIdx > 0 ? currentTrack.title.substring(colonIdx + 1).trim() : '';

  // Try to get cover from metadata
  let coverUrl: string | null = null;
  if (currentTrack.metadata) {
    try {
      const meta = JSON.parse(currentTrack.metadata);
      coverUrl = meta.coverUrl || null;
    } catch {}
  }

  return (
    <Pressable style={styles.container} onPress={onPress} onLongPress={stop} delayLongPress={800}>
      {coverUrl ? (
        <Image source={{ uri: coverUrl }} style={styles.cover} />
      ) : (
        <View style={[styles.cover, styles.coverPlaceholder]}>
          <Text style={styles.coverIcon}>
            {currentTrack.category === 'audiobooks' ? '📖' : '🎵'}
          </Text>
        </View>
      )}

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>{bookName}</Text>
        {chapterName ? (
          <Text style={styles.subtitle} numberOfLines={1}>{chapterName}</Text>
        ) : (
          <Text style={styles.subtitle} numberOfLines={1}>
            {currentTrack.category.replace('_', ' ')}
          </Text>
        )}
      </View>

      <Text style={styles.remaining}>{formatDuration(remaining)}</Text>

      <Pressable
        style={styles.playButton}
        onPress={(e) => {
          e.stopPropagation?.();
          isPlaying ? pause() : resume();
        }}
        hitSlop={12}
      >
        {isPlaying ? (
          <View style={styles.pauseIcon}>
            <View style={styles.pauseBar} />
            <View style={styles.pauseBar} />
          </View>
        ) : (
          <View style={styles.playIcon} />
        )}
      </Pressable>

      {/* Progress bar — tappable to seek */}
      <Pressable
        style={styles.progressTouchArea}
        onLayout={(e) => { progressWidthRef.current = e.nativeEvent.layout.width; }}
        onPress={(e) => {
          const x = e.nativeEvent.locationX;
          const width = progressWidthRef.current;
          if (width > 0 && durationSeconds > 0) {
            const ratio = Math.max(0, Math.min(1, x / width));
            seekTo(ratio * durationSeconds);
          }
        }}
      >
        <View style={styles.progressLine}>
          <View
            style={[
              styles.progressFill,
              { width: durationSeconds > 0 ? `${(positionSeconds / durationSeconds) * 100}%` : '0%' },
            ]}
          />
        </View>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 56,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  progressTouchArea: {
    position: 'absolute',
    top: -6,
    left: 0,
    right: 0,
    height: 14,
    justifyContent: 'center',
  },
  progressLine: {
    height: 3,
    backgroundColor: colors.textTertiary + '30',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  cover: {
    width: 40,
    height: 40,
    borderRadius: 6,
    marginRight: 10,
  },
  coverPlaceholder: {
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverIcon: {
    fontSize: 18,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
    textTransform: 'capitalize',
  },
  remaining: {
    color: colors.textTertiary,
    fontSize: 11,
    marginRight: 8,
  },
  playButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderLeftColor: colors.accent,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginLeft: 3,
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 4,
  },
  pauseBar: {
    width: 4,
    height: 16,
    backgroundColor: colors.accent,
    borderRadius: 1,
  },
});
