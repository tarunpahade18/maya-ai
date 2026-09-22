import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Audio } from 'expo-av';
import { useLocalSearchParams } from 'expo-router';
import VRMViewer, { VRMViewerHandle } from '../../components/VRMViewer';
import { getAuthToken } from '../../lib/api';
import { AvatarWebSocket } from '../../lib/avatar-websocket';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const CHARACTERS: Record<string, { name: string; color: string; emoji: string }> = {
  sakura: { name: 'Sakura', color: '#FF6B9D', emoji: '\u{1F338}' },
  kaito: { name: 'Kaito', color: '#4ECDC4', emoji: '\u{1F3B6}' },
  luna: { name: 'Luna', color: '#9B59B6', emoji: '\u{1F431}' },
  ryu: { name: 'Ryu', color: '#E74C3C', emoji: '\u{1F525}' },
};

const EMOTION_TO_VRM: Record<string, string> = {
  happy: 'happy', excited: 'happy', flirty: 'happy',
  sad: 'sad', scared: 'sad',
  angry: 'angry', disgusted: 'angry',
  surprised: 'surprised',
  thinking: 'relaxed', bored: 'relaxed',
  neutral: 'neutral',
};

const ANIMATION_MAP: Record<string, string> = {
  idle: 'idle', wave: 'wave', nod: 'idle', shake_head: 'idle',
  laugh: 'laugh', think: 'idle', point: 'idle', shrug: 'idle',
  dance: 'dance', blow_kiss: 'wave', wave_hello: 'wave',
};

