import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const LOGO_NAVY = require('../../assets/images/brand/logo-navy.png');
const LOGO_WHITE = require('../../assets/images/brand/logo-white.png');
const WORDMARK_NAVY = require('../../assets/images/brand/wordmark-navy.png');
const WORDMARK_WHITE = require('../../assets/images/brand/wordmark-white.png');

interface BrandMarkProps {
  inverted?: boolean;
  compact?: boolean;
}

export function BrandMark({ inverted = false, compact = false }: BrandMarkProps) {
  return (
    <View style={styles.row} accessibilityLabel="Quarto Studio">
      <Image
        source={inverted ? LOGO_WHITE : LOGO_NAVY}
        style={[styles.logoImage, compact && styles.logoImageCompact]}
        resizeMode="contain"
        accessibilityLabel="Quarto Studio isotipo"
      />
      <Image
        source={inverted ? WORDMARK_WHITE : WORDMARK_NAVY}
        style={[styles.wordmarkImage, compact && styles.wordmarkImageCompact]}
        resizeMode="contain"
        accessibilityLabel="Quarto Studio"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logoImage: {
    width: 46,
    height: 33,
  },
  logoImageCompact: {
    width: 38,
    height: 27,
  },
  wordmarkImage: {
    width: 88,
    height: 34,
  },
  wordmarkImageCompact: {
    width: 72,
    height: 28,
  },
});
