import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, typography, spacing } from '../constants/theme';
import { CATEGORIES, type Category } from '../db/schema';
import {
  getContentByCategory,
  getAllContent,
  getAllPlaybackEvents,
  getSleepSessions,
  getRecentBookmarks,
  getContentById,
  type ContentRow,
} from '../db/queries';
import { ContentCard } from '../components/ContentCard';
import { CategoryPill } from '../components/CategoryPill';
import { BookDetailScreen } from '../components/BookDetailScreen';
import { usePlayerContext } from '../hooks/usePlayer';
import { buildTonightsMix } from '../services/recommendation';
import { formatDuration } from '../utils/format';

import { useFocusEffect } from '@react-navigation/native';

const CATEGORY_LABELS: Record<Category, string> = {
  rain: 'Rain',
  ocean: 'Ocean',
  forest: 'Forest',
  white_noise: 'White Noise',
  audiobooks: 'Audiobooks',
};

export function BrowseScreen() {
  const db = useSQLiteContext();
  const player = usePlayerContext();
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [content, setContent] = useState<Record<string, ContentRow[]>>({});
  const [tonightsMix, setTonightsMix] = useState<ContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBook, setSelectedBook] = useState<{ name: string; chapters: ContentRow[]; coverUrl: string | null } | null>(null);
  const [continueReading, setContinueReading] = useState<{ track: ContentRow; bookName: string; coverUrl: string | null }[]>([]);

  const loadContent = useCallback(async () => {
    setLoading(true);
    const byCategory: Record<string, ContentRow[]> = {};
    for (const cat of CATEGORIES) {
      byCategory[cat] = await getContentByCategory(db, cat);
    }
    setContent(byCategory);

    // Build tonight's mix
    const all = await getAllContent(db);
    const events = await getAllPlaybackEvents(db);
    const sessions = await getSleepSessions(db);
    const mix = buildTonightsMix(all, events, sessions, 10);
    setTonightsMix(mix);

    // Load continue reading (audiobooks with bookmarks in progress)
    const recentBms = await getRecentBookmarks(db, 10);
    const reading: { track: ContentRow; bookName: string; coverUrl: string | null }[] = [];
    const seenBooks = new Set<string>();
    for (const bm of recentBms) {
      if (bm.category !== 'audiobooks') continue;
      const colonIdx = bm.title.indexOf(':');
      const bookName = colonIdx > 0 ? bm.title.substring(0, colonIdx).trim() : bm.title;
      if (seenBooks.has(bookName)) continue;
      seenBooks.add(bookName);
      const track = await getContentById(db, bm.content_id);
      if (!track) continue;
      let coverUrl: string | null = null;
      if (bm.metadata) {
        try { coverUrl = JSON.parse(bm.metadata).coverUrl || null; } catch {}
      }
      reading.push({ track, bookName, coverUrl });
    }
    setContinueReading(reading);

    setLoading(false);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadContent();
    }, [loadContent])
  );

  const handlePlay = (track: ContentRow) => {
    // If tapping the currently playing track, toggle play/pause
    if (player.currentTrack?.id === track.id) {
      if (player.isPlaying) {
        player.pause();
      } else {
        player.resume();
      }
      return;
    }
    // Queue all tracks from the same category so skip next/previous works
    const categoryTracks = content[track.category] || [track];
    const idx = categoryTracks.findIndex((t) => t.id === track.id);
    player.setQueue(categoryTracks, idx >= 0 ? idx : 0);
  };

  const handlePlayMix = () => {
    if (tonightsMix.length > 0) {
      player.setQueue(tonightsMix);
    }
  };

  // Group audiobooks by book title (extract book name before the colon)
  // Returns entries sorted by newest book first, chapters in order within each book
  const groupAudiobooks = (items: ContentRow[]) => {
    const groups: Record<string, ContentRow[]> = {};
    for (const item of items) {
      const colonIdx = item.title.indexOf(':');
      const bookName = colonIdx > 0 ? item.title.substring(0, colonIdx).trim() : item.title;
      if (!groups[bookName]) groups[bookName] = [];
      groups[bookName].push(item);
    }
    // Sort books by newest first (highest id of first chapter = most recently added)
    const sorted = Object.entries(groups).sort(
      ([, a], [, b]) => b[0].id - a[0].id,
    );
    return Object.fromEntries(sorted);
  };

  const getBookCover = (chapters: ContentRow[]): string | null => {
    for (const ch of chapters) {
      if (ch.metadata) {
        try {
          const meta = JSON.parse(ch.metadata);
          if (meta.coverUrl) return meta.coverUrl;
        } catch {}
      }
    }
    return null;
  };

  const categoriesToShow = selectedCategory
    ? [selectedCategory]
    : (['audiobooks', ...CATEGORIES.filter((c) => c !== 'audiobooks')] as Category[]).filter(
        (cat) => (content[cat]?.length ?? 0) > 0,
      );

  if (selectedBook) {
    return (
      <BookDetailScreen
        bookName={selectedBook.name}
        chapters={selectedBook.chapters}
        coverUrl={selectedBook.coverUrl}
        onBack={() => setSelectedBook(null)}
        onDeleted={() => {
          setSelectedBook(null);
          loadContent();
        }}
      />
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.header}>Nightune</Text>

      {tonightsMix.length > 0 && (
        <Pressable style={styles.mixCard} onPress={handlePlayMix}>
          <Text style={styles.mixTitle}>Tonight's Mix</Text>
          <Text style={styles.mixSubtitle}>
            Based on your listening history
          </Text>
          <View style={styles.mixButton}>
            <Text style={styles.mixButtonText}>Play Mix</Text>
          </View>
        </Pressable>
      )}

      {tonightsMix.length === 0 && (
        <View style={styles.mixCard}>
          <Text style={styles.mixTitle}>Tonight's Mix</Text>
          <Text style={styles.mixSubtitle}>
            Play a few nights and we'll build your mix.
          </Text>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pills}>
        <CategoryPill
          label="All"
          selected={selectedCategory === null}
          onPress={() => setSelectedCategory(null)}
        />
        {CATEGORIES.map((cat) => (
          <CategoryPill
            key={cat}
            label={CATEGORY_LABELS[cat]}
            selected={selectedCategory === cat}
            onPress={() => setSelectedCategory(cat === selectedCategory ? null : cat)}
          />
        ))}
      </ScrollView>

      {continueReading.length > 0 && selectedCategory == null && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Continue Reading</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {continueReading.map(({ track, bookName, coverUrl }) => (
              <Pressable
                key={track.id}
                style={styles.continueCard}
                onPress={() => {
                  // Find all chapters of this book and open detail view
                  const allAudiobooks = content['audiobooks'] || [];
                  const bookChapters = allAudiobooks.filter((c) => {
                    const colonIdx = c.title.indexOf(':');
                    const name = colonIdx > 0 ? c.title.substring(0, colonIdx).trim() : c.title;
                    return name === bookName;
                  });
                  if (bookChapters.length > 0) {
                    setSelectedBook({ name: bookName, chapters: bookChapters, coverUrl });
                  } else {
                    handlePlay(track);
                  }
                }}
              >
                {coverUrl ? (
                  <Image source={{ uri: coverUrl }} style={styles.continueCover} />
                ) : (
                  <View style={[styles.continueCover, styles.continueCoverPlaceholder]}>
                    <Text style={{ fontSize: 20 }}>📖</Text>
                  </View>
                )}
                <Text style={styles.continueTitle} numberOfLines={2}>{bookName}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {categoriesToShow.map((cat) => {
        const items = content[cat] || [];
        if (items.length === 0) return null;

        // Audiobooks: show book cards, expand chapters on tap
        if (cat === 'audiobooks') {
          const books = groupAudiobooks(items);
          const bookEntries = Object.entries(books);

          if (selectedCategory == null) {
            // "All" view: horizontal scroll of book cards
            return (
              <View key={cat} style={styles.section}>
                <Text style={styles.sectionHeader}>{CATEGORY_LABELS[cat]}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {bookEntries.map(([bookName, chapters]) => {
                    const totalDuration = formatDuration(
                      chapters.reduce((sum, c) => sum + (c.duration_seconds || 0), 0),
                    );
                    const isPlayingBook = chapters.some((c) => player.currentTrack?.id === c.id);
                    const coverUrl = getBookCover(chapters);
                    return (
                      <Pressable
                        key={bookName}
                        style={[styles.bookCard, isPlayingBook && styles.bookCardActive]}
                        onPress={() => setSelectedBook({ name: bookName, chapters, coverUrl })}
                      >
                        {coverUrl ? (
                          <Image source={{ uri: coverUrl }} style={styles.bookCover} />
                        ) : (
                          <View style={styles.bookCardPlay}>
                            {isPlayingBook && player.isPlaying ? (
                              <View style={styles.bookCardPause}>
                                <View style={styles.bookCardPauseBar} />
                                <View style={styles.bookCardPauseBar} />
                              </View>
                            ) : (
                              <View style={styles.bookCardTriangle} />
                            )}
                          </View>
                        )}
                        <Text style={styles.bookCardTitle} numberOfLines={2}>{bookName}</Text>
                        <Text style={styles.bookCardMeta}>
                          {chapters.length} ch · {totalDuration}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            );
          }

          // Category selected: grid of book cards
          return (
            <View key={cat} style={styles.section}>
              <Text style={styles.sectionHeader}>{CATEGORY_LABELS[cat]}</Text>
              <View style={styles.grid}>
                {bookEntries.map(([bookName, chapters]) => {
                  const totalMin = Math.round(
                    chapters.reduce((sum, c) => sum + (c.duration_seconds || 0), 0) / 60,
                  );
                  const isPlayingBook = chapters.some((c) => player.currentTrack?.id === c.id);
                  const coverUrl = getBookCover(chapters);
                  return (
                    <Pressable
                      key={bookName}
                      style={[styles.bookCard, isPlayingBook && styles.bookCardActive]}
                      onPress={() => setSelectedBook({ name: bookName, chapters, coverUrl })}
                    >
                      {coverUrl ? (
                        <Image source={{ uri: coverUrl }} style={styles.bookCover} />
                      ) : (
                        <View style={styles.bookCardPlay}>
                          {isPlayingBook && player.isPlaying ? (
                            <View style={styles.bookCardPause}>
                              <View style={styles.bookCardPauseBar} />
                              <View style={styles.bookCardPauseBar} />
                            </View>
                          ) : (
                            <View style={styles.bookCardTriangle} />
                          )}
                        </View>
                      )}
                      <Text style={styles.bookCardTitle} numberOfLines={2}>{bookName}</Text>
                      <Text style={styles.bookCardMeta}>
                        {chapters.length} ch · {totalMin}m
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        }

        // When a specific category is selected, show cards in a grid
        if (selectedCategory != null) {
          return (
            <View key={cat} style={styles.section}>
              <Text style={styles.sectionHeader}>{CATEGORY_LABELS[cat]}</Text>
              <View style={styles.grid}>
                {items.map((item) => (
                  <ContentCard
                    key={item.id}
                    content={item}
                    isPlaying={player.isPlaying}
                    isLoading={player.isLoading}
                    isCurrentTrack={player.currentTrack?.id === item.id}
                    onPress={handlePlay}
                  />
                ))}
              </View>
            </View>
          );
        }

        // "All" view: horizontal scroll per category
        return (
          <View key={cat} style={styles.section}>
            <Text style={styles.sectionHeader}>{CATEGORY_LABELS[cat]}</Text>
            <FlatList
              data={items}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <ContentCard
                  content={item}
                  isPlaying={player.isPlaying}
                  isLoading={player.isLoading}
                  isCurrentTrack={player.currentTrack?.id === item.id}
                  onPress={handlePlay}
                />
              )}
            />
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 60,
    paddingBottom: 20,
  },
  mixCard: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.screenPadding,
    borderRadius: 12,
    padding: 20,
    marginBottom: spacing.sectionGap,
  },
  mixTitle: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
    marginBottom: 8,
  },
  mixSubtitle: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  mixButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 24,
    alignSelf: 'flex-start',
    marginTop: 16,
  },
  mixButtonText: {
    color: colors.background,
    ...typography.sourceMeta,
    fontWeight: '600',
  },
  pills: {
    paddingHorizontal: spacing.screenPadding,
    marginBottom: spacing.sectionGap,
    maxHeight: 44,
  },
  section: {
    marginBottom: spacing.sectionGap,
  },
  sectionHeader: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
    paddingHorizontal: spacing.screenPadding,
    marginBottom: 12,
  },
  continueCard: {
    width: 100,
    marginRight: 12,
    alignItems: 'center',
  },
  continueCover: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginBottom: 8,
  },
  continueCoverPlaceholder: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueTitle: {
    color: colors.textPrimary,
    ...typography.sourceMeta,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.cardGap,
  },
  bookCard: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.cardGap,
    width: 140,
    marginRight: spacing.cardGap,
    minHeight: 100,
    justifyContent: 'space-between',
  },
  bookCardActive: {
    borderWidth: 1,
    borderColor: colors.accentDim,
  },
  bookCover: {
    width: '100%',
    height: 80,
    borderRadius: 4,
    marginBottom: 8,
  },
  bookCardPlay: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    marginBottom: 8,
  },
  bookCardTriangle: {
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
  bookCardPause: {
    flexDirection: 'row',
    gap: 4,
  },
  bookCardPauseBar: {
    width: 5,
    height: 18,
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  bookCardTitle: {
    color: colors.textPrimary,
    ...typography.trackTitle,
    marginBottom: 8,
  },
  bookCardMeta: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
});
