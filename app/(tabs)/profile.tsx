import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Colors, Spacing, FontSizes, BorderRadius } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';

export default function ProfileScreen() {
  const {
    isTTSEnabled,
    isSTTEnabled,
    toggleTTS,
    toggleSTT,
  } = useApp();

  const { user, logout, deleteAccount } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all of your data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you absolutely sure?',
              'Your avatars, conversations, and messages will be erased forever.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete Forever', style: 'destructive', onPress: confirmDeleteAccount },
              ]
            );
          },
        },
      ]
    );
  };

  const confirmDeleteAccount = async () => {
    try {
      setIsDeleting(true);
      await deleteAccount();
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to delete account'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>👤</Text>
          </View>
          <View style={styles.avatarBadge}>
            <Text style={styles.badgeText}>Pro</Text>
          </View>
        </View>
        <Text style={styles.username}>{user?.username || 'AnimeVerse User'}</Text>
        <Text style={styles.userTag}>@{user?.username || 'user'}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎯 Quick Actions</Text>
        <View style={styles.actionGrid}>
          <TouchableOpacity style={[styles.actionCard, { borderColor: '#E50914' }]} onPress={() => router.push('/characters' as any)}>
            <Text style={styles.actionIcon}>💬</Text>
            <Text style={styles.actionLabel}>Chat with AI</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/modal')}>
            <Text style={styles.actionIcon}>⚙️</Text>
            <Text style={styles.actionLabel}>Settings</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎛️ AI Voice Controls</Text>
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingIcon}>🔊</Text>
            <View>
              <Text style={styles.settingTitle}>Text-to-Speech (TTS)</Text>
              <Text style={styles.settingSubtitle}>AI avatar speaks responses</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.toggle, isTTSEnabled && styles.toggleOn]}
            onPress={toggleTTS}
          >
            <View style={[styles.toggleThumb, isTTSEnabled && styles.toggleThumbOn]} />
          </TouchableOpacity>
        </View>
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingIcon}>🎤</Text>
            <View>
              <Text style={styles.settingTitle}>Speech-to-Text (STT)</Text>
              <Text style={styles.settingSubtitle}>Voice chat with avatar</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.toggle, isSTTEnabled && styles.toggleOn]}
            onPress={toggleSTT}
          >
            <View style={[styles.toggleThumb, isSTTEnabled && styles.toggleThumbOn]} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerTitle}>Account</Text>
        <TouchableOpacity
          style={[styles.logoutButton, isDeleting && styles.buttonDisabled]}
          onPress={handleLogout}
          disabled={isDeleting}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.deleteButton, isDeleting && styles.buttonDisabled]}
          onPress={handleDeleteAccount}
          disabled={isDeleting}
        >
          {isDeleting ? (
            <ActivityIndicator color={Colors.dark.tint} />
          ) : (
            <Text style={styles.deleteText}>Delete Account</Text>
          )}
        </TouchableOpacity>
        <Text style={styles.footerText}>AnimeVerse v1.0.0</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    paddingTop: 60,
  },
  header: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.dark.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.dark.tint,
  },
  avatarText: {
    fontSize: 40,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Colors.dark.tint,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: 8,
  },
  badgeText: {
    color: '#FFF',
    fontSize: FontSizes.xs,
    fontWeight: 'bold',
  },
  username: {
    color: Colors.dark.text,
    fontSize: FontSizes.xxl,
    fontWeight: 'bold',
  },
  userTag: {
    color: Colors.dark.muted,
    fontSize: FontSizes.md,
    marginTop: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  sectionTitle: {
    color: Colors.dark.text,
    fontSize: FontSizes.lg,
    fontWeight: 'bold',
    marginBottom: Spacing.md,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionCard: {
    width: '48%',
    backgroundColor: Colors.dark.card,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
  },
  actionIcon: {
    fontSize: 28,
    marginBottom: Spacing.xs,
  },
  actionLabel: {
    color: Colors.dark.text,
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.dark.card,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingIcon: {
    fontSize: 24,
    marginRight: Spacing.md,
  },
  settingTitle: {
    color: Colors.dark.text,
    fontSize: FontSizes.md,
    fontWeight: '600',
  },
  settingSubtitle: {
    color: Colors.dark.muted,
    fontSize: FontSizes.sm,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.dark.border,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleOn: {
    backgroundColor: Colors.dark.tint,
  },
  toggleThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFF',
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    marginBottom: 100,
  },
  footerTitle: {
    color: Colors.dark.text,
    fontSize: FontSizes.lg,
    fontWeight: 'bold',
    marginBottom: Spacing.md,
  },
  logoutButton: {
    backgroundColor: '#E50914',
    borderRadius: 12,
    paddingHorizontal: 32,
    paddingVertical: 12,
    marginBottom: 16,
    minWidth: 200,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    color: '#fff',
    fontSize: FontSizes.md,
    fontWeight: '700',
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: '#E50914',
    borderRadius: 12,
    paddingHorizontal: 32,
    paddingVertical: 12,
    marginBottom: 16,
    minWidth: 200,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: '#E50914',
    fontSize: FontSizes.md,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  footerText: {
    color: Colors.dark.muted,
    fontSize: FontSizes.md,
  },
});