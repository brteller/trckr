import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { Avatar } from '@/components/PostCard';
import { Badge, Card, Divider, ListItem, Row, Screen, SectionHeader, Segmented, Text } from '@/components/ui';
import { LEGAL, SIBLING_APPS } from '@/lib/crossPromo';
import { requestNotificationPermission } from '@/lib/notifications';
import { restore } from '@/lib/purchases';
import { useSyncStatus } from '@/lib/sync';
import { timeAgo } from '@/lib/util';
import type { WeightUnit } from '@/store/types';
import { useAuth } from '@/store/useAuth';
import { useStore } from '@/store/useStore';
import { colors, gradients, radius, space } from '@/theme/tokens';

export default function Profile() {
  const router = useRouter();
  const profile = useStore((s) => s.profile);
  const isPro = useStore((s) => s.isPro);
  const protocolCount = useStore((s) => s.protocols.length);
  const logCount = useStore((s) => s.logs.length);
  const updateProfile = useStore((s) => s.updateProfile);
  const setPro = useStore((s) => s.setPro);
  const resetAll = useStore((s) => s.resetAll);

  const user = useAuth((s) => s.user);
  const sync = useSyncStatus();

  const deleteEverything = () =>
    user
      ? router.push('/account')
      : showAlert('Delete all data?', 'This permanently deletes your protocols, logs, photos and account data on this device. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => resetAll() },
    ]);

  return (
    <Screen>
      <Pressable onPress={() => router.push(user ? '/account' : '/auth')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Avatar name={user?.name || profile.name || 'T'} color={user?.color ?? colors.accent} uri={user?.avatarUrl} size={56} />
        <View style={{ flex: 1 }}>
          <Text variant="heading">{user?.name || profile.name || 'Your profile'}</Text>
          <Text variant="caption" color={colors.textSecondary}>
            {user ? `@${user.handle} · ` : ''}
            {protocolCount} protocols · {logCount} doses logged
          </Text>
        </View>
        {isPro ? <Badge label="Pro" /> : <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />}
      </Pressable>

      {user ? (
        <Card onPress={() => router.push('/account')}>
          <ListItem
            icon={sync.status === 'error' || sync.status === 'offline' ? 'cloud-offline' : 'cloud-done'}
            iconColor={sync.status === 'error' ? colors.amber : colors.accent}
            title="Account and sync"
            subtitle={sync.status === 'syncing' ? 'Syncing…' : sync.lastSyncedAt ? `Backed up ${timeAgo(sync.lastSyncedAt)}` : (user.email ?? 'Signed in')}
          />
        </Card>
      ) : (
        <Card onPress={() => router.push('/auth')}>
          <ListItem icon="cloud-upload" title="Back up your data" subtitle="Create a free account to sync across phone and web" />
        </Card>
      )}

      {!isPro ? (
        <Card onPress={() => router.push({ pathname: '/paywall', params: { source: 'profile' } })} style={{ padding: 0, overflow: 'hidden' }}>
          <LinearGradient colors={['#173329', '#111318']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.upsell}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="heading">Try Trckr Pro free</Text>
              <Text variant="caption" color={colors.textSecondary}>
                Unlimited protocols, reminders, supply alerts and charts.
              </Text>
            </View>
            <LinearGradient colors={gradients.accent} style={styles.upsellBtn}>
              <Ionicons name="arrow-forward" size={20} color={colors.accentInk} />
            </LinearGradient>
          </LinearGradient>
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Preferences" />
        <Card style={{ gap: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text>Weight unit</Text>
            <View style={{ width: 120 }}>
              <Segmented
                options={[
                  { label: 'lb', value: 'lb' as WeightUnit },
                  { label: 'kg', value: 'kg' as WeightUnit },
                ]}
                value={profile.weightUnit}
                onChange={(v) => updateProfile({ weightUnit: v })}
              />
            </View>
          </Row>
          <Divider />
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text>Dose reminders</Text>
              <Text variant="caption" color={colors.textSecondary}>
                Notifications at each protocol’s time
              </Text>
            </View>
            <Switch
              value={profile.remindersEnabled}
              onValueChange={async (v) => {
                if (v) await requestNotificationPermission();
                updateProfile({ remindersEnabled: v });
              }}
              trackColor={{ true: colors.accent, false: colors.elevated }}
              thumbColor="#fff"
            />
          </Row>
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="More from our team" />
        <Card style={{ paddingVertical: space.xs }}>
          {SIBLING_APPS.map((a) => (
            <ListItem key={a.id} icon={a.icon} iconColor={a.color} title={a.name} subtitle={a.tagline} onPress={() => Linking.openURL(a.url)} right={<Ionicons name="open-outline" size={16} color={colors.textTertiary} />} />
          ))}
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Account" />
        <Card style={{ paddingVertical: space.xs }}>
          <ListItem
            icon="refresh"
            title="Restore purchases"
            onPress={async () => {
              const ok = await restore().catch(() => false);
              if (ok) setPro(true);
              showAlert(ok ? 'Restored' : 'Nothing to restore', ok ? 'Trckr Pro is active.' : 'No active subscription found.');
            }}
          />
          <ListItem icon="mail" title="Contact support" onPress={() => Linking.openURL(LEGAL.support)} />
          <ListItem icon="document-text" title="Terms of use" onPress={() => Linking.openURL(LEGAL.terms)} />
          <ListItem icon="shield-checkmark" title="Privacy policy" onPress={() => Linking.openURL(LEGAL.privacy)} />
          <ListItem icon="trash" iconColor={colors.danger} title={user ? 'Delete account' : 'Delete all data'} onPress={deleteEverything} />
        </Card>
      </View>

      <Text variant="caption" color={colors.textTertiary} center style={{ paddingHorizontal: space.lg }}>
        Trckr is a personal tracking tool, not a medical device, and does not provide medical advice or dosing guidance. Always follow your prescriber.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  upsell: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  upsellBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
