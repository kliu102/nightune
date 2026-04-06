import React, { useState } from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import { colors, typography, spacing } from '../constants/theme';
import { RatingStars } from './RatingStars';

interface Props {
  visible: boolean;
  lastTrackTitle?: string;
  lastDurationMinutes?: number;
  onSubmit: (rating: number) => void;
  onSkip: () => void;
}

export function MorningPrompt({
  visible,
  lastTrackTitle,
  lastDurationMinutes,
  onSubmit,
  onSkip,
}: Props) {
  const [rating, setRating] = useState(0);

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <Text style={styles.greeting}>Good morning</Text>
          <Text style={styles.question}>How did you sleep?</Text>

          <View style={styles.starsContainer}>
            <RatingStars rating={rating} onRate={setRating} size={40} />
          </View>

          {lastTrackTitle && (
            <Text style={styles.lastTrack}>
              Last night you listened to:{'\n'}
              <Text style={styles.trackName}>{lastTrackTitle}</Text>
              {lastDurationMinutes != null &&
                ` · ${lastDurationMinutes} min`}
            </Text>
          )}

          <Pressable
            style={[styles.button, rating === 0 && styles.buttonDisabled]}
            onPress={() => rating > 0 && onSubmit(rating)}
            disabled={rating === 0}
            accessibilityLabel="Submit sleep rating"
          >
            <Text
              style={[
                styles.buttonText,
                rating === 0 && styles.buttonTextDisabled,
              ]}
            >
              Submit
            </Text>
          </Pressable>

          <Pressable onPress={onSkip} hitSlop={12}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.screenPadding,
  },
  content: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 40,
  },
  greeting: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
    marginBottom: 16,
  },
  question: {
    color: colors.textSecondary,
    ...typography.trackTitle,
    marginBottom: 32,
  },
  starsContainer: {
    marginBottom: 32,
  },
  lastTrack: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  trackName: {
    color: colors.textPrimary,
  },
  button: {
    backgroundColor: colors.accent,
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    marginBottom: 16,
  },
  buttonDisabled: {
    backgroundColor: colors.textTertiary,
  },
  buttonText: {
    color: colors.background,
    ...typography.trackTitle,
    fontWeight: '500',
  },
  buttonTextDisabled: {
    color: colors.textSecondary,
  },
  skipText: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
});
