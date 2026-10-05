import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api, Avatar } from '../lib/api';

const CHARACTERS = [
  {
    id: 'sakura',
    name: 'Sakura',
    emoji: '\u{1F338}',
    color: '#FF6B9D',
    desc: 'Cheerful & energetic anime girl who loves singing and dancing',
    r2Key: 'Avatar1.vrm',
    motion: 'Lively dance · expressive gestures',
  },
  {
    id: 'kaito',
    name: 'Kaito',
    emoji: '\u{1F3B6}',
    color: '#4ECDC4',
    desc: 'Cool mysterious musician with a hidden soft side',
    r2Key: 'avatar2.vroid',
    motion: 'Laid-back rhythm · subtle gestures',
  },
  {
    id: 'luna',
    name: 'Luna',
    emoji: '\u{1F431}',
    color: '#9B59B6',
    desc: 'Magical cat girl from another dimension, playful & wise',
    r2Key: 'Avatar1.vrm',
    motion: 'Playful sway · light gestures',
  },
  {
    id: 'ryu',
    name: 'Ryu',
    emoji: '\u{1F525}',
    color: '#E74C3C',
    desc: 'Dragon warrior, brave and honorable protector',
    r2Key: 'avatar2.vroid',
    motion: 'Steady rhythm · restrained gestures',
  },
];

const R2_BASE = 'https://silent-dew-6a5c.tarunpahade55.workers.dev/vrm';

export default function CharactersScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [avatars, setAvatars] = useState<Avatar[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { avatars: dbAvatars } = await api.avatars.list();
        setAvatars(dbAvatars);
      } catch {}
      setLoading(false);
    })();
  }, []);

  const handleSelect = (charId: string, charName: string, r2Key: string) => {
    const baseName = r2Key.replace(/\.(vrm|vroid)$/i, '').toLowerCase();
    const exportedAvatar = avatars.find(avatar => avatar.file_type === 'vrm' && (
      avatar.name.toLowerCase() === charName.toLowerCase() ||
      avatar.r2_key.replace(/\.vrm$/i, '').toLowerCase() === baseName
    ));
    if (!exportedAvatar && /\.vroid$/i.test(r2Key)) {
      Alert.alert('VRM export needed', `${charName}'s model is a VRoid Studio project. Export it as a VRM avatar and upload it with the name ${charName} to enable animated chat.`);
      return;
    }
    const avatarUrl = exportedAvatar?.file_url || `${R2_BASE}/${exportedAvatar?.r2_key || r2Key}`;
    router.push({
      pathname: '/chat/[characterId]',
      params: {
        characterId: charId,
        characterName: charName,
        avatarUrl: avatarUrl,
      },
    } as any);
  };

  const renderCharacter = ({ item }: { item: typeof CHARACTERS[0] }) => (
    <TouchableOpacity
      style={[styles.card, { borderColor: item.color + '40' }]}
      onPress={() => handleSelect(item.id, item.name, item.r2Key)}
      activeOpacity={0.7}
    >
      <View style={[styles.avatarCircle, { backgroundColor: item.color + '20' }]}>
        <Text style={styles.avatarEmoji}>{item.emoji}</Text>
      </View>
      <View style={styles.cardInfo}>
        <Text style={[styles.cardName, { color: item.color }]}>{item.name}</Text>
        <Text style={styles.cardDesc}>{item.desc}</Text>
        <Text style={[styles.motionLabel, { color: item.color }]}>{item.motion}</Text>
      </View>
      <View style={[styles.chatBtn, { backgroundColor: item.color }]}>
        <Text style={styles.chatBtnText}>Chat</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {!embedded && (
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backText}>{'\u{2190}'}</Text>
          </TouchableOpacity>
        )}
        <Text style={[styles.title, !embedded && { marginLeft: 12 }]}>Choose a Character</Text>
      </View>

      <Text style={styles.subtitle}>Start a conversation with an anime character</Text>

      {loading ? (
        <ActivityIndicator size="large" color="#E50914" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={CHARACTERS}
          renderItem={renderCharacter}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0F0F' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1E1E2E', justifyContent: 'center', alignItems: 'center' },
  backText: { color: '#fff', fontSize: 18 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', marginLeft: 12 },
  subtitle: { color: '#666', fontSize: 14, paddingHorizontal: 16, marginTop: 4, marginBottom: 20 },
  list: { paddingHorizontal: 16, gap: 12, paddingBottom: 32 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 14,
  },
  avatarCircle: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  avatarEmoji: { fontSize: 28 },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 17, fontWeight: '700', marginBottom: 2 },
  cardDesc: { color: '#999', fontSize: 13, lineHeight: 18 },
  motionLabel: { fontSize: 11, lineHeight: 16, marginTop: 6 },
  chatBtn: { borderRadius: 14, paddingHorizontal: 18, paddingVertical: 8 },
  chatBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
