import { BookingCalendar } from '@/src/components/BookingCalendar';
import { ScreenShell } from '@/src/components/ScreenShell';
import { useStudioContent } from '@/src/context/StudioContentContext';
import {
  PODCAST_PLANS,
  RENTAL_PLANS,
  STUDIO_INFO,
  type ServiceCategory,
  type StudioPlan,
} from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import {
  createBooking,
  fetchBookedSlots,
  generateCandidateStartMinutes,
  isSlotAvailableForDate,
  type BookedSlot,
  type BookingSession,
  type SavedBooking,
  type SelectedAddonItem,
} from '@/src/services/bookingService';
import { Theme } from '@/src/theme/theme';
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  formatDateHumanES,
  formatDateISO,
  formatDateShortES,
  formatMinuteTo12h,
  formatRD,
  getCalendarWeekKey,
  getFirstOpenDateISO,
  getStudioHoursForDate,
  parseDateISO
} from '@/src/utils/formatting';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

interface MonthlyDraftSession {
  dateISO: string | null;
  startMinute: number | null;
}

function createInitialMonthlyDrafts(firstDateISO: string): MonthlyDraftSession[] {
  return [
    { dateISO: firstDateISO, startMinute: null },
    { dateISO: null, startMinute: null },
    { dateISO: null, startMinute: null },
    { dateISO: null, startMinute: null },
  ];
}

