import { ScreenShell } from '@/src/components/ScreenShell';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import { buildMailtoUrl, buildWhatsAppUrl } from '@/src/utils/formatting';
import { useRouter } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

interface AudiovisualService {
  num: string;
  title: string;
  scope: string;
  description: string;
  accent: string;
}

const AUDIOVISUAL_SERVICES: AudiovisualService[] = [
  {
    num: '01',
    title: 'Video comercial y campañas de marca',
    scope: 'Estudio o locación externa',
    description:
      'Producción de piezas comerciales, lanzamientos y contenido visual con equipo de cámara, iluminación y dirección adaptado a la identidad de tu marca.',
    accent: Theme.colors.teal,
  },
  {
    num: '02',
    title: 'Producción fuera del estudio y eventos',
    scope: 'Locación externa',
    description:
      'Llevamos nuestro equipo audiovisual a tus oficinas, locaciones o eventos para coberturas corporativas, activaciones, lanzamientos y grabaciones en sitio.',
    accent: Theme.colors.yellow,
  },
  {
    num: '03',
    title: 'Contenido digital y audiovisual corporativo',
    scope: 'Foto, video y edición',
    description:
      'Entrevistas, videos institucionales, testimoniales y paquetes de contenido vertical para redes sociales, producidos y editados listos para publicar.',
    accent: Theme.colors.pink,
  },
  {
    num: '04',
    title: 'Producción integral llave en mano',
    scope: 'De la idea a la entrega final',
    description:
      'Coordinamos preproducción, rodaje, sonido, edición y entregas finales según el alcance y los tiempos de tu proyecto.',
    accent: Theme.colors.navy,
  },
];

const QUOTE_STEPS = [
  {
    num: '01',
    title: 'Cuéntanos tu proyecto',
    detail: 'Tipo de video o cobertura, fecha tentativa y si es en estudio o locación externa.',
  },
  {
    num: '02',
    title: 'Evaluamos el alcance',
    detail: 'Definimos equipo técnico, personal requerido, jornadas de rodaje y entregables.',
  },
  {
    num: '03',
    title: 'Recibes tu cotización',
    detail: 'Te enviamos una propuesta a la medida para aprobar y agendar tu producción.',
  },
];

const WHATSAPP_QUOTE_MSG =
  'Hola Quarto Studio, me gustaría solicitar una cotización para un servicio de producción audiovisual.';

