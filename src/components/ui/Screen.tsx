import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, MAX_CONTENT_WIDTH, space } from '@/constants/theme';

import { AppText } from './AppText';

interface Props {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  /** A tab screen: the tab bar handles the bottom safe area. */
  withTabBar?: boolean;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Rendered above the scroll area (e.g. a close button row). */
  topBar?: ReactNode;
  footer?: ReactNode;
  /** iOS sheet modals already sit below the status bar, so skip the top inset there. */
  modal?: boolean;
}

export function Screen({
  children,
  title,
  subtitle,
  headerRight,
  withTabBar,
  scroll = true,
  contentStyle,
  topBar,
  footer,
  modal,
}: Props) {
  const insets = useSafeAreaInsets();
  const header =
    title || headerRight ? (
      <View style={styles.header}>
        <View style={styles.headerText}>
          {title ? (
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          ) : null}
          {subtitle ? <AppText variant="small">{subtitle}</AppText> : null}
        </View>
        {headerRight}
      </View>
    ) : null;

  // Tab screens end at the tab bar, which already covers the bottom inset.
  const bottomPad = withTabBar ? space.xl : insets.bottom + space.xl;

  return (
    <View style={[styles.root, { paddingTop: modal && Platform.OS === 'ios' ? 0 : insets.top }]}>
      {topBar}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, { paddingBottom: footer ? space.xl : bottomPad }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.inner}>
            {header}
            {children}
          </View>
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.content, contentStyle]}>
          <View style={[styles.inner, styles.flex]}>
            {header}
            {children}
          </View>
        </View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingTop: space.md },
  inner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  headerText: { flex: 1, gap: 2 },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
});
