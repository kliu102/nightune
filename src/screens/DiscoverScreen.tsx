import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  Image,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors, typography, spacing } from '../constants/theme';
import { getSourceId, insertContent } from '../db/queries';
import {
  searchSounds,
  getPreviewUrl,
  setFreesoundApiKey,
  getFreesoundApiKey,
  type FreesoundResult,
} from '../services/freesound';
import { searchAudiobooks, getChapters, type LibrivoxBook } from '../services/librivox';
import { browseByGenre, getArchiveChapters, GENRES, type ArchiveBook } from '../services/archive';
import { getPopularBooks, getNewArrivals, searchByLanguage, getCuratedCollection, archiveSearchPaginated, LANGUAGES, CURATED_COLLECTIONS } from '../services/discover';
import { cacheGet, cacheSet, CACHE_TTL } from '../services/cache';
import { usePlayerContext } from '../hooks/usePlayer';
import { DiscoverChapterList } from '../components/DiscoverChapterList';
import { formatDuration } from '../utils/format';
import type { ContentRow } from '../db/queries';
import type { Category } from '../db/schema';
import type { AudiobookInfo, AudiobookChapter } from '../types/audiobook';

// Set API key from environment or keep empty (sounds search disabled without it)
if (!getFreesoundApiKey()) {
  const key = process.env.EXPO_PUBLIC_FREESOUND_API_KEY;
  if (key) setFreesoundApiKey(key);
}

type SourceTab = 'sounds' | 'books';

