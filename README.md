# Nightune

A sleep audio companion app for iOS. Combines ambient sounds, audiobook playback from LibriVox, real-time audio frequency filtering, and sleep tracking into one app.

## Features

### Audio Playback
- **Bundled sounds** — 16 ambient tracks (rain, ocean, forest, white noise) + 6 audiobook chapters, all included in the app
- **Real-time frequency filter** — Low-pass filter with bass boost. Four presets (Original, Light, Medium, Heavy) to soften harsh frequencies for sleep
- **Playback speed** — 0.5x to 1.5x
- **Sleep timer** — Presets (30/60/90 min) or custom duration. 30-second audio fade-out when timer expires
- **Skip intro** — Configurable auto-skip (0-60s) for LibriVox recordings that start with a standard intro
- **Background playback** — Audio continues when the app is backgrounded or screen is locked
- **Looping** — All tracks loop continuously

### Content Discovery
- **Browse by genre** — 16 genres via Archive.org metadata (Bedtime, Children, Fairy Tales, Poetry, Adventure, Mystery, etc.)
- **Browse by language** — 12 languages (English, Chinese, Spanish, French, German, Japanese, etc.)
- **Search** — LibriVox title search with cover art
- **Most Popular** — Top downloaded audiobooks from LibriVox's 21,000+ catalog
- **New Arrivals** — Recently added books
- **Curated collections** — Best for Sleep, Timeless Classics, Mystery & Detective
- **Infinite scroll** — Browse hundreds of books with pagination
- **Play from Discover** — Listen before adding to library

### Library Management
- **Book detail view** — Cover art, description, chapter list with progress
- **Add individual chapters or entire books** — Download for offline playback
- **Reading progress** — Track completed chapters with progress bar
- **Bookmarks** — Auto-save position every 10 seconds, resume where you left off
- **Continue Reading** — Quick access to in-progress audiobooks on Browse screen
- **Delete books** — Remove from library with confirmation

### Player
- **Sound wave visualization** — Real-time frequency bars showing both original signal (gray) and filtered output (amber)
- **Progress bar** — Seekable, shows current/total time
- **Playlist queue** — View and tap to jump between tracks
- **Mini player** — Floating spinning disc above tab bar, tap to expand, long-press to dismiss
- **Skip next/previous** — Navigate through queue

### Sleep Tracking
- **Sleep onset detection** — Detects 6+ hour playback gaps as sleep proxy
- **Morning prompt** — "How did you sleep?" star rating on first app open after sleep
- **Sleep history** — View past sessions with ratings
- **Play history** — Grouped by date with play counts

## Tech Stack

- **React Native + Expo** (SDK 54)
- **react-native-audio-api** — Web Audio API for React Native (AudioContext, BiquadFilterNode, AnalyserNode, GainNode)
- **expo-sqlite** — On-device SQLite database
- **expo-audio** — Background audio session configuration
- **expo-file-system** — Downloaded audio file management
- **@react-navigation/bottom-tabs** — 4-tab navigation
- **react-native-render-html** — Book description rendering

## Prerequisites

- **Node.js** 18+
- **Xcode** 15+ (for iOS builds)
- **Apple Developer Account** ($99/year, for TestFlight/App Store)
- **CocoaPods** (installed automatically by Expo)

## Setup

```bash
# Clone
git clone <repo-url>
cd nightune

# Install dependencies
npm install

# Download bundled audio files
npm run download-audio

# Copy .env.example and add your Freesound API key (optional, for sound search)
cp .env.example .env

# Install iOS native dependencies
cd ios && pod install && cd ..
```

## Development

```bash
# Start Metro bundler
npx expo start

# Run on iOS simulator (requires Xcode)
npx expo run:ios

# Run on physical device via Expo Go
# Note: expo-go does NOT support react-native-audio-api
# You must use a development build (npx expo run:ios)
```

### Important: Development Builds Required

This app uses `react-native-audio-api` which contains native code. **Expo Go will not work.** You must use a development build:

```bash
npx expo run:ios
```

This builds the native Xcode project and installs the app on the simulator or a connected device.

## Testing

```bash
# Run all tests
npx jest --no-watchman

# Run specific test suite
npx jest --no-watchman sleepDetection
npx jest --no-watchman recommendation
npx jest --no-watchman archive
```

### Test Coverage

| Suite | Tests | Coverage |
|---|---|---|
| sleepDetection | 8 | Gap detection, edge cases, morning prompt |
| recommendation | 5 | Scoring algorithm, default ratings, recency |
| tonightsMix | 5 | Playlist building, size limits, ordering |
| freesound | 5 | API client, error handling, preview URLs |
| librivox | 3 | Search, 404 handling, empty responses |
| archive | 7 | Genre browse, chapter parsing, duration formats |
| discover | 5 | Popular, new arrivals, language, curated |
| cache | 5 | TTL, expiry, corruption recovery |
| format | 4 | Duration formatting (mm:ss, h:mm:ss) |
| starterPack | 5 | Data integrity, categories, required fields |
| **Total** | **58** | |

## Build & Deploy