export default function ChatScreen() {
  const { characterId, characterName, avatarUrl } = useLocalSearchParams<{
    characterId: string;
    characterName: string;
    avatarUrl: string;
  }>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [streamingText, setStreamingText] = useState('');

  const flatListRef = useRef<FlatList>(null);
  const viewerRef = useRef<VRMViewerHandle>(null);
  const wsRef = useRef<AvatarWebSocket | null>(null);
  const audioQueueRef = useRef<{ data: string; format: string }[]>([]);
  const isPlayingRef = useRef(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const currentResponseRef = useRef('');

  const char = CHARACTERS[characterId] || CHARACTERS.sakura;
  const displayName = characterName || char.name;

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
      onEmotion: (emotion, _intensity) => {
        const vrmEmotion = EMOTION_TO_VRM[emotion] || 'neutral';
        // VRMViewer renders the avatar; emotion/animation commands
        // are handled inside the WebView based on server events.
      },
      onAnimation: (animation) => {
        const vrmAnim = ANIMATION_MAP[animation] || 'idle';
        // Reserved for future animation control.
      },
      onAudioChunk: (data, format) => {
        audioQueueRef.current.push({ data, format });
        playNextAudioChunk();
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
      onError: (_code, message) => {
        console.error('WS error:', message);
        setIsTyping(false);
        setStreamingText('');
        currentResponseRef.current = '';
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

  /* ── Audio Playback ── */
  const playNextAudioChunk = async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;

    isPlayingRef.current = true;
    const chunk = audioQueueRef.current.shift()!;

    try {
      const base64 = chunk.data;
      const audioUri = `data:audio/${chunk.format};base64,${base64}`;

      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true }
      );

      setIsSpeaking(true);

      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsSpeaking(false);
          isPlayingRef.current = false;
          sound.unloadAsync();
          playNextAudioChunk();
        }
      });
    } catch {
      isPlayingRef.current = false;
      playNextAudioChunk();
    }
  };

  /* ── Voice Input ── */
  const startListening = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) return;
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = recording;
      setIsListening(true);
    } catch {}
  };

  const stopListening = async () => {
    if (!recordingRef.current) return;
    setIsListening(false);

    try {
      await recordingRef.current.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;

      if (uri) {
        sendUserMessage('[Voice message]');
      }
    } catch {}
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

    wsRef.current.sendChat(text);

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  }, []);

  const sendTextMessage = useCallback(() => {
    const text = inputText.trim();
    if (!text) return;
    sendUserMessage(text);
  }, [inputText, sendUserMessage]);

  /* ── UI ── */
  const toggleMic = () => {
    if (isListening) stopListening();
    else startListening();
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
    <SafeAreaView style={styles.container}>
      {/* 3D Model */}
      <View style={styles.viewerWrap}>
        {avatarUrl ? (
          <VRMViewer ref={viewerRef} avatarUrl={avatarUrl} />
        ) : (
          <View style={styles.viewer}>
            <ActivityIndicator size="large" color="#E50914" />
          </View>
        )}
        <View style={styles.viewerOverlay}>
          <View style={styles.topBar}>
            <View style={styles.statusRow}>
              <View style={[styles.dot, { backgroundColor: wsConnected ? '#4CAF50' : '#F44336' }]} />
              <Text style={styles.statusText}>
                {isSpeaking ? `${displayName} is speaking...` : wsConnected ? displayName : 'Connecting...'}
              </Text>
            </View>
          </View>
          <View>
            <View style={styles.actionRow}>
              {[
                { key: 'dance', label: 'Dance', icon: '\u{1F483}' },
                { key: 'wave', label: 'Wave', icon: '\u{1F44B}' },
                { key: 'smile', label: 'Smile', icon: '\u{1F60A}' },
                { key: 'blow_kiss', label: 'Kiss', icon: '\u{1F618}' },
              ].map((a) => (
                <TouchableOpacity
                  key={a.key}
                  style={styles.actionBtn}
                  onPress={() => viewerRef.current?.postAction(a.key)}
                >
                  <Text style={styles.actionBtnIcon}>{a.icon}</Text>
                  <Text style={styles.actionBtnLabel}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {isSpeaking && (
              <View style={styles.speakingOverlay}>
                <View style={styles.soundWaves}>
                  {[10, 20, 30, 20, 10].map((h, i) => (
                    <View key={i} style={[styles.wave, { height: h }]} />
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Chat */}
      <KeyboardAvoidingView style={styles.chatWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          style={styles.msgList}
          contentContainerStyle={styles.msgListContent}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          ListFooterComponent={
            <>
              {isTyping && (
                <View style={styles.typing}>
                  <ActivityIndicator size="small" color={char.color} />
                  <Text style={[styles.typingText, { color: char.color }]}>{displayName} is thinking...</Text>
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

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder={`Say something to ${displayName}...`}
            placeholderTextColor="#555"
            multiline
            maxLength={500}
            onSubmitEditing={sendTextMessage}
            returnKeyType="send"
          />
          <TouchableOpacity style={[styles.micBtn, isListening && styles.micBtnActive]} onPress={toggleMic}>
            <Text style={styles.micBtnIcon}>{isListening ? '\u{23F9}\uFE0F' : '\u{1F3A4}'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sendBtn, !inputText.trim() && styles.sendBtnDisabled]}
            onPress={sendTextMessage}
            disabled={!inputText.trim()}
          >
            <Text style={styles.sendBtnText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0F0F' },
  viewerWrap: { height: 340, backgroundColor: '#1a1a2e', position: 'relative' },
  viewer: { flex: 1 },
  viewerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'space-between', padding: 12 },
  topBar: {},
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  speakingOverlay: { alignItems: 'center', paddingBottom: 20 },
  actionRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 14 },
  actionBtn: { alignItems: 'center', minWidth: 56, borderRadius: 14, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  actionBtnIcon: { fontSize: 22 },
  actionBtnLabel: { color: '#fff', fontSize: 11, fontWeight: '600', marginTop: 2 },
  soundWaves: { flexDirection: 'row', gap: 4, alignItems: 'flex-end', height: 30 },
  wave: { width: 4, borderRadius: 2, backgroundColor: '#FF6B9D' },
  chatWrap: { flex: 1 },
  msgList: { flex: 1, paddingHorizontal: 12 },
  msgListContent: { paddingVertical: 12, gap: 8 },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#E50914', borderBottomRightRadius: 4 },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: '#1E1E2E', borderBottomLeftRadius: 4 },
  streamingBubble: { borderWidth: 1, borderColor: '#FF6B9D40' },
  charName: { fontSize: 11, fontWeight: '700', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  bubbleText: { fontSize: 15, lineHeight: 20 },
  userText: { color: '#fff' },
  assistantText: { color: '#E0E0E0' },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12 },
  typingText: { fontSize: 13, fontStyle: 'italic' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#1E1E2E', gap: 8 },
  input: { flex: 1, backgroundColor: '#1E1E2E', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, color: '#fff', fontSize: 15, maxHeight: 100 },
  micBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1E1E2E', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#444' },
  micBtnActive: { backgroundColor: '#E50914', borderColor: '#E50914', transform: [{ scale: 1.1 }] },
  micBtnIcon: { fontSize: 20 },
  sendBtn: { backgroundColor: '#E50914', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 10, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
