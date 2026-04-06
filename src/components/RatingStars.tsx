import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { colors } from '../constants/theme';
import * as Haptics from 'expo-haptics';

interface Props {
  rating: number;
  onRate: (rating: number) => void;
  size?: number;
}

export function RatingStars({ rating, onRate, size = 36 }: Props) {
  const handlePress = (star: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onRate(star);
  };

  return (
    <View style={styles.container} accessibilityLabel={`Rating: ${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Pressable
          key={star}
          onPress={() => handlePress(star)}
          hitSlop={8}
          style={styles.star}
          accessibilityLabel={`${star} star${star > 1 ? 's' : ''}`}
          accessibilityRole="button"
        >
          <View
            style={[
              styles.starShape,
              { width: size, height: size },
              star <= rating && styles.starFilled,
            ]}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  star: {
    padding: 4,
  },
  starShape: {
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.textTertiary,
    transform: [{ rotate: '45deg' }],
  },
  starFilled: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
});
