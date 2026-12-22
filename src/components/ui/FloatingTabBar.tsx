import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { AppIcon } from './AppIcon';

const BAR_HEIGHT = 62;
const BAR_GAP = 16;

export type FloatingTabBarProps = BottomTabBarProps;

/**
 * Barra de abas em cápsula flutuante inspirada no protótipo Lovable (iOS 26 / vidro translúcido)
 * com o botão circular verde "+" ao lado para registrar treino rapidamente.
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: FloatingTabBarProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const dark = scheme === 'dark';

  const glassStyle: ViewStyle = {
    backgroundColor: dark ? 'rgba(25,28,30,0.88)' : 'rgba(255,255,255,0.90)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(17,20,21,0.08)',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          boxShadow: dark ? '0 8px 28px rgba(0,0,0,0.45)' : '0 8px 28px rgba(17,20,21,0.12)',
        } as unknown as ViewStyle)
      : {
          shadowColor: '#000000',
          shadowOpacity: dark ? 0.45 : 0.14,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }),
  };

  const fadeStyle: ViewStyle = {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BAR_HEIGHT + BAR_GAP * 2 + insets.bottom + 24,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage: `linear-gradient(to bottom, transparent, ${colors.background} 65%)`,
        } as unknown as ViewStyle)
      : { backgroundColor: 'transparent' }),
  };

  return (
    <>
      <View pointerEvents="none" style={fadeStyle} />
      <View
        pointerEvents="box-none"
        style={[styles.outerWrap, { bottom: BAR_GAP + insets.bottom }]}
      >
        <View style={styles.innerRow}>
          <View accessibilityRole="tablist" style={[styles.capsule, glassStyle]}>
            {state.routes.map((route, idx) => {
              const descriptor = descriptors[route.key];
              const options = descriptor?.options ?? {};
              const focused = state.index === idx;
              const tint = focused
                ? (options.tabBarActiveTintColor ?? colors.primary)
                : colors.textPrimary;
              const label =
                typeof options.tabBarLabel === 'string'
                  ? options.tabBarLabel
                  : (options.title ?? route.name);

              const handlePress = () => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              };

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                  onPress={handlePress}
                  style={({ pressed }) => [
                    styles.tabItem,
                    focused
                      ? {
                          backgroundColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(17,20,21,0.06)',
                        }
                      : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  {options.tabBarIcon?.({ focused, color: tint, size: 22 })}
                  <Text numberOfLines={1} style={[styles.tabLabel, { color: tint }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Registrar treino"
            onPress={() => router.push('/sessions/start')}
            style={({ pressed }) => [styles.fabButton, glassStyle, pressed ? styles.pressed : null]}
          >
            <AppIcon name="plus" size={26} color={colors.primary} />
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '100%',
  },
  capsule: {
    flexDirection: 'row',
    height: BAR_HEIGHT,
    padding: 4,
    gap: 2,
    flexShrink: 1,
    borderRadius: BAR_HEIGHT / 2,
  },
  tabItem: {
    minWidth: 54,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: (BAR_HEIGHT - 8) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    flexShrink: 1,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  fabButton: {
    width: BAR_HEIGHT,
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