function BookResultRow({ book, coverUrl, onPress }: { book: { title: string; subtitle: string }; coverUrl: string | null | undefined; onPress: () => void }) {
  return (
    <Pressable style={styles.resultRow} onPress={onPress}>
      {coverUrl ? (
        <Image source={{ uri: coverUrl }} style={styles.resultCover} />
      ) : (
        <View style={styles.resultCoverPlaceholder}>
          <Text style={styles.resultCoverIcon}>📖</Text>
        </View>
      )}
      <View style={styles.resultInfo}>
        <Text style={styles.resultTitle} numberOfLines={2}>{book.title}</Text>
        <Text style={styles.resultMeta}>{book.subtitle}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

export function DiscoverScreen() {
  const db = useSQLiteContext();
  const player = usePlayerContext();
  const [sourceTab, setSourceTab] = useState<SourceTab>('books');
  const [query, setQuery] = useState('');
  const [soundResults, setSoundResults] = useState<FreesoundResult[]>([]);

  // Unified book results (from search or genre browse)
  const [bookList, setBookList] = useState<{ id: string; title: string; subtitle: string; coverUrl: string | null; source: 'librivox' | 'archive'; raw: any }[]>([]);
  const [selectedBook, setSelectedBook] = useState<AudiobookInfo | null>(null);

  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeGenre, setActiveGenre] = useState<string | null>(null);
  const [addingIds, setAddingIds] = useState<Set<string>>(new Set());
  const [existingUrls, setExistingUrls] = useState<Set<string>>(new Set());
  const [popularBooks, setPopularBooks] = useState<ArchiveBook[]>([]);
  const [newArrivals, setNewArrivals] = useState<ArchiveBook[]>([]);
  const [featuredLoaded, setFeaturedLoaded] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
  const [curatedBooks, setCuratedBooks] = useState<Record<string, ArchiveBook[]>>({});
  const [expandedShelf, setExpandedShelf] = useState<{ title: string; query: string; sort: string } | null>(null);
  const [expandedBooks, setExpandedBooks] = useState<ArchiveBook[]>([]);
  const [expandedLoading, setExpandedLoading] = useState(false);
  const [expandedHasMore, setExpandedHasMore] = useState(true);

  const wasFocusedRef = useRef(false);
  const navigation = useNavigation();

  // Load existing content URLs to check duplicates
  const refreshExisting = useCallback(async () => {
    const rows = await db.getAllAsync<{ external_id: string }>('SELECT external_id FROM content');
    setExistingUrls(new Set(rows.map((r) => r.external_id)));
  }, [db]);

  // Reset when tapping Discover tab while already on it
  useEffect(() => {
    const unsubscribe = navigation.addListener('tabPress', () => {
      if (wasFocusedRef.current) {
        setQuery('');
        setSoundResults([]);
        setBookList([]);
        setSelectedBook(null);
        setActiveGenre(null);
        setHasSearched(false);
        setExpandedShelf(null);
        setExpandedBooks([]);
        setExpandedHasMore(true);
      }
    });
    return unsubscribe;
  }, [navigation]);

  useFocusEffect(useCallback(() => {
    refreshExisting();
    wasFocusedRef.current = true;
    // Load featured sections once
    if (!featuredLoaded) {
      setFeaturedLoaded(true);
      getPopularBooks(10).then(setPopularBooks).catch(() => {});
      getNewArrivals(10).then(setNewArrivals).catch(() => {});
      for (const col of CURATED_COLLECTIONS) {
        getCuratedCollection(col.name, col.query, 10).then((books) => {
          setCuratedBooks((prev) => ({ ...prev, [col.name]: books }));
        }).catch(() => {});
      }
    }
    return () => { wasFocusedRef.current = false; };
  }, [refreshExisting]));

  // --- Expanded Shelf ---

  const PAGE_SIZE = 30;

  const handleSeeAll = useCallback(async (title: string, query: string, sort: string) => {
    setLoading(true);
    try {
      const books = await archiveSearchPaginated(query, sort, PAGE_SIZE, 0);
      setExpandedBooks(books);
      setExpandedShelf({ title, query, sort });
      setExpandedHasMore(books.length >= PAGE_SIZE);
    } catch {}
    setLoading(false);
  }, []);

  const handleLoadMore = useCallback(async () => {
    if (!expandedShelf || expandedLoading || !expandedHasMore) return;
    setExpandedLoading(true);
    try {
      const more = await archiveSearchPaginated(expandedShelf.query, expandedShelf.sort, PAGE_SIZE, expandedBooks.length);
      setExpandedBooks((prev) => {
        const existing = new Set(prev.map((b) => b.identifier));
        const unique = more.filter((b) => !existing.has(b.identifier));
        return [...prev, ...unique];
      });
      setExpandedHasMore(more.length >= PAGE_SIZE);
    } catch {}
    setExpandedLoading(false);
  }, [expandedShelf, expandedBooks.length, expandedLoading, expandedHasMore]);

  // --- Search ---

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    setHasSearched(true);
    setSelectedBook(null);
    setActiveGenre(null);

    try {
      if (sourceTab === 'sounds') {
        const results = await searchSounds(query, { pageSize: 20 });
        setSoundResults(results);
        setBookList([]);
      } else {
        const results = await searchAudiobooks(query, 15);
        const filtered = results.filter((b) => {
          const time = b.totaltime?.trim();
          return parseInt(b.num_sections) > 0 && !!time && time !== '00:00:00';
        });

        // Build unified book list
        const list = filtered.map((b) => ({
          id: b.id,
          title: b.title,
          subtitle: `${b.totaltime} · ${b.authors?.map((a) => `${a.first_name} ${a.last_name}`).join(', ') || 'Unknown'}`,
          coverUrl: null as string | null,
          source: 'librivox' as const,
          raw: b,
        }));
        setBookList(list);
        setSoundResults([]);

        // Fetch covers in parallel
        const coverPromises = filtered.map(async (book) => {
          try {
            const cached = await cacheGet<string>(`cover:${book.url_rss}`);
            if (cached) return { id: book.id, url: cached };
            const result = await getChapters(book.url_rss);
            return { id: book.id, url: result.coverUrl };
          } catch { return { id: book.id, url: null }; }
        });
        Promise.all(coverPromises).then((covers) => {
          setBookList((prev) => prev.map((b) => {
            const cover = covers.find((c) => c.id === b.id);
            return cover?.url ? { ...b, coverUrl: cover.url } : b;
          }));
        });
      }
    } catch (e) {
      console.warn('Search failed:', e);
      Alert.alert('Search Failed', 'Check your connection and try again.');
    }
    setLoading(false);
  }, [query, sourceTab]);

  // --- Genre Browse ---

  const handleBrowseGenre = useCallback(async (subject: string) => {
    setActiveGenre(subject);
    setLoading(true);
    setSelectedBook(null);
    setBookList([]);
    setSoundResults([]);
    try {
      const books = await browseByGenre(subject, 20);
      setBookList(books.map((b) => ({
        id: b.identifier,
        title: b.title,
        subtitle: `${b.runtime} · ${b.creator}`,
        coverUrl: b.coverUrl,
        source: 'archive' as const,
        raw: b,
      })));
    } catch (e) {
      console.warn('Browse failed:', e);
    }
    setLoading(false);
  }, []);

  // --- View Book Chapters ---

  const handleViewBook = useCallback(async (bookItem: typeof bookList[0]) => {
    setLoading(true);
    try {
      if (bookItem.source === 'librivox') {
        const book = bookItem.raw as LibrivoxBook;
        const result = await getChapters(book.url_rss);
        const coverUrl = result.coverUrl || bookItem.coverUrl;
        setSelectedBook({
          id: book.id,
          title: book.title,
          author: book.authors?.map((a) => `${a.first_name} ${a.last_name}`).join(', ') || 'Unknown',
          description: book.description || '',
          totalTime: book.totaltime,
          coverUrl,
          chapters: result.chapters,
          source: 'librivox',
        });
      } else {
        const book = bookItem.raw as ArchiveBook;
        const chapters = await getArchiveChapters(book.identifier);
        setSelectedBook({
          id: book.identifier,
          title: book.title,
          author: book.creator,
          description: book.description,
          totalTime: book.runtime,
          coverUrl: book.coverUrl,
          chapters,
          source: 'archive',
        });
      }
    } catch (e) {
      console.warn('Failed to load chapters:', e);
      Alert.alert('Error', 'Failed to load chapters.');
    }
    setLoading(false);
  }, []);

  // --- Add Chapter ---

  const handleAddChapter = useCallback(async (chapter: AudiobookChapter) => {
    if (!selectedBook) return;
    const key = `chapter_${chapter.url}`;
    setAddingIds((prev) => new Set(prev).add(key));
    try {
      const sourceId = await getSourceId(db, 'librivox');
      await insertContent(
        db,
        sourceId,
        chapter.url,
        `${selectedBook.title}: ${chapter.title}`,
        'audiobooks',
        chapter.duration,
        chapter.url,
        { bookId: selectedBook.id, bookTitle: selectedBook.title, chapterTitle: chapter.title, coverUrl: selectedBook.coverUrl },
      );
    } catch (e) {
      console.warn('Failed to add chapter:', e);
    }
    await refreshExisting();
    setAddingIds((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, [db, selectedBook, refreshExisting]);

  // --- Add All Chapters ---

  const handleAddAll = useCallback(async () => {
    if (!selectedBook) return;
    const key = `book_${selectedBook.id}`;
    setAddingIds((prev) => new Set(prev).add(key));
    let added = 0;
    for (const chapter of selectedBook.chapters) {
      if (!existingUrls.has(chapter.url)) {
        const chapterKey = `chapter_${chapter.url}`;
        setAddingIds((prev) => new Set(prev).add(chapterKey));
        try {
          const sourceId = await getSourceId(db, 'librivox');
          await insertContent(
            db,
            sourceId,
            chapter.url,
            `${selectedBook.title}: ${chapter.title}`,
            'audiobooks',
            chapter.duration,
            chapter.url,
            { bookId: selectedBook.id, bookTitle: selectedBook.title, chapterTitle: chapter.title, coverUrl: selectedBook.coverUrl },
          );
          added++;
        } catch (e) {
          console.warn('Failed to add chapter:', e);
        }
        setAddingIds((prev) => {
          const next = new Set(prev);
          next.delete(chapterKey);
          return next;
        });
      }
    }
    await refreshExisting();
    setAddingIds((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    Alert.alert('Added', `${added} chapters from "${selectedBook.title}" added to your library.`);
  }, [selectedBook, existingUrls, db, refreshExisting]);

  // --- Play Chapter ---

  const playChapter = useCallback((chapter: AudiobookChapter) => {
    if (!selectedBook) return;
    if (player.currentTrack?.external_id === chapter.url) {
      player.isPlaying ? player.pause() : player.resume();
      return;
    }
    // Build queue from all chapters so skip next/previous works
    const allTracks: ContentRow[] = selectedBook.chapters.map((ch) => ({
      id: -1,
      source_id: 0,
      external_id: ch.url,
      title: `${selectedBook.title}: ${ch.title}`,
      category: 'audiobooks',
      duration_seconds: ch.duration,
      preview_url: ch.url,
      metadata: selectedBook.coverUrl ? JSON.stringify({ coverUrl: selectedBook.coverUrl }) : null,
      added_at: '',
    }));
    const idx = selectedBook.chapters.findIndex((ch) => ch.url === chapter.url);
    player.setQueue(allTracks, idx >= 0 ? idx : 0, true);
  }, [player, selectedBook]);

  const playingUrl = player.isPlaying ? player.currentTrack?.external_id || null : null;
  const loadingUrl = player.isLoading ? player.currentTrack?.external_id || null : null;

  // --- Add Sound ---

  const categoryForQuery = (q: string): Category => {
    const lower = q.toLowerCase();
    if (lower.includes('rain')) return 'rain';
    if (lower.includes('ocean') || lower.includes('wave') || lower.includes('sea')) return 'ocean';
    if (lower.includes('forest') || lower.includes('bird') || lower.includes('cricket')) return 'forest';
    if (lower.includes('white') || lower.includes('noise') || lower.includes('pink') || lower.includes('brown')) return 'white_noise';
    return 'rain';
  };

  const handleAddSound = useCallback(async (sound: FreesoundResult) => {
    const key = `sound_${sound.id}`;
    setAddingIds((prev) => new Set(prev).add(key));
    try {
      const sourceId = await getSourceId(db, 'freesound');
      const previewUrl = getPreviewUrl(sound);
      await insertContent(db, sourceId, String(sound.id), sound.name, categoryForQuery(query), Math.round(sound.duration), previewUrl);
      Alert.alert('Added', `"${sound.name}" added to your library.`);
    } catch (e) {
      console.warn('Failed to add sound:', e);
    }
    setAddingIds((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, [db, query]);

  // --- Render ---

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Discover</Text>

      {!selectedBook && !activeGenre && !selectedLanguage && !expandedShelf && (
        <>
          <View style={styles.tabRow}>
            <Pressable
              style={[styles.tab, sourceTab === 'books' && styles.tabActive]}
              onPress={() => { setSourceTab('books'); setSelectedBook(null); }}
            >
              <Text style={[styles.tabText, sourceTab === 'books' && styles.tabTextActive]}>Audiobooks</Text>
            </Pressable>
            <Pressable
              style={[styles.tab, sourceTab === 'sounds' && styles.tabActive]}
              onPress={() => { setSourceTab('sounds'); setSelectedBook(null); }}
            >
              <Text style={[styles.tabText, sourceTab === 'sounds' && styles.tabTextActive]}>Sounds</Text>
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={sourceTab === 'sounds' ? 'Search sounds (rain, ocean...)' : 'Search audiobooks...'}
              placeholderTextColor={colors.textTertiary}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable style={styles.searchButton} onPress={handleSearch}>
              <Text style={styles.searchButtonText}>Search</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Genre browse bar (only when genre is active) */}
      {!selectedBook && sourceTab === 'books' && activeGenre && (
        <View style={styles.browseContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.browseScroll}>
              {GENRES.map((genre) => (
                <Pressable
                  key={genre.subject}
                  style={[styles.browsePill, activeGenre === genre.subject && styles.browsePillActive]}
                  onPress={() => {
                    setSelectedLanguage(null);
                    if (activeGenre === genre.subject) {
                      setActiveGenre(null);
                      setBookList([]);
                    } else {
                      handleBrowseGenre(genre.subject);
                    }
                  }}
                >
                  <Text style={[styles.browsePillText, activeGenre === genre.subject && styles.browsePillTextActive]}>
                    {genre.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
      )}

      {/* Language browse bar (only when language is active) */}
      {!selectedBook && sourceTab === 'books' && selectedLanguage && (
          <View style={styles.browseContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.browseScroll}>
              {LANGUAGES.map((lang) => (
                <Pressable
                  key={lang.query}
                  style={[styles.browsePill, selectedLanguage === lang.query && styles.browsePillActive]}
                  onPress={async () => {
                    setActiveGenre(null);
                    if (selectedLanguage === lang.query) {
                      setSelectedLanguage(null);
                      setBookList([]);
                      return;
                    }
                    setSelectedLanguage(lang.query);
                    setLoading(true);
                    try {
                      const books = await searchByLanguage(lang.query, 20);
                      setBookList(books.map((b) => ({
                        id: b.identifier,
                        title: b.title,
                        subtitle: `${b.runtime} · ${b.creator}`,
                        coverUrl: b.coverUrl,
                        source: 'archive' as const,
                        raw: b,
                      })));
                    } catch (e) {
                      console.warn('Language search failed:', e);
                    }
                    setLoading(false);
                  }}
                >
                  <Text style={[styles.browsePillText, selectedLanguage === lang.query && styles.browsePillTextActive]}>
                    {lang.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
      )}

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.accent} />
        </View>
      )}

      {/* Expanded shelf view */}
      {expandedShelf && !selectedBook && !loading && (
        <View style={{ flex: 1 }}>
          <Pressable style={styles.backRow} onPress={() => setExpandedShelf(null)}>
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
          <Text style={styles.expandedTitle}>{expandedShelf.title}</Text>
          <FlatList
            data={expandedBooks}
            keyExtractor={(item) => item.identifier}
            contentContainerStyle={styles.listContent}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              expandedLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator color={colors.accent} />
                </View>
              ) : !expandedHasMore && expandedBooks.length > 0 ? (
                <Text style={styles.endText}>That's all</Text>
              ) : null
            }
            renderItem={({ item }) => (
              <BookResultRow
                book={{ title: item.title, subtitle: `${item.runtime} · ${item.creator}` }}
                coverUrl={item.coverUrl}
                onPress={() => handleViewBook({
                  id: item.identifier,
                  title: item.title,
                  subtitle: `${item.runtime} · ${item.creator}`,
                  coverUrl: item.coverUrl,
                  source: 'archive',
                  raw: item,
                })}
              />
            )}
          />
        </View>
      )}

      {/* Sound results */}
      {sourceTab === 'sounds' && !loading && soundResults.length > 0 && (
        <FlatList
          data={soundResults}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const adding = addingIds.has(`sound_${item.id}`);
            return (
              <View style={styles.resultRow}>
                <View style={styles.resultInfo}>
                  <Text style={styles.resultTitle} numberOfLines={2}>{item.name}</Text>
                  <Text style={styles.resultMeta}>{formatDuration(item.duration)} · Freesound</Text>
                </View>
                <Pressable
                  style={[styles.addButton, adding && styles.addButtonDisabled]}
                  onPress={() => handleAddSound(item)}
                  disabled={adding}
                >
                  <Text style={styles.addButtonText}>{adding ? '...' : '+'}</Text>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {/* Book results (unified) */}
      {sourceTab === 'books' && !loading && !selectedBook && bookList.length > 0 && (
        <FlatList
          data={bookList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <BookResultRow
              book={item}
              coverUrl={item.coverUrl}
              onPress={() => handleViewBook(item)}
            />
          )}
        />
      )}

      {/* Chapter list (unified) */}
      {sourceTab === 'books' && !loading && selectedBook && (
        <DiscoverChapterList
          book={selectedBook}
          isChapterAdded={(url) => existingUrls.has(url)}
          allAdded={selectedBook.chapters.every((ch) => existingUrls.has(ch.url))}
          addingIds={addingIds}
          playingUrl={playingUrl}
          loadingUrl={loadingUrl}
          onPlayChapter={playChapter}
          onAddChapter={handleAddChapter}
          onAddAll={handleAddAll}
          onBack={() => setSelectedBook(null)}
        />
      )}

      {/* Discovery sections (visible when no active search, genre, or book selected) */}
      {!loading && !selectedBook && !expandedShelf && sourceTab === 'books' && bookList.length === 0 && !hasSearched && !activeGenre && !selectedLanguage && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.discoveryContent}>
          {/* Genre browse */}
          <View style={styles.browseContainer}>
            <Text style={styles.browseTitle}>Browse by Genre</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.browseScroll}>
              {GENRES.map((genre) => (
                <Pressable
                  key={genre.subject}
                  style={[styles.browsePill, activeGenre === genre.subject && styles.browsePillActive]}
                  onPress={() => handleBrowseGenre(genre.subject)}
                >
                  <Text style={[styles.browsePillText, activeGenre === genre.subject && styles.browsePillTextActive]}>
                    {genre.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Language filter */}
          <View style={styles.browseContainer}>
            <Text style={styles.browseTitle}>Browse by Language</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.browseScroll}>
              {LANGUAGES.map((lang) => (
                <Pressable
                  key={lang.query}
                  style={[styles.browsePill, selectedLanguage === lang.query && styles.browsePillActive]}
                  onPress={async () => {
                    if (selectedLanguage === lang.query) {
                      setSelectedLanguage(null);
                      setBookList([]);
                      return;
                    }
                    setSelectedLanguage(lang.query);
                    setActiveGenre(null);
                    setLoading(true);
                    try {
                      const books = await searchByLanguage(lang.query, 20);
                      setBookList(books.map((b) => ({
                        id: b.identifier,
                        title: b.title,
                        subtitle: `${b.runtime} · ${b.creator}`,
                        coverUrl: b.coverUrl,
                        source: 'archive' as const,
                        raw: b,
                      })));
                    } catch (e) {
                      console.warn('Language search failed:', e);
                    }
                    setLoading(false);
                  }}
                >
                  <Text style={[styles.browsePillText, selectedLanguage === lang.query && styles.browsePillTextActive]}>
                    {lang.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Popular books */}
          {popularBooks.length > 0 && (
            <View style={styles.shelfSection}>
              <View style={styles.shelfHeader}>
                <Text style={styles.shelfTitle}>Most Popular</Text>
                <Pressable onPress={() => handleSeeAll('Most Popular', 'collection:librivoxaudio AND mediatype:audio', 'downloads desc')}>
                  <Text style={styles.seeAllText}>See All</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {popularBooks.map((book) => (
                  <Pressable
                    key={book.identifier}
                    style={styles.shelfCard}
                    onPress={() => handleViewBook({
                      id: book.identifier,
                      title: book.title,
                      subtitle: `${book.runtime} · ${book.creator}`,
                      coverUrl: book.coverUrl,
                      source: 'archive',
                      raw: book,
                    })}
                  >
                    {book.coverUrl ? (
                      <Image source={{ uri: book.coverUrl }} style={styles.shelfCover} />
                    ) : (
                      <View style={[styles.shelfCover, styles.shelfCoverPlaceholder]}>
                        <Text style={{ fontSize: 24 }}>📖</Text>
                      </View>
                    )}
                    <Text style={styles.shelfBookTitle} numberOfLines={2}>{book.title}</Text>
                    <Text style={styles.shelfBookAuthor} numberOfLines={1}>{book.creator}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {/* New arrivals */}
          {newArrivals.length > 0 && (
            <View style={styles.shelfSection}>
              <View style={styles.shelfHeader}>
                <Text style={styles.shelfTitle}>New Arrivals</Text>
                <Pressable onPress={() => handleSeeAll('New Arrivals', 'collection:librivoxaudio AND mediatype:audio', 'addeddate desc')}>
                  <Text style={styles.seeAllText}>See All</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {newArrivals.map((book) => (
                  <Pressable
                    key={book.identifier}
                    style={styles.shelfCard}
                    onPress={() => handleViewBook({
                      id: book.identifier,
                      title: book.title,
                      subtitle: `${book.runtime} · ${book.creator}`,
                      coverUrl: book.coverUrl,
                      source: 'archive',
                      raw: book,
                    })}
                  >
                    {book.coverUrl ? (
                      <Image source={{ uri: book.coverUrl }} style={styles.shelfCover} />
                    ) : (
                      <View style={[styles.shelfCover, styles.shelfCoverPlaceholder]}>
                        <Text style={{ fontSize: 24 }}>📖</Text>
                      </View>
                    )}
                    <Text style={styles.shelfBookTitle} numberOfLines={2}>{book.title}</Text>
                    <Text style={styles.shelfBookAuthor} numberOfLines={1}>{book.creator}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Curated collections */}
          {CURATED_COLLECTIONS.map((col) => {
            const books = curatedBooks[col.name];
            if (!books || books.length === 0) return null;
            return (
              <View key={col.name} style={styles.shelfSection}>
              <View style={styles.shelfHeader}>
                <Text style={styles.shelfTitle}>{col.label}</Text>
                <Pressable onPress={() => handleSeeAll(col.label, col.query, 'downloads desc')}>
                  <Text style={styles.seeAllText}>See All</Text>
                </Pressable>
              </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {books.map((book) => (
                    <Pressable
                      key={book.identifier}
                      style={styles.shelfCard}
                      onPress={() => handleViewBook({
                        id: book.identifier,
                        title: book.title,
                        subtitle: `${book.runtime} · ${book.creator}`,
                        coverUrl: book.coverUrl,
                        source: 'archive',
                        raw: book,
                      })}
                    >
                      {book.coverUrl ? (
                        <Image source={{ uri: book.coverUrl }} style={styles.shelfCover} />
                      ) : (
                        <View style={[styles.shelfCover, styles.shelfCoverPlaceholder]}>
                          <Text style={{ fontSize: 24 }}>📖</Text>
                        </View>
                      )}
                      <Text style={styles.shelfBookTitle} numberOfLines={2}>{book.title}</Text>
                      <Text style={styles.shelfBookAuthor} numberOfLines={1}>{book.creator}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      )}


      {/* Empty states */}
      {!loading && sourceTab === 'sounds' && soundResults.length === 0 && query.length > 0 && (
        <Text style={styles.emptyText}>No sounds found. Try a different search.</Text>
      )}
      {!loading && sourceTab === 'sounds' && query.length === 0 && (
        <View style={styles.hintContainer}>
          <Text style={styles.hintText}>
            Search Freesound for ambient sounds.{'\n'}Try: rain, ocean, birds, thunder, wind
          </Text>
        </View>
      )}
      {!loading && sourceTab === 'books' && bookList.length === 0 && !selectedBook && hasSearched && !activeGenre && (
        <>
          <Text style={styles.emptyText}>No audiobooks found.</Text>
          <Text style={styles.emptySubtext}>LibriVox only has public domain books (published before 1929).</Text>
        </>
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
    paddingHorizontal: 20,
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
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.screenPadding,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...typography.sourceMeta,
  },
  searchButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: colors.background,
    ...typography.sourceMeta,
    fontWeight: '600',
  },
  loadingContainer: {
    paddingTop: 40,
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 100,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  resultCover: {
    width: 48,
    height: 48,
    borderRadius: 4,
    marginRight: 12,
  },
  resultCoverPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 4,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  resultCoverIcon: {
    fontSize: 20,
  },
  resultInfo: {
    flex: 1,
    marginRight: 12,
  },
  resultTitle: {
    color: colors.textPrimary,
    ...typography.trackTitle,
    marginBottom: 4,
  },
  resultMeta: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  chevron: {
    color: colors.textSecondary,
    fontSize: 24,
    paddingHorizontal: 8,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    borderColor: colors.textTertiary,
  },
  addButtonText: {
    color: colors.accent,
    fontSize: 22,
    fontWeight: '300',
  },
  browseContainer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 4,
    marginBottom: 12,
  },
  browseTitle: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    marginBottom: 10,
  },
  browseScroll: {
    maxHeight: 38,
  },
  browsePill: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  browsePillActive: {
    backgroundColor: colors.accent + '20',
    borderWidth: 1,
    borderColor: colors.accent,
  },
  browsePillText: {
    color: colors.textPrimary,
    ...typography.sourceMeta,
  },
  browsePillTextActive: {
    color: colors.accent,
  },
  discoveryContent: {
    paddingBottom: 100,
  },
  shelfSection: {
    marginTop: 20,
    paddingLeft: spacing.screenPadding,
  },
  shelfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingRight: spacing.screenPadding,
    marginBottom: 12,
  },
  shelfTitle: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
  },
  seeAllText: {
    color: colors.accent,
    ...typography.sourceMeta,
  },
  backRow: {
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: 8,
  },
  backText: {
    color: colors.accent,
    ...typography.sourceMeta,
  },
  expandedTitle: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
    paddingHorizontal: spacing.screenPadding,
    marginBottom: 12,
  },
  endText: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    textAlign: 'center',
    paddingVertical: 20,
  },
  shelfCard: {
    width: 120,
    marginRight: 12,
  },
  shelfCover: {
    width: 120,
    height: 120,
    borderRadius: 8,
    marginBottom: 8,
  },
  shelfCoverPlaceholder: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shelfBookTitle: {
    color: colors.textPrimary,
    ...typography.sourceMeta,
    marginBottom: 2,
  },
  shelfBookAuthor: {
    color: colors.textTertiary,
    fontSize: 11,
  },
  emptyText: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    textAlign: 'center',
    paddingTop: 40,
  },
  emptySubtext: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    textAlign: 'center',
    paddingTop: 8,
    paddingHorizontal: spacing.screenPadding,
  },
  hintContainer: {
    paddingTop: 60,
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  hintText: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
    textAlign: 'center',
    lineHeight: 22,
  },
});