export default function ServicesScreen() {
  const router = useRouter();
  const { isDesktop, horizontalPadding } = useResponsive();

  const handleWhatsAppQuote = () => {
    Linking.openURL(buildWhatsAppUrl(WHATSAPP_QUOTE_MSG));
  };

  const handleEmailQuote = () => {
    Linking.openURL(
      buildMailtoUrl(
        'Cotización de Producción Audiovisual — Quarto Studio',
        'Hola Quarto Studio,\n\nMe gustaría cotizar un servicio de producción audiovisual.\n\nTipo de proyecto:\nLocación (en estudio o externa):\nFecha tentativa:\nDetalles adicionales:\n'
      )
    );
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
        {/* 1. EDITORIAL HEADER */}
        <Text style={styles.monoEyebrow}>SERVICIOS · PRODUCCIÓN AUDIOVISUAL</Text>
        <View style={[styles.heroSplit, isDesktop && styles.heroSplitDesktop]}>
          <View style={isDesktop ? { flex: 1.25 } : undefined}>
            <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
              Producción audiovisual a la medida.
            </Text>
          </View>

          <View style={[styles.heroAside, isDesktop && styles.heroAsideDesktop]}>
            <Text style={styles.subtitle}>
              Además de la renta del estudio y nuestro espacio de podcast,
              realizamos proyectos completos de producción audiovisual dentro y
              fuera del estudio.
            </Text>
            <View style={styles.heroActions}>
              <Pressable
                onPress={handleWhatsAppQuote}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && { opacity: 0.86 },
                ]}
              >
                <Text style={styles.primaryBtnText}>Cotizar por WhatsApp</Text>
              </Pressable>

              <Pressable
                onPress={handleEmailQuote}
                style={({ pressed }) => [
                  styles.underlineBtn,
                  pressed && { opacity: 0.65 },
                ]}
              >
                <Text style={styles.underlineBtnText}>Enviar correo →</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* 2. CLARIFICATION NOTE — SEPARATE FROM STUDIO RENTAL */}
        <View style={styles.noticeBand}>
          <Text style={styles.noticeEyebrow}>SERVICIO</Text>
          <Text style={styles.noticeBody}>
            Los servicios de producción audiovisual —especialmente trabajos en
            locaciones externas fuera del estudio— se manejan de forma
            independiente a las tarifas de renta por hora. Contáctanos con los
            detalles de tu proyecto para prepararte una cotización personalizada.
          </Text>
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
    marginTop: 18,
    gap: 28,
  },
  heroSplitDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 64,
  },
  title: {
    fontFamily: Theme.fonts.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.2,
    color: Theme.colors.navy,
  },
  titleDesktop: {
    fontSize: 54,
    lineHeight: 60,
    letterSpacing: -1.9,
  },
  heroAside: {
    gap: 24,
  },
  heroAsideDesktop: {
    flex: 1,
    paddingBottom: 4,
  },
  subtitle: {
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
    paddingHorizontal: 26,
    paddingVertical: 15,
    borderRadius: Theme.radius.xs,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  underlineBtn: {
    paddingVertical: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: Theme.colors.navy,
  },
  underlineBtnText: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
  },
  noticeBand: {
    marginTop: 52,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.yellow,
    paddingLeft: 24,
    paddingVertical: 6,
    maxWidth: 820,
  },
  noticeEyebrow: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: Theme.colors.navy,
  },
  noticeBody: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 25,
    color: Theme.colors.textBody,
    marginTop: 8,
  },
  sectionBlock: {
    marginTop: 96,
  },
  sectionTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: Theme.colors.navy,
    marginTop: 10,
    marginBottom: 28,
  },
  sectionTitleDesktop: {
    fontSize: 36,
    lineHeight: 42,
  },
  serviceTable: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
  },
  serviceRow: {
    paddingVertical: 28,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
    gap: 16,
  },
  serviceRowDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 40,
    paddingVertical: 32,
  },
  serviceLead: {
    flex: 1.05,
  },
  serviceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accentDot: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  serviceNum: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.textMuted,
  },
  serviceTitle: {
    flex: 1,
    fontFamily: Theme.fonts.display,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.4,
    color: Theme.colors.navy,
  },
  serviceScope: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    marginTop: 8,
    paddingLeft: 19,
    letterSpacing: 0.4,
  },
  serviceDesc: {
    flex: 1.2,
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 24,
    color: Theme.colors.textBody,
  },
  serviceRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    minWidth: 190,
  },
  quoteTag: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 0.7,
    color: Theme.colors.tealDark,
  },
  rowLink: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.navy,
    paddingBottom: 2,
  },
  stepsGrid: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    paddingTop: 32,
    gap: 32,
  },
  stepsGridDesktop: {
    flexDirection: 'row',
    gap: 48,
  },
  stepCol: {
    flex: 1,
    gap: 8,
  },
  stepNum: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.tealDark,
  },
  stepTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 20,
    letterSpacing: -0.4,
    color: Theme.colors.navy,
  },
  stepDetail: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 23,
    color: Theme.colors.textBody,
  },
  ctaCard: {
    marginTop: 96,
    backgroundColor: Theme.colors.surface,
    borderTopWidth: 2,
    borderTopColor: Theme.colors.navy,
    padding: 32,
    gap: 28,
  },
  ctaCardDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 48,
    gap: 56,
  },
  ctaTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    color: Theme.colors.navy,
    marginTop: 12,
  },
  ctaTitleDesktop: {
    fontSize: 34,
    lineHeight: 40,
  },
  ctaBody: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 25,
    color: Theme.colors.textBody,
    marginTop: 14,
    maxWidth: 560,
  },
  ctaActionsCol: {
    gap: 12,
    minWidth: 250,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: Theme.colors.navy,
    backgroundColor: Theme.colors.white,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: Theme.radius.xs,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.navy,
  },
  altRow: {
    marginTop: 40,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 14,
  },
  altText: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    color: Theme.colors.textMuted,
  },
  altLink: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.navy,
    paddingBottom: 2,
  },
});
