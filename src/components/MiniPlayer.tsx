import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, Animated, Easing, StyleSheet } from 'react-native';
import { colors, typography } from '../constants/theme';
import { usePlayerContext } from '../hooks/usePlayer';

interface Props {
  onPress: () => void;
}

export function MiniPlayer({ onPress }: Props) {
  const { currentTrack, isPlaying, isLoading, resume, pause, stop } = usePlayerContext();
  const spinAnim = useRef(new Animated.Value(0)).current;
  const spinRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isPlaying || isLoading) {
      spinAnim.setValue(0);
      spinRef.current = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 4000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      spinRef.current.start();
    } else {
      if (spinRef.current) spinRef.current.stop();
    }
    return () => {
      if (spinRef.current) spinRef.current.stop();
    };
  }, [isPlaying, isLoading, spinAnim]);

  if (!currentTrack || isLoading) return null;

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.discButton}
        onPress={onPress}
        onLongPress={stop}
        delayLongPress={800}
      >
        <View style={styles.discWrapper}>
          <Animated.View style={[styles.disc, { transform: [{ rotate: spin }] }]}>
            <View style={styles.discRing} />
          </Animated.View>
          <View style={styles.discCenter}>
            {isPlaying ? (
              <View style={styles.pauseIcon}>
                <View style={styles.pauseBar} />
                <View style={styles.pauseBar} />
              </View>
            ) : (
              <View style={styles.playIcon} />
            )}
          </View>
        </View>
        <Text style={styles.title} numberOfLines={1}>{currentTrack.title}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 90,
    left: 16,
  },
  discButton: {
    alignItems: 'center',
  },
  discWrapper: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
    borderTopColor: colors.accentDim + '40',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discRing: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.accentDim + '30',
  },
  discCenter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftColor: colors.accent,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginLeft: 2,
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 2,
  },
  pauseBar: {
    width: 3,
    height: 10,
    backgroundColor: colors.accent,
    borderRadius: 1,
  },
  title: {
    color: colors.textSecondary,
    fontSize: 10,
    marginTop: 4,
    maxWidth: 120,
    textAlign: 'center',
  },
});