export default function BookingScreen() {
  const params = useLocalSearchParams<{ category?: string; planId?: string }>();
  const { width, isDesktop, horizontalPadding } = useResponsive();
  const { rentalPlans, podcastPlans, addons } = useStudioContent();
  const allPlans = useMemo(
    () => [...rentalPlans, ...podcastPlans],
    [rentalPlans, podcastPlans]
  );
  const isNarrowMobile = width < 520;

  const initialDateISO = useMemo(() => getFirstOpenDateISO(), []);
  const initialDateObj = useMemo(
    () => parseDateISO(initialDateISO),
    [initialDateISO]
  );

  const [category, setCategory] = useState<ServiceCategory>('rental');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    rentalPlans[0]?.id || RENTAL_PLANS[0].id
  );
  const [durationHours, setDurationHours] = useState<number>(1);

  // Calendar view state
  const [viewYear, setViewYear] = useState<number>(initialDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDateObj.getMonth());

  // Hourly booking selection
  const [selectedDateISO, setSelectedDateISO] = useState<string>(initialDateISO);
  const [selectedStartMinute, setSelectedStartMinute] = useState<number | null>(
    null
  );

  // Monthly membership (4 flexible sessions, 1 per calendar week)
  const [monthlyDrafts, setMonthlyDrafts] = useState<MonthlyDraftSession[]>(
    () => createInitialMonthlyDrafts(initialDateISO)
  );
  const [activeSessionIdx, setActiveSessionIdx] = useState<number>(0);

  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [flatAddonSelected, setFlatAddonSelected] = useState<
    Record<string, boolean>
  >({});

  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerEmail, setCustomerEmail] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [acceptedPolicies, setAcceptedPolicies] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<SavedBooking | null>(
    null
  );

  useEffect(() => {
    if (params.planId) {
      const found = allPlans.find((p) => p.id === params.planId);
      if (found) {
        setCategory(found.category);
        setSelectedPlanId(found.id);
        setDurationHours(found.minHours);
        setConfirmedBooking(null);
        return;
      }
    }
    if (params.category === 'rental' || params.category === 'podcast') {
      setCategory(params.category);
      const list = params.category === 'rental' ? rentalPlans : podcastPlans;
      if (list[0]) {
        setSelectedPlanId(list[0].id);
        setDurationHours(list[0].minHours);
      }
    }
  }, [params.category, params.planId, allPlans, rentalPlans, podcastPlans]);

  const plansForCategory =
    category === 'rental' ? rentalPlans : podcastPlans;

  const selectedPlan: StudioPlan = useMemo(() => {
    return (
      plansForCategory.find((p) => p.id === selectedPlanId) ||
      plansForCategory[0] ||
      allPlans[0] ||
      (category === 'rental' ? RENTAL_PLANS[0] : PODCAST_PLANS[0])
    );
  }, [plansForCategory, selectedPlanId, allPlans, category]);

  const isMonthlyPlan = selectedPlan.billingUnit === 'month';

  useEffect(() => {
    if (isMonthlyPlan) {
      setDurationHours(1);
    } else if (durationHours < selectedPlan.minHours) {
      setDurationHours(selectedPlan.minHours);
    } else if (durationHours > selectedPlan.maxHours) {
      setDurationHours(selectedPlan.maxHours);
    }
  }, [selectedPlan, isMonthlyPlan, durationHours]);

  // Load booked slots for current visible month + next 2 months
  const loadCalendarSlots = useCallback(async () => {
    setSlotsLoading(true);
    setSlotsError(null);
    const startOfMonth = formatDateISO(new Date(viewYear, viewMonth, 1));
    const endRange = formatDateISO(new Date(viewYear, viewMonth + 2, 28));
    const res = await fetchBookedSlots(startOfMonth, endRange);
    setBookedSlots(res.slots);
    if (res.error) {
      setSlotsError(res.error);
    }
    setSlotsLoading(false);
  }, [viewYear, viewMonth]);

  useEffect(() => {
    loadCalendarSlots();
  }, [loadCalendarSlots]);

  const busyDatesSet = useMemo(() => {
    const set = new Set<string>();
    bookedSlots.forEach((s) => set.add(s.booking_date));
    return set;
  }, [bookedSlots]);

  // Fechas bloqueadas por dia completo (por el administrador o totalmente cubiertas)
  const fullDayBlockedSet = useMemo(() => {
    const set = new Set<string>();
    bookedSlots.forEach((s) => {
      const hrs = getStudioHoursForDate(s.booking_date);
      if (hrs && s.start_minute <= hrs.openMinute && s.end_minute >= hrs.closeMinute) {
        set.add(s.booking_date);
      }
    });
    return set;
  }, [bookedSlots]);

  // Calendar values depending on hourly vs monthly mode
  const activeCalendarDateISO = isMonthlyPlan
    ? monthlyDrafts[activeSessionIdx]?.dateISO ?? ''
    : selectedDateISO;

  const activeSelectedMinute = isMonthlyPlan
    ? monthlyDrafts[activeSessionIdx]?.startMinute ?? null
    : selectedStartMinute;

  // For monthly plans: block calendar weeks already used by OTHER sessions (enforces 1 session / calendar week)
  const blockedWeekKeys = useMemo(() => {
    if (!isMonthlyPlan) return undefined;
    const set = new Set<string>();
    monthlyDrafts.forEach((s, idx) => {
      if (idx !== activeSessionIdx && s.dateISO) {
        set.add(getCalendarWeekKey(s.dateISO));
      }
    });
    return set;
  }, [isMonthlyPlan, monthlyDrafts, activeSessionIdx]);

  const highlightedDatesISO = useMemo(() => {
    if (!isMonthlyPlan) return [];
    return monthlyDrafts
      .filter((s, idx) => idx !== activeSessionIdx && Boolean(s.dateISO))
      .map((s) => s.dateISO as string);
  }, [isMonthlyPlan, monthlyDrafts, activeSessionIdx]);

  const completedMonthlyCount = useMemo(
    () =>
      monthlyDrafts.filter((s) => s.dateISO !== null && s.startMinute !== null)
        .length,
    [monthlyDrafts]
  );

  // Time slots for the active date
  const timeSlots = useMemo(() => {
    if (!activeCalendarDateISO) return [];
    const candidates = generateCandidateStartMinutes(
      activeCalendarDateISO,
      durationHours
    );
    return candidates.map((startMinute) => {
      const check = isSlotAvailableForDate(
        activeCalendarDateISO,
        startMinute,
        durationHours,
        bookedSlots
      );
      return {
        startMinute,
        endMinute: startMinute + durationHours * 60,
        available: check.available,
        status: check.status,
        reason: check.reason,
      };
    });
  }, [activeCalendarDateISO, durationHours, bookedSlots]);

  // Reset hourly start minute if it becomes unavailable
  useEffect(() => {
    if (isMonthlyPlan || selectedStartMinute === null) return;
    const match = timeSlots.find((s) => s.startMinute === selectedStartMinute);
    if (!match || !match.available) {
      setSelectedStartMinute(null);
    }
  }, [isMonthlyPlan, timeSlots, selectedStartMinute]);

  const handleSelectCalendarDate = (iso: string) => {
    setFormError(null);
    if (isMonthlyPlan) {
      const weekKey = getCalendarWeekKey(iso);
      if (blockedWeekKeys?.has(weekKey)) {
        setFormError(
          'Ya tienes una sesión en esa semana calendario. Elige un día de otra semana.'
        );
        return;
      }
      setMonthlyDrafts((prev) =>
        prev.map((item, idx) =>
          idx === activeSessionIdx
            ? { dateISO: iso, startMinute: null }
            : item
        )
      );
    } else {
      setSelectedDateISO(iso);
      setSelectedStartMinute(null);
    }
  };

  const handleSelectTimeSlot = (startMinute: number) => {
    setFormError(null);
    if (isMonthlyPlan) {
      if (!activeCalendarDateISO) return;
      const nextDrafts = monthlyDrafts.map((item, idx) =>
        idx === activeSessionIdx
          ? { dateISO: activeCalendarDateISO, startMinute }
          : item
      );
      setMonthlyDrafts(nextDrafts);

      // Automatically move focus to the next incomplete session for smoother flow
      const nextIncomplete = nextDrafts.findIndex(
        (s) => !s.dateISO || s.startMinute === null
      );
      if (nextIncomplete !== -1 && nextIncomplete !== activeSessionIdx) {
        setActiveSessionIdx(nextIncomplete);
      }
    } else {
      setSelectedStartMinute(startMinute);
    }
  };

  const handleSelectMonthlySessionTab = (idx: number) => {
    setActiveSessionIdx(idx);
    setFormError(null);
    const targetDate = monthlyDrafts[idx]?.dateISO;
    if (targetDate) {
      const parsed = parseDateISO(targetDate);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  };

  const handleClearMonthlySession = (idx: number) => {
    setMonthlyDrafts((prev) =>
      prev.map((item, i) =>
        i === idx ? { dateISO: null, startMinute: null } : item
      )
    );
    setActiveSessionIdx(idx);
  };

  // Selected add-ons (only for rental plans)
  const selectedAddons: SelectedAddonItem[] = useMemo(() => {
    if (category !== 'rental') return [];
    const items: SelectedAddonItem[] = [];
    addons.forEach((addon) => {
      if (addon.chargeType === 'flat') {
        if (flatAddonSelected[addon.id]) {
          items.push({
            id: addon.id,
            name: addon.name,
            quantity: 1,
            unitPriceRD: addon.priceRD,
            chargeType: 'flat',
            lineTotalRD: addon.priceRD,
          });
        }
      } else {
        const qty = addonQty[addon.id] || 0;
        if (qty > 0) {
          items.push({
            id: addon.id,
            name: addon.name,
            quantity: qty,
            unitPriceRD: addon.priceRD,
            chargeType: 'hourly',
            lineTotalRD: addon.priceRD * qty * durationHours,
          });
        }
      }
    });
    return items;
  }, [category, addons, addonQty, flatAddonSelected, durationHours]);

  const basePlanSubtotal = useMemo(() => {
    if (isMonthlyPlan) return selectedPlan.priceRD;
    return selectedPlan.priceRD * durationHours;
  }, [selectedPlan, isMonthlyPlan, durationHours]);

  const addonsSubtotal = useMemo(
    () => selectedAddons.reduce((sum, a) => sum + a.lineTotalRD, 0),
    [selectedAddons]
  );

  const totalSubtotalRD = basePlanSubtotal + addonsSubtotal;

  const updateAddonQty = (id: string, delta: number) => {
    setAddonQty((prev) => {
      const next = Math.max(0, Math.min(6, (prev[id] || 0) + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleCategoryChange = (nextCategory: ServiceCategory) => {
    setCategory(nextCategory);
    const list = nextCategory === 'rental' ? rentalPlans : podcastPlans;
    if (list[0]) {
      setSelectedPlanId(list[0].id);
      setDurationHours(list[0].minHours);
    }
    setSelectedStartMinute(null);
    setFormError(null);
  };

  const handleMonthlyWhatsApp = () => {
    const isPodcastMonthly = selectedPlan.category === 'podcast';
    const lines = [
      isPodcastMonthly
        ? 'Hola Quarto Studio, me interesa reservar una membresía mensual de podcast:'
        : 'Hola Quarto Studio, me interesa reservar un plan mensual de estudio:',
      `• Plan: ${selectedPlan.name}`,
      `• Tarifa mensual: ${formatRD(selectedPlan.priceRD)} (*impuestos no incluidos)`,
      selectedPlan.badge ? `• Promoción / Nota: ${selectedPlan.badge}` : null,
      customerName.trim() ? `• Mi nombre: ${customerName.trim()}` : null,
      notes.trim()
        ? `• Horarios preferidos / comentarios: ${notes.trim()}`
        : null,
      isPodcastMonthly
        ? '\n¿Me ayudan a coordinar mis 4 sesiones semanales y los datos para confirmar?'
        : '\n¿Me ayudan a coordinar las fechas de mi plan mensual y los datos para confirmar?',
    ]
      .filter(Boolean)
      .join('\n');

    Linking.openURL(buildWhatsAppUrl(lines));
  };

  const buildBookingWhatsAppMessage = (booking: SavedBooking) => {
    const sessionsLines = booking.sessions
      .map((s, idx) => {
        const range = `${formatMinuteTo12h(s.start_minute)} - ${formatMinuteTo12h(
          s.end_minute
        )}`;
        const prefix =
          booking.sessions.length > 1 ? `Sesión ${idx + 1}: ` : '';
        return `  • ${prefix}${formatDateHumanES(s.booking_date)} · ${range}`;
      })
      .join('\n');

    const addonsText =
      booking.addons.length > 0
        ? booking.addons
            .map((a) => `${a.name} x${a.quantity} (${formatRD(a.lineTotalRD)})`)
            .join(', ')
        : 'Ninguno';

    return [
      `Hola Quarto Studio, acabo de apartar mi horario desde la app:`,
      `• Código: ${booking.bookingCode}`,
      `• Plan: ${booking.planName}`,
      `• Fecha(s) y horario:`,
      sessionsLines,
      `• Adicionales: ${addonsText}`,
      `• Subtotal estimado: ${formatRD(booking.subtotalRD)} (*impuestos no incluidos)`,
      `• Cliente: ${booking.customerName} (${booking.customerPhone})`,
      booking.notes ? `• Notas: ${booking.notes}` : null,
      `\nQuedo atento(a) para enviar el depósito de confirmación.`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleSubmit = async () => {
    setFormError(null);

    let sessionsToBook: BookingSession[] = [];
    if (isMonthlyPlan) {
      const incompleteIdx = monthlyDrafts.findIndex(
        (s) => !s.dateISO || s.startMinute === null
      );
      if (incompleteIdx !== -1) {
        setActiveSessionIdx(incompleteIdx);
        setFormError(
          `Completa el día y horario de la Sesión ${
            incompleteIdx + 1
          } (1 sesión por semana calendario).`
        );
        return;
      }
      sessionsToBook = monthlyDrafts.map((s) => ({
        booking_date: s.dateISO as string,
        start_minute: s.startMinute as number,
        end_minute: (s.startMinute as number) + 60,
      }));
    } else {
      if (selectedStartMinute === null) {
        setFormError('Selecciona una hora disponible en el calendario.');
        return;
      }
      sessionsToBook = [
        {
          booking_date: selectedDateISO,
          start_minute: selectedStartMinute,
          end_minute: selectedStartMinute + durationHours * 60,
        },
      ];
    }

    if (customerName.trim().length < 2) {
      setFormError('Ingresa tu nombre completo.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 7) {
      setFormError('Ingresa un número de teléfono / WhatsApp válido.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(customerEmail.trim())) {
      setFormError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!acceptedPolicies) {
      setFormError(
        'Debes aceptar las políticas de depósito, cambios y cuidado del estudio.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createBooking({
        serviceCategory: category,
        plan: selectedPlan,
        sessions: sessionsToBook,
        durationHours: isMonthlyPlan ? 1 : durationHours,
        addons: selectedAddons,
        subtotalRD: totalSubtotalRD,
        customerName,
        customerPhone,
        customerEmail,
        notes,
      });

      setConfirmedBooking(saved);
      setSelectedStartMinute(null);
      setMonthlyDrafts(createInitialMonthlyDrafts(initialDateISO));
      setActiveSessionIdx(0);
      await loadCalendarSlots();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo completar la reserva. Intenta nuevamente.'
      );
      await loadCalendarSlots();
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNewBooking = () => {
    setConfirmedBooking(null);
    setFormError(null);
    setSelectedStartMinute(null);
    setMonthlyDrafts(createInitialMonthlyDrafts(initialDateISO));
    setActiveSessionIdx(0);
    setAddonQty({});
    setFlatAddonSelected({});
    setNotes('');
  };

  const renderSummarySheet = () => (
    <View style={styles.summarySheet}>
      <Text style={styles.monoEyebrow}>
        {isMonthlyPlan ? 'PLAN MENSUAL' : 'RESUMEN DE RESERVA'}
      </Text>
      <Text style={styles.summaryPlan}>{selectedPlan.name}</Text>
      <Text style={styles.summaryMeta}>
        {isMonthlyPlan
          ? selectedPlan.category === 'podcast'
            ? '4 sesiones al mes (1 por semana) · Coordinación por WhatsApp'
            : 'Plan mensual · Coordinación directa por WhatsApp'
          : `${formatRD(selectedPlan.priceRD)}/h × ${durationHours} ${
              durationHours === 1 ? 'hora' : 'horas'
            }`}
      </Text>

      <View style={styles.summaryLines}>
        {isMonthlyPlan ? (
          <>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Modalidad</Text>
              <Text style={styles.summaryMono}>Directo por WhatsApp</Text>
            </View>
            {selectedPlan.category === 'podcast' && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sesiones incluidas</Text>
                <Text style={styles.summaryMono}>4 sesiones / mes</Text>
              </View>
            )}
          </>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Fecha</Text>
              <Text style={styles.summaryMono}>
                {formatDateShortES(selectedDateISO)}
              </Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Horario</Text>
              <Text style={styles.summaryMono}>
                {selectedStartMinute !== null
                  ? `${formatMinuteTo12h(
                      selectedStartMinute
                    )} – ${formatMinuteTo12h(
                      selectedStartMinute + durationHours * 60
                    )}`
                  : 'Por elegir'}
              </Text>
            </View>
          </>
        )}

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Tarifa base</Text>
          <Text style={styles.summaryMono}>{formatRD(basePlanSubtotal)}</Text>
        </View>

        {!isMonthlyPlan &&
          selectedAddons.map((addon) => (
            <View key={addon.id} style={styles.summaryRow}>
              <Text style={styles.summaryLabel} numberOfLines={1}>
                {addon.name}
                {addon.chargeType === 'hourly' ? ` ×${addon.quantity}` : ''}
              </Text>
              <Text style={styles.summaryMono}>
                {formatRD(addon.lineTotalRD)}
              </Text>
            </View>
          ))}
      </View>

      <View style={styles.summaryTotalBlock}>
        <View>
          <Text style={styles.totalLabel}>
            {isMonthlyPlan ? 'Tarifa mensual' : 'Subtotal'}
          </Text>
          <Text style={styles.totalTax}>*Impuestos no incluidos</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {selectedPlan.originalPriceRD && (
            <Text style={styles.planOptionStrike}>
              {formatRD(selectedPlan.originalPriceRD)}
            </Text>
          )}
          <Text style={styles.totalAmount}>{formatRD(totalSubtotalRD)}</Text>
        </View>
      </View>

      {!isMonthlyPlan && formError && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{formError}</Text>
        </View>
      )}

      {isMonthlyPlan ? (
        <>
          <Pressable
            onPress={handleMonthlyWhatsApp}
            style={({ pressed }) => [
              styles.confirmBtn,
              styles.whatsappBtn,
              pressed && { opacity: 0.86 },
            ]}
          >
            <Text style={styles.confirmBtnText}>
              Solicitar por WhatsApp ↗
            </Text>
          </Pressable>
          <Text style={styles.summaryNote}>
            Los planes mensuales no requieren elegir fechas aquí. Te atendemos
            directo en WhatsApp ({STUDIO_INFO.whatsappDisplay}).
          </Text>
        </>
      ) : (
        <>
          <Pressable
            disabled={submitting}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.confirmBtn,
              submitting && { opacity: 0.6 },
              pressed && { opacity: 0.86 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={Theme.colors.white} />
            ) : (
              <Text style={styles.confirmBtnText}>
                Confirmar y bloquear horario
              </Text>
            )}
          </Pressable>

          <Text style={styles.summaryNote}>
            Se bloquea inmediatamente en calendario y se notifica por correo a{' '}
            {STUDIO_INFO.email}.
          </Text>
        </>
      )}
    </View>
  );

  return (
    <ScreenShell>
      <View
        style={[
          styles.container,
          {
            paddingHorizontal: horizontalPadding,
            paddingTop: isDesktop ? 76 : 32,
          },
        ]}
      >
        {/* Header */}
        <View
          style={[
            styles.headerTop,
            isDesktop && styles.headerTopDesktop,
          ]}
        >
          <View style={isDesktop ? { flex: 1 } : { width: '100%' }}>
            <Text style={styles.monoEyebrow}>RESERVA DEL ESTUDIO</Text>
            <Text style={[styles.title, isDesktop && styles.titleDesktop]}>
              Calendario y disponibilidad
            </Text>
          </View>
        </View>

        {/* Quiet Sync Indicator */}
        <View style={styles.syncLine}>
          <View
            style={[
              styles.syncDot,
              {
                backgroundColor: slotsError
                  ? Theme.colors.danger
                  : Theme.colors.teal,
              },
            ]}
          />
          <Text style={styles.syncText}>
            {slotsError
              ? 'ERROR DE CONEXIÓN AL CALENDARIO · REINTENTA O ESCRÍBENOS POR WHATSAPP'
              : `CALENDARIO EN VIVO · DISPONIBILIDAD EN TIEMPO REAL`}
          </Text>
          {slotsError && (
            <Pressable onPress={loadCalendarSlots}>
              <Text style={[styles.syncText, { textDecorationLine: 'underline', color: Theme.colors.navy }]}>
                REINTENTAR
              </Text>
            </Pressable>
          )}
        </View>

        {confirmedBooking ? (
          /* CONFIRMATION VIEW */
          <View style={styles.confirmView}>
            <Text style={[styles.monoEyebrow, { color: Theme.colors.tealDark }]}>
              BLOQUE APARTADO EN CALENDARIO
            </Text>
            <Text style={styles.confirmHeading}>
              Reserva registrada · {confirmedBooking.bookingCode}
            </Text>
            <Text style={styles.confirmSub}>
              Tu horario ya quedó bloqueado. Para confirmarlo definitivamente,
              coordina el depósito no reembolsable por WhatsApp.
            </Text>

            <View style={styles.confirmTable}>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>PLAN</Text>
                <Text style={styles.confirmVal}>
                  {confirmedBooking.planName}
                </Text>
              </View>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>
                  {confirmedBooking.sessions.length > 1 ? 'SESIONES' : 'HORARIO'}
                </Text>
                <View style={{ flex: 1, gap: 6 }}>
                  {confirmedBooking.sessions.map((s, idx) => (
                    <Text key={`cf-${idx}`} style={styles.confirmVal}>
                      {confirmedBooking.sessions.length > 1
                        ? `Sesión ${idx + 1}: `
                        : ''}
                      {formatDateHumanES(s.booking_date)} ·{' '}
                      {formatMinuteTo12h(s.start_minute)} –{' '}
                      {formatMinuteTo12h(s.end_minute)}
                    </Text>
                  ))}
                </View>
              </View>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>SUBTOTAL</Text>
                <Text style={styles.confirmVal}>
                  {formatRD(confirmedBooking.subtotalRD)} (*impuestos no
                  incluidos)
                </Text>
              </View>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>CONTACTO</Text>
                <Text style={styles.confirmVal}>
                  {confirmedBooking.customerName} ·{' '}
                  {confirmedBooking.customerPhone} ·{' '}
                  {confirmedBooking.customerEmail}
                </Text>
              </View>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>CORREO</Text>
                <Text style={styles.confirmVal}>
                  {confirmedBooking.emailSent
                    ? `Enviado automáticamente a ${STUDIO_INFO.email}`
                    : confirmedBooking.emailNote}
                </Text>
              </View>
            </View>

            <View style={styles.confirmActions}>
              <Pressable
                onPress={() =>
                  Linking.openURL(
                    buildWhatsAppUrl(
                      buildBookingWhatsAppMessage(confirmedBooking)
                    )
                  )
                }
                style={styles.waBtn}
              >
                <Text style={styles.waBtnText}>
                  Coordinar depósito por WhatsApp ↗
                </Text>
              </Pressable>

              {!confirmedBooking.emailSent && (
                <Pressable
                  onPress={() =>
                    Linking.openURL(
                      buildMailtoUrl(
                        `Nueva reserva ${confirmedBooking.bookingCode} · ${confirmedBooking.planName}`,
                        buildBookingWhatsAppMessage(confirmedBooking)
                      )
                    )
                  }
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryBtnText}>Enviar por correo</Text>
                </Pressable>
              )}

              <Pressable
                onPress={resetForNewBooking}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Hacer otra reserva</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          /* SPACIOUS 2-COLUMN SCHEDULER */
          <View
            style={[
              styles.schedulerLayout,
              isDesktop && styles.schedulerLayoutDesktop,
            ]}
          >
            {/* LEFT: OPEN EDITORIAL STEPS */}
            <View style={[styles.stepsCol, isDesktop && styles.stepsColDesktop]}>
              {/* 01 / SERVICIO Y PLAN */}
              <View style={styles.stepSection}>
                <Text style={styles.stepEyebrow}>SERVICIO Y PLAN</Text>

                <View
                  style={[
                    styles.categorySwitch,
                    isNarrowMobile && styles.categorySwitchMobile,
                  ]}
                >
                  <Pressable
                    onPress={() => handleCategoryChange('rental')}
                    style={[
                      styles.catOption,
                      !isNarrowMobile && { flex: 1 },
                      category === 'rental' && styles.catOptionActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.catSwatch,
                        { backgroundColor: Theme.colors.teal },
                      ]}
                    />
                    <Text
                      style={[
                        styles.catText,
                        category === 'rental' && styles.catTextActive,
                      ]}
                    >
                      Renta de Estudio
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleCategoryChange('podcast')}
                    style={[
                      styles.catOption,
                      !isNarrowMobile && { flex: 1 },
                      category === 'podcast' && styles.catOptionActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.catSwatch,
                        { backgroundColor: Theme.colors.pink },
                      ]}
                    />
                    <Text
                      style={[
                        styles.catText,
                        category === 'podcast' && styles.catTextActive,
                      ]}
                    >
                      Producción de Podcast
                    </Text>
                  </Pressable>
                </View>

                {/* Selectable plan list */}
                <View style={styles.planList}>
                  {plansForCategory.map((plan) => {
                    const active = plan.id === selectedPlan.id;
                    return (
                      <Pressable
                        key={plan.id}
                        onPress={() => {
                          setSelectedPlanId(plan.id);
                          setSelectedStartMinute(null);
                          setFormError(null);
                        }}
                        style={[
                          styles.planOption,
                          active && styles.planOptionActive,
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <View style={styles.planOptionHeader}>
                            <Text style={styles.planOptionName}>
                              {plan.name}
                            </Text>
                            {plan.minHours > 1 && (
                              <Text style={styles.minTag}>
                                MÍN. {plan.minHours}H
                              </Text>
                            )}
                          </View>
                          <Text style={styles.planOptionDesc}>
                            {plan.tagline}
                          </Text>
                        </View>

                        <View style={styles.planOptionRight}>
                          <View style={{ alignItems: 'flex-end' }}>
                            {plan.originalPriceRD && (
                              <Text style={styles.planOptionStrike}>
                                {formatRD(plan.originalPriceRD)}
                              </Text>
                            )}
                            <Text style={styles.planOptionPrice}>
                              {formatRD(plan.priceRD)}
                              <Text style={styles.planOptionUnit}>
                                /{plan.billingUnit === 'hour' ? 'h' : 'mes'}
                              </Text>
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.radioDot,
                              active && styles.radioDotActive,
                            ]}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Duration or Monthly WhatsApp Note */}
                {!isMonthlyPlan ? (
                  <View style={styles.durationBlock}>
                    <Text style={styles.subLabel}>DURACIÓN</Text>
                    <View style={styles.hoursRow}>
                      {Array.from(
                        {
                          length:
                            selectedPlan.maxHours - selectedPlan.minHours + 1,
                        },
                        (_, i) => selectedPlan.minHours + i
                      ).map((hr) => {
                        const active = durationHours === hr;
                        return (
                          <Pressable
                            key={hr}
                            onPress={() => {
                              setDurationHours(hr);
                              setSelectedStartMinute(null);
                            }}
                            style={[
                              styles.hourBtn,
                              active && styles.hourBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.hourBtnText,
                                active && styles.hourBtnTextActive,
                              ]}
                            >
                              {hr}h
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : (
                  <View style={styles.monthlyNote}>
                    <Text style={styles.monthlyNoteTitle}>
                      PLAN MENSUAL · RESERVA DIRECTA POR WHATSAPP
                    </Text>
                    <Text style={styles.monthlyNoteBody}>
                      {selectedPlan.category === 'podcast'
                        ? 'Envíanos tu solicitud por WhatsApp y coordinamos directamente tus 4 sesiones semanales.'
                        : 'Envíanos tu solicitud por WhatsApp y coordinamos directamente las fechas de tu plan mensual.'}
                    </Text>
                  </View>
                )}
              </View>

              {/* MONTHLY WHATSAPP FLOW (NO CALENDAR) */}
              {isMonthlyPlan ? (
                <View style={styles.stepSection}>
                  <Text style={styles.stepEyebrow}>
                    SOLICITAR MEMBRESÍA POR WHATSAPP
                  </Text>

                  <View style={styles.monthlyIncludesBox}>
                    <Text style={styles.subLabel}>QUÉ INCLUYE ESTE PLAN</Text>
                    {selectedPlan.includes.map((inc) => (
                      <Text key={inc} style={styles.monthlyIncludeItem}>
                        — {inc}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>TU NOMBRE (OPCIONAL)</Text>
                    <TextInput
                      value={customerName}
                      onChangeText={setCustomerName}
                      placeholder="Ej. Laura Martínez"
                      placeholderTextColor={Theme.colors.textMuted}
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      DÍAS / HORARIO PREFERIDO O COMENTARIOS (OPCIONAL)
                    </Text>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Ej. Preferimos martes o jueves en la tarde..."
                      placeholderTextColor={Theme.colors.textMuted}
                      multiline
                      numberOfLines={3}
                      style={[styles.input, styles.textArea]}
                    />
                  </View>

                  <Pressable
                    onPress={handleMonthlyWhatsApp}
                    style={({ pressed }) => [
                      styles.confirmBtn,
                      styles.whatsappBtn,
                      pressed && { opacity: 0.86 },
                    ]}
                  >
                    <Text style={styles.confirmBtnText}>
                      Enviar mensaje de reservación por WhatsApp ↗
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  {/* 02 / FECHA Y HORARIO */}
                  <View style={styles.stepSection}>
                    <Text style={styles.stepEyebrow}>
                      FECHA Y HORARIO
                    </Text>
                    <Text style={styles.emptySlots}>
                      Las sesiones se reservan con al menos 12 horas de
                      anticipación.
                    </Text>

                    <BookingCalendar
                      selectedDateISO={activeCalendarDateISO}
                      highlightedDatesISO={highlightedDatesISO}
                      blockedWeekKeys={blockedWeekKeys}
                      fullDayBlockedSet={fullDayBlockedSet}
                      busyDatesSet={busyDatesSet}
                      minSelectableDateISO={initialDateISO}
                      viewYear={viewYear}
                      viewMonth={viewMonth}
                      onChangeMonth={(y, m) => {
                        setViewYear(y);
                        setViewMonth(m);
                      }}
                      onSelectDate={handleSelectCalendarDate}
                    />

                    <View style={styles.slotsBlock}>
                      <View style={styles.slotsHeader}>
                        <Text style={styles.subLabel}>
                          {activeCalendarDateISO
                            ? `HORARIOS · ${formatDateHumanES(
                                activeCalendarDateISO
                              ).toUpperCase()}`
                            : 'SELECCIONA UN DÍA'}
                        </Text>
                        {slotsLoading && (
                          <ActivityIndicator
                            size="small"
                            color={Theme.colors.navy}
                          />
                        )}
                      </View>

                      {!activeCalendarDateISO ? (
                        <Text style={styles.emptySlots}>
                          Elige primero un día disponible en el calendario para
                          ver sus horarios.
                        </Text>
                      ) : timeSlots.length === 0 ? (
                        <Text style={styles.emptySlots}>
                          No hay bloques disponibles para esta duración en el
                          día seleccionado.
                        </Text>
                      ) : (
                        <View style={styles.slotsGrid}>
                          {timeSlots.map((slot) => {
                            const isSelected =
                              activeSelectedMinute === slot.startMinute;
                            const isPast =
                              !slot.available && slot.status === 'past';
                            const isOccupied = !slot.available && !isPast;
                            return (
                              <Pressable
                                key={slot.startMinute}
                                disabled={!slot.available}
                                onPress={() =>
                                  handleSelectTimeSlot(slot.startMinute)
                                }
                                style={[
                                  styles.slotTile,
                                  isPast && styles.slotTilePast,
                                  isOccupied && styles.slotTileOccupied,
                                  isSelected && styles.slotTileSelected,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.slotTime,
                                    isPast && styles.slotTimePast,
                                    isOccupied && styles.slotTimeOccupied,
                                    isSelected && styles.slotTimeSelected,
                                  ]}
                                >
                                  {formatMinuteTo12h(slot.startMinute)}
                                </Text>
                                <Text
                                  style={[
                                    styles.slotEnd,
                                    isPast && styles.slotEndPast,
                                    isOccupied && styles.slotEndOccupied,
                                    isSelected && styles.slotEndSelected,
                                  ]}
                                >
                                  {slot.available
                                    ? `→ ${formatMinuteTo12h(slot.endMinute)}`
                                    : isPast
                                    ? 'MÍN. 12 H'
                                    : 'OCUPADO'}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  </View>

                  {/* 03 / ADICIONALES (ONLY FOR RENTAL) */}
                  {category === 'rental' && (
                    <View style={styles.stepSection}>
                      <Text style={styles.stepEyebrow}>
                        03 / EQUIPO ADICIONAL (OPCIONAL)
                      </Text>

                      <View style={styles.addonsList}>
                        {addons.map((addon) => {
                          if (addon.chargeType === 'flat') {
                            return (
                              <View key={addon.id} style={styles.addonRow}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.addonName}>
                                    {addon.name}
                                  </Text>
                                  <Text style={styles.addonMeta}>
                                    +{formatRD(addon.priceRD)} · cargo único en
                                    pre-reserva
                                  </Text>
                                </View>
                                <Switch
                                  value={Boolean(flatAddonSelected[addon.id])}
                                  onValueChange={(val) =>
                                    setFlatAddonSelected((prev) => ({
                                      ...prev,
                                      [addon.id]: val,
                                    }))
                                  }
                                  trackColor={{
                                    false: Theme.colors.hairlineStrong,
                                    true: Theme.colors.navy,
                                  }}
                                  thumbColor={Theme.colors.white}
                                />
                              </View>
                            );
                          }

                          const qty = addonQty[addon.id] || 0;
                          return (
                            <View key={addon.id} style={styles.addonRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.addonName}>
                                  {addon.name}
                                </Text>
                                <Text style={styles.addonMeta}>
                                  +{formatRD(addon.priceRD)}/h
                                  {qty > 0
                                    ? ` · ${formatRD(
                                        addon.priceRD * qty * durationHours
                                      )}`
                                    : ''}
                                </Text>
                              </View>

                              <View style={styles.stepper}>
                                <Pressable
                                  onPress={() => updateAddonQty(addon.id, -1)}
                                  style={styles.stepBtn}
                                >
                                  <Ionicons
                                    name="remove"
                                    size={15}
                                    color={Theme.colors.navy}
                                  />
                                </Pressable>
                                <Text style={styles.stepQty}>{qty}</Text>
                                <Pressable
                                  onPress={() => updateAddonQty(addon.id, 1)}
                                  style={[
                                    styles.stepBtn,
                                    { backgroundColor: Theme.colors.navy },
                                  ]}
                                >
                                  <Ionicons
                                    name="add"
                                    size={15}
                                    color={Theme.colors.white}
                                  />
                                </Pressable>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* 04 / DATOS DE CONTACTO */}
                  <View style={styles.stepSection}>
                    <Text style={styles.stepEyebrow}>
                      {category === 'rental' ? '04' : '03'} / DATOS DE CONTACTO
                    </Text>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>NOMBRE COMPLETO *</Text>
                      <TextInput
                        value={customerName}
                        onChangeText={setCustomerName}
                        placeholder="Ej. Laura Martínez"
                        placeholderTextColor={Theme.colors.textMuted}
                        style={styles.input}
                      />
                    </View>

                    <View
                      style={[
                        styles.fieldRow,
                        isDesktop && styles.fieldRowDesktop,
                      ]}
                    >
                      <View
                        style={[styles.fieldGroup, isDesktop && { flex: 1 }]}
                      >
                        <Text style={styles.fieldLabel}>
                          TELÉFONO / WHATSAPP *
                        </Text>
                        <TextInput
                          value={customerPhone}
                          onChangeText={setCustomerPhone}
                          placeholder="Ej. 809-555-1234"
                          placeholderTextColor={Theme.colors.textMuted}
                          keyboardType="phone-pad"
                          style={styles.input}
                        />
                      </View>

                      <View
                        style={[styles.fieldGroup, isDesktop && { flex: 1 }]}
                      >
                        <Text style={styles.fieldLabel}>
                          CORREO ELECTRÓNICO *
                        </Text>
                        <TextInput
                          value={customerEmail}
                          onChangeText={setCustomerEmail}
                          placeholder="tu@correo.com"
                          placeholderTextColor={Theme.colors.textMuted}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          style={styles.input}
                        />
                      </View>
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        NOTAS DE PRODUCCIÓN (OPCIONAL)
                      </Text>
                      <TextInput
                        value={notes}
                        onChangeText={setNotes}
                        placeholder="Tipo de sesión, props pesados, color de fondo..."
                        placeholderTextColor={Theme.colors.textMuted}
                        multiline
                        numberOfLines={3}
                        style={[styles.input, styles.textArea]}
                      />
                    </View>

                    <Pressable
                      onPress={() => setAcceptedPolicies((v) => !v)}
                      style={styles.policyRow}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          acceptedPolicies && styles.checkboxChecked,
                        ]}
                      >
                        {acceptedPolicies && (
                          <Ionicons
                            name="checkmark"
                            size={14}
                            color={Theme.colors.white}
                          />
                        )}
                      </View>
                      <Text style={styles.policyText}>
                        Acepto las políticas de Quarto Studio: precios sin
                        impuestos, confirmación mediante depósito no
                        reembolsable, reservas con 12 h de anticipación,
                        cambios con 24 h de anticipación y cuidado del
                        ciclorama.
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>

            {/* RIGHT: SUMMARY SHEET */}
            <View
              style={[
                styles.summaryCol,
                isDesktop && styles.summaryColDesktop,
              ]}
            >
              {renderSummarySheet()}
            </View>
          </View>
        )}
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
  headerTop: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 24,
  },
  headerTopDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 24,
  },
  title: {
    fontFamily: Theme.fonts.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1,
    color: Theme.colors.navy,
    marginTop: 10,
  },
  titleDesktop: {
    fontSize: 48,
    lineHeight: 54,
    letterSpacing: -1.6,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: 28,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
  },
  modeTabsMobile: {
    width: '100%',
  },
  modeTab: {
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  modeTabActive: {
    borderBottomColor: Theme.colors.navy,
  },
  modeTabText: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 14,
    color: Theme.colors.textMuted,
  },
  modeTabTextActive: {
    fontFamily: Theme.fonts.bodySemi,
    color: Theme.colors.navy,
  },
  syncLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 24,
    paddingBottom: 22,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  syncText: {
    flex: 1,
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    lineHeight: 18,
    letterSpacing: 0.5,
    color: Theme.colors.textMuted,
  },
  schedulerLayout: {
    marginTop: 40,
    gap: 52,
  },
  schedulerLayoutDesktop: {
    marginTop: 48,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 72,
  },
  stepsCol: {
    width: '100%',
    gap: 56,
  },
  stepsColDesktop: {
    flex: 1.45,
  },
  summaryCol: {
    width: '100%',
  },
  summaryColDesktop: {
    flex: 0.85,
  },
  stepSection: {
    gap: 22,
  },
  stepEyebrow: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    letterSpacing: 1.5,
    color: Theme.colors.navy,
  },
  categorySwitch: {
    flexDirection: 'row',
    gap: 12,
  },
  categorySwitchMobile: {
    flexDirection: 'column',
  },
  catOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    borderRadius: Theme.radius.xs,
    backgroundColor: Theme.colors.white,
  },
  catOptionActive: {
    backgroundColor: Theme.colors.navy,
    borderColor: Theme.colors.navy,
  },
  catSwatch: {
    width: 8,
    height: 8,
    borderRadius: 2,
    flexShrink: 0,
  },
  catText: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
    flexShrink: 1,
  },
  catTextActive: {
    color: Theme.colors.white,
  },
  planList: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  planOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  planOptionActive: {
    backgroundColor: Theme.colors.surface,
    borderLeftColor: Theme.colors.navy,
  },
  planOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  planOptionName: {
    fontFamily: Theme.fonts.display,
    fontSize: 17,
    color: Theme.colors.navy,
  },
  minTag: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Theme.colors.yellowDark,
    backgroundColor: Theme.colors.yellowSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  planOptionDesc: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: Theme.colors.textMuted,
    marginTop: 4,
  },
  planOptionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
  },
  planOptionPrice: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  planOptionUnit: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
  },
  radioDot: {
    width: 16,
    height: 16,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: Theme.colors.hairlineStrong,
  },
  radioDotActive: {
    borderColor: Theme.colors.navy,
    borderWidth: 5,
  },
  durationBlock: {
    marginTop: 8,
    gap: 14,
  },
  subLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 1.1,
    color: Theme.colors.textMuted,
    flex: 1,
  },
  hoursRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  hourBtn: {
    minWidth: 56,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    alignItems: 'center',
  },
  hourBtnActive: {
    backgroundColor: Theme.colors.navy,
    borderColor: Theme.colors.navy,
  },
  hourBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 13,
    color: Theme.colors.navy,
  },
  hourBtnTextActive: {
    color: Theme.colors.white,
  },
  monthlyNote: {
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.pink,
    paddingLeft: 18,
    paddingVertical: 6,
    gap: 6,
  },
  monthlyNoteTitle: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Theme.colors.pinkDark,
  },
  monthlyNoteBody: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textBody,
  },
  sessionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  sessionCard: {
    width: '100%',
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    borderRadius: Theme.radius.xs,
    padding: 14,
    backgroundColor: Theme.colors.white,
    gap: 4,
  },
  sessionCardActive: {
    backgroundColor: Theme.colors.navy,
    borderColor: Theme.colors.navy,
  },
  sessionCardDone: {
    backgroundColor: Theme.colors.pinkSoft,
    borderColor: Theme.colors.pink,
  },
  sessionCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sessionCardTag: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1,
    color: Theme.colors.pinkDark,
  },
  sessionCardValue: {
    fontFamily: Theme.fonts.display,
    fontSize: 16,
    color: Theme.colors.navy,
    marginTop: 2,
  },
  sessionCardTime: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
  },
  activeEditingHint: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    lineHeight: 20,
    color: Theme.colors.textBody,
  },
  slotsBlock: {
    marginTop: 10,
    gap: 16,
  },
  slotsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  emptySlots: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textMuted,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  slotTile: {
    minWidth: 120,
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    backgroundColor: Theme.colors.white,
  },
  slotTilePast: {
    backgroundColor: Theme.colors.surface,
    borderColor: Theme.colors.hairline,
    opacity: 0.4,
  },
  slotTileOccupied: {
    backgroundColor: Theme.colors.dangerSoft,
    borderColor: 'rgba(201, 56, 80, 0.25)',
    opacity: 0.78,
  },
  slotTileSelected: {
    backgroundColor: Theme.colors.navy,
    borderColor: Theme.colors.navy,
  },
  slotTime: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 13,
    color: Theme.colors.navy,
  },
  slotTimePast: {
    color: Theme.colors.textMuted,
  },
  slotTimeOccupied: {
    color: Theme.colors.danger,
    textDecorationLine: 'line-through',
  },
  slotTimeSelected: {
    color: Theme.colors.white,
  },
  slotEnd: {
    fontFamily: Theme.fonts.mono,
    fontSize: 10,
    color: Theme.colors.textMuted,
    marginTop: 4,
  },
  slotEndPast: {
    color: Theme.colors.textMuted,
  },
  slotEndOccupied: {
    color: Theme.colors.danger,
  },
  slotEndSelected: {
    color: Theme.colors.yellow,
  },
  addonsList: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  addonName: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 15,
    color: Theme.colors.navy,
  },
  addonMeta: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    marginTop: 4,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepQty: {
    minWidth: 18,
    textAlign: 'center',
    fontFamily: Theme.fonts.monoBold,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  fieldRow: {
    gap: 20,
  },
  fieldRowDesktop: {
    flexDirection: 'row',
    gap: 24,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 1,
    color: Theme.colors.textMuted,
  },
  input: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    color: Theme.colors.navy,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    borderRadius: Theme.radius.xs,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: Theme.colors.white,
  },
  textArea: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    marginTop: 6,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 2,
    borderWidth: 1.5,
    borderColor: Theme.colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: Theme.colors.navy,
  },
  policyText: {
    flex: 1,
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    lineHeight: 21,
    color: Theme.colors.textBody,
  },
  summarySheet: {
    borderTopWidth: 3,
    borderTopColor: Theme.colors.navy,
    backgroundColor: Theme.colors.surface,
    padding: 26,
  },
  summaryPlan: {
    fontFamily: Theme.fonts.display,
    fontSize: 24,
    color: Theme.colors.navy,
    marginTop: 10,
    letterSpacing: -0.4,
  },
  summaryMeta: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    color: Theme.colors.textMuted,
    marginTop: 4,
  },
  summaryLines: {
    marginTop: 24,
    paddingTop: 20,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  summaryLabel: {
    flex: 1,
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    color: Theme.colors.textBody,
  },
  summaryMono: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    color: Theme.colors.navy,
    textAlign: 'right',
  },
  summaryTotalBlock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 22,
    marginBottom: 24,
  },
  totalLabel: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
  },
  totalTax: {
    fontFamily: Theme.fonts.mono,
    fontSize: 10,
    color: Theme.colors.textMuted,
    marginTop: 3,
  },
  totalAmount: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 24,
    color: Theme.colors.navy,
  },
  errorBox: {
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.danger,
    backgroundColor: Theme.colors.dangerSoft,
    padding: 12,
    marginBottom: 18,
  },
  errorText: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 20,
    color: Theme.colors.danger,
  },
  confirmBtn: {
    backgroundColor: Theme.colors.navy,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: Theme.radius.xs,
    alignItems: 'center',
  },
  confirmBtnText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  summaryNote: {
    fontFamily: Theme.fonts.body,
    fontSize: 12,
    lineHeight: 19,
    color: Theme.colors.textMuted,
    marginTop: 16,
  },
  confirmView: {
    marginTop: 44,
    maxWidth: 720,
  },
  confirmHeading: {
    fontFamily: Theme.fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.9,
    color: Theme.colors.navy,
    marginTop: 12,
  },
  confirmSub: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    lineHeight: 25,
    color: Theme.colors.textBody,
    marginTop: 14,
  },
  confirmTable: {
    marginTop: 32,
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  confirmKey: {
    width: 84,
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    paddingTop: 2,
  },
  confirmVal: {
    flex: 1,
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.navy,
  },
  confirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 36,
  },
  waBtn: {
    backgroundColor: Theme.colors.teal,
    paddingHorizontal: 24,
    paddingVertical: 15,
    borderRadius: Theme.radius.xs,
    alignSelf: 'flex-start',
  },
  waBtnText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.white,
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: Theme.radius.xs,
  },
  secondaryBtnText: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.navy,
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  historyWrap: {
    marginTop: 40,
  },
  emptyWrap: {
    paddingVertical: 56,
    gap: 14,
    alignItems: 'flex-start',
  },
  emptyTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 24,
    color: Theme.colors.navy,
  },
  emptySub: {
    fontFamily: Theme.fonts.body,
    fontSize: 15,
    color: Theme.colors.textMuted,
    maxWidth: 460,
    marginBottom: 10,
  },
  historyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    paddingVertical: 28,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  historyCode: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: Theme.colors.tealDark,
  },
  historyPlan: {
    fontFamily: Theme.fonts.display,
    fontSize: 22,
    color: Theme.colors.navy,
    marginTop: 6,
  },
  historyDetail: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    color: Theme.colors.textBody,
    marginTop: 4,
  },
  historyPrice: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 13,
    color: Theme.colors.navy,
    marginTop: 8,
  },
  planOptionStrike: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    textDecorationLine: 'line-through',
  },
  whatsappBtn: {
    backgroundColor: Theme.colors.tealDark,
  },
  monthlyIncludesBox: {
    backgroundColor: Theme.colors.surface,
    padding: 18,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.pink,
    gap: 8,
  },
  monthlyIncludeItem: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textBody,
  },
});
