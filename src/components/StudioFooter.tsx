import { useRouter } from 'expo-router';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '@/src/components/BrandMark';
import { STUDIO_INFO } from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import {
  buildMailtoUrl,
  buildMapsUrl,
  buildWhatsAppUrl,
} from '@/src/utils/formatting';

export function StudioFooter() {
  const router = useRouter();
  const { isDesktop, horizontalPadding } = useResponsive();

  return (
    <View style={styles.footerOuter}>
      <View
        style={[
          styles.footerInner,
          {
            paddingHorizontal: horizontalPadding,
            paddingTop: isDesktop ? 88 : 56,
            paddingBottom: isDesktop ? 56 : 40,
          },
        ]}
      >
        <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
          <View style={[styles.col, isDesktop && styles.colWide]}>
            <BrandMark inverted />
            <Text style={styles.brandDesc}>
              Renta de estudio fotográfico, ciclorama blanco, producción de
              podcast y producción audiovisual en Santo Domingo.
            </Text>
            <View style={styles.swatches}>
              <View style={[styles.swatch, { backgroundColor: Theme.colors.teal }]} />
              <View style={[styles.swatch, { backgroundColor: Theme.colors.pink }]} />
              <View style={[styles.swatch, { backgroundColor: Theme.colors.yellow }]} />
            </View>
          </View>

          <View style={[styles.col, isDesktop && styles.colDesktop]}>
            <Text style={styles.colHeading}>SECCIONES</Text>
            <Pressable onPress={() => router.push('/')} style={styles.linkBtn}>
              <Text style={styles.linkText}>Inicio</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/espacio')}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>El Espacio</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/produccion')}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>Producción</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/planes')}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>Tarifas</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/reservar')}
              style={styles.linkBtn}
            >
              <Text style={[styles.linkText, { color: Theme.colors.yellow }]}>
                Reservar horario →
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/contacto')}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>Ubicación y FAQ</Text>
            </Pressable>
          </View>

          <View style={[styles.col, isDesktop && styles.colWide]}>
            <Text style={styles.colHeading}>ESTUDIO</Text>
            <Text style={styles.infoLine}>{STUDIO_INFO.address}</Text>
            <Text style={styles.infoMono}>
              L–V 08:30 – 20:00 · SÁB 09:00 – 17:00
            </Text>
            <View style={styles.linksInline}>
              <Pressable
                onPress={() =>
                  Linking.openURL(
                    buildWhatsAppUrl(
                      'Hola Quarto Studio, me gustaría información para reservar.'
                    )
                  )
                }
              >
                <Text style={styles.inlineAction}>
                  WhatsApp {STUDIO_INFO.whatsappDisplay}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  Linking.openURL(
                    buildMailtoUrl(
                      'Consulta Quarto Studio',
                      'Hola Quarto Studio,\n\n'
                    )
                  )
                }
              >
                <Text style={styles.inlineAction}>{STUDIO_INFO.email}</Text>
              </Pressable>
              <Pressable
                onPress={() => Linking.openURL(STUDIO_INFO.instagramUrl)}
              >
                <Text style={styles.inlineAction}>
                  Instagram {STUDIO_INFO.instagramHandle} ↗
                </Text>
              </Pressable>
              <Pressable onPress={() => Linking.openURL(buildMapsUrl())}>
                <Text style={[styles.inlineAction, { color: Theme.colors.teal }]}>
                  Abrir en Google Maps ↗
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={[styles.bottomBar, isDesktop && styles.bottomBarDesktop]}>
          <Text style={styles.bottomMono}>
            © {new Date().getFullYear()} QUARTO STUDIO · SANTO DOMINGO
          </Text>
          <Text style={styles.bottomMono}>
            *PRECIOS EN RD$ · IMPUESTOS NO INCLUIDOS
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerOuter: {
    backgroundColor: Theme.colors.navy,
    marginTop: 96,
  },
  footerInner: {
    width: '100%',
    maxWidth: Theme.maxWidth,
    alignSelf: 'center',
  },
  grid: {
    gap: 44,
  },
  gridDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 64,
  },
  col: {
    width: '100%',
  },
  colDesktop: {
    flex: 1,
  },
  colWide: {
    flex: 1.4,
  },
  brandDesc: {
    fontFamily: Theme.fonts.body,
    color: Theme.colors.textOnNavyMuted,
    fontSize: 15,
    lineHeight: 25,
    marginTop: 20,
    maxWidth: 360,
  },
  swatches: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  swatch: {
    width: 24,
    height: 4,
  },
  colHeading: {
    fontFamily: Theme.fonts.monoBold,
    color: 'rgba(255,255,255,0.48)',
    fontSize: 11,
    letterSpacing: 1.6,
    marginBottom: 18,
  },
  linkBtn: {
    paddingVertical: 7,
  },
  linkText: {
    fontFamily: Theme.fonts.bodyMedium,
    color: Theme.colors.white,
    fontSize: 15,
  },
  infoLine: {
    fontFamily: Theme.fonts.body,
    color: Theme.colors.white,
    fontSize: 15,
    lineHeight: 24,
  },
  infoMono: {
    fontFamily: Theme.fonts.mono,
    color: Theme.colors.textOnNavyMuted,
    fontSize: 12,
    marginTop: 10,
    letterSpacing: 0.4,
  },
  linksInline: {
    marginTop: 20,
    gap: 10,
  },
  inlineAction: {
    fontFamily: Theme.fonts.bodyMedium,
    color: Theme.colors.textOnNavyMuted,
    fontSize: 14,
  },
  bottomBar: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
    marginTop: 64,
    paddingTop: 24,
    gap: 10,
  },
  bottomBarDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bottomMono: {
    fontFamily: Theme.fonts.mono,
    color: 'rgba(255,255,255,0.48)',
    fontSize: 11,
    letterSpacing: 0.6,
  },
});
