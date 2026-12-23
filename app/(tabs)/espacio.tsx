import { PhotoLightbox } from '@/src/components/PhotoLightbox';
import { ScreenShell } from '@/src/components/ScreenShell';
import { useStudioContent } from '@/src/context/StudioContentContext';
import {
  INCLUDED_IN_ALL_RENTALS,
  type StudioPhoto,
} from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import { formatRD } from '@/src/utils/formatting';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

type FilterTag = 'all' | StudioPhoto['tag'];

const FILTERS: { id: FilterTag; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'ciclorama', label: 'Ciclorama' },
  { id: 'estudio', label: 'Set Principal' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'lounge', label: 'Lounge y Acceso' },
];

export default function SpaceScreen() {
  const router = useRouter();
  const { isDesktop, horizontalPadding } = useResponsive();
  const { photos, addons } = useStudioContent();
  const [activeFilter, setActiveFilter] = useState<FilterTag>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const filteredPhotos = useMemo(() => {
    if (activeFilter === 'all') return photos;
    return photos.filter((p) => p.tag === activeFilter);
  }, [activeFilter, photos]);

  return (
    <ScreenShell>
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            paddingTop: isDesktop ? 76 : 40,
          },
        ]}
      >
        {/* Header */}
        <Text style={styles.monoEyebrow}>EL ESPACIO · QUARTO STUDIO</Text>
        <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
          Áreas reales, listas para producir.
        </Text>
        <Text style={styles.subtitle}>
          Ciclorama blanco, set principal con portafondos, espacio acústico de
          podcast y recepción lounge.
        </Text>

        {/* Minimal Underlined Filter Bar */}
        <View style={styles.filterBar}>
          {FILTERS.map((f) => {
            const active = activeFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setActiveFilter(f.id)}
                style={[styles.filterItem, active && styles.filterItemActive]}
              >
                <Text
                  style={[
                    styles.filterLabel,
                    active && styles.filterLabelActive,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Spacious Gallery Spreads */}
        <View style={styles.galleryStack}>
          {filteredPhotos.map((photo, idx) => (
            <View
              key={photo.id}
              style={[
                styles.galleryItem,
                isDesktop && styles.galleryItemDesktop,
              ]}
            >
              <Pressable
                onPress={() => setLightboxIdx(idx)}
                style={[
                  styles.galleryPhotoCol,
                  isDesktop && styles.galleryPhotoColDesktop,
                ]}
              >
                <Image
                  source={photo.source}
                  style={[
                    styles.galleryPhoto,
                    {
                      height:
                        photo.id === 'entrada'
                          ? isDesktop
                            ? 520
                            : 380
                          : isDesktop
                          ? 440
                          : 240,
                    },
                  ]}
                  resizeMode="cover"
                />
              </Pressable>

              <View
                style={[
                  styles.galleryMetaCol,
                  isDesktop && styles.galleryMetaColDesktop,
                ]}
              >
                <Text style={styles.monoEyebrow}>
                  0{idx + 1} / {photo.area.toUpperCase()}
                </Text>
                <Text style={styles.photoTitle}>{photo.title}</Text>
                <Text style={styles.photoDesc}>{photo.description}</Text>
                <Pressable
                  onPress={() => setLightboxIdx(idx)}
                  style={styles.expandLink}
                >
                  <Text style={styles.expandLinkText}>Ampliar foto ↗</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        {/* Specification Sheet: Included vs Add-ons */}
        <View
          style={[
            styles.specSection,
            isDesktop && styles.specSectionDesktop,
          ]}
        >
          <View style={isDesktop ? { flex: 0.95 } : undefined}>
            <Text style={styles.monoEyebrow}>EQUIPO BASE</Text>
            <Text style={styles.sectionTitle}>Incluido en toda renta</Text>
            <View style={styles.specList}>
              {INCLUDED_IN_ALL_RENTALS.map((item, idx) => (
                <View key={item} style={styles.specRow}>
                  <Text style={styles.specIndex}>0{idx + 1}</Text>
                  <Text style={styles.specText}>{item}</Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={() => router.push('/reservar')}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Reservar espacio</Text>
            </Pressable>
          </View>

          <View style={isDesktop ? { flex: 1.15 } : undefined}>
            <Text style={styles.monoEyebrow}>ADICIONALES OPCIONALES</Text>
            <Text style={styles.sectionTitle}>Iluminación y ciclorama</Text>
            <View style={styles.specList}>
              {addons.map((addon) => (
                <View key={addon.id} style={styles.addonRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.addonName}>{addon.name}</Text>
                    {addon.note && (
                      <Text style={styles.addonNote}>{addon.note}</Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    {addon.originalPriceRD && (
                      <Text style={styles.addonStrike}>
                        +{formatRD(addon.originalPriceRD)}
                        {addon.chargeType === 'hourly' ? '/h' : ''}
                      </Text>
                    )}
                    <Text style={styles.addonPrice}>
                      +{formatRD(addon.priceRD)}
                      {addon.chargeType === 'hourly' ? '/h' : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Restrained Cyclorama Care Note */}
        <View style={styles.careBlock}>
          <Text style={styles.monoEyebrow}>NORMAS DE CUIDADO</Text>
          <Text style={styles.careHeading}>Cuidado del ciclorama</Text>
          <View style={[styles.careGrid, isDesktop && styles.careGridDesktop]}>
            <Text
              style={[
                styles.careParagraph,
                isDesktop && styles.careParagraphDesktop,
              ]}
            >
              No arrastres stands ni equipo sobre el piso, evita cinta directa,
              utiliza siempre calzado limpio o cubre zapatos y no pises la
              curva.
            </Text>
            <Text
              style={[
                styles.careParagraph,
                isDesktop && styles.careParagraphDesktop,
              ]}
            >
              Si necesitas el ciclorama recién pintado ("fresh white"),
              solicítalo al reservar (+RD$1,500). Avísanos antes si entrarás
              muebles o props pesados. Daños o marcas pueden generar un cargo de
              RD$1,000–3,000.
            </Text>
          </View>
        </View>
      </View>

      <PhotoLightbox
        photos={filteredPhotos}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: Theme.maxWidth,
    alignSelf: 'center',
  },
  monoEyebrow: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    color: Theme.colors.textMuted,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: Theme.fonts.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.2,
    color: Theme.colors.navy,
    marginTop: 14,
  },
  titleDesktop: {
    fontSize: 52,
    lineHeight: 58,
    letterSpacing: -1.8,
  },
  subtitle: {
    fontFamily: Theme.fonts.body,
    fontSize: 16,
    lineHeight: 27,
    color: Theme.colors.textBody,
    marginTop: 18,
    maxWidth: 640,
  },
  filterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 28,
    marginTop: 44,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
  },
  filterItem: {
    paddingBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  filterItemActive: {
    borderBottomColor: Theme.colors.navy,
  },
  filterLabel: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 14,
    color: Theme.colors.textMuted,
  },
  filterLabelActive: {
    fontFamily: Theme.fonts.bodySemi,
    color: Theme.colors.navy,
  },
  galleryStack: {
    marginTop: 52,
    gap: 72,
  },
  galleryItem: {
    gap: 24,
  },
  galleryItemDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 56,
  },
  galleryPhotoCol: {
    width: '100%',
  },
  galleryPhotoColDesktop: {
    flex: 1.45,
  },
  galleryPhoto: {
    width: '100%',
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
  },
  galleryMetaCol: {
    width: '100%',
    paddingTop: 6,
  },
  galleryMetaColDesktop: {
    flex: 0.75,
  },
  photoTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    color: Theme.colors.navy,
    marginTop: 12,
  },
  photoDesc: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 25,
    color: Theme.colors.textBody,
    marginTop: 14,
  },
  expandLink: {
    marginTop: 22,
    alignSelf: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.navy,
    paddingBottom: 3,
  },
  expandLinkText: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.navy,
  },
  specSection: {
    marginTop: 104,
    paddingTop: 56,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairlineStrong,
    gap: 56,
  },
  specSectionDesktop: {
    flexDirection: 'row',
    gap: 72,
  },
  sectionTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 28,
    letterSpacing: -0.7,
    color: Theme.colors.navy,
    marginTop: 10,
    marginBottom: 24,
  },
  specList: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  specRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 18,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  specIndex: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.tealDark,
  },
  specText: {
    flex: 1,
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 23,
    color: Theme.colors.textBody,
  },
  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  addonName: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 15,
    color: Theme.colors.navy,
  },
  addonNote: {
    fontFamily: Theme.fonts.body,
    fontSize: 12,
    color: Theme.colors.textMuted,
    marginTop: 3,
  },
  addonPrice: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  addonStrike: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    textDecorationLine: 'line-through',
  },
  primaryBtn: {
    marginTop: 32,
    alignSelf: 'flex-start',
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 26,
    paddingVertical: 15,
    borderRadius: Theme.radius.xs,
  },
  primaryBtnText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  careBlock: {
    marginTop: 96,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.yellow,
    paddingLeft: 24,
    paddingVertical: 6,
  },
  careHeading: {
    fontFamily: Theme.fonts.display,
    fontSize: 24,
    color: Theme.colors.navy,
    marginTop: 8,
    marginBottom: 18,
  },
  careGrid: {
    gap: 18,
  },
  careGridDesktop: {
    flexDirection: 'row',
    gap: 48,
  },
  careParagraph: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 24,
    color: Theme.colors.textBody,
  },
  careParagraphDesktop: {
    flex: 1,
  },
});
