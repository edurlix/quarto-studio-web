import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '@/src/components/ScreenShell';
import { useStudioContent } from '@/src/context/StudioContentContext';
import {
  INCLUDED_IN_ALL_RENTALS,
  type StudioPlan,
} from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';
import { formatRD } from '@/src/utils/formatting';

type PricingTab = 'rental' | 'podcast' | 'addons';

const isValidPricingTab = (value: unknown): value is PricingTab =>
  value === 'rental' || value === 'podcast' || value === 'addons';

export default function PlansScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { isDesktop, horizontalPadding } = useResponsive();
  const { rentalPlans, podcastPlans, addons } = useStudioContent();
  const [activeTab, setActiveTab] = useState<PricingTab>(
    isValidPricingTab(params.tab) ? params.tab : 'rental'
  );

  useEffect(() => {
    if (isValidPricingTab(params.tab)) {
      setActiveTab(params.tab);
    }
  }, [params.tab]);

  const hourlyPodcasts = podcastPlans.filter((p) => p.billingUnit === 'hour');
  const monthlyPodcasts = podcastPlans.filter(
    (p) => p.billingUnit === 'month'
  );

  const handleSelectPlan = (plan: StudioPlan) => {
    router.push({
      pathname: '/reservar',
      params: { category: plan.category, planId: plan.id },
    });
  };

  const renderRateRow = (plan: StudioPlan) => (
    <View
      key={plan.id}
      style={[styles.rateRow, isDesktop && styles.rateRowDesktop]}
    >
      {/* Left: Name & Tagline */}
      <View style={[styles.colName, isDesktop && styles.colNameDesktop]}>
        <View style={styles.nameHeader}>
          <View
            style={[styles.swatch, { backgroundColor: plan.accentColor }]}
          />
          <Text style={styles.planName}>{plan.name}</Text>
        </View>
        <Text style={styles.planTagline}>{plan.tagline}</Text>
        {(plan.badge || plan.minHours > 1) && (
          <Text style={styles.planBadgeMono}>
            {(plan.badge || `Mínimo ${plan.minHours} horas`).toUpperCase()}
          </Text>
        )}
      </View>

      {/* Center: Included lines */}
      <View style={[styles.colIncludes, isDesktop && styles.colIncludesDesktop]}>
        {plan.includes.map((inc) => (
          <Text key={inc} style={styles.includeLine}>
            — {inc}
          </Text>
        ))}
      </View>

      {/* Right: Price & Action */}
      <View style={[styles.colPrice, isDesktop && styles.colPriceDesktop]}>
        <View style={isDesktop && { alignItems: 'flex-end' }}>
          {plan.originalPriceRD && (
            <Text style={styles.priceStrike}>
              {formatRD(plan.originalPriceRD)}
            </Text>
          )}
          <Text style={styles.priceValue}>{formatRD(plan.priceRD)}</Text>
          <Text style={styles.priceUnit}>
            /{plan.billingUnit === 'hour' ? 'hora' : 'mensual'}
          </Text>
        </View>

        <Pressable
          onPress={() => handleSelectPlan(plan)}
          style={({ pressed }) => [
            styles.rowBtn,
            plan.billingUnit === 'month' && styles.rowBtnWhatsapp,
            pressed && { opacity: 0.84 },
          ]}
        >
          <Text style={styles.rowBtnText}>
            {plan.billingUnit === 'month' ? 'WhatsApp ↗' : 'Reservar'}
          </Text>
        </Pressable>
      </View>
    </View>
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
        <Text style={styles.monoEyebrow}>TARIFARIO · RATE CARD</Text>
        <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
          Planes claros, sin cargos ocultos.
        </Text>
        <Text style={styles.subtitle}>
          Tarifas expresadas en pesos dominicanos (RD$). Todos los planes de
          renta incluyen grip básico y asistente operativo de montaje.
        </Text>

        {/* Minimal Underlined Tab Bar */}
        <View style={styles.tabBar}>
          <Pressable
            onPress={() => setActiveTab('rental')}
            style={[styles.tabItem, activeTab === 'rental' && styles.tabItemActive]}
          >
            <View
              style={[styles.tabSwatch, { backgroundColor: Theme.colors.teal }]}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'rental' && styles.tabLabelActive,
              ]}
            >
              Renta de Estudio ({rentalPlans.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('podcast')}
            style={[styles.tabItem, activeTab === 'podcast' && styles.tabItemActive]}
          >
            <View
              style={[styles.tabSwatch, { backgroundColor: Theme.colors.pink }]}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'podcast' && styles.tabLabelActive,
              ]}
            >
              Podcast ({podcastPlans.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('addons')}
            style={[styles.tabItem, activeTab === 'addons' && styles.tabItemActive]}
          >
            <View
              style={[styles.tabSwatch, { backgroundColor: Theme.colors.yellow }]}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'addons' && styles.tabLabelActive,
              ]}
            >
              Adicionales ({addons.length})
            </Text>
          </Pressable>
        </View>

        {/* RENTAL RATE CARD */}
        {activeTab === 'rental' && (
          <View style={styles.sectionBody}>
            <View style={styles.rateTable}>
              {rentalPlans.map(renderRateRow)}
            </View>

            <View style={styles.includedFooter}>
              <Text style={styles.monoEyebrow}>
                INCLUIDO EN TODOS LOS PLANES DE RENTA
              </Text>
              <Text style={styles.includedFooterText}>
                {INCLUDED_IN_ALL_RENTALS.join(' · ')}
              </Text>
            </View>
          </View>
        )}

        {/* PODCAST RATE CARD */}
        {activeTab === 'podcast' && (
          <View style={styles.sectionBody}>
            <View style={{ marginBottom: 64 }}>
              <Text style={styles.monoEyebrow}>SESIONES INDIVIDUALES</Text>
              <Text style={styles.groupHeading}>Podcast por hora</Text>
              <View style={styles.rateTable}>
                {hourlyPodcasts.map(renderRateRow)}
              </View>
            </View>

            <View>
              <Text style={styles.monoEyebrow}>4 SESIONES AL MES · 1 HORA SEMANAL</Text>
              <Text style={styles.groupHeading}>Membresías mensuales</Text>
              <View style={styles.rateTable}>
                {monthlyPodcasts.map(renderRateRow)}
              </View>
            </View>
          </View>
        )}

        {/* ADDONS RATE CARD */}
        {activeTab === 'addons' && (
          <View style={styles.sectionBody}>
            <Text style={styles.monoEyebrow}>ILUMINACIÓN EXTRA Y PINTURA CYC</Text>
            <Text style={styles.groupHeading}>Adicionales disponibles</Text>

            <View style={styles.rateTable}>
              {addons.map((addon) => (
                <View key={addon.id} style={styles.addonRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.addonName}>{addon.name}</Text>
                    <Text style={styles.addonNote}>
                      {addon.note ||
                        (addon.chargeType === 'hourly'
                          ? 'Tarifa por hora de sesión'
                          : 'Cargo único en pre-reserva')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    {addon.originalPriceRD && (
                      <Text style={styles.priceStrike}>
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

            <Pressable
              onPress={() => router.push('/reservar')}
              style={styles.goReserveBtn}
            >
              <Text style={styles.goReserveText}>
                Armar cotización en el calendario →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Editorial Footnote */}
        <View style={styles.footnote}>
          <Text style={styles.footnoteMono}>
            *IMPUESTOS NO INCLUIDOS · LA RESERVA SE CONFIRMA ÚNICAMENTE CON UN
            DEPÓSITO NO REEMBOLSABLE APLICADO AL TOTAL DEL SERVICIO. CAMBIOS DE
            FECHA CON MÍNIMO 24 HORAS DE ANTICIPACIÓN.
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
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 32,
    marginTop: 48,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabItemActive: {
    borderBottomColor: Theme.colors.navy,
  },
  tabSwatch: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  tabLabel: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 15,
    color: Theme.colors.textMuted,
  },
  tabLabelActive: {
    fontFamily: Theme.fonts.bodySemi,
    color: Theme.colors.navy,
  },
  sectionBody: {
    marginTop: 44,
  },
  groupHeading: {
    fontFamily: Theme.fonts.display,
    fontSize: 28,
    letterSpacing: -0.7,
    color: Theme.colors.navy,
    marginTop: 8,
    marginBottom: 24,
  },
  rateTable: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
  },
  rateRow: {
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
    paddingVertical: 32,
    gap: 20,
  },
  rateRowDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 44,
    paddingVertical: 36,
  },
  colName: {
    width: '100%',
  },
  colNameDesktop: {
    flex: 1.05,
  },
  nameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  planName: {
    flexShrink: 1,
    fontFamily: Theme.fonts.display,
    fontSize: 24,
    color: Theme.colors.navy,
    letterSpacing: -0.5,
  },
  planTagline: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textMuted,
    marginTop: 8,
  },
  planBadgeMono: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Theme.colors.tealDark,
    marginTop: 12,
  },
  colIncludes: {
    width: '100%',
    gap: 8,
  },
  colIncludesDesktop: {
    flex: 1.25,
  },
  includeLine: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textBody,
  },
  colPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
  },
  colPriceDesktop: {
    flex: 0.8,
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 18,
  },
  priceStrike: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.textMuted,
    textDecorationLine: 'line-through',
    marginBottom: 2,
  },
  priceValue: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 22,
    color: Theme.colors.navy,
  },
  priceUnit: {
    fontFamily: Theme.fonts.mono,
    fontSize: 12,
    color: Theme.colors.textMuted,
    marginTop: 2,
  },
  rowBtn: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: Theme.radius.xs,
  },
  rowBtnWhatsapp: {
    backgroundColor: Theme.colors.tealDark,
  },
  rowBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Theme.colors.white,
  },
  includedFooter: {
    marginTop: 40,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
    gap: 10,
  },
  includedFooterText: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 25,
    color: Theme.colors.textBody,
  },
  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    paddingVertical: 22,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  addonName: {
    fontFamily: Theme.fonts.displayMedium,
    fontSize: 18,
    color: Theme.colors.navy,
  },
  addonNote: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    color: Theme.colors.textMuted,
    marginTop: 4,
  },
  addonPrice: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 16,
    color: Theme.colors.navy,
  },
  goReserveBtn: {
    marginTop: 36,
    alignSelf: 'flex-start',
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 26,
    paddingVertical: 15,
    borderRadius: Theme.radius.xs,
  },
  goReserveText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  footnote: {
    marginTop: 64,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
  },
  footnoteMono: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: Theme.colors.textMuted,
  },
});
