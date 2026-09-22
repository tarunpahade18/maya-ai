import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';

export default function ChatTab() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/characters' as any);
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F0F0F' }}>
      <ActivityIndicator size="large" color="#E50914" />
    </View>
  );
}