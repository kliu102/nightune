import { File, Directory, Paths } from 'expo-file-system';

const audioDir = new Directory(Paths.document, 'audio');

function ensureDir(): void {
  if (!audioDir.exists) {
    audioDir.create();
  }
}

function localFile(contentId: number | string): File {
  return new File(audioDir, `${contentId}.mp3`);
}

export function isDownloaded(contentId: number | string): boolean {
  return localFile(contentId).exists;
}

export async function downloadAudio(
  contentId: number | string,
  remoteUrl: string,
): Promise<string> {
  ensureDir();
  const file = localFile(contentId);

  if (file.exists) return file.uri;

  const downloaded = await File.downloadFileAsync(remoteUrl, audioDir);
  // Rename to our expected filename
  const target = localFile(contentId);
  if (downloaded.uri !== target.uri) {
    downloaded.move(target);
  }
  return target.uri;
}

export function getLocalUri(
  contentId: number | string,
  remoteUrl: string,
): string {
  // Check downloaded audio cache
  const file = localFile(contentId);
  if (file.exists) return file.uri;

  // Check transcription cache (audio downloaded for subtitle generation)
  if (remoteUrl.startsWith('http')) {
    const urlFilename = remoteUrl.split('/').pop();
    if (urlFilename) {
      const transcriptionDir = new Directory(Paths.cache, 'transcription');
      if (transcriptionDir.exists) {
        const cached = new File(transcriptionDir, urlFilename);
        if (cached.exists && cached.size > 0) return cached.uri;
      }
    }
  }

  return remoteUrl;
}

export function deleteAudio(contentId: number | string): void {
  const file = localFile(contentId);
  if (file.exists) {
    file.delete();
  }
}

export function getDownloadedSize(): number {
  ensureDir();
  let total = 0;
  for (const item of audioDir.list()) {
    if (item instanceof File) {
      total += item.size ?? 0;
    }
  }
  return total;
}
