import { PhotoLightbox } from '@/src/components/PhotoLightbox';
import { ScreenShell } from '@/src/components/ScreenShell';
import { useStudioContent } from '@/src/context/StudioContentContext';
import { type StudioPhoto } from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import { Ionicons } from '@expo/vector-icons';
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

const GRID_PHOTO_LIMIT = 8;

export default function SpaceScreen() {
  const { width, isDesktop, isTablet, horizontalPadding } = useResponsive();
  const { photos } = useStudioContent();
  const [activeFilter, setActiveFilter] = useState<FilterTag>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const filteredPhotos = useMemo(() => {
    if (activeFilter === 'all') return photos;
    return photos.filter((p) => p.tag === activeFilter);
  }, [activeFilter, photos]);

  const gridPhotos = useMemo(
    () => filteredPhotos.slice(0, GRID_PHOTO_LIMIT),
    [filteredPhotos]
  );

  const columns = isDesktop ? 4 : isTablet ? 3 : 2;
  const gap = isDesktop ? 10 : 8;
  const innerWidth =
    Math.min(width, Theme.maxWidth) - horizontalPadding * 2;
  const tileSize = Math.max(
    120,
    (innerWidth - gap * (columns - 1)) / columns
  );

  const openLightbox = (index: number) => {
    if (filteredPhotos.length === 0) return;
    setLightboxIdx(index);
  };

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
        <Text style={styles.monoEyebrow}>EL ESPACIO · QUARTO STUDIO</Text>
        <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
          Áreas ideales, listas para producir.
        </Text>
        <Text style={styles.subtitle}>
          Ciclorama blanco, set principal con portafondos, espacio acústico de
          podcast y recepción lounge.
        </Text>

        <View style={styles.filterBar}>
          {FILTERS.map((f) => {
            const active = activeFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  setActiveFilter(f.id);
                  setLightboxIdx(null);
                }}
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

        {filteredPhotos.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Todavía no hay fotos en esta pestaña.
            </Text>
          </View>
        ) : (
          <View style={[styles.photoGrid, { gap }]}>
            {gridPhotos.map((photo, idx) => {
              const isLastTile = idx === gridPhotos.length - 1;
              return (
                <Pressable
                  key={photo.id}
                  onPress={() => openLightbox(idx)}
                  style={[
                    styles.tile,
                    {
                      width: tileSize,
                      height: tileSize,
                    },
                  ]}
                >
                  <Image
                    source={photo.source}
                    style={styles.tileImage}
                    resizeMode="cover"
                  />
                  {isLastTile && (
                    <Pressable
                      onPress={() => openLightbox(0)}
                      style={styles.viewAllBtn}
                    >
                      <Ionicons
                        name="images-outline"
                        size={14}
                        color={Theme.colors.navy}
                      />
                      <Text style={styles.viewAllText}>View all</Text>
                    </Pressable>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {activeFilter === 'ciclorama' && (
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
                Avísanos antes si entrarás
                muebles o props pesados. Daños o marcas pueden generar un cargo de
                RD$1,000–3,000.
              </Text>
            </View>
          </View>
        )}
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
  photoGrid: {
    marginTop: 28,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    overflow: 'hidden',
    borderRadius: Theme.radius.lg,
    backgroundColor: Theme.colors.surface,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  viewAllBtn: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Theme.colors.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Theme.radius.pill,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  viewAllText: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 13,
    color: Theme.colors.navy,
  },
  emptyBox: {
    marginTop: 36,
    paddingVertical: 28,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    backgroundColor: Theme.colors.surface,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    color: Theme.colors.textMuted,
  },
  careBlock: {
    marginTop: 72,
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
