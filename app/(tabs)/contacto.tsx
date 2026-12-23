import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '@/src/components/ScreenShell';
import { useStudioContent } from '@/src/context/StudioContentContext';
import {
  STUDIO_FAQS,
  STUDIO_INFO,
  STUDIO_POLICIES,
} from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import {
  buildMailtoUrl,
  buildMapsUrl,
  buildWhatsAppUrl,
} from '@/src/utils/formatting';

export default function ContactScreen() {
  const router = useRouter();
  const { isDesktop, horizontalPadding } = useResponsive();
  const { photos, getSlotImageSource } = useStudioContent();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const entrancePhoto = photos[4];
  const facadeSource = getSlotImageSource(
    'contact_facade',
    entrancePhoto.source
  );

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
        <Text style={styles.monoEyebrow}>UBICACIÓN · POLÍTICAS · FAQ</Text>
        <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
          Información del estudio.
        </Text>

        {/* Location & Schedule Split */}
        <View style={[styles.split, isDesktop && styles.splitDesktop]}>
          <View style={isDesktop ? { flex: 1.2 } : undefined}>
            <View style={styles.infoList}>
              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>DIRECCIÓN</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoVal}>{STUDIO_INFO.address}</Text>
                  <Text style={styles.infoMuted}>{STUDIO_INFO.city}</Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>HORARIO</Text>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.infoVal}>
                    {STUDIO_INFO.scheduleText.weekdays}
                  </Text>
                  <Text style={styles.infoVal}>
                    {STUDIO_INFO.scheduleText.saturday}
                  </Text>
                  <Text style={styles.infoMuted}>
                    {STUDIO_INFO.scheduleText.sunday}
                  </Text>
                  <Text style={styles.scheduleNote}>
                    Solo trabajamos con cita previa.
                  </Text>
                </View>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>CONTACTO</Text>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.infoVal}>
                    WhatsApp {STUDIO_INFO.whatsappDisplay}
                  </Text>
                  <Text style={styles.infoVal}>{STUDIO_INFO.email}</Text>
                </View>
              </View>
            </View>

            <View style={styles.actionLinks}>
              <Pressable
                onPress={() =>
                  Linking.openURL(
                    buildWhatsAppUrl(
                      'Hola Quarto Studio, tengo una consulta sobre reservas.'
                    )
                  )
                }
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Escribir por WhatsApp</Text>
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
                <Text style={styles.underlineLink}>Enviar correo</Text>
              </Pressable>

              <Pressable onPress={() => Linking.openURL(buildMapsUrl())}>
                <Text style={styles.underlineLink}>Google Maps ↗</Text>
              </Pressable>
            </View>
          </View>

          <View style={isDesktop ? { flex: 0.85 } : undefined}>
            <Image
              source={facadeSource}
              style={[styles.facadeImg, { height: isDesktop ? 460 : 360 }]}
              resizeMode="cover"
            />
            <Text style={styles.captionMono}>
              ENTRADA · QUARTO STUDIO
            </Text>
          </View>
        </View>

        {/* FAQ */}
        <View style={styles.sectionBlock}>
          <Text style={styles.monoEyebrow}>PREGUNTAS FRECUENTES</Text>
          <Text style={styles.sectionTitle}>Dudas comunes</Text>

          <View style={styles.faqTable}>
            {STUDIO_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Pressable
                  key={item.question}
                  onPress={() => setOpenFaq(isOpen ? null : idx)}
                  style={styles.faqRow}
                >
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQuestion}>{item.question}</Text>
                    <Ionicons
                      name={isOpen ? 'remove' : 'add'}
                      size={20}
                      color={Theme.colors.navy}
                    />
                  </View>
                  {isOpen && (
                    <Text style={styles.faqAnswer}>{item.answer}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* POLICIES */}
        <View style={styles.sectionBlock}>
          <Text style={styles.monoEyebrow}>CONDICIONES DE USO</Text>
          <Text style={styles.sectionTitle}>Políticas importantes</Text>

          <View
            style={[
              styles.policiesGrid,
              isDesktop && styles.policiesGridDesktop,
            ]}
          >
            {STUDIO_POLICIES.map((pol, idx) => (
              <View
                key={pol.title}
                style={[styles.policyItem, isDesktop && { width: '46%' }]}
              >
                <Text style={styles.policyNum}>0{idx + 1}</Text>
                <Text style={styles.policyTitle}>{pol.title}</Text>
                <Text style={styles.policyDetail}>{pol.detail}</Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => router.push('/reservar')}
            style={[styles.primaryBtn, { marginTop: 48, alignSelf: 'flex-start' }]}
          >
            <Text style={styles.primaryBtnText}>Ir al calendario de reservas</Text>
          </Pressable>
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
  split: {
    marginTop: 48,
    gap: 44,
  },
  splitDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 72,
  },
  infoList: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 24,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  infoKey: {
    width: 96,
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 1,
    color: Theme.colors.textMuted,
    paddingTop: 3,
  },
  infoVal: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 24,
    color: Theme.colors.navy,
  },
  infoMuted: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    color: Theme.colors.textMuted,
    marginTop: 2,
  },
  scheduleNote: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 13,
    color: Theme.colors.tealDark,
    marginTop: 8,
  },
  actionLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 28,
    marginTop: 36,
  },
  primaryBtn: {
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
  underlineLink: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.navy,
    paddingBottom: 3,
  },
  facadeImg: {
    width: '100%',
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surface,
  },
  captionMono: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Theme.colors.textMuted,
    marginTop: 12,
  },
  sectionBlock: {
    marginTop: 104,
  },
  sectionTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 30,
    letterSpacing: -0.7,
    color: Theme.colors.navy,
    marginTop: 10,
    marginBottom: 28,
  },
  faqTable: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
  },
  faqRow: {
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
  },
  faqQuestion: {
    flex: 1,
    fontFamily: Theme.fonts.displayMedium,
    fontSize: 18,
    color: Theme.colors.navy,
  },
  faqAnswer: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 25,
    color: Theme.colors.textBody,
    marginTop: 14,
    maxWidth: 780,
  },
  policiesGrid: {
    gap: 40,
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    paddingTop: 36,
  },
  policiesGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 48,
  },
  policyItem: {
    width: '100%',
    gap: 8,
  },
  policyNum: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.tealDark,
  },
  policyTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 19,
    color: Theme.colors.navy,
  },
  policyDetail: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 23,
    color: Theme.colors.textBody,
  },
});
