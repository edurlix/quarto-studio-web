import { BrandMark } from '@/src/components/BrandMark';
import { StudioFooter } from '@/src/components/StudioFooter';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScreenShellProps {
  children: React.ReactNode;
  showFooter?: boolean;
  bottomExtraSpace?: number;
}

const NAV_LINKS = [
  { label: 'Inicio', path: '/' as const },
  { label: 'Espacio', path: '/espacio' as const },
  { label: 'Producción', path: '/produccion' as const },
  { label: 'Tarifas', path: '/planes' as const },
  { label: 'Info', path: '/contacto' as const },
];

export function ScreenShell({
  children,
  showFooter = true,
  bottomExtraSpace = 0,
}: ScreenShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { isDesktop, horizontalPadding } = useResponsive();

  const isRouteActive = (path: string) => {
    if (path === '/') {
      return pathname === '/' || pathname === '/index';
    }
    return pathname.startsWith(path);
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: Platform.OS === 'web' ? 0 : insets.top },
      ]}
    >
      {/* Minimal, spacious editorial header */}
      <View style={styles.headerOuter}>
        <View
          style={[
            styles.headerInner,
            {
              paddingHorizontal: horizontalPadding,
              height: isDesktop ? 86 : 68,
            },
          ]}
        >
          <Pressable
            onPress={() => router.push('/')}
            accessibilityRole="button"
          >
            <BrandMark compact={!isDesktop} />
          </Pressable>

          {isDesktop ? (
            <View style={styles.desktopNavRow}>
              <View style={styles.linksRow}>
                {NAV_LINKS.map((item) => {
                  const active = isRouteActive(item.path);
                  return (
                    <Pressable
                      key={item.path}
                      onPress={() => router.push(item.path)}
                      style={styles.navLink}
                    >
                      <Text
                        style={[
                          styles.navLinkText,
                          active && styles.navLinkTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {active && <View style={styles.activeUnderline} />}
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => router.push('/reservar')}
                style={({ pressed }) => [
                  styles.ctaButton,
                  isRouteActive('/reservar') && styles.ctaButtonActive,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text
                  style={[
                    styles.ctaText,
                    isRouteActive('/reservar') && styles.ctaTextActive,
                  ]}
                >
                  Reservar
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => router.push('/reservar')}
              style={({ pressed }) => [
                styles.mobileReserveBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.mobileReserveText}>Reservar</Text>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: (isDesktop ? 0 : 40) + bottomExtraSpace },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageBody}>{children}</View>
        {showFooter && <StudioFooter />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.background,
  },
  headerOuter: {
    backgroundColor: Theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
    zIndex: 20,
  },
  headerInner: {
    width: '100%',
    maxWidth: Theme.maxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  desktopNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 44,
  },
  linksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 32,
  },
  navLink: {
    paddingVertical: 8,
    position: 'relative',
  },
  navLinkText: {
    fontFamily: Theme.fonts.bodyMedium,
    color: Theme.colors.textMuted,
    fontSize: 14,
    letterSpacing: 0.1,
  },
  navLinkTextActive: {
    fontFamily: Theme.fonts.bodySemi,
    color: Theme.colors.navy,
  },
  activeUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: Theme.colors.navy,
  },
  ctaButton: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Theme.radius.xs,
  },
  ctaButtonActive: {
    backgroundColor: Theme.colors.yellow,
  },
  ctaText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  ctaTextActive: {
    color: Theme.colors.navy,
  },
  mobileReserveBtn: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Theme.radius.xs,
  },
  mobileReserveText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  pageBody: {
    flex: 1,
  },
});
