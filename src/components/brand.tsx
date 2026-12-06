import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { colors, gradients } from '@/theme/tokens';

/** Trckr mark: an open dose ring on the accent gradient. */
export function LogoMark({ size = 64 }: { size?: number }) {
  return (
    <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size * 0.3, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.52, height: size * 0.52, borderRadius: size, borderWidth: size * 0.09, borderColor: colors.accentInk, borderRightColor: 'transparent', transform: [{ rotate: '-45deg' }] }} />
    </LinearGradient>
  );
}

