import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  Pressable,
  Modal,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import RenderHtml from 'react-native-render-html';
import { colors, typography, spacing } from '../constants/theme';
import { formatDuration } from '../utils/format';
import type { AudiobookInfo, AudiobookChapter } from '../types/audiobook';

interface Props {
  book: AudiobookInfo;
  isChapterAdded: (url: string) => boolean;
  allAdded: boolean;
  addingIds: Set<string>;
  playingUrl: string | null;
  loadingUrl: string | null;
  onPlayChapter: (chapter: AudiobookChapter) => void;
  onAddChapter: (chapter: AudiobookChapter) => void;
  onAddAll: () => void;
  onBack: () => void;
}

export function DiscoverChapterList({
  book,
  isChapterAdded,
  allAdded,
  addingIds,
  playingUrl,
  loadingUrl,
  onPlayChapter,
  onAddChapter,
  onAddAll,
  onBack,
}: Props) {
  const [showDescription, setShowDescription] = useState(false);
  const { width } = useWindowDimensions();
  const htmlContentWidth = width - spacing.screenPadding * 2 - 48;

  const htmlBaseStyle = {
    color: colors.textPrimary,
    fontSize: 14,
    lineHeight: 22,
  };

  // Prepare HTML for rendering - wrap plain text in paragraphs if no HTML tags present
  const descriptionHtml = (() => {
    const raw = book.description || '';
    const hasHtml = /<[a-z][\s\S]*>/i.test(raw);
    if (hasHtml) return raw;
    // Split into paragraphs at sentence boundaries, but not after
    // abbreviations like Dr. Mr. Ms. Mrs. St. Jr. Sr. or single initials like J. K.
    return raw
      .split(/(?<!\b(?:Dr|Mr|Ms|Mrs|St|Jr|Sr|Prof|Rev|Gen|Col|Sgt|Lt|Capt|Vol|No|vs|etc|[A-Z]))\.(?:\s+)(?=[A-Z])/)
      .map((p) => `<p>${p.trim()}</p>`)
      .join('');
  })();

  const plainDescription = (book.description || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return (
    <View style={styles.container}>
      {/* Description modal */}
      <Modal visible={showDescription} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={true}>
              {book.coverUrl && (
                <Image source={{ uri: book.coverUrl }} style={styles.modalCover} />
              )}
              <Text style={styles.modalTitle}>{book.title}</Text>
              <Text style={styles.modalAuthor}>{book.author}</Text>
              <RenderHtml
                contentWidth={htmlContentWidth}
                source={{ html: descriptionHtml }}
                baseStyle={htmlBaseStyle}
                tagsStyles={{
                  a: { color: colors.accent },
                  i: { color: colors.textSecondary },
                  em: { color: colors.textSecondary },
                }}
              />
            </ScrollView>
            <Pressable style={styles.modalClose} onPress={() => setShowDescription(false)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Pressable style={styles.backRow} onPress={onBack}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>

      <View style={styles.headerRow}>
        {book.coverUrl && (
          <Image source={{ uri: book.coverUrl }} style={styles.cover} />
        )}
        <View style={styles.headerInfo}>
          <Text style={styles.title} numberOfLines={3}>{book.title}</Text>
          <Text style={styles.author}>{book.author}</Text>
          {book.description ? (
            <Pressable onPress={() => setShowDescription(true)}>
              <Text style={styles.description} numberOfLines={2}>{plainDescription}</Text>
              <Text style={styles.readMore}>Read more</Text>
            </Pressable>
          ) : null}
          {allAdded ? (
            <Text style={styles.addedLabel}>All added</Text>
          ) : (
            <Pressable
              style={[styles.addAllButton, addingIds.has(`book_${book.id}`) && styles.addAllButtonDisabled]}
              onPress={onAddAll}
              disabled={addingIds.has(`book_${book.id}`)}
            >
              <Text style={styles.addAllButtonText}>
                {addingIds.has(`book_${book.id}`) ? 'Adding...' : 'Add All'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={book.chapters}
        keyExtractor={(item, i) => `${item.url}_${i}`}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const adding = addingIds.has(`chapter_${item.url}`);
          const alreadyAdded = isChapterAdded(item.url);
          const playing = playingUrl === item.url;
          const loading = loadingUrl === item.url;
          return (
            <Pressable style={styles.row} onPress={() => onPlayChapter(item)}>
              <View style={styles.playIndicator}>
                {loading ? (
                  <ActivityIndicator color={colors.accent} size="small" />
                ) : playing ? (
                  <View style={styles.pauseIcon}>
                    <View style={styles.pauseBar} />
                    <View style={styles.pauseBar} />
                  </View>
                ) : (
                  <View style={styles.playIcon} />
                )}
              </View>
              <View style={styles.chapterInfo}>
                <Text style={[styles.chapterTitle, playing && styles.chapterTitleActive]} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.chapterMeta}>{formatDuration(item.duration)}</Text>
              </View>
              {alreadyAdded ? (
                <Text style={styles.addedLabel}>Added</Text>
              ) : (
                <Pressable
                  style={[styles.addButton, adding && styles.addButtonDisabled]}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    onAddChapter(item);
                  }}
                  disabled={adding}
                  hitSlop={8}
                >
                  <Text style={styles.addButtonText}>{adding ? '...' : '+'}</Text>
                </Pressable>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backRow: {
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: 8,
  },
  backText: {
    color: colors.accent,
    ...typography.sourceMeta,
  },
  headerRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.screenPadding,
    marginBottom: 16,
  },
  cover: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 16,
  },
  headerInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
    marginBottom: 4,
  },
  author: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    marginBottom: 6,
  },
  description: {
    color: colors.textTertiary,
    fontSize: 12,
    lineHeight: 16,
  },
  readMore: {
    color: colors.accent,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    padding: spacing.screenPadding,
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 24,
    maxHeight: '80%',
  },
  modalCover: {
    width: 120,
    height: 120,
    borderRadius: 8,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: colors.textPrimary,
    ...typography.categoryHeader,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalAuthor: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalClose: {
    marginTop: 16,
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.textTertiary,
  },
  modalCloseText: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
  },
  addAllButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  addAllButtonDisabled: {
    backgroundColor: colors.textTertiary,
  },
  addAllButtonText: {
    color: colors.background,
    ...typography.sourceMeta,
    fontWeight: '600',
  },
  addedLabel: {
    color: colors.textTertiary,
    ...typography.sourceMeta,
  },
  listContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 100,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  playIndicator: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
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
  chapterInfo: {
    flex: 1,
    marginRight: 8,
  },
  chapterTitle: {
    color: colors.textPrimary,
    ...typography.trackTitle,
    marginBottom: 2,
  },
  chapterTitleActive: {
    color: colors.accent,
  },
  chapterMeta: {
    color: colors.textSecondary,
    ...typography.sourceMeta,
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
});
