import React from 'react';
import { Text, Pressable, StyleSheet } from 'react-native';
import { colors, typography } from '../constants/theme';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function CategoryPill({ label, selected, onPress }: Props) {
  return (
    <Pressable
      style={[styles.pill, selected && styles.selected]}
      onPress={onPress}
      accessibilityLabel={`${label} category`}
      accessibilityState={{ selected }}
    >
      <Text style={[styles.text, selected && styles.selectedText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.textTertiary,
    marginRight: 8,
  },
  selected: {
    borderColor: colors.accent,
    backgroundColor: colors.accent + '15',
  },
  text: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    textTransform: 'capitalize',
  },
  selectedText: {
    color: colors.accent,
  },
});