### TestFlight (Recommended for v1)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo account
eas login

# Configure build
eas build:configure

# Build for iOS
eas build --platform ios

# Submit to TestFlight
eas submit --platform ios
```

TestFlight supports up to 100 testers for 90-day cycles.

### App Store

Same build process as TestFlight. After the build:

1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Create a new app with bundle ID `com.nightune.app`
3. Upload screenshots, description, keywords
4. Submit for review (typically 24-48 hours)

### Local Build (without EAS)

```bash
# Build directly with Xcode
npx expo run:ios --configuration Release

# Or open in Xcode
open ios/Nightune.xcworkspace
# Select "Any iOS Device" target, Product → Archive
```

## Project Structure

```
nightune/
├── App.tsx                     # Root: providers, navigation, morning prompt
├── app.json                    # Expo config, splash, icon, plugins
├── assets/
│   ├── audio/                  # 22 bundled audio files (~75MB)
│   ├── icon.png                # App icon (1024x1024)
│   ├── splash.png              # Splash screen
│   └── icon-source.svg         # Icon source
├── src/
│   ├── components/
│   │   ├── PlayerProvider.tsx   # Audio engine (AudioContext, filters, queue)
│   │   ├── BookDetailScreen.tsx # Book view with chapters, progress, download
│   │   ├── ContentCard.tsx      # Track card with play/pause
│   │   ├── CategoryPill.tsx     # Filter pill button
│   │   ├── DiscoverChapterList.tsx # Shared chapter list for Discover
│   │   ├── MiniPlayer.tsx       # Floating spinning disc
│   │   ├── MorningPrompt.tsx    # Sleep rating modal
│   │   ├── RatingStars.tsx      # Star rating input
│   │   ├── SleepTimer.tsx       # Timer with presets + custom
│   │   └── SoundWave.tsx        # Real-time frequency visualization
│   ├── screens/
│   │   ├── BrowseScreen.tsx     # Library with categories + books
│   │   ├── PlayerScreen.tsx     # Playback controls + settings + queue
│   │   ├── DiscoverScreen.tsx   # Search, genres, popular, new arrivals
│   │   └── ProfileScreen.tsx    # Play history + sleep history
│   ├── services/
│   │   ├── archive.ts           # Archive.org API (genres, chapters)
│   │   ├── cache.ts             # AsyncStorage cache with TTL
│   │   ├── discover.ts          # Popular, new, language, curated
│   │   ├── downloads.ts         # File download/delete management
│   │   ├── freesound.ts         # Freesound API client
│   │   ├── librivox.ts          # LibriVox API + RSS parser
│   │   ├── recommendation.ts    # Content scoring engine
│   │   └── sleepDetection.ts    # Sleep onset proxy
│   ├── hooks/
│   │   ├── usePlayer.ts         # Player state types + context
│   │   └── usePlaybackLogger.ts # Event logging to SQLite
│   ├── db/
│   │   ├── schema.ts            # 6 SQLite tables
│   │   └── queries.ts           # Typed query helpers
│   ├── constants/
│   │   └── theme.ts             # Colors, typography, spacing
│   ├── data/
│   │   └── starterPack.ts       # 22 bundled track definitions
│   ├── types/
│   │   └── audiobook.ts         # Unified audiobook types
│   └── utils/
│       └── format.ts            # Duration formatting
├── __tests__/                   # 10 test suites, 58 tests
├── ios/                         # Xcode project (auto-generated)
├── DESIGN.md                    # Design document
└── TEST_PLAN.md                 # QA test plan
```

## Database Schema

6 tables in SQLite (`nightune.db`):

- **sources** — Content source registry (freesound, librivox, procedural)
- **content** — Audio tracks with metadata, category, preview URL
- **playback_events** — Play/pause/stop/skip/complete events (last 30 days)
- **sleep_sessions** — Nightly sleep data with ratings
- **bookmarks** — Saved playback positions per track
- **play_history** — All plays with title, category, timestamp
- **ratings** — Content ratings (thumbs up/down)

## Audio Pipeline

```
Source → PreFilter Analyser → Low-pass Filter → Bass Boost → Gain → Post-Filter Analyser → Output
                                  (4kHz)          (200Hz)    (vol)
                                    ↑                ↑
                              configurable     configurable
                            (Off/Light/Med/Heavy)
```

The pre-filter analyser feeds the gray bars in the sound wave visualization. The post-filter analyser feeds the amber bars. Users can see exactly what frequencies the filter removes.

## Content Sources

| Source | Content | Auth | Notes |
|---|---|---|---|
| Bundled | 22 tracks | None | Shipped with app, ~75MB |
| LibriVox | 21,000+ audiobooks | None | Search by title, RSS chapters |
| Archive.org | Same catalog | None | Genre browse, covers, metadata |
| Freesound | Ambient sounds | API key | Optional, for adding new sounds |

## License

Audio content:
- Bundled ambient sounds from [Freesound.org](https://freesound.org) under Creative Commons licenses
- Bundled audiobook chapters from [LibriVox](https://librivox.org) (public domain)
- User-added content from LibriVox/Archive.org (public domain)
