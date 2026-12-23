import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  Modal,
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
  const { width, height } = useResponsive();
  if (activeIndex === null || !photos[activeIndex]) return null;

  const photo = photos[activeIndex];
  const goPrev = () =>
    onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
  const goNext = () => onChangeIndex((activeIndex + 1) % photos.length);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.topBar}>
          <Text style={styles.counter}>
            0{activeIndex + 1} / 0{photos.length} · {photo.area.toUpperCase()}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={Theme.colors.white} />
          </Pressable>
        </View>

        <View style={styles.stage}>
          <Pressable onPress={goPrev} style={styles.arrowBtn}>
            <Ionicons
              name="chevron-back"
              size={24}
              color={Theme.colors.white}
            />
          </Pressable>

          <Image
            source={photo.source}
            resizeMode="contain"
            style={{
              width: Math.min(width - 110, 1000),
              height: Math.min(height * 0.66, 660),
            }}
          />

          <Pressable onPress={goNext} style={styles.arrowBtn}>
            <Ionicons
              name="chevron-forward"
              size={24}
              color={Theme.colors.white}
            />
          </Pressable>
        </View>

        <View style={styles.captionBox}>
          <Text style={styles.captionTitle}>{photo.title}</Text>
          <Text style={styles.captionDesc}>{photo.description}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 12, 58, 0.96)',
    padding: 28,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  arrowBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionBox: {
    maxWidth: 680,
    alignSelf: 'center',
    alignItems: 'center',
    paddingBottom: 14,
  },
  captionTitle: {
    fontFamily: Theme.fonts.display,
    color: Theme.colors.white,
    fontSize: 20,
    textAlign: 'center',
  },
  captionDesc: {
    fontFamily: Theme.fonts.body,
    color: Theme.colors.textOnNavyMuted,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
  },
});
