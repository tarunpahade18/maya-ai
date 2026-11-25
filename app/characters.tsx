import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { api, Avatar } from '../lib/api';
import {
  CHARACTERS,
  CharacterMeta,
  getCharacter,
  hasExportedVRM,
  resolveAvatarUrl,
} from '../lib/characters';

const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });

const palette = {
  background: '#0B0B0A',
  surface: '#131312',
  ink: '#F4F1E6',
  muted: '#8B8A80',
  faint: '#5E5D55',
  hairline: '#232320',
  accent: '#F2EE9B',
};

export default function CharactersScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [avatars, setAvatars] = useState<Avatar[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { avatars: dbAvatars } = await api.avatars.list();
        if (alive) setAvatars(dbAvatars);
      } catch {}
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handleSelect = (charId: string) => {
    const char = getCharacter(charId);
    if (/\.vroid$/i.test(char.r2Key) && !hasExportedVRM(char, avatars)) {
      Alert.alert(
        'VRM export needed',
        `${char.name}'s model is a VRoid Studio project. Export it as a VRM avatar and upload it with the name ${char.name} to enable animated chat.`
      );
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({
      pathname: '/chat/[characterId]',
      params: {
        characterId: char.id,
        characterName: char.name,
        avatarUrl: resolveAvatarUrl(char, avatars),
      },
    } as any);
  };

  const renderCharacter = ({ item }: { item: CharacterMeta }) => {
    if (loading) {
      return (
        <View style={[styles.card, styles.skeletonCard]}>
          <View style={styles.skeletonDot} />
          <View style={styles.skeletonBody}>
            <View style={styles.skeletonName} />
            <View style={styles.skeletonLine} />
            <View style={[styles.skeletonLine, { width: '55%' }]} />
          </View>
        </View>
      );
    }

    return (
      <Pressable
        onPress={() => handleSelect(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`Chat with ${item.name}. ${item.desc}`}
        style={({ pressed }) => [
          styles.card,
          { borderColor: item.color + '26' },
          pressed && styles.cardPressed,
        ]}
      >
        <View style={[styles.glow, { backgroundColor: item.color + '14' }]} />
        <Text style={[styles.monogram, { color: item.color }]} accessibilityElementsHidden>
          {item.name.charAt(0).toUpperCase()}
        </Text>

        <View style={styles.cardTop}>
          <View style={[styles.dot, { backgroundColor: item.color }]} />
          <Text style={styles.motion} numberOfLines={1}>
            {item.motion}
          </Text>
        </View>

        <View>
          <Text style={styles.cardName}>{item.name}</Text>
          <Text style={styles.cardDesc} numberOfLines={2}>
            {item.desc}
          </Text>
          <View style={styles.ctaRow}>
            <Text style={styles.ctaText}>Start chat</Text>
            <View style={styles.ctaArrow}>
              <Text style={styles.ctaArrowText}>{'\u{2192}'}</Text>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={CHARACTERS}
        renderItem={renderCharacter}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <View style={styles.topRow}>
              {!embedded && (
                <Pressable
                  onPress={() => router.back()}
                  style={styles.backBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                >
                  <Text style={styles.backText}>{'\u{2190}'}</Text>
                </Pressable>
              )}
              <Text style={styles.wordmark}>daydream</Text>
              <View style={styles.castPill}>
                <View style={styles.pillDot} />
                <Text style={styles.pillText}>{String(CHARACTERS.length).padStart(2, '0')} CAST</Text>
              </View>
            </View>

            <Text style={styles.title}>
              Choose your{'\n'}
              <Text style={styles.titleAccent}>companion</Text>
            </Text>
            <Text style={styles.subtitle}>
              A small cast of characters, ready to talk, move, and keep you company.
            </Text>

            <View style={styles.sectionRow}>
              <Text style={styles.sectionLabel}>THE CAST</Text>
              <Text style={styles.sectionCount}>
                {loading ? 'SYNCING' : `${CHARACTERS.length} CHARACTERS`}
              </Text>
            </View>
          </View>
        }
        ListFooterComponent={
          loading ? (
            <ActivityIndicator color={palette.accent} style={styles.loader} />
          ) : (
            <Text style={styles.footnote}>More companions arriving soon.</Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background },
  list: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
    gap: 12,
  },
  row: { gap: 12 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 30,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: palette.ink, fontSize: 17 },
  wordmark: {
    color: palette.ink,
    fontSize: 24,
    fontFamily: SERIF,
    letterSpacing: -0.5,
  },
  castPill: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.hairline,
  },
  pillDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: palette.accent },
  pillText: {
    color: palette.muted,
    fontSize: 9.5,
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  title: {
    color: palette.ink,
    fontSize: 40,
    lineHeight: 43,
    fontFamily: SERIF,
    letterSpacing: -1,
  },
  titleAccent: { color: palette.accent, fontStyle: 'italic' },
  subtitle: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 14,
    maxWidth: 300,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 32,
    marginBottom: 14,
  },
  sectionLabel: {
    color: palette.ink,
    fontSize: 11,
    letterSpacing: 1.8,
    fontWeight: '700',
  },
  sectionCount: {
    color: palette.faint,
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: '600',
  },
  card: {
    flex: 1,
    minHeight: 206,
    backgroundColor: palette.surface,
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    overflow: 'hidden',
    justifyContent: 'space-between',
    borderCurve: 'continuous',
  },
  cardPressed: { opacity: 0.86, transform: [{ scale: 0.98 }] },
  glow: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    right: -55,
    top: -45,
  },
  monogram: {
    position: 'absolute',
    right: -6,
    top: -28,
    fontFamily: SERIF,
    fontSize: 132,
    lineHeight: 150,
    opacity: 0.16,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  motion: {
    flex: 1,
    color: '#6F6E65',
    fontSize: 9,
    letterSpacing: 1.1,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cardName: {
    color: palette.ink,
    fontFamily: SERIF,
    fontSize: 25,
    letterSpacing: -0.3,
  },
  cardDesc: {
    color: palette.muted,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 4,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  ctaText: {
    color: palette.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  ctaArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaArrowText: { color: palette.background, fontSize: 15, fontWeight: '700', marginTop: -1 },
  skeletonCard: { borderColor: '#1C1C19', justifyContent: 'space-between' },
  skeletonDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#242421' },
  skeletonBody: { gap: 8 },
  skeletonName: { width: '70%', height: 22, borderRadius: 8, backgroundColor: '#1E1E1B' },
  skeletonLine: { width: '100%', height: 9, borderRadius: 5, backgroundColor: '#191918' },
  loader: { marginTop: 8 },
  footnote: {
    color: palette.faint,
    fontSize: 11,
    letterSpacing: 0.4,
    textAlign: 'center',
    marginTop: 20,
  },
});
