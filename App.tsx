import React, { useEffect, useState, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, AppState, Animated, type AppStateStatus } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { NavigationContainer, DefaultTheme, useNavigation } from '@react-navigation/native';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BottomTabBar } from '@react-navigation/bottom-tabs';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from './src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { initializeDatabase } from './src/db/schema';
import {
  getSourceId,
  insertContent,
  getAllPlaybackEvents,
  insertSleepSession,
  getContentById,
} from './src/db/queries';
import { PlayerProvider } from './src/components/PlayerProvider';
import { MiniPlayer } from './src/components/MiniPlayer';
import { MorningPrompt } from './src/components/MorningPrompt';
import { BrowseScreen } from './src/screens/BrowseScreen';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import { usePlaybackLogger } from './src/hooks/usePlaybackLogger';
import { STARTER_PACK } from './src/data/starterPack';
import { detectSleepOnset, shouldShowMorningPrompt } from './src/services/sleepDetection';
import { setPreviousTab } from './src/utils/navigation';

const Tab = createBottomTabNavigator();

const DarkTheme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.background,
    text: colors.textPrimary,
    border: colors.textTertiary,
    notification: colors.accent,
  },
};

function AppContent() {
  const db = useSQLiteContext();
  const logEvent = usePlaybackLogger();
  const navigation = useNavigation<any>();
  const [currentRoute, setCurrentRoute] = useState('Browse');
  const [previousRoute, setPreviousRoute] = useState('Browse');

  useEffect(() => {
    const unsubscribe = navigation.addListener('state', () => {
      const route = navigation.getCurrentRoute?.();
      if (route) {
        setCurrentRoute((prev) => {
          if (prev !== 'Playing' && route.name === 'Playing') {
            setPreviousRoute(prev);
            setPreviousTab(prev);
          }
          return route.name;
        });
      }
    });
    return unsubscribe;
  }, [navigation]);
  const [showMorningPrompt, setShowMorningPrompt] = useState(false);
  const [lastTrackTitle, setLastTrackTitle] = useState<string>();
  const [lastContentId, setLastContentId] = useState<number>();

  // Load starter pack on first launch
  useEffect(() => {
    (async () => {
      const loaded = await AsyncStorage.getItem('starter_pack_v7');
      if (!loaded) {
        // Clear old data from previous versions
        await db.execAsync('DELETE FROM playback_events');
        await db.execAsync('DELETE FROM sleep_sessions');
        await db.execAsync('DELETE FROM ratings');
        await db.execAsync('DELETE FROM content');

        try {
          const bundledSourceId = await getSourceId(db, 'freesound');
          for (const entry of STARTER_PACK) {
            await insertContent(
              db,
              bundledSourceId,
              entry.id,
              entry.title,
              entry.category,
              entry.durationSeconds,
              'bundled',
            );
          }
          await AsyncStorage.setItem('starter_pack_v7', 'true');
          console.log('Starter pack loaded:', STARTER_PACK.length, 'tracks');
        } catch (e) {
          console.warn('Failed to load starter pack:', e);
        }
      }
    })();
  }, [db]);

  // Check for morning prompt on app foreground
  useEffect(() => {
    const checkMorningPrompt = async () => {
      const events = await getAllPlaybackEvents(db);
      if (events.length === 0) return;

      const lastEvent = events[events.length - 1];
      if (shouldShowMorningPrompt(lastEvent.timestamp)) {
        const onset = detectSleepOnset(events);
        if (onset) {
          setLastContentId(onset.lastContentId);
          const content = await getContentById(db, onset.lastContentId);
          setLastTrackTitle(content?.title);
          setShowMorningPrompt(true);
        }
      }
    };

    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') checkMorningPrompt();
    });

    checkMorningPrompt();
    return () => sub.remove();
  }, [db]);

  const handleMorningSubmit = async (rating: number) => {
    const today = new Date().toISOString().split('T')[0];
    const events = await getAllPlaybackEvents(db);
    const onset = detectSleepOnset(events);
    await insertSleepSession(
      db,
      today,
      onset?.sleepOnsetTime ?? null,
      lastContentId ?? null,
      rating,
    );
    setShowMorningPrompt(false);
  };

  const handleMorningSkip = () => {
    setShowMorningPrompt(false);
  };

  return (
    <PlayerProvider onPlaybackEvent={logEvent}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: colors.background,
              borderTopColor: colors.textTertiary,
              borderTopWidth: 0,
            },
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.textSecondary,
          }}
          tabBar={(props) => (
            <View>
              {currentRoute !== 'Playing' && (
                <MiniPlayer onPress={() => navigation.navigate('Playing')} />
              )}
              <BottomTabBar {...props} />
            </View>
          )}
        >
          <Tab.Screen
            name="Browse"
            component={BrowseScreen}
            options={{
              tabBarLabel: 'Browse',
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="library-outline" size={size} color={color} />
              ),
            }}
          />
          <Tab.Screen
            name="Playing"
            component={PlayerScreen}
            options={{
              tabBarLabel: 'Playing',
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="moon-outline" size={size} color={color} />
              ),
            }}
          />
          <Tab.Screen
            name="Discover"
            component={DiscoverScreen}
            options={{
              tabBarLabel: 'Discover',
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="search-outline" size={size} color={color} />
              ),
            }}
          />
          <Tab.Screen
            name="Profile"
            component={ProfileScreen}
            options={{
              tabBarLabel: 'Profile',
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="stats-chart-outline" size={size} color={color} />
              ),
            }}
          />
        </Tab.Navigator>

        <MorningPrompt
          visible={showMorningPrompt}
          lastTrackTitle={lastTrackTitle}
          onSubmit={handleMorningSubmit}
          onSkip={handleMorningSkip}
        />
      </View>
    </PlayerProvider>
  );
}

SplashScreen.preventAutoHideAsync();

export default function App() {
  const [appReady, setAppReady] = useState(false);
  const fadeAnim = useState(() => new Animated.Value(0))[0];

  const onReady = useCallback(async () => {
    setAppReady(true);
    await SplashScreen.hideAsync();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  return (
    <>
      <StatusBar style="light" />
      <SQLiteProvider
        databaseName="nightune.db"
        onInit={async (db) => {
          await initializeDatabase(db);
          // Small delay for splash to feel intentional
          await new Promise((r) => setTimeout(r, 500));
          onReady();
        }}
      >
        <Animated.View style={{ flex: 1, opacity: appReady ? fadeAnim : 0 }}>
          <NavigationContainer theme={DarkTheme}>
            <AppContent />
          </NavigationContainer>
        </Animated.View>
      </SQLiteProvider>
    </>
  );
}
