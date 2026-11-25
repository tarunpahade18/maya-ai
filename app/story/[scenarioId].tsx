import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  getStoryScenario,
  getStoryMember,
  StoryCastMember,
  StoryChoice,
  StoryLine,
  StoryScene,
  StoryScenario,
  NARRATOR,
  loadStorySessions,
  resetStorySession,
  saveStorySession,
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
  danger: '#E06A63',
  online: '#8FD694',
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const lineDelay = (line: StoryLine) =>
  Math.min(line.kind === 'narration' ? 1750 : 1550, 650 + line.text.length * 9);

export default function StoryChatScreen() {
  const { scenarioId } = useLocalSearchParams<{ scenarioId: string }>();
  const router = useRouter();
  const scenario = getStoryScenario(scenarioId);

  if (!scenario) {
    return <MissingStory onBack={() => router.back()} />;
  }

  return <StoryChat key={scenario.id} scenario={scenario} />;
}

function StoryChat({ scenario }: { scenario: StoryScenario }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [log, setLog] = useState<StoryLine[]>([]);
  const [scene, setScene] = useState<StoryScene | null>(null);
  const [typingFrom, setTypingFrom] = useState<string | null>(null);
  const [choicesReady, setChoicesReady] = useState(false);
  const [input, setInput] = useState('');
  const [booted, setBooted] = useState(false);

  const listRef = useRef<FlatList<StoryLine>>(null);
  const runRef = useRef(0);
  const reactionRef = useRef(0);
  const logRef = useRef<StoryLine[]>([]);
  const sceneRef = useRef<StoryScene | null>(null);
  const sceneIdRef = useRef<string | null>(null);

  const appendLog = useCallback(
    (entries: StoryLine[]) => {
      logRef.current = [...logRef.current, ...entries];
      setLog(logRef.current);
      if (sceneIdRef.current) {
        saveStorySession({
          scenarioId: scenario.id,
          sceneId: sceneIdRef.current,
          log: logRef.current,
          updatedAt: Date.now(),
          ended: Boolean(sceneRef.current?.ending),
        });
      }
    },
    [scenario.id]
  );

  const playScene = useCallback(
    async (sceneId: string) => {
      const next = scenario.scenes[sceneId];
      if (!next) return;

      const run = ++runRef.current;
      sceneIdRef.current = sceneId;
      sceneRef.current = next;
      setScene(next);
      setChoicesReady(false);

      saveStorySession({
        scenarioId: scenario.id,
        sceneId,
        log: logRef.current,
        updatedAt: Date.now(),
        ended: Boolean(next.ending),
      });

      for (const line of next.lines) {
        if (run !== runRef.current) return;
        setTypingFrom(line.from);
        await delay(lineDelay(line));
        if (run !== runRef.current) return;
        setTypingFrom(null);
        appendLog([line]);
        await delay(200);
      }

      if (run !== runRef.current) return;
      setChoicesReady(true);
    },
    [appendLog, scenario]
  );

  useEffect(() => {
    let alive = true;

    (async () => {
      const sessions = await loadStorySessions();
      if (!alive) return;

      const saved = sessions[scenario.id];
      const savedScene = saved ? scenario.scenes[saved.sceneId] : undefined;

      if (saved && saved.log.length > 0 && savedScene) {
        logRef.current = saved.log;
        sceneRef.current = savedScene;
        sceneIdRef.current = saved.sceneId;
        setLog(saved.log);
        setScene(savedScene);
        setChoicesReady(Boolean(savedScene.choices?.length) || Boolean(savedScene.ending));
        setBooted(true);
      } else {
        setBooted(true);
        playScene(scenario.start);
      }
    })();

    return () => {
      alive = false;
      runRef.current += 1;
    };
  }, [playScene, scenario]);

  useEffect(() => {
    if (!booted) return;
    const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 70);
    return () => clearTimeout(t);
  }, [log.length, typingFrom, choicesReady, booted]);

  const chooseReply = useCallback(
    async (choice: StoryChoice) => {
      if (!choicesReady || typingFrom) return;
      Haptics.selectionAsync().catch(() => {});
      appendLog([{ from: 'me', text: choice.text }]);
      setChoicesReady(false);
      setInput('');
      await delay(620);
      playScene(choice.next);
    },
    [appendLog, choicesReady, playScene, typingFrom]
  );

  const sendFreeText = useCallback(async () => {
    const text = input.trim();
    if (!text || !choicesReady || typingFrom || sceneRef.current?.ending) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setInput('');
    appendLog([{ from: 'me', text }]);
    setChoicesReady(false);

    const pool =
      sceneRef.current?.reactions && sceneRef.current.reactions.length > 0
        ? sceneRef.current.reactions
        : scenario.reactions;
    const reaction = pool[reactionRef.current % pool.length];
    reactionRef.current += 1;

    await delay(620);
    setTypingFrom(reaction.from);
    await delay(520 + Math.min(text.length * 12, 900));
    setTypingFrom(null);
    appendLog([reaction]);
    setChoicesReady(true);
  }, [appendLog, choicesReady, input, scenario.reactions, typingFrom]);

  const restart = useCallback(() => {
    Alert.alert('Restart this story', 'Your messages in this group chat will be erased.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Restart',
        style: 'destructive',
        onPress: () => {
          runRef.current += 1;
          logRef.current = [];
          sceneRef.current = null;
          sceneIdRef.current = null;
          reactionRef.current = 0;
          setLog([]);
          setScene(null);
          setTypingFrom(null);
          setChoicesReady(false);
          setInput('');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          resetStorySession(scenario.id).then(() => playScene(scenario.start));
        },
      },
    ]);
  }, [playScene, scenario.id, scenario.start]);

  const lastUserIndex = (() => {
    for (let i = log.length - 1; i >= 0; i -= 1) {
      if (log[i].from === 'me') return i;
    }
    return -1;
  })();

  const renderLine = ({ item, index }: { item: StoryLine; index: number }) => {
    if (item.kind === 'narration' || item.from === 'narrator') {
      return <Narration text={item.text} />;
    }
    if (item.from === 'me') {
      return <UserBubble text={item.text} delivered={index === lastUserIndex} />;
    }
    return <CharacterBubble member={getStoryMember(scenario, item.from)} text={item.text} />;
  };

  const typingMember = typingFrom
    ? typingFrom === 'narrator'
      ? NARRATOR
      : getStoryMember(scenario, typingFrom)
    : null;

  const isEnding = Boolean(scene?.ending);
  const showChoices = choicesReady && Boolean(scene?.choices?.length) && !isEnding;
  const avatars = [NARRATOR, ...scenario.cast].slice(0, 3);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back to stories"
        >
          <Text style={styles.backText}>{'\u{2190}'}</Text>
        </Pressable>

        <View style={styles.groupAvatar}>
          {avatars.map((member, i) => (
            <View
              key={member.id}
              style={[
                styles.groupAvatarChip,
                {
                  backgroundColor: member.color + '2E',
                  borderColor: member.color + '99',
                  left: i * 11,
                  zIndex: avatars.length - i,
                },
              ]}
            >
              <Text style={[styles.groupAvatarInitial, { color: member.color }]}>
                {member.initials}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.headerInfo}>
          <Text style={styles.groupName} numberOfLines={1}>
            {scenario.groupName}
          </Text>
          <View style={styles.groupMetaRow}>
            <View style={styles.onlineDot} />
            <Text style={styles.groupMeta} numberOfLines={1}>
              {scenario.cast.length + 2} members · all here
            </Text>
          </View>
        </View>

        <Pressable
          onPress={restart}
          style={({ pressed }) => [styles.restartBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Restart story"
        >
          <Text style={styles.restartText}>{'\u{21BA}'}</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {!booted ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={palette.accent} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={log}
            renderItem={renderLine}
            keyExtractor={(_, index) => String(index)}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListHeaderComponent={
              <View style={styles.dateRow}>
                <View style={styles.dateLine} />
                <Text style={styles.dateText}>TONIGHT · {scenario.time}</Text>
                <View style={styles.dateLine} />
              </View>
            }
            ListFooterComponent={
              <View style={styles.footerGap}>
                {typingMember && (
                  <TypingRow member={typingMember} narration={typingFrom === 'narrator'} />
                )}
                {scene?.ending && (
                  <View style={styles.endingCard}>
                    <Text style={styles.endingEyebrow}>END OF EPISODE</Text>
                    <Text style={styles.endingTitle}>{scene.ending.title}</Text>
                    <Text style={styles.endingNote}>{scene.ending.note}</Text>
                  </View>
                )}
                {!scene?.ending && choicesReady && (
                  <Text style={styles.hint}>Pick a reply below — or type your own.</Text>
                )}
              </View>
            }
          />
        )}

        {isEnding ? (
          <View style={[styles.endingBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Pressable
              onPress={restart}
              style={({ pressed }) => [styles.endingPrimary, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Replay story"
            >
              <Text style={styles.endingPrimaryText}>Replay story</Text>
            </Pressable>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.endingGhost, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Back to stories"
            >
              <Text style={styles.endingGhostText}>Back to stories</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {showChoices && (
              <View style={styles.choiceWrap}>
                <Text style={styles.choiceLabel}>YOUR MOVE · TAP TO SEND</Text>
                {scene!.choices!.map((choice, index) => (
                  <Pressable
                    key={`${choice.next}-${index}`}
                    onPress={() => chooseReply(choice)}
                    style={({ pressed }) => [styles.choiceChip, pressed && styles.choicePressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Reply: ${choice.text}`}
                  >
                    <Text style={styles.choiceIndex}>{String(index + 1).padStart(2, '0')}</Text>
                    <Text style={styles.choiceText}>{choice.text}</Text>
                    <Text style={styles.choiceArrow}>{'\u{2192}'}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.inputRow}>
              <View style={styles.inputShell}>
                <TextInput
                  style={styles.input}
                  value={input}
                  onChangeText={setInput}
                  placeholder={`Message ${scenario.groupName}…`}
                  placeholderTextColor={palette.faint}
                  multiline
                  maxLength={280}
                  onSubmitEditing={sendFreeText}
                  returnKeyType="send"
                  editable={choicesReady && !typingFrom}
                />
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.sendBtn,
                  (!input.trim() || !choicesReady || Boolean(typingFrom)) && styles.sendBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={sendFreeText}
                disabled={!input.trim() || !choicesReady || Boolean(typingFrom)}
                accessibilityRole="button"
                accessibilityLabel="Send message"
              >
                <Text style={styles.sendText}>{'\u{2191}'}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

function FadeIn({ children }: { children: React.ReactNode }) {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [anim]);

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          {
            translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

function Narration({ text }: { text: string }) {
  return (
    <FadeIn>
      <View style={styles.narration}>
        <Text style={styles.narrationLabel}>NARRATOR</Text>
        <Text style={styles.narrationText}>{text}</Text>
      </View>
    </FadeIn>
  );
}

function CharacterBubble({ member, text }: { member: StoryCastMember; text: string }) {
  return (
    <FadeIn>
      <View style={styles.charRow}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: member.color + '22', borderColor: member.color + '66' },
          ]}
        >
          <Text style={[styles.avatarText, { color: member.color }]}>{member.initials}</Text>
        </View>
        <View style={styles.charStack}>
          <Text style={[styles.charName, { color: member.color }]} numberOfLines={1}>
            {member.name}
          </Text>
          <View style={styles.charBubble}>
            <Text style={styles.charText}>{text}</Text>
          </View>
        </View>
      </View>
    </FadeIn>
  );
}

function UserBubble({ text, delivered }: { text: string; delivered: boolean }) {
  return (
    <FadeIn>
      <View style={styles.userWrap}>
        <View style={styles.userBubble}>
          <Text style={styles.userText}>{text}</Text>
        </View>
        {delivered && <Text style={styles.delivered}>{'\u2713\u2713'} delivered</Text>}
      </View>
    </FadeIn>
  );
}

function TypingRow({ member, narration }: { member: StoryCastMember; narration: boolean }) {
  return (
    <FadeIn>
      <View style={styles.charRow}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: member.color + '22', borderColor: member.color + '66' },
          ]}
        >
          <Text style={[styles.avatarText, { color: member.color }]}>{member.initials}</Text>
        </View>
        <View style={styles.typingBubble}>
          <Text style={[styles.typingName, { color: member.color }]}>
            {member.name} {narration ? 'is setting the scene' : 'is typing'}
          </Text>
          <View style={styles.dotsRow}>
            <TypingDot delay={0} />
            <TypingDot delay={150} />
            <TypingDot delay={300} />
          </View>
        </View>
      </View>
    </FadeIn>
  );
}

function TypingDot({ delay: dotDelay }: { delay: number }) {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(dotDelay),
        Animated.timing(anim, { toValue: 1, duration: 280, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 280, useNativeDriver: true }),
        Animated.delay(260),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim, dotDelay]);

  return (
    <Animated.View
      style={[
        styles.typingDot,
        {
          opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
          ],
        },
      ]}
    />
  );
}

function MissingStory({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, styles.missing, { paddingTop: insets.top + 8 }]}>
      <Text style={styles.missingTitle}>This story slipped away.</Text>
      <Text style={styles.missingNote}>The group chat you were looking for has gone quiet.</Text>
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.endingPrimary, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Back to stories"
      >
        <Text style={styles.endingPrimaryText}>Back to stories</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: palette.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.hairline,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.background,
    borderWidth: 1,
    borderColor: palette.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: palette.ink, fontSize: 16, marginTop: -1 },
  groupAvatar: { width: 56, height: 32, position: 'relative' },
  groupAvatarChip: {
    position: 'absolute',
    top: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupAvatarInitial: { fontSize: 12.5, fontFamily: SERIF },
  headerInfo: { flex: 1, gap: 3 },
  groupName: {
    color: palette.ink,
    fontSize: 17,
    fontFamily: SERIF,
    letterSpacing: -0.2,
  },
  groupMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  onlineDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: palette.online },
  groupMeta: { color: palette.muted, fontSize: 10.5, flex: 1 },
  restartBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: palette.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restartText: { color: palette.muted, fontSize: 16, marginTop: -1 },
  body: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 12 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  dateLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: palette.hairline },
  dateText: {
    color: palette.faint,
    fontSize: 9,
    letterSpacing: 1.4,
    fontWeight: '700',
  },
  footerGap: { gap: 12, paddingTop: 2 },
  narration: {
    alignSelf: 'center',
    maxWidth: '94%',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.surface + 'B0',
    borderCurve: 'continuous',
  },
  narrationLabel: {
    color: palette.faint,
    fontSize: 8.5,
    letterSpacing: 1.6,
    fontWeight: '700',
    marginBottom: 3,
  },
  narrationText: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  charRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  avatarText: { fontSize: 12, fontFamily: SERIF },
  charStack: { flex: 1, maxWidth: '84%' },
  charName: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 4,
    marginLeft: 3,
  },
  charBubble: {
    alignSelf: 'flex-start',
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.hairline,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderCurve: 'continuous',
  },
  charText: { color: palette.ink, fontSize: 15, lineHeight: 21 },
  userWrap: { alignItems: 'flex-end', gap: 4 },
  userBubble: {
    maxWidth: '82%',
    backgroundColor: palette.accent,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderCurve: 'continuous',
  },
  userText: { color: palette.background, fontSize: 15, lineHeight: 21 },
  delivered: {
    color: palette.faint,
    fontSize: 9,
    letterSpacing: 0.4,
    marginRight: 4,
  },
  typingBubble: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.hairline,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 5,
    borderCurve: 'continuous',
  },
  typingName: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  typingDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: palette.muted },
  hint: {
    color: palette.faint,
    fontSize: 10.5,
    letterSpacing: 0.2,
    textAlign: 'center',
    marginTop: 2,
  },
  endingCard: {
    marginTop: 6,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.accent + '38',
    backgroundColor: palette.surface,
    borderCurve: 'continuous',
  },
  endingEyebrow: {
    color: palette.accent,
    fontSize: 9,
    letterSpacing: 1.8,
    fontWeight: '700',
    marginBottom: 8,
  },
  endingTitle: {
    color: palette.ink,
    fontSize: 24,
    fontFamily: SERIF,
    letterSpacing: -0.4,
  },
  endingNote: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  endingBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.hairline,
    backgroundColor: palette.background,
  },
  endingPrimary: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  endingPrimaryText: {
    color: palette.background,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  endingGhost: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  endingGhostText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  composer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.hairline,
    backgroundColor: palette.background,
  },
  choiceWrap: { gap: 7 },
  choiceLabel: {
    color: palette.faint,
    fontSize: 9,
    letterSpacing: 1.4,
    fontWeight: '700',
    marginBottom: 1,
  },
  choiceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.surface,
    borderCurve: 'continuous',
  },
  choicePressed: { opacity: 0.75, borderColor: palette.accent + '55' },
  choiceIndex: {
    color: palette.faint,
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '700',
  },
  choiceText: { flex: 1, color: palette.ink, fontSize: 12.5, lineHeight: 17 },
  choiceArrow: { color: palette.accent, fontSize: 14, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputShell: {
    flex: 1,
    minHeight: 46,
    justifyContent: 'center',
    backgroundColor: palette.surface,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: palette.hairline,
    paddingHorizontal: 16,
    borderCurve: 'continuous',
  },
  input: { color: palette.ink, fontSize: 15, maxHeight: 96, paddingVertical: 11 },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  sendBtnDisabled: { opacity: 0.28 },
  sendText: { color: palette.background, fontSize: 20, fontWeight: '700', marginTop: -2 },
  pressed: { opacity: 0.7 },
  missing: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 30,
  },
  missingTitle: {
    color: palette.ink,
    fontSize: 26,
    fontFamily: SERIF,
    textAlign: 'center',
  },
  missingNote: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 12,
  },
});
