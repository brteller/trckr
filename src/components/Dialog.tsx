import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Text, tap } from '@/components/ui';
import { colors, radius, space } from '@/theme/tokens';

/**
 * Cross-platform replacement for Alert.alert (which does nothing on web).
 * Same call shape: showAlert(title, message?, buttons?). Two or fewer buttons render as a dialog,
 * more render as an action sheet.
 */
export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
type DialogState = { title: string; message?: string; buttons: DialogButton[] } | null;

const useDialog = create<{ current: DialogState; queue: NonNullable<DialogState>[] }>(() => ({ current: null, queue: [] }));

export function showAlert(title: string, message?: string, buttons?: DialogButton[]) {
  const d = { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] };
  useDialog.setState((s) => (s.current ? { queue: [...s.queue, d] } : { current: d }));
}

/** Promise-based confirm. Resolves true when the confirm button is pressed. */
export function confirmAsync(title: string, message: string, confirmText = 'Continue', destructive = false) {
  return new Promise<boolean>((resolve) =>
    showAlert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]),
  );
}

function close(after?: () => void) {
  useDialog.setState((s) => ({ current: s.queue[0] ?? null, queue: s.queue.slice(1) }));
  // Let the modal unmount before running the handler (it may open another dialog).
  if (after) setTimeout(after, 30);
}

export function DialogHost() {
  const current = useDialog((s) => s.current);
  const insets = useSafeAreaInsets();
  if (!current) return null;
  const sheet = current.buttons.length > 2;
  const cancel = current.buttons.find((b) => b.style === 'cancel');
  const actions = sheet ? current.buttons.filter((b) => b !== cancel) : current.buttons;

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => close(cancel?.onPress)} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(150)} style={[styles.backdrop, sheet ? styles.bottom : styles.center]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close(cancel?.onPress)} accessibilityLabel="Dismiss" />
        {sheet ? (
          <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.sheetWrap, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
            <View style={styles.sheet}>
              <View style={styles.head}>
                <Text variant="bodyStrong" center>
                  {current.title}
                </Text>
                {current.message ? (
                  <Text variant="caption" color={colors.textSecondary} center>
                    {current.message}
                  </Text>
                ) : null}
              </View>
              {actions.map((b) => (
                <Option key={b.text} b={b} />
              ))}
            </View>
            {cancel ? (
              <Pressable onPress={() => close(cancel.onPress)} style={({ pressed }) => [styles.sheet, styles.cancel, pressed && styles.pressed]}>
                <Text variant="bodyStrong" center>
                  {cancel.text}
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        ) : (
          <View style={styles.dialog}>
            <View style={[styles.head, { paddingVertical: space.xl }]}>
              <Text variant="heading" center>
                {current.title}
              </Text>
              {current.message ? (
                <Text color={colors.textSecondary} center>
                  {current.message}
                </Text>
              ) : null}
            </View>
            <View style={{ flexDirection: actions.length === 2 ? 'row' : 'column' }}>
              {actions.map((b, i) => (
                <Option key={b.text} b={b} divider={actions.length === 2 && i === 1} />
              ))}
            </View>
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

function Option({ b, divider }: { b: DialogButton; divider?: boolean }) {
  const color = b.style === 'destructive' ? colors.danger : b.style === 'cancel' ? colors.textSecondary : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        close(b.onPress);
      }}
      style={({ pressed }) => [styles.option, divider && styles.vDivider, pressed && styles.pressed]}>
      <Text variant="bodyStrong" color={color} center>
        {b.text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', padding: space.lg },
  center: { justifyContent: 'center', alignItems: 'center' },
  bottom: { justifyContent: 'flex-end', paddingBottom: 0 },
  sheetWrap: { gap: space.sm, width: '100%', maxWidth: 520, alignSelf: 'center' },
  sheet: { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  head: { padding: space.lg, gap: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  cancel: { paddingVertical: 16 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  option: { flex: 1, paddingVertical: 15, paddingHorizontal: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  vDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  pressed: { backgroundColor: 'rgba(255,255,255,0.05)' },
});
