import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AudioPlayer,
  RecordingPresets,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { readAsStringAsync, EncodingType } from 'expo-file-system/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import VRMViewer, { VRMViewerHandle } from '../../components/VRMViewer';
import { api, getAuthToken } from '../../lib/api';
import { getCharacter, resolveAvatarUrl } from '../../lib/characters';
import { AvatarWebSocket } from '../../lib/avatar-websocket';
import { useApp } from '../../context/AppContext';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const EMOTION_TO_VRM: Record<string, string> = {
  happy: 'happy', excited: 'happy', flirty: 'happy',
  sad: 'sad', scared: 'sad',
  angry: 'angry', disgusted: 'angry',
  surprised: 'surprised',
  thinking: 'relaxed', bored: 'relaxed',
  neutral: 'neutral',
};

const DEFAULT_MODEL = 'mistralai/mistral-small-2603';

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

const ANIMATION_MAP: Record<string, string> = {
  idle: 'idle', wave: 'wave', nod: 'nod', shake_head: 'shake_head',
  laugh: 'laugh', think: 'think', point: 'point', shrug: 'shrug',
  dance: 'dance', blow_kiss: 'blow_kiss', wave_hello: 'wave',
};

export default function ChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { characterId, characterName, avatarUrl: avatarUrlParam } = useLocalSearchParams<{
    characterId: string;
    characterName?: string;
    avatarUrl?: string;
  }>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(avatarUrlParam);

  const flatListRef = useRef<FlatList>(null);
  const viewerRef = useRef<VRMViewerHandle>(null);
  const wsRef = useRef<AvatarWebSocket | null>(null);
  const audioQueueRef = useRef<{ data: string; format: string }[]>([]);
  const isPlayingRef = useRef(false);
  const recordingActiveRef = useRef(false);
  const playerRef = useRef<AudioPlayer | null>(null);
  const currentResponseRef = useRef('');

  const { isTTSEnabled, isSTTEnabled } = useApp();
  const isTTSEnabledRef = useRef(isTTSEnabled);
  const isSTTEnabledRef = useRef(isSTTEnabled);

  useEffect(() => {
    isTTSEnabledRef.current = isTTSEnabled;
    isSTTEnabledRef.current = isSTTEnabled;
  }, [isTTSEnabled, isSTTEnabled]);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const char = getCharacter(characterId);
  const displayName = characterName || char.name;

  // When the screen is opened without params (direct landing), resolve the
  // model URL from the character map + avatar DB, falling back to R2.
  useEffect(() => {
    if (avatarUrlParam) return;
    let stale = false;
    (async () => {
      try {
        const { avatars } = await api.avatars.list();
        if (!stale) setAvatarUrl(resolveAvatarUrl(char, avatars));
      } catch {
        if (!stale) setAvatarUrl(resolveAvatarUrl(char, []));
      }
    })();
    return () => {
      stale = true;
    };
  }, [avatarUrlParam, char]);

  /* ── Audio Playback ── */
  const playNextAudioChunk = async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;

    isPlayingRef.current = true;
    const chunk = audioQueueRef.current.shift()!;

    try {
      const base64 = chunk.data;
      const audioUri = `data:audio/${chunk.format};base64,${base64}`;

      const player = createAudioPlayer({ uri: audioUri });
      playerRef.current = player;
      player.play();

      setIsSpeaking(true);

      const subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          subscription.remove();
          player.remove();
          if (playerRef.current === player) playerRef.current = null;
          setIsSpeaking(false);
          isPlayingRef.current = false;
          playNextAudioChunk();
        }
      });
    } catch {
      isPlayingRef.current = false;
      playNextAudioChunk();
    }
  };

  /* ── WebSocket Setup ── */
  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    const ws = new AvatarWebSocket(token, {
      onConnected: (sessionId) => {
        setWsConnected(true);
      },
      onToken: (text, _conversationId) => {
        currentResponseRef.current += text;
        setStreamingText((prev) => prev + text);
      },
      onEmotion: (emotion, intensity) => {
        const vrmEmotion = EMOTION_TO_VRM[emotion] || 'neutral';
        viewerRef.current?.setEmotion(vrmEmotion, intensity ?? 0.7);
      },
      onAnimation: (animation) => {
        const vrmAnim = ANIMATION_MAP[animation] || 'idle';
        viewerRef.current?.postAction(vrmAnim);
      },
      onAudioChunk: (data, format) => {
        if (!isTTSEnabledRef.current) return;
        audioQueueRef.current.push({ data, format });
        playNextAudioChunk();
      },
      onTranscript: (text) => {
        if (!text) return;
        setMessages((prev) => [
          ...prev,
          { id: `${Date.now()}-stt`, role: 'user', content: text, timestamp: new Date() },
        ]);
        setIsTyping(true);
        setStreamingText('');
        currentResponseRef.current = '';
        audioQueueRef.current = [];
        isPlayingRef.current = false;
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      },
      onDone: (_conversationId) => {
        const fullText = currentResponseRef.current;
        if (fullText) {
          setMessages((prev) => [
            ...prev,
            { id: Date.now().toString(), role: 'assistant', content: fullText, timestamp: new Date() },
          ]);
        }
        setStreamingText('');
        currentResponseRef.current = '';
        setIsTyping(false);
      },
      onError: (code, message) => {
        console.error('WS error:', message);
        setIsTyping(false);
        setStreamingText('');
        currentResponseRef.current = '';
        if (code === 'STT_ERROR') {
          setErrorNote(message);
          setTimeout(() => setErrorNote(null), 3000);
        }
      },
      onDisconnected: () => {
        setWsConnected(false);
      },
    });

    ws.connect();
    wsRef.current = ws;

    return () => {
      ws.disconnect();
    };
  }, []);

  useEffect(() => {
    return () => {
      audioQueueRef.current = [];
      isPlayingRef.current = false;
      playerRef.current?.remove();
      playerRef.current = null;
    };
  }, []);

  /* ── Voice Input ── */
  const startListening = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setErrorNote('Microphone permission is required for voice chat');
        setTimeout(() => setErrorNote(null), 3000);
        return;
      }
      if (!wsRef.current?.isConnected) {
        setErrorNote('Connecting, please try again in a moment');
        setTimeout(() => setErrorNote(null), 3000);
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      recordingActiveRef.current = true;
      setIsListening(true);
      setErrorNote(null);
    } catch {
      setErrorNote('Could not start recording');
      setTimeout(() => setErrorNote(null), 3000);
    }
  };

  const stopListening = async () => {
    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;
    setIsListening(false);

    try {
      await recorder.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      const uri = recorder.uri;
      if (!uri || !wsRef.current?.isConnected) return;

      const base64 = await readAsStringAsync(uri, { encoding: EncodingType.Base64 });
      if (!base64) return;

      setIsTyping(true);
      setStreamingText('');
      currentResponseRef.current = '';
      wsRef.current.sendAudio(base64, undefined, DEFAULT_MODEL, isTTSEnabledRef.current);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      setIsTyping(false);
      setErrorNote('Could not process that recording, please try again');
      setTimeout(() => setErrorNote(null), 3000);
    }
  };

  /* ── Send Message ── */
  const sendUserMessage = useCallback((text: string) => {
    if (!text.trim() || !wsRef.current?.isConnected) return;

    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), role: 'user', content: text, timestamp: new Date() },
    ]);
    setInputText('');
    setIsTyping(true);
    setStreamingText('');
    currentResponseRef.current = '';
    audioQueueRef.current = [];
    isPlayingRef.current = false;

    wsRef.current.sendChat(text, undefined, DEFAULT_MODEL, isTTSEnabledRef.current);

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  const sendTextMessage = useCallback(() => {
    const text = inputText.trim();
    if (!text) return;
    sendUserMessage(text);
  }, [inputText, sendUserMessage]);

  /* ── UI ── */
  const toggleMic = () => {
    if (isListening) {
      stopListening();
      return;
    }
    if (!isSTTEnabled) {
      setErrorNote('Voice chat is off — enable Speech-to-Text in Profile');
      setTimeout(() => setErrorNote(null), 3000);
      return;
    }
    startListening();
  };

  const renderMessage = useCallback(({ item }: { item: Message }) => (
    <View style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
      {item.role === 'assistant' && (
        <Text style={[styles.charName, { color: char.color }]}>{displayName}</Text>
      )}
      <Text style={[styles.bubbleText, item.role === 'user' ? styles.userText : styles.assistantText]}>
        {item.content}
      </Text>
    </View>
  ), [char, displayName]);

  return (
    <View style={styles.container}>
      {/* 3D Model */}
      <View style={styles.viewerWrap}>
        {avatarUrl ? (
          <VRMViewer ref={viewerRef} avatarUrl={avatarUrl} characterId={characterId} />
        ) : (
          <View style={styles.viewerLoading}>
            <ActivityIndicator size="small" color={palette.accent} />
          </View>
        )}
        <View style={[styles.viewerOverlay, { paddingTop: insets.top + 10 }]}>
          <View style={styles.topBar}>
            <Pressable
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.backBtnText}>{'\u{2190}'}</Text>
            </Pressable>
            <View style={styles.livePill}>
              <View
                style={[
                  styles.liveDot,
                  { backgroundColor: wsConnected ? palette.online : palette.danger },
                ]}
              />
              <Text style={styles.liveText}>
                {isSpeaking ? 'SPEAKING' : wsConnected ? 'LIVE' : 'CONNECTING'}
              </Text>
            </View>
          </View>

          <View style={styles.viewerBottom}>
            <View style={styles.heroMeta}>
              <Text style={styles.heroName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.heroMotion} numberOfLines={1}>
                {char.motion}
              </Text>
            </View>

            {isSpeaking && (
              <View style={styles.soundWaves}>
                {[10, 18, 26, 18, 10].map((h, i) => (
                  <View key={i} style={[styles.wave, { height: h }]} />
                ))}
              </View>
            )}

            <View style={styles.actionRow}>
              {[
                { key: 'dance', label: 'Dance' },
                { key: 'wave', label: 'Wave' },
                { key: 'smile', label: 'Smile' },
                { key: 'idle', label: 'Stop' },
              ].map((a) => (
                <Pressable
                  key={a.key}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    a.key === 'idle' && styles.actionBtnGhost,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={a.key === 'idle' ? 'Stop character motion' : `${a.label} motion`}
                  onPress={() => viewerRef.current?.postAction(a.key)}
                >
                  <Text
                    style={[styles.actionBtnLabel, a.key === 'idle' && styles.actionBtnLabelGhost]}
                  >
                    {a.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* Chat */}
      <KeyboardAvoidingView
        style={styles.chatWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sectionRow}>
          <Text style={styles.sectionLabel}>CONVERSATION</Text>
          <Text style={styles.sectionCount}>
            {messages.length === 0 ? 'NEW' : `${messages.length} MESSAGES`}
          </Text>
        </View>

        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          style={styles.msgList}
          contentContainerStyle={[
            styles.msgListContent,
            messages.length === 0 && styles.msgListEmpty,
          ]}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            !isTyping && !streamingText ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>Say hello to {displayName}.</Text>
                <Text style={styles.emptySub}>{char.desc}</Text>
              </View>
            ) : undefined
          }
          ListFooterComponent={
            <>
              {errorNote && (
                <View style={styles.errorNote}>
                  <Text style={styles.errorNoteText}>{errorNote}</Text>
                </View>
              )}
              {isListening && (
                <View style={styles.typing}>
                  <View style={[styles.typingDot, { backgroundColor: palette.danger }]} />
                  <Text style={[styles.typingText, { color: palette.danger }]}>
                    Listening — tap stop when done
                  </Text>
                </View>
              )}
              {isTyping && (
                <View style={styles.typing}>
                  <View style={[styles.typingDot, { backgroundColor: char.color }]} />
                  <Text style={[styles.typingText, { color: palette.muted }]}>
                    {displayName} is thinking…
                  </Text>
                </View>
              )}
              {streamingText ? (
                <View style={[styles.bubble, styles.assistantBubble, styles.streamingBubble]}>
                  <Text style={[styles.charName, { color: char.color }]}>{displayName}</Text>
                  <Text style={[styles.bubbleText, styles.assistantText]}>{streamingText}</Text>
                </View>
              ) : null}
            </>
          }
        />

        <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.inputShell}>
            <TextInput
              style={styles.input}
              value={inputText}
              onChangeText={setInputText}
              placeholder={`Message ${displayName}…`}
              placeholderTextColor={palette.faint}
              multiline
              maxLength={500}
              onSubmitEditing={sendTextMessage}
              returnKeyType="send"
            />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.micBtn,
              isListening && styles.micBtnActive,
              pressed && styles.pressed,
            ]}
            onPress={toggleMic}
            accessibilityRole="button"
            accessibilityLabel={isListening ? 'Stop listening' : 'Start voice input'}
          >
            <Text style={[styles.micBtnText, isListening && styles.micBtnTextActive]}>
              {isListening ? 'STOP' : 'MIC'}
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              !inputText.trim() && styles.sendBtnDisabled,
              pressed && styles.pressed,
            ]}
            onPress={sendTextMessage}
            disabled={!inputText.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Text style={styles.sendBtnText}>{'\u{2191}'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background },
  viewerWrap: {
    height: 360,
    backgroundColor: palette.surface,
    position: 'relative',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.hairline,
  },
  viewerLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  viewerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(19,19,18,0.72)',
    borderWidth: 1,
    borderColor: palette.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  backBtnText: { color: palette.ink, fontSize: 17, marginTop: -1 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(19,19,18,0.72)',
    borderWidth: 1,
    borderColor: palette.hairline,
  },
  liveDot: { width: 5, height: 5, borderRadius: 3 },
  liveText: {
    color: palette.ink,
    fontSize: 9.5,
    letterSpacing: 1.4,
    fontWeight: '700',
  },
  viewerBottom: { gap: 14 },
  heroMeta: { gap: 4 },
  heroName: {
    color: palette.ink,
    fontSize: 38,
    fontFamily: SERIF,
    letterSpacing: -0.8,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 10,
  },
  heroMotion: {
    color: palette.muted,
    fontSize: 10,
    letterSpacing: 1.3,
    fontWeight: '700',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 8,
  },
  soundWaves: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 26 },
  wave: { width: 3, borderRadius: 2, backgroundColor: palette.accent },
  actionRow: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(19,19,18,0.78)',
    borderWidth: 1,
    borderColor: palette.hairline,
    borderCurve: 'continuous',
  },
  actionBtnGhost: { backgroundColor: 'rgba(11,11,10,0.55)' },
  actionBtnLabel: {
    color: palette.ink,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  actionBtnLabelGhost: { color: palette.muted },
  pressed: { opacity: 0.7 },
  chatWrap: { flex: 1 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  sectionLabel: {
    color: palette.faint,
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: '700',
  },
  sectionCount: {
    color: palette.faint,
    fontSize: 10,
    letterSpacing: 1.2,
    fontWeight: '600',
  },
  msgList: { flex: 1 },
  msgListContent: { paddingHorizontal: 20, paddingBottom: 16, gap: 10 },
  msgListEmpty: { flexGrow: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingBottom: 20 },
  emptyTitle: {
    color: palette.ink,
    fontSize: 22,
    fontFamily: SERIF,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  emptySub: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: palette.accent,
    borderBottomRightRadius: 6,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.hairline,
    borderBottomLeftRadius: 6,
  },
  streamingBubble: { borderColor: palette.accent + '40' },
  charName: {
    fontSize: 9.5,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  userText: { color: palette.background },
  assistantText: { color: palette.ink },
  typing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  typingDot: { width: 5, height: 5, borderRadius: 3 },
  typingText: { fontSize: 12.5, fontStyle: 'italic' },
  errorNote: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.danger + '40',
    backgroundColor: palette.danger + '14',
    borderCurve: 'continuous',
  },
  errorNoteText: { color: palette.danger, fontSize: 12.5 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.hairline,
    backgroundColor: palette.background,
  },
  inputShell: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: palette.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: palette.hairline,
    paddingHorizontal: 16,
    borderCurve: 'continuous',
  },
  input: {
    color: palette.ink,
    fontSize: 15,
    maxHeight: 100,
    paddingVertical: 12,
  },
  micBtn: {
    height: 48,
    minWidth: 56,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.hairline,
    borderCurve: 'continuous',
  },
  micBtnActive: { backgroundColor: palette.accent, borderColor: palette.accent },
  micBtnText: {
    color: palette.muted,
    fontSize: 9.5,
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  micBtnTextActive: { color: palette.background },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  sendBtnDisabled: { opacity: 0.28 },
  sendBtnText: { color: palette.background, fontSize: 20, fontWeight: '700', marginTop: -2 },
});
