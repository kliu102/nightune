import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, typography, spacing } from '../constants/theme';
import { formatDuration } from '../utils/format';
import { usePlayerContext } from '../hooks/usePlayer';
import { isDownloaded, downloadAudio, deleteAudio } from '../services/downloads';
import { getBookmarksForIds, type BookmarkRow } from '../db/queries';
import type { ContentRow } from '../db/queries';

interface Props {
  bookName: string;
  chapters: ContentRow[];
  coverUrl: string | null;
  onBack: () => void;
  onDeleted: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function BookDetailScreen({ bookName, chapters, coverUrl, onBack, onDeleted }: Props) {
  const db = useSQLiteContext();
  const player = usePlayerContext();
  const [downloadStatus, setDownloadStatus] = useState<Record<number, boolean>>({});
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [bookmarks, setBookmarks] = useState<Record<number, BookmarkRow>>({});

  // Load bookmarks for all chapters
  useEffect(() => {
    (async () => {
      const ids = chapters.map((c) => c.id);
      const bms = await getBookmarksForIds(db, ids);
      const map: Record<number, BookmarkRow> = {};
      for (const bm of bms) map[bm.content_id] = bm;
      setBookmarks(map);
    })();
  }, [chapters, db, player.currentTrack, player.isPlaying]);

  const completedCount = Object.values(bookmarks).filter((b) => b.completed).length;
  const progressPercent = chapters.length > 0 ? Math.round((completedCount / chapters.length) * 100) : 0;

  const totalDuration = formatDuration(
    chapters.reduce((sum, c) => sum + (c.duration_seconds || 0), 0),
  );

  const isBundled = chapters.some((c) => c.preview_url === 'bundled');
  const downloadedCount = Object.values(downloadStatus).filter(Boolean).length;
  const allDownloaded = downloadedCount === chapters.length;

  // Check download status for each chapter
  useEffect(() => {
    (async () => {
      const status: Record<number, boolean> = {};
      for (const ch of chapters) {
        if (ch.preview_url === 'bundled') {
          status[ch.id] = true;
        } else {
          status[ch.id] = isDownloaded(ch.id);
        }
      }
      setDownloadStatus(status);
    })();
  }, [chapters]);

  const handlePlayAll = () => {
    player.setQueue(chapters, 0, true);
  };

  const handlePlayChapter = (chapter: ContentRow) => {
    if (player.currentTrack?.id === chapter.id) {
      if (player.isPlaying) {
        player.pause();
      } else {
        player.resume();
      }
      return;
    }
    const idx = chapters.indexOf(chapter);
    player.setQueue(chapters, idx, true);
  };

  const handleDownloadAll = useCallback(async () => {
    setDownloading(true);
    for (const ch of chapters) {
      if (ch.preview_url && ch.preview_url !== 'bundled' && !downloadStatus[ch.id]) {
        try {
          await downloadAudio(ch.id, ch.preview_url);
          setDownloadStatus((prev) => ({ ...prev, [ch.id]: true }));
        } catch (e) {
          console.warn('Failed to download chapter:', ch.title, e);
        }
      }
    }
    setDownloading(false);
  }, [chapters, downloadStatus]);

  const handleDownloadChapter = useCallback(async (chapter: ContentRow) => {
    if (!chapter.preview_url || chapter.preview_url === 'bundled') return;
    if (downloadStatus[chapter.id]) return;
    try {
      await downloadAudio(chapter.id, chapter.preview_url);
      setDownloadStatus((prev) => ({ ...prev, [chapter.id]: true }));
    } catch (e) {
      console.warn('Failed to download:', chapter.title, e);
    }
  }, [downloadStatus]);

  const handleDeleteBook = useCallback(() => {
    Alert.alert(
      'Delete Book',
      `Remove "${bookName}" and all its chapters from your library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            // Stop if playing a chapter from this book
            if (chapters.some((c) => player.currentTrack?.id === c.id)) {
              player.stop();
            }
            // Delete downloaded files
            for (const ch of chapters) {
              if (ch.preview_url !== 'bundled') {
                deleteAudio(ch.id);
              }
            }
            // Delete from database
            for (const ch of chapters) {
              await db.runAsync('DELETE FROM bookmarks WHERE content_id = ?', ch.id);
              await db.runAsync('DELETE FROM playback_events WHERE content_id = ?', ch.id);
              await db.runAsync('DELETE FROM ratings WHERE content_id = ?', ch.id);
              await db.runAsync('DELETE FROM content WHERE id = ?', ch.id);
            }
            setDeleting(false);
            onDeleted();
          },
        },
      ],
    );
  }, [bookName, chapters, db, player, onDeleted]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backButton}>
          <Text style={styles.backText}>‹ Books</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.bookInfo}>
          {coverUrl && (
            <Image source={{ uri: coverUrl }} style={styles.coverImage} />
          )}
          <Text style={styles.bookTitle}>{bookName}</Text>
          <Text style={styles.bookMeta}>
            {chapters.length} chapter{chapters.length !== 1 ? 's' : ''} · {totalDuration}
            {completedCount > 0 && ` · ${completedCount}/${chapters.length} completed (${progressPercent}%)`}
          </Text>

          {completedCount > 0 && (
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
            </View>
          )}

          <View style={styles.actionRow}>
            <Pressable style={styles.playAllButton} onPress={handlePlayAll}>
              <View style={styles.playAllTriangle} />
              <Text style={styles.playAllText}>Play All</Text>
            </Pressable>

            {!isBundled && !allDownloaded && (
              <Pressable
                style={[styles.downloadButton, downloading && styles.downloadButtonDisabled]}
                onPress={handleDownloadAll}
                disabled={downloading}
              >
                {downloading ? (
                  <ActivityIndicator color={colors.accent} size="small" />
                ) : (
                  <Text style={styles.downloadButtonText}>
                    ↓ Download{downloadedCount > 0 ? ` (${downloadedCount}/${chapters.length})` : ''}
                  </Text>
                )}
              </Pressable>
            )}

            {!isBundled && allDownloaded && (
              <Text style={styles.downloadedLabel}>Downloaded</Text>
            )}
          </View>

          <Pressable
            style={styles.deleteButton}
            onPress={handleDeleteBook}
            disabled={deleting}
          >
            <Text style={styles.deleteButtonText}>
              {deleting ? 'Deleting...' : 'Remove Book'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.chapterList}>
          {chapters.map((chapter, idx) => {
            const chapterName = chapter.title.includes(':')
              ? chapter.title.substring(chapter.title.indexOf(':') + 1).trim()
              : chapter.title;
            const isActive = player.currentTrack?.id === chapter.id;
            const durationDisplay = chapter.duration_seconds
              ? formatTime(chapter.duration_seconds)
              : null;
            const bookmark = bookmarks[chapter.id];
            const isCompleted = bookmark?.completed === 1;
            const downloaded = downloadStatus[chapter.id];

            return (
              <Pressable
                key={chapter.id}
                style={[styles.chapterRow, isActive && styles.chapterRowActive]}
                onPress={() => handlePlayChapter(chapter)}
              >
                <View style={styles.chapterNumber}>
                  {isActive && player.isLoading ? (
                    <ActivityIndicator color={colors.accent} size="small" />
                  ) : isActive && player.isPlaying ? (
                    <View style={styles.pauseIcon}>
                      <View style={styles.pauseBar} />
                      <View style={styles.pauseBar} />
                    </View>
                  ) : isCompleted ? (
                    <Text style={styles.completedCheck}>✓</Text>
                  ) : (
                    <Text style={[styles.chapterIdx, isActive && styles.chapterIdxActive]}>
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <View style={styles.chapterInfo}>
                  <Text
                    style={[styles.chapterTitle, isActive && styles.chapterTitleActive]}
                    numberOfLines={2}
                  >
                    {chapterName}
                  </Text>
                  {isActive ? (
                    <View style={styles.progressRow}>
                      <Text style={styles.progressTime}>
                        {formatTime(player.positionSeconds)}
                      </Text>
                      <Slider
                        style={styles.progressSlider}
                        minimumValue={0}
                        maximumValue={player.durationSeconds || 1}
                        value={player.positionSeconds}
                        onSlidingComplete={(val) => player.seekTo(val)}
                        minimumTrackTintColor={colors.accent}
                        maximumTrackTintColor={colors.textTertiary + '40'}
                        thumbTintColor={colors.accent}
                      />
                      <Text style={styles.progressTime}>
                        {formatTime(player.durationSeconds)}
                      </Text>
                    </View>
                  ) : durationDisplay != null ? (
                    <Text style={styles.chapterDuration}>{durationDisplay}</Text>
                  ) : null}
                </View>
                {!isBundled && (
                  <Pressable
                    style={styles.chapterDownload}
                    onPress={() => downloaded ? null : handleDownloadChapter(chapter)}
                    hitSlop={8}
                  >
                    <Text style={[styles.downloadDot, downloaded && styles.downloadDotDone]}>
                      {downloaded ? '✓' : '↓'}
                    </Text>
                  </Pressable>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 8,
  },
  backButton: {
    paddingVertical: 8,
  },
  backText: {
    color: colors.accent,
    fontSize: 16,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  bookInfo: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 24,
    alignItems: 'center',
  },
  coverImage: {
    width: 160,
    height: 160,
    borderRadius: 8,
    marginBottom: 16,
  },
  bookTitle: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  bookMeta: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    marginBottom: 12,
  },
  progressBarContainer: {
    height: 3,
    backgroundColor: colors.textTertiary + '40',
    borderRadius: 2,
    marginBottom: 16,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  playAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 10,
  },
  playAllTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftColor: colors.background,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginLeft: 2,
  },
  playAllText: {
    color: colors.background,
    ...typography.trackTitle,
    fontWeight: '600',
  },
  downloadButton: {
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  downloadButtonDisabled: {
    borderColor: colors.textTertiary,
  },
  downloadButtonText: {
    color: colors.accent,
    ...typography.sourceMeta,
  },
  downloadedLabel: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  deleteButton: {
    alignSelf: 'flex-start',
  },
  deleteButtonText: {
    color: colors.error,
    ...typography.sourceMeta,
  },
  chapterList: {
    paddingHorizontal: spacing.screenPadding,
  },
  chapterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  chapterRowActive: {
    backgroundColor: colors.surface,
    marginHorizontal: -spacing.screenPadding,
    paddingHorizontal: spacing.screenPadding,
    borderRadius: 8,
    borderBottomWidth: 0,
  },
  chapterNumber: {
    width: 32,
    alignItems: 'center',
    marginRight: 12,
  },
  chapterIdx: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  chapterIdxActive: {
    color: colors.accent,
  },
  completedCheck: {
    color: colors.accent,
    fontSize: 16,
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 3,
  },
  pauseBar: {
    width: 4,
    height: 14,
    backgroundColor: colors.accent,
    borderRadius: 1,
  },
  chapterInfo: {
    flex: 1,
  },
  chapterTitle: {
    color: colors.textPrimary,
    ...typography.trackTitle,
    marginBottom: 2,
  },
  chapterTitleActive: {
    color: colors.accent,
  },
  chapterDuration: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  progressSlider: {
    flex: 1,
    height: 24,
  },
  progressTime: {
    color: colors.textTertiary,
    fontSize: 11,
    minWidth: 32,
  },
  chapterDownload: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  downloadDot: {
    color: colors.accent,
    fontSize: 14,
  },
  downloadDotDone: {
    color: colors.textTertiary,
  },
});
