import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, space } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

/** Title row for modal screens, with a close button. */
export function ModalHeader({ title, onClose }: { title: string; onClose?: () => void }) {
  const close = onClose ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View style={styles.row}>
      <View style={styles.side} />
      <AppText style={styles.title} accessibilityRole="header" numberOfLines={1}>
        {title}
      </AppText>
      <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={styles.side}>
        <View style={styles.closeCircle}>
          <Icon name="close" size={20} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  side: { width: 44, alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700' },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
