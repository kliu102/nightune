import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  SectionList,
  StyleSheet,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from '@react-navigation/native';
import { colors, typography, spacing } from '../constants/theme';
import {
  getSleepSessions,
  getContentById,
  getPlayHistory,
  type SleepSessionRow,
  type PlayHistoryRow,
} from '../db/queries';
import { formatDuration } from '../utils/format';
import { usePlayerContext } from '../hooks/usePlayer';

type Tab = 'history' | 'sleep';

interface SessionWithContent extends SleepSessionRow {
  contentTitle?: string;
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function groupByDate(items: PlayHistoryRow[]): { title: string; data: PlayHistoryRow[] }[] {
  const groups: Record<string, PlayHistoryRow[]> = {};
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();

  for (const item of items) {
    const date = new Date(item.last_played);
    const dateStr = date.toDateString();
    let label: string;
    if (dateStr === today) label = 'Today';
    else if (dateStr === yesterday) label = 'Yesterday';
    else label = date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

    if (!groups[label]) groups[label] = [];
    groups[label].push(item);
  }

  return Object.entries(groups).map(([title, data]) => ({ title, data }));
}

export function ProfileScreen() {
  const db = useSQLiteContext();
  const player = usePlayerContext();
  const [tab, setTab] = useState<Tab>('history');
  const [playHistory, setPlayHistory] = useState<PlayHistoryRow[]>([]);
  const [sessions, setSessions] = useState<SessionWithContent[]>([]);

  const loadData = useCallback(async () => {
    const history = await getPlayHistory(db, 100);
    setPlayHistory(history);

    const raw = await getSleepSessions(db, 30);
    const withContent: SessionWithContent[] = [];
    for (const session of raw) {
      let contentTitle: string | undefined;
      if (session.last_content_id) {
        const c = await getContentById(db, session.last_content_id);
        contentTitle = c?.title;
      }
      withContent.push({ ...session, contentTitle });
    }
    setSessions(withContent);
  }, [db]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const renderStars = (rating: number | null) => {
    if (rating == null) return '—';
    return '★'.repeat(rating) + '☆'.repeat(5 - rating);
  };

  const handlePlayFromHistory = (item: PlayHistoryRow) => {
    if (!item.source_url) return;
    // Check if it's in our library
    (async () => {
      const rows = await db.getAllAsync<{ id: number }>('SELECT id FROM content WHERE preview_url = ? OR external_id = ? LIMIT 1', item.source_url, item.source_url);
      if (rows.length > 0) {
        const track = await getContentById(db, rows[0].id);
        if (track) {
          if (player.currentTrack?.id === track.id) {
            player.isPlaying ? player.pause() : player.resume();
          } else {
            player.setQueue([track]);
          }
          return;
        }
      }
      // Not in library — create temp track
      const tempTrack = {
        id: -1,
        source_id: 0,
        external_id: item.source_url || '',
        title: item.title,
        category: item.category as any,
        duration_seconds: null,
        preview_url: item.source_url,
        metadata: null,
        added_at: '',
      };
      if (player.currentTrack?.external_id === item.source_url) {
        player.isPlaying ? player.pause() : player.resume();
      } else {
        player.setQueue([tempTrack]);
      }
    })();
  };

  const historyGroups = groupByDate(playHistory);

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Profile</Text>

      <View style={styles.tabRow}>
        <Pressable
          style={[styles.tab, tab === 'history' && styles.tabActive]}
          onPress={() => setTab('history')}
        >
          <Text style={[styles.tabText, tab === 'history' && styles.tabTextActive]}>
            Play History
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, tab === 'sleep' && styles.tabActive]}
          onPress={() => setTab('sleep')}
        >
          <Text style={[styles.tabText, tab === 'sleep' && styles.tabTextActive]}>
            Sleep History
          </Text>
        </Pressable>
      </View>

      {tab === 'history' && (
        playHistory.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No play history yet.</Text>
            <Text style={styles.emptySubtext}>
              Start listening to build your history.
            </Text>
          </View>
        ) : (
          <SectionList
            sections={historyGroups}
            keyExtractor={(item) => `${item.title}_${item.last_played}`}
            renderSectionHeader={({ section }) => (
              <Text style={styles.sectionHeader}>{section.title}</Text>
            )}
            renderItem={({ item }) => {
              const isPlaying = player.currentTrack?.title === item.title && player.isPlaying;
              return (
                <Pressable style={styles.historyRow} onPress={() => handlePlayFromHistory(item)}>
                  <View style={styles.historyPlayIcon}>
                    {isPlaying ? (
                      <View style={styles.pauseIcon}>
                        <View style={styles.pauseBar} />
                        <View style={styles.pauseBar} />
                      </View>
                    ) : (
                      <View style={styles.playIcon} />
                    )}
                  </View>
                  <View style={styles.historyInfo}>
                    <Text style={[styles.historyTitle, isPlaying && styles.historyTitleActive]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {item.category.replace('_', ' ')} · {formatRelativeDate(item.last_played)}
                      {item.play_count > 1 ? ` · ${item.play_count} plays` : ''}
                    </Text>
                  </View>
                </Pressable>
              );
            }}
            contentContainerStyle={styles.listContent}
          />
        )
      )}

      {tab === 'sleep' && (
        sessions.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No sleep data yet.</Text>
            <Text style={styles.emptySubtext}>
              Use Nightune tonight to start tracking.
            </Text>
          </View>
        ) : (
          <SectionList
            sections={[{ title: 'Sleep Sessions', data: sessions }]}
            keyExtractor={(item) => String(item.id)}
            renderSectionHeader={() => null}
            renderItem={({ item }) => (
              <View style={styles.sessionRow}>
                <View style={styles.sessionInfo}>
                  <Text style={styles.sessionDate}>{item.date}</Text>
                  {item.contentTitle && (
                    <Text style={styles.sessionContent} numberOfLines={1}>
                      {item.contentTitle}
                    </Text>
                  )}
                </View>
                <Text style={styles.sessionRating}>
                  {renderStars(item.rating)}
                </Text>
              </View>
            )}
            contentContainerStyle={styles.listContent}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 60,
  },
  header: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
    paddingHorizontal: spacing.screenPadding,
    marginBottom: 16,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.screenPadding,
    marginBottom: 16,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.textTertiary,
  },
  tabActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accent + '15',
  },
  tabText: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  tabTextActive: {
    color: colors.accent,
  },
  listContent: {
    paddingBottom: 100,
  },
  sectionHeader: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: colors.background,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  historyPlayIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  playIcon: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftColor: colors.accentDim,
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
    height: 12,
    backgroundColor: colors.accent,
    borderRadius: 1,
  },
  historyInfo: {
    flex: 1,
  },
  historyTitle: {
    color: colors.textPrimary,
    ...typography.trackTitle,
    marginBottom: 2,
  },
  historyTitleActive: {
    color: colors.accent,
  },
  historyMeta: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    textTransform: 'capitalize',
  },
  emptyState: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    ...typography.trackTitle,
    marginBottom: 8,
  },
  emptySubtext: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
  },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  sessionInfo: {
    flex: 1,
    marginRight: 12,
  },
  sessionDate: {
    color: colors.textPrimary,
    ...typography.sourceMeta,
  },
  sessionContent: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    marginTop: 2,
  },
  sessionRating: {
    color: colors.accent,
    fontSize: 14,
  },
});
