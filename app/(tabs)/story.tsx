import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  STORY_SCENARIOS,
  StoryScenario,
  StorySession,
  countStoryEndings,
  groupMembersLine,
  loadStorySessions,
  NARRATOR,
} from '../../lib/story';

const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });

const palette = {
  background: '#0B0B0A',
  surface: '#131312',
  ink: '#F4F1E6',
  muted: '#8B8A80',
  faint: '#5E5D55',
  hairline: '#232320',
  accent: '#F2EE9B',
  online: '#8FD694',
};

export default function StoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState<Record<string, StorySession>>({});

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadStorySessions().then((all) => {
        if (alive) setSessions(all);
      });
      return () => {
        alive = false;
      };
    }, [])
  );

  const openStory = (scenario: StoryScenario) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({
      pathname: '/story/[scenarioId]',
      params: { scenarioId: scenario.id },
    } as any);
  };

  const renderScenario = ({ item, index }: { item: StoryScenario; index: number }) => {
    const session = sessions[item.id];
    const status = session ? (session.ended ? 'READ AGAIN' : 'CONTINUE') : 'ENTER CHAT';
    const initials = [NARRATOR, ...item.cast].slice(0, 4);
    const endings = countStoryEndings(item);

    return (
      <Pressable
        onPress={() => openStory(item)}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}. ${item.description}. ${status}`}
        style={({ pressed }) => [
          styles.card,
          { borderColor: item.accent + '26' },
          pressed && styles.cardPressed,
        ]}
      >
        <View style={[styles.glow, { backgroundColor: item.accent + '12' }]} />
        <Text style={styles.monogram} accessibilityElementsHidden>
          {item.emoji}
        </Text>

        <View style={styles.cardTop}>
          <Text style={styles.scenarioIndex}>
            SCENARIO {String(index + 1).padStart(2, '0')}
          </Text>
          <View style={styles.memberPill}>
            <View style={[styles.memberDot, { backgroundColor: item.accent }]} />
            <Text style={styles.memberText}>{item.cast.length + 2} IN CHAT</Text>
          </View>
        </View>

        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.cardTagline} numberOfLines={2}>
          {item.tagline}
        </Text>

        <View style={styles.castRow}>
          <View style={styles.avatarStack}>
            {initials.map((member, i) => (
              <View
                key={member.id}
                style={[
                  styles.avatarChip,
                  {
                    backgroundColor: member.color + '22',
                    borderColor: member.color + '66',
                    marginLeft: i === 0 ? 0 : -10,
                  },
                ]}
              >
                <Text style={[styles.avatarInitial, { color: member.color }]}>
                  {member.initials}
                </Text>
              </View>
            ))}
          </View>
          <Text style={styles.castNames} numberOfLines={1}>
            {groupMembersLine(item)}
          </Text>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.ctaRow}>
          <View style={styles.ctaLeft}>
            {session && !session.ended && (
              <View style={styles.liveDotWrap}>
                <View style={[styles.liveDot, { backgroundColor: palette.online }]} />
              </View>
            )}
            <Text style={[styles.ctaText, { color: item.accent }]}>{status}</Text>
            <Text style={styles.endingsText}>{endings} ENDINGS</Text>
          </View>
          <View style={[styles.ctaArrow, { backgroundColor: item.accent }]}>
            <Text style={styles.ctaArrowText}>{'\u{2192}'}</Text>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={STORY_SCENARIOS}
        renderItem={renderScenario}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <View style={styles.topRow}>
              <Text style={styles.wordmark}>daydream</Text>
              <View style={styles.tagPill}>
                <View style={styles.pillDot} />
                <Text style={styles.pillText}>STORY MODE</Text>
              </View>
            </View>

            <Text style={styles.title}>
              Get dropped{'\n'}
              <Text style={styles.titleAccent}>into the chat.</Text>
            </Text>
            <Text style={styles.subtitle}>
              Pick a group chat. The narrator sets the scene, the cast texts back, and your
              replies decide where the night goes.
            </Text>

            <View style={styles.sectionRow}>
              <Text style={styles.sectionLabel}>LIVE GROUP CHATS</Text>
              <Text style={styles.sectionCount}>
                {String(STORY_SCENARIOS.length).padStart(2, '0')} STORIES
              </Text>
            </View>
          </View>
        }
        ListFooterComponent={
          <Text style={styles.footnote}>New episodes arrive when the city gets quiet.</Text>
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
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  wordmark: {
    color: palette.ink,
    fontSize: 24,
    fontFamily: SERIF,
    letterSpacing: -0.5,
  },
  tagPill: {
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
    maxWidth: 320,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 32,
    marginBottom: 4,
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
    backgroundColor: palette.surface,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
  cardPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  glow: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    right: -70,
    top: -60,
  },
  monogram: {
    position: 'absolute',
    right: 2,
    top: -14,
    fontSize: 120,
    lineHeight: 140,
    opacity: 0.14,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  scenarioIndex: {
    color: palette.faint,
    fontSize: 9.5,
    letterSpacing: 1.4,
    fontWeight: '700',
  },
  memberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.background + '66',
  },
  memberDot: { width: 5, height: 5, borderRadius: 3 },
  memberText: {
    color: palette.muted,
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '700',
  },
  cardTitle: {
    color: palette.ink,
    fontFamily: SERIF,
    fontSize: 28,
    letterSpacing: -0.5,
    lineHeight: 32,
    maxWidth: '86%',
  },
  cardTagline: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    maxWidth: '90%',
  },
  castRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  avatarStack: { flexDirection: 'row', alignItems: 'center' },
  avatarChip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 12,
    fontFamily: SERIF,
  },
  castNames: {
    flex: 1,
    color: palette.faint,
    fontSize: 10.5,
    letterSpacing: 0.2,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: palette.hairline,
    marginTop: 16,
    marginBottom: 14,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ctaLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDotWrap: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: palette.online + '55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: { width: 5, height: 5, borderRadius: 3 },
  ctaText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  endingsText: {
    color: palette.faint,
    fontSize: 9,
    letterSpacing: 1.1,
    fontWeight: '600',
  },
  ctaArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaArrowText: { color: palette.background, fontSize: 15, fontWeight: '700', marginTop: -1 },
  footnote: {
    color: palette.faint,
    fontSize: 11,
    letterSpacing: 0.4,
    textAlign: 'center',
    marginTop: 20,
  },
});
