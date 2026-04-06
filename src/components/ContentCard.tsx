import React from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, typography, spacing } from '../constants/theme';
import { formatDuration } from '../utils/format';
import type { ContentRow } from '../db/queries';

interface Props {
  content: ContentRow;
  isPlaying: boolean;
  isLoading: boolean;
  isCurrentTrack: boolean;
  onPress: (content: ContentRow) => void;
  onLongPress?: (content: ContentRow) => void;
}

export function ContentCard({ content, isPlaying, isLoading, isCurrentTrack, onPress, onLongPress }: Props) {
  const duration = content.duration_seconds
    ? formatDuration(content.duration_seconds)
    : null;

  return (
    <Pressable
      style={[styles.card, isCurrentTrack && styles.cardActive]}
      onPress={() => onPress(content)}
      onLongPress={() => onLongPress?.(content)}
      delayLongPress={500}
      accessibilityLabel={`${content.title}, ${duration || 'unknown duration'}`}
      accessibilityHint="Tap to play or pause"
    >
      <View style={styles.playOverlay}>
        {isLoading && isCurrentTrack ? (
          <ActivityIndicator color={colors.accent} size="small" />
        ) : isPlaying && isCurrentTrack ? (
          <View style={styles.pauseIcon}>
            <View style={styles.pauseBar} />
            <View style={styles.pauseBar} />
          </View>
        ) : (
          <View style={styles.playTriangle} />
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {content.title}
        </Text>
        {duration != null && (
          <Text style={styles.duration}>{duration}</Text>
        )}
        <Text style={styles.source}>
          {content.category.replace('_', ' ')}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.cardGap,
    width: 140,
    marginRight: spacing.cardGap,
    minHeight: 100,
    justifyContent: 'space-between',
  },
  cardActive: {
    borderWidth: 1,
    borderColor: colors.accentDim,
  },
  playOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    marginBottom: 8,
  },
  playTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 14,
    borderTopWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: colors.accentDim,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginLeft: 3,
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 4,
  },
  pauseBar: {
    width: 5,
    height: 18,
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  info: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    ...typography.trackTitle,
    marginBottom: 8,
  },
  duration: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  source: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    textTransform: 'capitalize',
    marginTop: 4,
  },
});
