import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { StudioPhoto } from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';

interface PhotoLightboxProps {
  photos: StudioPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export function PhotoLightbox({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
}: PhotoLightboxProps) {
  const { width, height, isMobile } = useResponsive();
  const visible = activeIndex !== null && Boolean(photos[activeIndex ?? -1]);
  const indexRef = useRef(activeIndex);
  const countRef = useRef(photos.length);
  indexRef.current = activeIndex;
  countRef.current = photos.length;

  const goPrev = () => {
    const index = indexRef.current;
    const count = countRef.current;
    if (index === null || count === 0) return;
    onChangeIndex((index - 1 + count) % count);
  };

  const goNext = () => {
    const index = indexRef.current;
    const count = countRef.current;
    if (index === null || count === 0) return;
    onChangeIndex((index + 1) % count);
  };

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') goPrev();
      if (event.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          Math.abs(gesture.dx) > 12 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dx <= -40) goNext();
          else if (gesture.dx >= 40) goPrev();
        },
      }),
    [onChangeIndex]
  );

  if (!visible || activeIndex === null) return null;

  const photo = photos[activeIndex];
  const imageWidth = isMobile
    ? Math.max(240, width - 24)
    : Math.min(width - 160, 1180);
  const imageHeight = Math.min(height * (isMobile ? 0.72 : 0.78), isMobile ? 640 : 760);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.topBar}>
          <Text style={styles.counter}>
            {String(activeIndex + 1).padStart(2, '0')} /{' '}
            {String(photos.length).padStart(2, '0')}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={Theme.colors.white} />
          </Pressable>
        </View>

        <View style={styles.stage} {...panResponder.panHandlers}>
          {!isMobile && (
            <Pressable onPress={goPrev} style={styles.arrowBtn}>
              <Ionicons
                name="chevron-back"
                size={26}
                color={Theme.colors.white}
              />
            </Pressable>
          )}

          <View style={styles.imageWrap}>
            <Image
              source={photo.source}
              resizeMode="contain"
              style={{
                width: imageWidth,
                height: imageHeight,
              }}
            />
            {isMobile && (
              <>
                <Pressable
                  onPress={goPrev}
                  style={[styles.arrowBtn, styles.arrowOverlay, styles.arrowLeft]}
                >
                  <Ionicons
                    name="chevron-back"
                    size={26}
                    color={Theme.colors.white}
                  />
                </Pressable>
                <Pressable
                  onPress={goNext}
                  style={[
                    styles.arrowBtn,
                    styles.arrowOverlay,
                    styles.arrowRight,
                  ]}
                >
                  <Ionicons
                    name="chevron-forward"
                    size={26}
                    color={Theme.colors.white}
                  />
                </Pressable>
              </>
            )}
          </View>

          {!isMobile && (
            <Pressable onPress={goNext} style={styles.arrowBtn}>
              <Ionicons
                name="chevron-forward"
                size={26}
                color={Theme.colors.white}
              />
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Theme.colors.navyDark,
    paddingHorizontal: 12,
    paddingVertical: 20,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  counter: {
    fontFamily: Theme.fonts.mono,
    color: Theme.colors.yellow,
    fontSize: 12,
    letterSpacing: 1.2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  imageWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(14, 12, 58, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowOverlay: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
  },
  arrowLeft: {
    left: 4,
  },
  arrowRight: {
    right: 4,
  },
});
