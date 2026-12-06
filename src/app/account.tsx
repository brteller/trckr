import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { confirmAsync, showAlert } from '@/components/Dialog';
import { Avatar } from '@/components/PostCard';
import { Button, Card, Field, ListItem, Screen, SectionHeader, Text } from '@/components/ui';
import { api, ApiError, appendImage, unwrap } from '@/lib/api';
import { moderateText } from '@/lib/moderation';
import { signOutAndClear, syncNow, useSyncStatus } from '@/lib/sync';
import { timeAgo } from '@/lib/util';
import { useAuth, type Me } from '@/store/useAuth';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

export default function Account() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const sync = useSyncStatus();
  const pending = useStore((s) => Object.keys(s.syncQueue).length);
  const [name, setName] = useState(user?.name ?? '');
  const [handle, setHandle] = useState(user?.handle ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwBusy, setPwBusy] = useState(false);

  if (!user) {
    return (
      <Screen edges={[]}>
        <Text color={colors.textSecondary}>You’re signed out.</Text>
        <Button title="Sign in or create account" onPress={() => router.replace('/auth')} />
      </Screen>
    );
  }

  const dirty = name !== user.name || handle !== user.handle || (bio ?? '') !== (user.bio ?? '');

  const save = async () => {
    const check = moderateText(`${name} ${bio}`);
    if (!check.ok) return showAlert('Can’t save this', check.reason);
    setSaving(true);
    setErrors({});
    try {
      await useAuth.getState().update({ name: name.trim(), handle: handle.trim().toLowerCase(), bio: bio.trim() || null });
      useStore.getState().updateProfile({ name: name.trim(), handle: handle.trim().toLowerCase() });
    } catch (e) {
      if (e instanceof ApiError) setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0]])));
      else showAlert('Couldn’t save', 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (res.canceled || !res.assets[0]) return;
    try {
      const small = await ImageManipulator.manipulateAsync(res.assets[0].uri, [{ resize: { width: 512 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
      const form = new FormData();
      await appendImage(form, 'avatar', small.uri);
      const me = unwrap(await api<{ data: Me }>('/me/avatar', { form, timeoutMs: 60_000 }));
      useAuth.setState({ user: me });
    } catch {
      showAlert('Couldn’t update your photo', 'Try a different image.');
    }
  };

  const changePassword = async () => {
    setPwBusy(true);
    setPwErrors({});
    try {
      await api('/me/password', { body: { current: pw.current || undefined, password: pw.next } });
      setPw({ current: '', next: '' });
      await useAuth.getState().refresh();
      showAlert('Password updated');
    } catch (e) {
      if (e instanceof ApiError) setPwErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0]])));
    } finally {
      setPwBusy(false);
    }
  };

  const signOut = async () => {
    const msg = pending ? `You have ${pending} change${pending === 1 ? '' : 's'} that haven’t synced yet. We’ll try to sync first.` : 'Your data stays safe in your account. It will be removed from this device.';
    if (!(await confirmAsync('Sign out?', msg, 'Sign out'))) return;
    await signOutAndClear();
    router.replace('/onboarding');
  };

  const deleteAccount = async () => {
    if (!(await confirmAsync('Delete your account?', 'This permanently deletes your account, your synced health data, photos, posts and comments. This can’t be undone.', 'Continue', true))) return;
    if (!(await confirmAsync('Are you sure?', 'Everything will be erased from our servers and this device. Active App Store subscriptions must be cancelled in your Apple account settings.', 'Delete forever', true))) return;
    try {
      await useAuth.getState().deleteAccount();
      useStore.getState().resetAll();
      router.replace('/onboarding');
    } catch {
      showAlert('Couldn’t delete your account', 'Check your connection and try again, or contact support.');
    }
  };

  const syncLabel =
    sync.status === 'syncing'
      ? 'Syncing…'
      : sync.status === 'offline'
        ? 'Offline. Changes are saved on this device.'
        : sync.status === 'error'
          ? (sync.error ?? 'Sync failed')
          : sync.lastSyncedAt
            ? `Synced ${timeAgo(sync.lastSyncedAt)}`
            : 'Waiting to sync';

  return (
    <Screen edges={[]} contentStyle={{ maxWidth: 680, width: '100%', alignSelf: 'center' }}>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <Pressable onPress={pickAvatar} accessibilityLabel="Change profile photo">
          <Avatar name={user.name} color={user.color} uri={user.avatarUrl} size={88} />
        </Pressable>
        <Text variant="caption" color={colors.accent} onPress={pickAvatar}>
          Change photo
        </Text>
      </View>

      <SectionHeader title="Profile" />
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} error={errors.name} />
      <Field label="Handle" value={handle} onChangeText={(t) => setHandle(t.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())} autoCapitalize="none" maxLength={20} error={errors.handle} hint="Letters, numbers and underscores." />
      <Field label="Bio" value={bio ?? ''} onChangeText={setBio} maxLength={160} multiline error={errors.bio} placeholder="What are you working toward?" />
      <Button title="Save profile" loading={saving} disabled={!dirty} onPress={save} />

      <SectionHeader title="Sign-in" />
      <Card>
        <ListItem icon="mail" title={user.email ?? 'No email on file'} subtitle={user.providers.length ? `Linked: ${user.providers.map((p) => (p === 'apple' ? 'Apple' : 'Google')).join(', ')}` : 'Email and password'} />
      </Card>
      <Text variant="caption" color={colors.textSecondary}>
        {user.hasPassword ? 'Change password' : 'Add a password so you can also sign in with email'}
      </Text>
      {user.hasPassword ? <Field label="Current password" value={pw.current} onChangeText={(t) => setPw({ ...pw, current: t })} secureTextEntry autoComplete="current-password" error={pwErrors.current} /> : null}
      <Field label="New password" value={pw.next} onChangeText={(t) => setPw({ ...pw, next: t })} secureTextEntry autoComplete="new-password" error={pwErrors.password} hint="At least 8 characters." />
      <Button title={user.hasPassword ? 'Update password' : 'Add password'} variant="secondary" loading={pwBusy} disabled={pw.next.length < 8} onPress={changePassword} />

      <SectionHeader title="Cloud sync" />
      <Card>
        <ListItem icon={sync.status === 'error' ? 'cloud-offline' : 'cloud-done'} iconColor={sync.status === 'error' ? colors.amber : colors.accent} title={syncLabel} subtitle={pending ? `${pending} change${pending === 1 ? '' : 's'} waiting` : 'Everything is backed up'} onPress={() => syncNow()} />
      </Card>

      <SectionHeader title="Community" />
      <Card>
        <ListItem icon="person-circle" title="View my public profile" onPress={() => router.push({ pathname: '/user/[id]', params: { id: user.id } })} />
        <ListItem icon="hand-left" title="Blocked accounts" onPress={() => router.push('/blocked')} />
      </Card>

      <View style={{ gap: space.md, marginTop: space.lg }}>
        <Button title="Sign out" variant="secondary" icon="log-out" onPress={signOut} />
        <Button title="Delete account" variant="danger" icon="trash" onPress={deleteAccount} />
      </View>
    </Screen>
  );
}
