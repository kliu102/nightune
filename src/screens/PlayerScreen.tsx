import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { colors, typography } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { usePlayerContext, FILTER_PRESETS, SPEED_OPTIONS, type FilterLevel } from '../hooks/usePlayer';
import { SleepTimer } from '../components/SleepTimer';
import { SoundWave } from '../components/SoundWave';

const TIMER_FADE_DURATION = 30000; // 30 seconds

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function PlayerScreen() {
  const player = usePlayerContext();
  const [expandedPanel, setExpandedPanel] = useState<'filter' | 'speed' | 'timer' | 'skip' | null>(null);

  const skipSeconds = player.skipIntroSeconds;
  const [showCustomSkip, setShowCustomSkip] = useState(false);
  const [customSkip, setCustomSkip] = useState('');
  const isCustomSkip = skipSeconds > 0 && ![10, 20, 30].includes(skipSeconds);

  const handleTimerExpired = useCallback(() => {
    player.fadeOut(TIMER_FADE_DURATION);
  }, [player]);

  const handleSeek = useCallback((value: number) => {
    player.seekTo(value);
  }, [player]);

  if (!player.currentTrack) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No track playing</Text>
          <Text style={styles.emptySubtext}>
            Browse and pick something to listen to
          </Text>
        </View>
      </View>
    );
  }

  if (player.isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.loadingText}>{player.currentTrack.title}</Text>
          <Text style={styles.emptySubtext}>Loading...</Text>
        </View>
      </View>
    );
  }

  const duration = player.durationSeconds || 1;
  const position = player.positionSeconds;

  const handleSkipIntro = () => {
    player.seekTo(Math.min(position + skipSeconds, duration));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.controls}>
        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle}>{player.currentTrack.title}</Text>
          <Text style={styles.trackMeta}>
            {player.currentTrack.category.replace('_', ' ')}
          </Text>
        </View>

        <View style={styles.waveContainer}>
          <SoundWave
            isPlaying={player.isPlaying}
            getFrequencyData={player.getFrequencyData}
            getPreFilterFrequencyData={player.getPreFilterFrequencyData}
          />
        </View>

        <View style={styles.progressContainer}>
          <Slider
            style={styles.progressSlider}
            minimumValue={0}
            maximumValue={duration}
            value={position}
            onSlidingComplete={handleSeek}
            minimumTrackTintColor={colors.accentDim}
            maximumTrackTintColor={colors.textTertiary + '40'}
            thumbTintColor={colors.accent}
          />
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(position)}</Text>
            <Text style={styles.timeText}>{formatTime(duration)}</Text>
          </View>
        </View>

        <View style={styles.playbackControls}>
          <Pressable
            style={styles.controlButton}
            onPress={player.skipPrevious}
            hitSlop={12}
            accessibilityLabel="Previous track"
          >
            <Text style={styles.skipIcon}>◁</Text>
          </Pressable>

          <Pressable
            style={styles.playButton}
            onPress={() => (player.isPlaying ? player.pause() : player.resume())}
            hitSlop={12}
            accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}
          >
            {player.isLoading ? (
              <ActivityIndicator color={colors.accent} size="small" />
            ) : player.isPlaying ? (
              <View style={styles.pauseIcon}>
                <View style={styles.pauseBar} />
                <View style={styles.pauseBar} />
              </View>
            ) : (
              <View style={styles.playTriangle} />
            )}
          </Pressable>

          <Pressable
            style={styles.controlButton}
            onPress={player.skipNext}
            hitSlop={12}
            accessibilityLabel="Next track"
          >
            <Text style={styles.skipIcon}>▷</Text>
          </Pressable>
        </View>

        <View style={styles.settingsBar}>
          <Pressable
            style={[styles.settingButton, expandedPanel === 'filter' && styles.settingButtonActive]}
            onPress={() => setExpandedPanel(expandedPanel === 'filter' ? null : 'filter')}
          >
            <Ionicons name="options-outline" size={20} color={expandedPanel === 'filter' ? colors.accent : colors.textSecondary} />
            <Text style={[styles.settingLabel, expandedPanel === 'filter' && styles.settingLabelActive]}>
              {FILTER_PRESETS[player.filterLevel].label}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.settingButton, expandedPanel === 'speed' && styles.settingButtonActive]}
            onPress={() => setExpandedPanel(expandedPanel === 'speed' ? null : 'speed')}
          >
            <Ionicons name="speedometer-outline" size={20} color={expandedPanel === 'speed' ? colors.accent : colors.textSecondary} />
            <Text style={[styles.settingLabel, expandedPanel === 'speed' && styles.settingLabelActive]}>
              {player.playbackSpeed}x
            </Text>
          </Pressable>

          <Pressable
            style={[styles.settingButton, expandedPanel === 'timer' && styles.settingButtonActive]}
            onPress={() => setExpandedPanel(expandedPanel === 'timer' ? null : 'timer')}
          >
            <Ionicons name="timer-outline" size={20} color={expandedPanel === 'timer' ? colors.accent : colors.textSecondary} />
            <Text style={[styles.settingLabel, expandedPanel === 'timer' && styles.settingLabelActive]}>
              Timer
            </Text>
          </Pressable>

          <Pressable
            style={[styles.settingButton, expandedPanel === 'skip' && styles.settingButtonActive]}
            onPress={() => {
              if (expandedPanel === 'skip') {
                setExpandedPanel(null);
              } else {
                setExpandedPanel('skip');
              }
            }}
          >
            <Ionicons name="play-skip-forward-outline" size={20} color={expandedPanel === 'skip' ? colors.accent : colors.textSecondary} />
            <Text style={[styles.settingLabel, expandedPanel === 'skip' && styles.settingLabelActive]}>
              Skip {skipSeconds}s
            </Text>
          </Pressable>
        </View>

        {expandedPanel === 'filter' && (
          <View style={styles.expandedPanel}>
            <View style={styles.filterOptions}>
              {(Object.keys(FILTER_PRESETS) as FilterLevel[]).map((level) => (
                <Pressable
                  key={level}
                  style={[styles.filterPill, player.filterLevel === level && styles.filterPillActive]}
                  onPress={() => player.setFilterLevel(level)}
                >
                  <Text style={[styles.filterPillText, player.filterLevel === level && styles.filterPillTextActive]}>
                    {FILTER_PRESETS[level].label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.filterDescription}>
              {FILTER_PRESETS[player.filterLevel].description}
            </Text>
          </View>
        )}

        {expandedPanel === 'speed' && (
          <View style={styles.expandedPanel}>
            <View style={styles.filterOptions}>
              {SPEED_OPTIONS.map((speed) => (
                <Pressable
                  key={speed}
                  style={[styles.filterPill, player.playbackSpeed === speed && styles.filterPillActive]}
                  onPress={() => player.setPlaybackSpeed(speed)}
                >
                  <Text style={[styles.filterPillText, player.playbackSpeed === speed && styles.filterPillTextActive]}>
                    {speed}x
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {expandedPanel === 'timer' && (
          <View style={styles.expandedPanel}>
            <SleepTimer
              onTimerExpired={handleTimerExpired}
              isPlaying={player.isPlaying}
            />
          </View>
        )}

        {expandedPanel === 'skip' && (
          <View style={styles.expandedPanel}>
            <Text style={styles.skipLabel}>Skip forward on each track</Text>
            <View style={styles.filterOptions}>
              {[0, 10, 20, 30].map((sec) => (
                <Pressable
                  key={sec}
                  style={[styles.filterPill, skipSeconds === sec && !isCustomSkip && styles.filterPillActive]}
                  onPress={() => {
                    player.setSkipIntroSeconds(sec);
                    setCustomSkip('');
                    setShowCustomSkip(false);
                  }}
                >
                  <Text style={[styles.filterPillText, skipSeconds === sec && !isCustomSkip && styles.filterPillTextActive]}>
                    {sec === 0 ? 'Off' : `${sec}s`}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                style={[styles.filterPill, (isCustomSkip || showCustomSkip) && styles.filterPillActive]}
                onPress={() => {
                  setShowCustomSkip(!showCustomSkip);
                  if (isCustomSkip) setCustomSkip(String(skipSeconds));
                }}
              >
                <Text style={[styles.filterPillText, (isCustomSkip || showCustomSkip) && styles.filterPillTextActive]}>
                  {isCustomSkip ? `${skipSeconds}s` : 'Custom'}
                </Text>
              </Pressable>
            </View>
            {showCustomSkip && (
              <View style={styles.customSkipRow}>
                <Text style={styles.customSkipValue}>{customSkip || skipSeconds}s</Text>
                <Slider
                  style={styles.customSkipSlider}
                  minimumValue={0}
                  maximumValue={60}
                  step={1}
                  value={customSkip ? parseInt(customSkip) : skipSeconds}
                  onValueChange={(val) => setCustomSkip(String(Math.round(val)))}
                  onSlidingComplete={(val) => {
                    player.setSkipIntroSeconds(Math.round(val));
                  }}
                  minimumTrackTintColor={colors.accent}
                  maximumTrackTintColor={colors.textTertiary + '40'}
                  thumbTintColor={colors.accent}
                />
              </View>
            )}
            {skipSeconds > 0 && (
              <Pressable style={styles.skipNowButton} onPress={handleSkipIntro}>
                <Text style={styles.skipNowText}>Skip +{skipSeconds}s now</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* Playlist */}
      {player.queue.length > 1 && (
        <View style={styles.playlist}>
          <Text style={styles.playlistTitle}>
            Queue · {player.queueIndex + 1}/{player.queue.length}
          </Text>
          {player.queue.map((track, idx) => {
            const isActive = idx === player.queueIndex;
            const trackTitle = track.title.includes(':')
              ? track.title.substring(track.title.indexOf(':') + 1).trim()
              : track.title;
            return (
              <Pressable
                key={`${track.id}_${track.external_id}_${idx}`}
                style={[styles.playlistRow, isActive && styles.playlistRowActive]}
                onPress={() => {
                  if (isActive) {
                    player.isPlaying ? player.pause() : player.resume();
                  } else {
                    player.setQueue(player.queue, idx, true);
                  }
                }}
              >
                <View style={styles.playlistNumber}>
                  {isActive && player.isPlaying ? (
                    <View style={styles.playlistPause}>
                      <View style={styles.playlistPauseBar} />
                      <View style={styles.playlistPauseBar} />
                    </View>
                  ) : (
                    <Text style={[styles.playlistIdx, isActive && styles.playlistIdxActive]}>
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text
                  style={[styles.playlistTrackTitle, isActive && styles.playlistTrackActive]}
                  numberOfLines={1}
                >
                  {trackTitle}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingTop: 80,
    paddingBottom: 120,
  },
  controls: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  trackInfo: {
    alignItems: 'center',
    marginBottom: 32,
  },
  trackTitle: {
    color: colors.textTertiary,
    ...typography.sleepMode,
    textAlign: 'center',
    marginBottom: 8,
  },
  trackMeta: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    textTransform: 'capitalize',
  },
  waveContainer: {
    width: '100%',
    height: 48,
    marginBottom: 16,
    paddingHorizontal: 10,
  },
  progressContainer: {
    width: '100%',
    marginBottom: 32,
  },
  progressSlider: {
    width: '100%',
    height: 30,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  timeText: {
    color: colors.textTertiary,
    fontSize: 11,
  },
  playbackControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 32,
  },
  controlButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipIcon: {
    fontSize: 24,
    color: colors.textTertiary,
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentDim + '30',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 20,
    borderTopWidth: 12,
    borderBottomWidth: 12,
    borderLeftColor: colors.accent,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginLeft: 4,
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 6,
  },
  pauseBar: {
    width: 6,
    height: 22,
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  settingsBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    marginBottom: 12,
  },
  settingButton: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  settingButtonActive: {
    backgroundColor: colors.accent + '15',
  },
  settingLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    marginTop: 2,
  },
  settingLabelActive: {
    color: colors.accent,
  },
  expandedPanel: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
    paddingVertical: 8,
  },
  filterLabel: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    marginBottom: 8,
  },
  filterOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.textTertiary,
  },
  filterPillActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accent + '15',
  },
  filterPillText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  filterPillTextActive: {
    color: colors.accent,
  },
  filterDescription: {
    color: colors.textTertiary,
    fontSize: 11,
    marginTop: 6,
  },
  skipLabel: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    marginBottom: 8,
  },
  skipNowButton: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  skipNowText: {
    color: colors.accent,
    ...typography.sourceMeta,
  },
  customSkipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    width: '100%',
    paddingHorizontal: 8,
  },
  customSkipValue: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '600',
    width: 36,
    textAlign: 'center',
  },
  customSkipSlider: {
    flex: 1,
    height: 30,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textTertiary,
    ...typography.sleepMode,
    marginBottom: 8,
  },
  emptySubtext: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
  },
  loadingText: {
    color: colors.textTertiary,
    ...typography.sleepMode,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  playlist: {
    marginTop: 32,
    paddingHorizontal: 20,
  },
  playlistTitle: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    marginBottom: 12,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  playlistRowActive: {
    backgroundColor: colors.surface,
    marginHorizontal: -12,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderBottomWidth: 0,
  },
  playlistNumber: {
    width: 28,
    alignItems: 'center',
    marginRight: 10,
  },
  playlistIdx: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
  },
  playlistIdxActive: {
    color: colors.accent,
  },
  playlistPause: {
    flexDirection: 'row',
    gap: 2,
  },
  playlistPauseBar: {
    width: 3,
    height: 12,
    backgroundColor: colors.accent,
    borderRadius: 1,
  },
  playlistTrackTitle: {
    flex: 1,
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  playlistTrackActive: {
    color: colors.accent,
  },
});
