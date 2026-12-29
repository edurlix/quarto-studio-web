import { InstagramEmbed } from '@/src/components/InstagramEmbed';
import { ScreenShell } from '@/src/components/ScreenShell';
import { useStudioContent } from '@/src/context/StudioContentContext';
import {
  INCLUDED_IN_ALL_RENTALS,
  STUDIO_INFO,
} from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { SERVICE_DEFAULT_IMAGES } from '@/src/services/studioContentService';
import { Theme } from '@/src/theme/theme';
import { formatRD } from '@/src/utils/formatting';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function HomeScreen() {
  const router = useRouter();
  const { width, isDesktop, horizontalPadding } = useResponsive();
  const specGap = isDesktop ? 24 : 18;
  const specColWidth = isDesktop
    ? undefined
    : (Math.min(width, Theme.maxWidth) - horizontalPadding * 2 - specGap) / 2;
  const {
    rentalPlans,
    podcastPlans,
    photos,
    promoBanner,
    getSlotImageSource,
  } = useStudioContent();

  const cycPhoto = photos[0];
  const setPhoto = photos[1];
  const podcastPhoto = photos[2];
  const loungePhoto = photos[3];
  const entrancePhoto = photos[4];

  const heroSource = getSlotImageSource('hero', cycPhoto.source);
  const spreadRentalSource = getSlotImageSource(
    'home_spread_rental',
    setPhoto.source
  );
  const spreadPodcastSource = getSlotImageSource(
    'home_spread_podcast',
    podcastPhoto.source
  );
  const duoLoungeSource = getSlotImageSource(
    'home_duo_lounge',
    loungePhoto.source
  );
  const duoEntradaSource = getSlotImageSource(
    'home_duo_entrada',
    entrancePhoto.source
  );

  const hourlyRentalPrices = rentalPlans
    .filter((p) => p.billingUnit === 'hour')
    .map((p) => p.priceRD);
  const minRentalPrice = hourlyRentalPrices.length
    ? Math.min(...hourlyRentalPrices)
    : rentalPlans.length
      ? Math.min(...rentalPlans.map((p) => p.priceRD))
      : 2200;
  const hourlyPodcastPrices = podcastPlans
    .filter((p) => p.billingUnit === 'hour')
    .map((p) => p.priceRD);
  const minPodcastHourlyPrice = hourlyPodcastPrices.length
    ? Math.min(...hourlyPodcastPrices)
    : podcastPlans.length
      ? Math.min(...podcastPlans.map((p) => p.priceRD))
      : 5500;

  const serviceColumns = [
    {
      num: '01',
      title: 'Renta de Estudio',
      image: getSlotImageSource('service_rental', SERVICE_DEFAULT_IMAGES.rental),
      meta: `Desde ${formatRD(minRentalPrice)}/h · ${rentalPlans.length} planes`,
      cta: 'Ver planes de renta →',
      accent: Theme.colors.teal,
      target: { pathname: '/planes' as const, params: { tab: 'rental' } },
    },
    {
      num: '02',
      title: 'Producción de Podcast',
      image: getSlotImageSource(
        'service_podcast',
        SERVICE_DEFAULT_IMAGES.podcast
      ),
      meta: `Desde ${formatRD(minPodcastHourlyPrice)}/h · Hora o mensual`,
      cta: 'Ver planes de podcast →',
      accent: Theme.colors.pink,
      target: { pathname: '/planes' as const, params: { tab: 'podcast' } },
    },
    {
      num: '03',
      title: 'Producción Audiovisual',
      image: getSlotImageSource(
        'service_audiovisual',
        SERVICE_DEFAULT_IMAGES.audiovisual
      ),
      meta: 'Graba con nosotros',
      cta: 'Ver servicio y cotizar →',
      accent: Theme.colors.yellow,
      target: { pathname: '/produccion' as const },
    },
  ];

  return (
    <ScreenShell>
      {/* 1. AIRY EDITORIAL HERO */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            paddingTop: isDesktop ? 84 : 44,
          },
        ]}
      >
        <Text style={styles.monoEyebrow}>
          RENTA DE ESTUDIO · PODCAST · AUDIOVISUAL
        </Text>

        <View style={[styles.heroSplit, isDesktop && styles.heroSplitDesktop]}>
          <View style={isDesktop ? { flex: 1.35 } : undefined}>
            <Text
              style={[
                styles.heroTitle,
                isDesktop && styles.heroTitleDesktop,
              ]}
            >
              Estudio de foto, video y podcast.
            </Text>
          </View>

          <View style={[styles.heroAside, isDesktop && styles.heroAsideDesktop]}>
            <Text style={styles.heroBody}>
              Un espacio cómodo para sesiones de fotos, producciones de video y grabaciones de podcast.
            </Text>
            <View style={styles.heroActions}>
              <Pressable
                onPress={() => router.push('/reservar')}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && { opacity: 0.86 },
                ]}
              >
                <Text style={styles.primaryBtnText}>Reservar horario</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/planes')}
                style={({ pressed }) => [
                  styles.textAction,
                  pressed && { opacity: 0.65 },
                ]}
              >
                <Text style={styles.textActionLabel}>Ver tarifas →</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* COMMANDING STUDIO PHOTOGRAPH (No badges pasted on top) */}
        <Pressable
          onPress={() => router.push('/espacio')}
          style={[styles.heroPhotoFrame, { marginTop: isDesktop ? 56 : 36 }]}
        >
          <Image
            source={heroSource}
            style={[
              styles.heroPhoto,
              { height: isDesktop ? 540 : 270 },
            ]}
            resizeMode="cover"
          />
        </Pressable>

        <View style={[styles.captionBar, isDesktop && styles.captionBarDesktop]}>
          <Text style={styles.captionMono}>
            01 / CICLORAMA BLANCO INFINITO · QUARTO STUDIO
          </Text>
        </View>
      </View>

      {/* OPTIONAL PROMO / EVENT BANNER (managed from /admin) */}
      {promoBanner && (
        <View
          style={[
            styles.container,
            {
              paddingHorizontal: horizontalPadding,
              marginTop: isDesktop ? 56 : 36,
            },
          ]}
        >
          <Pressable
            onPress={() => router.push('/planes')}
            style={({ pressed }) => [
              styles.promoCard,
              isDesktop && styles.promoCardDesktop,
              pressed && { opacity: 0.92 },
            ]}
          >
            {Boolean(promoBanner.imageUrl) && (
              <Image
                source={{ uri: promoBanner.imageUrl }}
                style={[
                  styles.promoImg,
                  isDesktop && styles.promoImgDesktop,
                ]}
                resizeMode="cover"
              />
            )}
            <View style={[styles.promoCopy, isDesktop && { flex: 1 }]}>
              <Text style={styles.promoEyebrow}>EVENTO · PROMOCIÓN ACTIVA</Text>
              {Boolean(promoBanner.title) && (
                <Text style={styles.promoTitle}>{promoBanner.title}</Text>
              )}
              {Boolean(promoBanner.subtitle) && (
                <Text style={styles.promoSub}>{promoBanner.subtitle}</Text>
              )}
              <Text style={styles.promoCta}>{promoBanner.ctaLabel}</Text>
            </View>
          </Pressable>
        </View>
      )}

      {/* 2. HAIRLINE SPECS STRIP */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            marginTop: isDesktop ? 88 : 56,
          },
        ]}
      >
        <View
          style={[
            styles.specsBand,
            { gap: specGap },
            isDesktop && styles.specsBandDesktop,
          ]}
        >
          <View style={[styles.specCol, specColWidth ? { width: specColWidth } : null]}>
            <Text style={styles.specLabel}>ESPACIO ESTUDIO</Text>
            <Text style={styles.specValue}>115m2</Text>
          </View>
          <View style={[styles.specCol, specColWidth ? { width: specColWidth } : null]}>
            <Text style={styles.specLabel}>RENTA DESDE</Text>
            <Text style={styles.specValue}>{formatRD(minRentalPrice)} / h</Text>
          </View>
          <View style={[styles.specCol, specColWidth ? { width: specColWidth } : null]}>
            <Text style={styles.specLabel}>MEDIDAS DEL CICLORAMA</Text>
            <Text style={styles.specValue}>4.8m x 4m</Text>
          </View>
          <View style={[styles.specCol, specColWidth ? { width: specColWidth } : null]}>
            <Text style={styles.specLabel}>INCLUIDO SIEMPRE</Text>
            <Text style={styles.specValue}>Asistente</Text>
          </View>
        </View>
      </View>

      {/* 3. EDITORIAL SPREAD 01 — RENTA DE ESTUDIO */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            marginTop: isDesktop ? 112 : 72,
          },
        ]}
      >
        <View style={[styles.spread, isDesktop && styles.spreadDesktop]}>
          <Pressable
            onPress={() => router.push('/espacio')}
            style={[styles.spreadMedia, isDesktop && styles.spreadMediaDesktop]}
          >
            <Image
              source={spreadRentalSource}
              style={[
                styles.spreadImg,
                { height: isDesktop ? 420 : 240 },
              ]}
              resizeMode="cover"
            />
          </Pressable>

          <View
            style={[
              styles.spreadCopy,
              isDesktop && styles.spreadCopyDesktop,
              isDesktop && styles.spreadCopyRight,
            ]}
          >
            <View style={styles.indexRow}>
              <View
                style={[styles.accentBar, { backgroundColor: Theme.colors.teal }]}
              />
              <Text style={styles.monoEyebrow}>01 — RENTA DE ESTUDIO</Text>
            </View>
            <Text style={[styles.spreadTitle, isDesktop && styles.spreadTitleDesktop]}>
              NUESTRO ESPACIO CUENTA CON FONDOS DE PAPEL, CICLORAMA Y EQUIPOS DE ILUMINACIÓN.
            </Text>
            <Text style={styles.spreadBody}>
              Desde sesiones de retrato con flash hasta campañas comerciales en
              ciclorama blanco. Todos los planes de renta incluyen stands,
              C-stands, modificadores básicos, extensiones, pinzas y apoyo de
              montaje.
            </Text>
            <View style={styles.spreadLinks}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/reservar',
                    params: { category: 'rental' },
                  })
                }
              >
                <Text style={styles.inlineLink}>Reservar estudio →</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/espacio')}>
                <Text style={styles.inlineLinkMuted}>Ver equipamiento</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* 4. EDITORIAL SPREAD 02 — PODCAST */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            marginTop: isDesktop ? 112 : 72,
          },
        ]}
      >
        <View
          style={[
            styles.spread,
            isDesktop && styles.spreadDesktopReverse,
          ]}
        >
          <Pressable
            onPress={() => router.push('/espacio')}
            style={[styles.spreadMedia, isDesktop && styles.spreadMediaDesktop]}
          >
            <Image
              source={spreadPodcastSource}
              style={[
                styles.spreadImg,
                { height: isDesktop ? 420 : 240 },
              ]}
              resizeMode="cover"
            />
          </Pressable>

          <View
            style={[
              styles.spreadCopy,
              isDesktop && styles.spreadCopyDesktop,
              isDesktop && styles.spreadCopyLeft,
            ]}
          >
            <View style={styles.indexRow}>
              <View
                style={[styles.accentBar, { backgroundColor: Theme.colors.pink }]}
              />
              <Text style={styles.monoEyebrow}>02 — PRODUCCIÓN DE PODCAST</Text>
            </View>
            <Text style={[styles.spreadTitle, isDesktop && styles.spreadTitleDesktop]}>
              Siéntate a conversar. Nosotros grabamos.
            </Text>
            <Text style={styles.spreadBody}>
              Espacio tratado acústicamente con hasta 4 micrófonos,
              producción multicámara de 1 o 3 ángulos, limpieza de audio y
              edición básica. Disponible por hora o en membresías mensuales con
              reels incluidos.
            </Text>
            <View style={styles.spreadLinks}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/reservar',
                    params: { category: 'podcast', planId: 'podcast-pro' },
                  })
                }
              >
                <Text style={styles.inlineLink}>Reservar Espacio →</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/planes', params: { tab: 'podcast' } })
                }
              >
                <Text style={styles.inlineLinkMuted}>Ver planes mensuales</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* 5. EDITORIAL SPREAD 03 — LOUNGE & ACCESS */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            marginTop: isDesktop ? 112 : 72,
          },
        ]}
      >
        <View style={styles.indexRow}>
          <View
            style={[styles.accentBar, { backgroundColor: Theme.colors.yellow }]}
          />
          <Text style={styles.monoEyebrow}>03 — EL ESPACIO</Text>
        </View>

        <View
          style={[
            styles.duoHeader,
            isDesktop && styles.duoHeaderDesktop,
          ]}
        >
          <Text
            style={[
              styles.spreadTitle,
              isDesktop && styles.spreadTitleDesktop,
              isDesktop && { flex: 1 },
            ]}
          >
            Comodidad para tu equipo e invitados.
          </Text>
          <Text
            style={[
              styles.spreadBody,
              { marginTop: 0 },
              isDesktop && { flex: 1 },
            ]}
          >
            Nuestro local esta en Av. John F. Kennedy, Plaza Metropolitana, local 226A. Contamos con parqueo gratis, ascensores y área de lounge para clientes y talentos
          </Text>
        </View>

        <View style={[styles.duoPhotos, isDesktop && styles.duoPhotosDesktop]}>
          <Pressable
            onPress={() => router.push('/espacio')}
            style={isDesktop ? { flex: 1.45 } : undefined}
          >
            <Image
              source={duoLoungeSource}
              style={[styles.spreadImg, { height: isDesktop ? 380 : 230 }]}
              resizeMode="cover"
            />
            <Text style={styles.photoCaption}>Área lounge y recepción</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/espacio')}
            style={isDesktop ? { flex: 0.9 } : undefined}
          >
            <Image
              source={duoEntradaSource}
              style={[styles.spreadImg, { height: isDesktop ? 380 : 300 }]}
              resizeMode="cover"
            />
            <Text style={styles.photoCaption}>Entrada del estudio</Text>
          </Pressable>
        </View>
      </View>

      {/* 6. THREE-COLUMN SERVICES OVERVIEW */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            marginTop: isDesktop ? 120 : 80,
          },
        ]}
      >
        <View style={styles.servicesHeader}>
          <View style={{ flexShrink: 1, minWidth: 0 }}>
            <Text style={styles.monoEyebrow}>SERVICIOS Y PLANES</Text>
            <Text style={[styles.spreadTitle, isDesktop && styles.spreadTitleDesktop]}>
              Elige lo que necesitas producir
            </Text>
          </View>
          <Pressable onPress={() => router.push('/planes')}>
            <Text style={styles.inlineLink}>Ver tarifario completo →</Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.servicesGrid,
            isDesktop && styles.servicesGridDesktop,
          ]}
        >
          {serviceColumns.map((svc) => (
            <Pressable
              key={svc.num}
              onPress={() => router.push(svc.target)}
              style={({ pressed }) => [
                styles.serviceCard,
                isDesktop && styles.serviceCardDesktop,
                pressed && { backgroundColor: Theme.colors.surface },
              ]}
            >
              <View>
                <View style={styles.serviceCardTop}>
                  <View
                    style={[
                      styles.serviceBar,
                      { backgroundColor: svc.accent },
                    ]}
                  />
                  <Text style={styles.serviceNum}>{svc.num}</Text>
                </View>

                <Text style={styles.serviceCardTitle}>{svc.title}</Text>
                <Image
                  source={svc.image}
                  style={[
                    styles.serviceCardImg,
                    { height: isDesktop ? 260 : 240 },
                  ]}
                  resizeMode="cover"
                />
              </View>

              <View style={styles.serviceCardFooter}>
                <Text style={styles.serviceCardMeta}>{svc.meta}</Text>
                <Text style={styles.serviceCardCta}>{svc.cta}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <Text style={styles.taxNote}>
          *Impuestos no incluidos. Confirmación mediante depósito no
          reembolsable aplicado al total.
        </Text>
      </View>

      {/* 7. CONTRAST BAND — ALWAYS INCLUDED */}
      <View
        style={[
          styles.navyBand,
          { marginTop: isDesktop ? 120 : 80 },
        ]}
      >
        <View
          style={[
            styles.container,
            {
              paddingHorizontal: horizontalPadding,
              paddingVertical: isDesktop ? 88 : 56,
            },
          ]}
        >
          <View style={[styles.navyGrid, isDesktop && styles.navyGridDesktop]}>
            <View style={isDesktop ? { flex: 1.1 } : undefined}>
              <Text style={[styles.monoEyebrow, { color: Theme.colors.yellow }]}>
                INCLUIDO EN CADA RENTA
              </Text>
              <Text
                style={[
                  styles.navyTitle,
                  isDesktop && styles.navyTitleDesktop,
                ]}
              >
                Llega con tu cámara. El resto ya está en set.
              </Text>
              <Pressable
                onPress={() => router.push('/reservar')}
                style={({ pressed }) => [
                  styles.yellowBtn,
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Text style={styles.yellowBtnText}>Consultar disponibilidad</Text>
              </Pressable>
            </View>

            <View
              style={[
                styles.includedList,
                isDesktop && styles.includedListDesktop,
              ]}
            >
              {INCLUDED_IN_ALL_RENTALS.map((item, idx) => (
                <View key={item} style={styles.includedLine}>
                  <Text style={styles.includedNum}>
                    0{idx + 1}
                  </Text>
                  <Text style={styles.includedText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* 8. INSTAGRAM LIVE MINI-PROFILE SECTION */}
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            marginTop: isDesktop ? 104 : 68,
          },
        ]}
      >
        <View style={[styles.igSplit, isDesktop && styles.igSplitDesktop]}>
          <View
            style={[styles.igCopyCol, isDesktop && styles.igCopyColDesktop]}
          >
            <View style={styles.igEyebrowRow}>
              <Ionicons
                name="logo-instagram"
                size={14}
                color={Theme.colors.navy}
              />
              <Text style={styles.monoEyebrow}>
                INSTAGRAM · {STUDIO_INFO.instagramHandle.toUpperCase()}
              </Text>
            </View>
            <Text
              style={[
                styles.spreadTitle,
                isDesktop && styles.spreadTitleDesktop,
                { marginTop: 14 },
              ]}
            >
              Lo que se produce en Quarto.
            </Text>
            <Text style={styles.igSubtitle}>
              Mira nuestras sesiones recientes, detrás de cámaras y episodios
              publicados directamente desde nuestro perfil de Instagram.
            </Text>

            <Pressable
              onPress={() => Linking.openURL(STUDIO_INFO.instagramUrl)}
              style={({ pressed }) => [
                styles.igBtn,
                pressed && { opacity: 0.82 },
              ]}
            >
              <Ionicons
                name="logo-instagram"
                size={15}
                color={Theme.colors.navy}
              />
              <Text style={styles.igBtnText}>
                Seguir {STUDIO_INFO.instagramHandle} ↗
              </Text>
            </Pressable>
          </View>

          <View
            style={[styles.igEmbedCol, isDesktop && styles.igEmbedColDesktop]}
          >
            <InstagramEmbed compact={!isDesktop} />
          </View>
        </View>
      </View>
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
  heroSplit: {
    marginTop: 22,
    gap: 28,
  },
  heroSplitDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 64,
  },
  heroTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 40,
    lineHeight: 45,
    letterSpacing: -1.4,
    color: Theme.colors.navy,
  },
  heroTitleDesktop: {
    fontSize: 64,
    lineHeight: 68,
    letterSpacing: -2.2,
  },
  heroAside: {
    gap: 26,
  },
  heroAsideDesktop: {
    flex: 0.95,
    paddingBottom: 6,
  },
  heroBody: {
    fontFamily: Theme.fonts.body,
    fontSize: 16,
    lineHeight: 27,
    color: Theme.colors.textBody,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 24,
  },
  primaryBtn: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 28,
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
  textAction: {
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: Theme.colors.navy,
  },
  textActionLabel: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
  },
  heroPhotoFrame: {
    overflow: 'hidden',
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
  },
  heroPhoto: {
    width: '100%',
  },
  captionBar: {
    flexDirection: 'column',
    gap: 6,
    marginTop: 14,
  },
  captionBarDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  captionMono: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Theme.colors.textMuted,
  },
  specsBand: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
    paddingVertical: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  specsBandDesktop: {
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    paddingVertical: 40,
  },
  specCol: {
    gap: 6,
  },
  specLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 1.2,
    color: Theme.colors.textMuted,
  },
  specValue: {
    fontFamily: Theme.fonts.display,
    fontSize: 22,
    color: Theme.colors.navy,
    letterSpacing: -0.4,
  },
  spread: {
    gap: 32,
  },
  spreadDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 64,
  },
  spreadDesktopReverse: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 64,
  },
  spreadMedia: {
    width: '100%',
  },
  spreadMediaDesktop: {
    flex: 1.15,
  },
  spreadImg: {
    width: '100%',
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
  },
  spreadCopy: {
    width: '100%',
  },
  spreadCopyDesktop: {
    flex: 0.95,
  },
  spreadCopyRight: {
    paddingLeft: 8,
  },
  spreadCopyLeft: {
    paddingRight: 8,
  },
  indexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  accentBar: {
    width: 24,
    height: 3,
  },
  spreadTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.9,
    color: Theme.colors.navy,
  },
  spreadTitleDesktop: {
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -1.1,
  },
  spreadBody: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 26,
    color: Theme.colors.textBody,
    marginTop: 18,
  },
  spreadLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 28,
    marginTop: 28,
  },
  inlineLink: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.navy,
    paddingBottom: 3,
  },
  inlineLinkMuted: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 15,
    color: Theme.colors.textMuted,
  },
  duoHeader: {
    gap: 18,
    marginBottom: 34,
  },
  duoHeaderDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 64,
  },
  duoPhotos: {
    gap: 24,
  },
  duoPhotosDesktop: {
    flexDirection: 'row',
    gap: 28,
  },
  photoCaption: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    marginTop: 12,
    letterSpacing: 0.5,
  },
  servicesHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 16,
    marginBottom: 32,
  },
  servicesGrid: {
    gap: 40,
  },
  servicesGridDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 48,
  },
  serviceCard: {
    paddingVertical: 12,
    justifyContent: 'space-between',
    gap: 24,
  },
  serviceCardDesktop: {
    flex: 1,
    paddingVertical: 12,
  },
  serviceCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  serviceBar: {
    width: 28,
    height: 4,
  },
  serviceNum: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.textMuted,
  },
  serviceCardTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: Theme.colors.navy,
  },
  serviceCardImg: {
    width: '100%',
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
    marginTop: 18,
  },
  serviceCardFooter: {
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
    gap: 10,
  },
  serviceCardMeta: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 0.4,
    color: Theme.colors.textMuted,
  },
  serviceCardCta: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  taxNote: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    marginTop: 20,
    letterSpacing: 0.3,
  },
  navyBand: {
    backgroundColor: Theme.colors.navy,
  },
  navyGrid: {
    gap: 44,
  },
  navyGridDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 72,
  },
  navyTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.9,
    color: Theme.colors.white,
    marginTop: 14,
  },
  navyTitleDesktop: {
    fontSize: 44,
    lineHeight: 50,
  },
  yellowBtn: {
    marginTop: 32,
    alignSelf: 'flex-start',
    backgroundColor: Theme.colors.yellow,
    paddingHorizontal: 26,
    paddingVertical: 15,
    borderRadius: Theme.radius.xs,
  },
  yellowBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Theme.colors.navy,
  },
  includedList: {
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  includedListDesktop: {
    flex: 1,
  },
  includedLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  includedNum: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.teal,
  },
  includedText: {
    flex: 1,
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 24,
    color: Theme.colors.white,
  },
  igSplit: {
    gap: 36,
  },
  igSplitDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 64,
  },
  igCopyCol: {
    width: '100%',
  },
  igCopyColDesktop: {
    flex: 0.9,
  },
  igEmbedCol: {
    width: '100%',
  },
  igEmbedColDesktop: {
    flex: 1.2,
  },
  igEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  igSubtitle: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 26,
    color: Theme.colors.textBody,
    marginTop: 16,
    maxWidth: 440,
  },
  igBtn: {
    marginTop: 28,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: Theme.colors.navy,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: Theme.radius.xs,
  },
  igBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.6,
    color: Theme.colors.navy,
  },
  promoCard: {
    backgroundColor: Theme.colors.navy,
    borderRadius: Theme.radius.sm,
    overflow: 'hidden',
  },
  promoCardDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  promoImg: {
    width: '100%',
    height: 200,
    backgroundColor: Theme.colors.navySoft,
  },
  promoImgDesktop: {
    width: 340,
    height: 'auto',
    minHeight: 200,
  },
  promoCopy: {
    padding: 28,
    justifyContent: 'center',
    gap: 10,
  },
  promoEyebrow: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: Theme.colors.yellow,
  },
  promoTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    color: Theme.colors.white,
  },
  promoSub: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textOnNavyMuted,
  },
  promoCta: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.6,
    color: Theme.colors.yellow,
    marginTop: 6,
  },
});
