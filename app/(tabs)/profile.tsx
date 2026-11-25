import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Switch,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';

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
};

export default function ProfileScreen() {
  const { isTTSEnabled, isSTTEnabled, toggleTTS, toggleSTT } = useApp();
  const { user, logout, deleteAccount } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  const version = Constants.expoConfig?.version ?? '1.0.3';
  const initial = (user?.username || 'D').charAt(0).toUpperCase();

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

  const checkForUpdates = async () => {
    if (checking) return;
    if (!Updates.isEnabled) {
      setUpdateStatus('Updates are available in the production build.');
      return;
    }
    try {
      setChecking(true);
      setUpdateStatus('Checking…');
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        setUpdateStatus('You are on the latest version.');
        return;
      }
      setUpdateStatus('Downloading update…');
      await Updates.fetchUpdateAsync();
      Alert.alert('Update ready', 'Restart now to apply the update?', [
        { text: 'Later', style: 'cancel' },
        { text: 'Restart', onPress: () => Updates.reloadAsync() },
      ]);
      setUpdateStatus('Update ready. Restart to apply.');
    } catch (error) {
      setUpdateStatus(error instanceof Error ? error.message : 'Update check failed.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <Text style={styles.wordmark}>daydream</Text>
          <View style={styles.tagPill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>PROFILE</Text>
          </View>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.username} numberOfLines={1}>
              {user?.username || 'Daydreamer'}
            </Text>
            <Text style={styles.userTag} numberOfLines={1}>
              @{user?.username || 'user'}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>
        <View style={styles.actionRow}>
          <Pressable
            style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
            onPress={() => router.push('/characters' as any)}
            accessibilityRole="button"
            accessibilityLabel="Chat with AI"
          >
            <Text style={styles.actionIndex}>01</Text>
            <Text style={styles.actionLabel}>Chat{'\n'}with AI</Text>
            <Text style={styles.actionArrow}>{'\u{2192}'}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
            onPress={() => router.push('/modal')}
            accessibilityRole="button"
            accessibilityLabel="Settings"
          >
            <Text style={styles.actionIndex}>02</Text>
            <Text style={styles.actionLabel}>Settings</Text>
            <Text style={styles.actionArrow}>{'\u{2192}'}</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>VOICE</Text>
        <View style={styles.group}>
          <SettingRow
            title="Text-to-Speech"
            subtitle="Companion speaks replies aloud"
            value={isTTSEnabled}
            onChange={toggleTTS}
          />
          <View style={styles.divider} />
          <SettingRow
            title="Speech-to-Text"
            subtitle="Talk to your companion with voice"
            value={isSTTEnabled}
            onChange={toggleSTT}
          />
        </View>

        <Text style={styles.sectionLabel}>UPDATES</Text>
        <View style={styles.group}>
          <View style={styles.updateRow}>
            <View style={styles.updateInfo}>
              <Text style={styles.rowTitle}>App version {version}</Text>
              <Text style={styles.rowSubtitle} numberOfLines={2}>
                {updateStatus ||
                  (Updates.isEnabled
                    ? 'Over-the-air updates are enabled.'
                    : 'Over-the-air updates are enabled in production builds.')}
              </Text>
            </View>
            <Pressable
              onPress={checkForUpdates}
              disabled={checking}
              style={({ pressed }) => [
                styles.checkBtn,
                (pressed || checking) && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Check for updates"
            >
              {checking ? (
                <ActivityIndicator size="small" color={palette.background} />
              ) : (
                <Text style={styles.checkBtnText}>Check</Text>
              )}
            </Pressable>
          </View>
        </View>

        <Text style={styles.sectionLabel}>ACCOUNT</Text>
        <View style={styles.group}>
          <Pressable
            style={({ pressed }) => [styles.accountRow, pressed && styles.pressed]}
            onPress={handleLogout}
            disabled={isDeleting}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Text style={styles.rowTitle}>Sign Out</Text>
            <Text style={styles.actionArrow}>{'\u{2192}'}</Text>
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={({ pressed }) => [styles.accountRow, pressed && styles.pressed]}
            onPress={handleDeleteAccount}
            disabled={isDeleting}
            accessibilityRole="button"
            accessibilityLabel="Delete account"
          >
            <Text style={[styles.rowTitle, { color: palette.danger }]}>Delete Account</Text>
            {isDeleting ? (
              <ActivityIndicator size="small" color={palette.danger} />
            ) : (
              <Text style={[styles.actionArrow, { color: palette.danger }]}>{'\u{2192}'}</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.footnote}>DayDream v{version} · Made for daydreamers</Text>
      </ScrollView>
    </View>
  );
}

function SettingRow({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: () => void;
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingInfo}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#2A2A27', true: palette.accent }}
        thumbColor={value ? palette.background : '#8B8A80'}
        ios_backgroundColor="#2A2A27"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 },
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.surface,
    marginBottom: 34,
    borderCurve: 'continuous',
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: palette.accent + '1A',
    borderWidth: 1,
    borderColor: palette.accent + '40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: palette.accent,
    fontSize: 30,
    fontFamily: SERIF,
  },
  profileInfo: { flex: 1 },
  username: {
    color: palette.ink,
    fontSize: 28,
    fontFamily: SERIF,
    letterSpacing: -0.5,
  },
  userTag: {
    color: palette.muted,
    fontSize: 13,
    marginTop: 3,
  },
  sectionLabel: {
    color: palette.faint,
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: '700',
    marginBottom: 10,
  },
  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 28 },
  actionCard: {
    flex: 1,
    minHeight: 128,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.hairline,
    backgroundColor: palette.surface,
    justifyContent: 'space-between',
    borderCurve: 'continuous',
  },
  actionIndex: {
    color: palette.faint,
    fontSize: 9.5,
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  actionLabel: {
    color: palette.ink,
    fontSize: 18,
    lineHeight: 21,
    fontFamily: SERIF,
    letterSpacing: -0.2,
  },
  actionArrow: { color: palette.accent, fontSize: 18, fontWeight: '700', alignSelf: 'flex-end' },
  pressed: { opacity: 0.7 },
  group: {
    backgroundColor: palette.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.hairline,
    marginBottom: 28,
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
  },
  settingInfo: { flex: 1, gap: 3 },
  rowTitle: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  rowSubtitle: {
    color: palette.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: palette.hairline,
    marginLeft: 16,
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
  },
  updateInfo: { flex: 1, gap: 3 },
  checkBtn: {
    minWidth: 72,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnText: {
    color: palette.background,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 56,
  },
  footnote: {
    color: palette.faint,
    fontSize: 11,
    letterSpacing: 0.4,
    textAlign: 'center',
    marginTop: 4,
  },
});
