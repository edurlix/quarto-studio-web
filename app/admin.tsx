import { BookingCalendar } from '@/src/components/BookingCalendar';
import { BrandMark } from '@/src/components/BrandMark';
import { useStudioContent } from '@/src/context/StudioContentContext';
import {
  PODCAST_PLANS,
  RENTAL_PLANS,
  STUDIO_ADDONS,
  type ServiceCategory,
  type SpacePhotoTag,
  type StudioAddon,
  type StudioPlan,
} from '@/src/data/studioData';
import { useResponsive } from '@/src/hooks/useResponsive';
import { isSupabaseConfigured } from '@/src/lib/supabase';
import {
  ADMIN_SESSION_MAX_MS,
  addBlockedDate,
  createCustomAddon,
  createCustomPlan,
  createCustomSpacePhoto,
  deleteAddonOverride,
  deleteBlockedDate,
  deleteBookingByCode,
  deleteCustomAddon,
  deleteCustomPlan,
  deleteCustomSpacePhoto,
  deletePlanOverride,
  deleteSiteImage,
  getAdminSession,
  getAdminSessionRemainingMs,
  listAdminBookings,
  listBlockedDates,
  setBaseAddonHidden,
  setBasePlanHidden,
  signInAdmin,
  signOutAdmin,
  updateBookingStatus,
  updateCustomAddon,
  updateCustomPlan,
  uploadStudioImageFile,
  upsertAddonOverride,
  upsertPlanOverride,
  upsertSiteImage,
  type AdminBookingRow,
  type BlockedDateRow,
} from '@/src/services/adminService';
import {
  SITE_IMAGE_SLOTS,
  type CustomAddonRow,
  type CustomPlanRow,
  type CustomSpacePhotoRow,
} from '@/src/services/studioContentService';
import { Theme } from '@/src/theme/theme';
import {
  formatDateHumanES,
  formatMinuteTo12h,
  formatRD,
  getFirstOpenDateISO,
  parseDateISO,
} from '@/src/utils/formatting';
import { Ionicons } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type AdminTab = 'bookings' | 'blocks' | 'prices' | 'images';
type BookingFilter = 'active' | 'pending_deposit' | 'confirmed' | 'cancelled' | 'all';

interface GroupedAdminBooking {
  bookingCode: string;
  planName: string;
  serviceCategory: ServiceCategory;
  billingUnit: 'hour' | 'month';
  durationHours: number;
  subtotalRD: number;
  addons: { name: string; quantity: number; lineTotalRD: number }[];
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  notes: string;
  status: 'pending_deposit' | 'confirmed' | 'cancelled';
  createdAt: string;
  sessions: { booking_date: string; start_minute: number; end_minute: number }[];
}

const TIME_OPTIONS = [
  510, 540, 600, 660, 720, 780, 840, 900, 960, 1020, 1080, 1140, 1200,
];

const SPACE_PHOTO_TAGS: { id: SpacePhotoTag; label: string; defaultArea: string }[] = [
  { id: 'all', label: 'Todo', defaultArea: 'Quarto Studio' },
  { id: 'ciclorama', label: 'Ciclorama', defaultArea: 'Ciclorama' },
  { id: 'estudio', label: 'Set Principal', defaultArea: 'Set Principal' },
  { id: 'podcast', label: 'Podcast', defaultArea: 'Podcast' },
  { id: 'lounge', label: 'Lounge y Acceso', defaultArea: 'Lounge y Acceso' },
];

function pickWebImageFile(): Promise<File | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/gif';
    input.onchange = () => {
      const file = input.files?.[0] ?? null;
      resolve(file);
    };
    input.click();
  });
}

export default function AdminScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDesktop, horizontalPadding } = useResponsive();
  const {
    siteImages,
    planOverrides,
    addonOverrides,
    customPlans,
    customAddons,
    customSpacePhotos,
    refreshContent,
    getSlotImageSource,
  } = useStudioContent();

  // Auth state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [remainingMinutes, setRemainingMinutes] = useState<number>(30);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Panel navigation & toast feedback
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // 0. Client bookings state (public.bookings)
  const [bookingRows, setBookingRows] = useState<AdminBookingRow[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('active');
  const [busyBookingCode, setBusyBookingCode] = useState<string | null>(null);

  // 1. Blocked dates state
  const initialDateISO = useMemo(() => getFirstOpenDateISO(0), []);
  const initialDateObj = useMemo(
    () => parseDateISO(initialDateISO),
    [initialDateISO]
  );
  const [viewYear, setViewYear] = useState(initialDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDateObj.getMonth());
  const [selectedDateISO, setSelectedDateISO] = useState(initialDateISO);
  const [fullDay, setFullDay] = useState(true);
  const [startMinute, setStartMinute] = useState(540);
  const [endMinute, setEndMinute] = useState(780);
  const [blockReason, setBlockReason] = useState('');
  const [blockedDates, setBlockedDates] = useState<BlockedDateRow[]>([]);
  const [blocksLoading, setBlocksLoading] = useState(false);
  const [savingBlock, setSavingBlock] = useState(false);

  // 2. Price editor drafts + new plan / addon forms
  const [planDrafts, setPlanDrafts] = useState<
    Record<string, { price: string; originalPrice: string; badge: string }>
  >({});
  const [addonDrafts, setAddonDrafts] = useState<
    Record<string, { price: string; originalPrice: string }>
  >({});
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);

  // New custom plan form
  const [showNewPlanForm, setShowNewPlanForm] = useState(false);
  const [newPlanCategory, setNewPlanCategory] =
    useState<ServiceCategory>('rental');
  const [newPlanBilling, setNewPlanBilling] = useState<'hour' | 'month'>('hour');
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanTagline, setNewPlanTagline] = useState('');
  const [newPlanPrice, setNewPlanPrice] = useState('');
  const [newPlanOrigPrice, setNewPlanOrigPrice] = useState('');
  const [newPlanBadge, setNewPlanBadge] = useState('');
  const [newPlanMinHours, setNewPlanMinHours] = useState('1');
  const [newPlanMaxHours, setNewPlanMaxHours] = useState('8');
  const [newPlanIncludes, setNewPlanIncludes] = useState('');
  const [creatingPlan, setCreatingPlan] = useState(false);

  // New custom addon form
  const [showNewAddonForm, setShowNewAddonForm] = useState(false);
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('');
  const [newAddonOrigPrice, setNewAddonOrigPrice] = useState('');
  const [newAddonCharge, setNewAddonCharge] = useState<'hourly' | 'flat'>(
    'hourly'
  );
  const [newAddonNote, setNewAddonNote] = useState('');
  const [creatingAddon, setCreatingAddon] = useState(false);

  // 3. Images & Promo banner drafts
  const [promoActive, setPromoActive] = useState(false);
  const [promoTitle, setPromoTitle] = useState('');
  const [promoSubtitle, setPromoSubtitle] = useState('');
  const [promoCta, setPromoCta] = useState('Ver tarifas y ofertas →');
  const [promoImageUrl, setPromoImageUrl] = useState('');
  const [imageUrlDrafts, setImageUrlDrafts] = useState<Record<string, string>>(
    {}
  );
  const [busySlot, setBusySlot] = useState<string | null>(null);

  // 3b. Add new photo to El Espacio
  const [showNewSpacePhotoForm, setShowNewSpacePhotoForm] = useState(false);
  const [newSpaceTag, setNewSpaceTag] = useState<SpacePhotoTag>('ciclorama');
  const [newSpaceTitle, setNewSpaceTitle] = useState('');
  const [newSpaceArea, setNewSpaceArea] = useState('');
  const [newSpaceDesc, setNewSpaceDesc] = useState('');
  const [newSpaceImageUrl, setNewSpaceImageUrl] = useState('');
  const [uploadingSpacePhoto, setUploadingSpacePhoto] = useState(false);
  const [creatingSpacePhoto, setCreatingSpacePhoto] = useState(false);
  const [deletingSpacePhotoId, setDeletingSpacePhotoId] = useState<string | null>(
    null
  );

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
  };

  // Sync drafts from loaded overrides
  useEffect(() => {
    const nextPlans: Record<
      string,
      { price: string; originalPrice: string; badge: string }
    > = {};
    [...RENTAL_PLANS, ...PODCAST_PLANS].forEach((plan) => {
      const ov = planOverrides[plan.id];
      nextPlans[plan.id] = {
        price: String(ov ? ov.price_rd : plan.priceRD),
        originalPrice:
          ov && ov.original_price_rd ? String(ov.original_price_rd) : '',
        badge:
          ov && ov.badge !== null && ov.badge !== undefined
            ? ov.badge
            : plan.badge || '',
      };
    });
    customPlans.forEach((cp) => {
      nextPlans[cp.id] = {
        price: String(cp.price_rd),
        originalPrice: cp.original_price_rd ? String(cp.original_price_rd) : '',
        badge: cp.badge || '',
      };
    });
    setPlanDrafts(nextPlans);

    const nextAddons: Record<string, { price: string; originalPrice: string }> =
      {};
    STUDIO_ADDONS.forEach((addon) => {
      const ov = addonOverrides[addon.id];
      nextAddons[addon.id] = {
        price: String(ov ? ov.price_rd : addon.priceRD),
        originalPrice:
          ov && ov.original_price_rd ? String(ov.original_price_rd) : '',
      };
    });
    customAddons.forEach((ca) => {
      nextAddons[ca.id] = {
        price: String(ca.price_rd),
        originalPrice: ca.original_price_rd ? String(ca.original_price_rd) : '',
      };
    });
    setAddonDrafts(nextAddons);

    const nextUrls: Record<string, string> = {};
    SITE_IMAGE_SLOTS.forEach((slot) => {
      nextUrls[slot.slotKey] = siteImages[slot.slotKey]?.image_url || '';
    });
    setImageUrlDrafts(nextUrls);

    const promo = siteImages.promo_banner;
    setPromoActive(Boolean(promo?.active));
    setPromoTitle(promo?.title || '');
    setPromoSubtitle(promo?.subtitle || '');
    setPromoCta(promo?.cta_label || 'Ver tarifas y ofertas →');
    setPromoImageUrl(promo?.image_url || '');
  }, [planOverrides, addonOverrides, customPlans, customAddons, siteImages]);

  const loadBlocks = useCallback(async () => {
    setBlocksLoading(true);
    try {
      const rows = await listBlockedDates();
      setBlockedDates(rows);
    } catch (err) {
      flash(
        'err',
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las fechas bloqueadas.'
      );
    } finally {
      setBlocksLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    try {
      const rows = await listAdminBookings();
      setBookingRows(rows);
    } catch (err) {
      flash(
        'err',
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las reservas de clientes.'
      );
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAdminSession()
      .then(({ session: s, expired, remainingMs }) => {
        if (!active) return;
        setSession(s);
        setCheckingAuth(false);
        if (expired) {
          setAuthError(
            'Tu sesión expiró al cumplirse el tiempo máximo de 30 minutos. Vuelve a iniciar sesión.'
          );
        }
        if (s) {
          setRemainingMinutes(Math.max(1, Math.ceil(remainingMs / 60000)));
          loadBookings();
          loadBlocks();
          refreshContent();
        }
      })
      .catch(() => {
        if (active) setCheckingAuth(false);
      });
    return () => {
      active = false;
    };
  }, [loadBookings, loadBlocks, refreshContent]);

  // Cierre automático exacto al cumplirse 30 minutos desde el inicio de sesión
  useEffect(() => {
    if (!session) return;
    let active = true;

    const checkExpiry = async () => {
      const rem = await getAdminSessionRemainingMs();
      if (!active) return;
      if (rem <= 0) {
        await signOutAdmin();
        if (!active) return;
        setSession(null);
        setStatusMsg(null);
        setAuthError(
          'Tu sesión se cerró automáticamente tras 30 minutos por seguridad. Vuelve a iniciar sesión.'
        );
        return;
      }
      setRemainingMinutes(Math.max(1, Math.ceil(rem / 60000)));
    };

    checkExpiry();
    const interval = setInterval(checkExpiry, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [session]);

  const groupedBookings = useMemo<GroupedAdminBooking[]>(() => {
    const map = new Map<string, GroupedAdminBooking>();
    for (const row of bookingRows) {
      const existing = map.get(row.booking_code);
      const session = {
        booking_date: row.booking_date,
        start_minute: row.start_minute,
        end_minute: row.end_minute,
      };
      if (existing) {
        existing.sessions.push(session);
      } else {
        map.set(row.booking_code, {
          bookingCode: row.booking_code,
          planName: row.plan_name,
          serviceCategory: row.service_category,
          billingUnit: row.billing_unit,
          durationHours: row.duration_hours,
          subtotalRD: row.subtotal_rd,
          addons: Array.isArray(row.addons) ? row.addons : [],
          customerName: row.customer_name,
          customerPhone: row.customer_phone,
          customerEmail: row.customer_email,
          notes: row.notes || '',
          status: row.status,
          createdAt: row.created_at,
          sessions: [session],
        });
      }
    }
    return Array.from(map.values()).map((b) => ({
      ...b,
      sessions: b.sessions.sort(
        (a, c) =>
          a.booking_date.localeCompare(c.booking_date) ||
          a.start_minute - c.start_minute
      ),
    }));
  }, [bookingRows]);

  const activeBookingsCount = useMemo(
    () => groupedBookings.filter((b) => b.status !== 'cancelled').length,
    [groupedBookings]
  );

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return groupedBookings;
    if (bookingFilter === 'active') {
      return groupedBookings.filter((b) => b.status !== 'cancelled');
    }
    return groupedBookings.filter((b) => b.status === bookingFilter);
  }, [groupedBookings, bookingFilter]);

  const fullDayBlockedSet = useMemo(() => {
    const set = new Set<string>();
    blockedDates.forEach((b) => {
      if (b.full_day) set.add(b.block_date);
    });
    return set;
  }, [blockedDates]);

  const partialBlockedSet = useMemo(() => {
    const set = new Set<string>();
    blockedDates.forEach((b) => {
      if (!b.full_day) set.add(b.block_date);
    });
    bookingRows.forEach((r) => {
      if (r.status !== 'cancelled') set.add(r.booking_date);
    });
    return set;
  }, [blockedDates, bookingRows]);

  const handleLogin = async () => {
    setAuthError(null);
    if (!email.trim() || !password) {
      setAuthError('Ingresa tu correo y contraseña de administrador.');
      return;
    }
    setAuthLoading(true);
    try {
      const nextSession = await signInAdmin(email, password);
      setSession(nextSession);
      setRemainingMinutes(Math.ceil(ADMIN_SESSION_MAX_MS / 60000));
      setPassword('');
      await Promise.all([loadBookings(), loadBlocks(), refreshContent()]);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Error al iniciar sesión.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleBookingStatusChange = async (
    bookingCode: string,
    status: 'pending_deposit' | 'confirmed' | 'cancelled'
  ) => {
    setBusyBookingCode(bookingCode);
    setStatusMsg(null);
    try {
      await updateBookingStatus(bookingCode, status);
      await loadBookings();
      const label =
        status === 'confirmed'
          ? 'confirmada'
          : status === 'cancelled'
            ? 'cancelada y el horario quedó libre nuevamente'
            : 'marcada como pendiente';
      flash('ok', `Reserva ${bookingCode} ${label}.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la reserva.'
      );
    } finally {
      setBusyBookingCode(null);
    }
  };

  const handleDeleteBooking = async (bookingCode: string) => {
    setBusyBookingCode(bookingCode);
    setStatusMsg(null);
    try {
      await deleteBookingByCode(bookingCode);
      await loadBookings();
      flash(
        'ok',
        `Reserva ${bookingCode} eliminada de la base de datos (horario liberado).`
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo eliminar la reserva.'
      );
    } finally {
      setBusyBookingCode(null);
    }
  };

  const handleLogout = async () => {
    await signOutAdmin();
    setSession(null);
    setStatusMsg(null);
  };

  const handleAddBlock = async () => {
    setStatusMsg(null);
    setSavingBlock(true);
    try {
      await addBlockedDate({
        blockDate: selectedDateISO,
        fullDay,
        startMinute,
        endMinute,
        reason: blockReason,
      });
      setBlockReason('');
      await loadBlocks();
      flash(
        'ok',
        `Fecha ${selectedDateISO} bloqueada correctamente en el calendario.`
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'Error al bloquear fecha.'
      );
    } finally {
      setSavingBlock(false);
    }
  };

  const handleDeleteBlock = async (row: BlockedDateRow) => {
    setStatusMsg(null);
    try {
      await deleteBlockedDate(row.id);
      await loadBlocks();
      flash('ok', `Bloqueo del ${row.block_date} eliminado.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'Error al eliminar bloqueo.'
      );
    }
  };

  const handleSavePlan = async (plan: StudioPlan) => {
    const draft = planDrafts[plan.id];
    if (!draft) return;
    const priceNum = Number(draft.price.replace(/[^\d]/g, ''));
    const origNum = draft.originalPrice.trim()
      ? Number(draft.originalPrice.replace(/[^\d]/g, ''))
      : null;

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      flash('err', `Ingresa un precio válido para ${plan.name}.`);
      return;
    }

    setSavingPriceId(plan.id);
    setStatusMsg(null);
    try {
      await upsertPlanOverride({
        planId: plan.id,
        priceRD: priceNum,
        originalPriceRD: origNum && origNum > priceNum ? origNum : null,
        badge: draft.badge,
      });
      await refreshContent();
      flash('ok', `Precio de "${plan.name}" actualizado a ${formatRD(priceNum)}.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo guardar el precio.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleResetPlan = async (plan: StudioPlan) => {
    setSavingPriceId(plan.id);
    setStatusMsg(null);
    try {
      await deletePlanOverride(plan.id);
      await refreshContent();
      flash('ok', `"${plan.name}" restaurado a su precio original.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo restaurar el plan.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleSaveAddon = async (addon: StudioAddon) => {
    const draft = addonDrafts[addon.id];
    if (!draft) return;
    const priceNum = Number(draft.price.replace(/[^\d]/g, ''));
    const origNum = draft.originalPrice.trim()
      ? Number(draft.originalPrice.replace(/[^\d]/g, ''))
      : null;

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      flash('err', `Ingresa un precio válido para ${addon.name}.`);
      return;
    }

    setSavingPriceId(addon.id);
    setStatusMsg(null);
    try {
      await upsertAddonOverride({
        addonId: addon.id,
        priceRD: priceNum,
        originalPriceRD: origNum && origNum > priceNum ? origNum : null,
      });
      await refreshContent();
      flash('ok', `Adicional "${addon.name}" actualizado.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo guardar el adicional.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleResetAddon = async (addon: StudioAddon) => {
    setSavingPriceId(addon.id);
    setStatusMsg(null);
    try {
      await deleteAddonOverride(addon.id);
      await refreshContent();
      flash('ok', `"${addon.name}" restaurado a su precio original.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo restaurar el adicional.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleToggleHideBasePlan = async (plan: StudioPlan, hidden: boolean) => {
    setSavingPriceId(plan.id);
    setStatusMsg(null);
    const ov = planOverrides[plan.id];
    try {
      await setBasePlanHidden({
        planId: plan.id,
        hidden,
        priceRD: ov ? ov.price_rd : plan.priceRD,
        originalPriceRD: ov ? ov.original_price_rd : null,
        badge: ov ? ov.badge : plan.badge || null,
      });
      await refreshContent();
      flash(
        'ok',
        hidden
          ? `"${plan.name}" ocultado del sitio público.`
          : `"${plan.name}" reactivado en el sitio público.`
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar la visibilidad de la tarifa.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleCreateCustomPlan = async () => {
    const priceNum = Number(newPlanPrice.replace(/[^\d]/g, ''));
    const origNum = newPlanOrigPrice.trim()
      ? Number(newPlanOrigPrice.replace(/[^\d]/g, ''))
      : null;

    if (!newPlanName.trim()) {
      flash('err', 'Escribe el nombre de la nueva tarifa.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      flash('err', 'Ingresa un precio válido en RD$.');
      return;
    }

    const includes = newPlanIncludes
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setCreatingPlan(true);
    setStatusMsg(null);
    try {
      await createCustomPlan({
        category: newPlanCategory,
        name: newPlanName,
        tagline: newPlanTagline,
        priceRD: priceNum,
        originalPriceRD: origNum && origNum > priceNum ? origNum : null,
        billingUnit: newPlanBilling,
        minHours: Number(newPlanMinHours) || 1,
        maxHours: Number(newPlanMaxHours) || 8,
        includes,
        badge: newPlanBadge || null,
        accentColor:
          newPlanCategory === 'podcast'
            ? Theme.colors.pink
            : Theme.colors.teal,
      });
      setNewPlanName('');
      setNewPlanTagline('');
      setNewPlanPrice('');
      setNewPlanOrigPrice('');
      setNewPlanBadge('');
      setNewPlanMinHours('1');
      setNewPlanMaxHours('8');
      setNewPlanIncludes('');
      setShowNewPlanForm(false);
      await refreshContent();
      flash(
        'ok',
        `Tarifa "${newPlanName.trim()}" creada y publicada en Tarifas y Reservar.`
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo crear la tarifa.'
      );
    } finally {
      setCreatingPlan(false);
    }
  };

  const handleSaveCustomPlan = async (cp: CustomPlanRow) => {
    const draft = planDrafts[cp.id];
    if (!draft) return;
    const priceNum = Number(draft.price.replace(/[^\d]/g, ''));
    const origNum = draft.originalPrice.trim()
      ? Number(draft.originalPrice.replace(/[^\d]/g, ''))
      : null;

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      flash('err', `Ingresa un precio válido para ${cp.name}.`);
      return;
    }

    setSavingPriceId(cp.id);
    setStatusMsg(null);
    try {
      await updateCustomPlan({
        id: cp.id,
        priceRD: priceNum,
        originalPriceRD: origNum && origNum > priceNum ? origNum : null,
        badge: draft.badge,
      });
      await refreshContent();
      flash('ok', `Tarifa "${cp.name}" actualizada.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo actualizar la tarifa.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleDeleteCustomPlan = async (cp: CustomPlanRow) => {
    setSavingPriceId(cp.id);
    setStatusMsg(null);
    try {
      await deleteCustomPlan(cp.id);
      await refreshContent();
      flash('ok', `Tarifa "${cp.name}" eliminada.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo eliminar la tarifa.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleToggleHideBaseAddon = async (
    addon: StudioAddon,
    hidden: boolean
  ) => {
    setSavingPriceId(addon.id);
    setStatusMsg(null);
    const ov = addonOverrides[addon.id];
    try {
      await setBaseAddonHidden({
        addonId: addon.id,
        hidden,
        priceRD: ov ? ov.price_rd : addon.priceRD,
        originalPriceRD: ov ? ov.original_price_rd : null,
      });
      await refreshContent();
      flash(
        'ok',
        hidden
          ? `Adicional "${addon.name}" ocultado.`
          : `Adicional "${addon.name}" reactivado.`
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el adicional.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleCreateCustomAddon = async () => {
    const priceNum = Number(newAddonPrice.replace(/[^\d]/g, ''));
    const origNum = newAddonOrigPrice.trim()
      ? Number(newAddonOrigPrice.replace(/[^\d]/g, ''))
      : null;

    if (!newAddonName.trim()) {
      flash('err', 'Escribe el nombre del nuevo adicional.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      flash('err', 'Ingresa un precio válido en RD$.');
      return;
    }

    setCreatingAddon(true);
    setStatusMsg(null);
    try {
      await createCustomAddon({
        name: newAddonName,
        priceRD: priceNum,
        originalPriceRD: origNum && origNum > priceNum ? origNum : null,
        chargeType: newAddonCharge,
        note: newAddonNote,
      });
      setNewAddonName('');
      setNewAddonPrice('');
      setNewAddonOrigPrice('');
      setNewAddonNote('');
      setShowNewAddonForm(false);
      await refreshContent();
      flash('ok', `Adicional "${newAddonName.trim()}" creado y publicado.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo crear el adicional.'
      );
    } finally {
      setCreatingAddon(false);
    }
  };

  const handleSaveCustomAddon = async (ca: CustomAddonRow) => {
    const draft = addonDrafts[ca.id];
    if (!draft) return;
    const priceNum = Number(draft.price.replace(/[^\d]/g, ''));
    const origNum = draft.originalPrice.trim()
      ? Number(draft.originalPrice.replace(/[^\d]/g, ''))
      : null;

    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      flash('err', `Ingresa un precio válido para ${ca.name}.`);
      return;
    }

    setSavingPriceId(ca.id);
    setStatusMsg(null);
    try {
      await updateCustomAddon({
        id: ca.id,
        priceRD: priceNum,
        originalPriceRD: origNum && origNum > priceNum ? origNum : null,
      });
      await refreshContent();
      flash('ok', `Adicional "${ca.name}" actualizado.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo guardar el adicional.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleDeleteCustomAddon = async (ca: CustomAddonRow) => {
    setSavingPriceId(ca.id);
    setStatusMsg(null);
    try {
      await deleteCustomAddon(ca.id);
      await refreshContent();
      flash('ok', `Adicional "${ca.name}" eliminado.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo eliminar el adicional.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleUploadSlot = async (slotKey: string) => {
    if (Platform.OS !== 'web') {
      flash(
        'err',
        'Para subir archivos desde el dispositivo, abre /admin desde el navegador web o pega una URL de imagen.'
      );
      return;
    }
    const file = await pickWebImageFile();
    if (!file) return;

    setBusySlot(slotKey);
    setStatusMsg(null);
    try {
      const publicUrl = await uploadStudioImageFile(file, slotKey);
      if (slotKey === 'promo_banner') {
        setPromoImageUrl(publicUrl);
        await upsertSiteImage({
          slotKey: 'promo_banner',
          imageUrl: publicUrl,
          title: promoTitle,
          subtitle: promoSubtitle,
          ctaLabel: promoCta,
          active: promoActive,
        });
      } else {
        await upsertSiteImage({
          slotKey,
          imageUrl: publicUrl,
          active: true,
        });
      }
      await refreshContent();
      flash('ok', 'Imagen subida y publicada en el sitio.');
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo subir la imagen.'
      );
    } finally {
      setBusySlot(null);
    }
  };

  const handleSaveSlotUrl = async (slotKey: string) => {
    const url = (imageUrlDrafts[slotKey] || '').trim();
    if (!url) {
      flash('err', 'Ingresa una URL de imagen válida o sube una foto.');
      return;
    }
    setBusySlot(slotKey);
    setStatusMsg(null);
    try {
      await upsertSiteImage({ slotKey, imageUrl: url, active: true });
      await refreshContent();
      flash('ok', 'Imagen actualizada correctamente.');
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'Error guardando la imagen.'
      );
    } finally {
      setBusySlot(null);
    }
  };

  const handleResetSlot = async (slotKey: string) => {
    setBusySlot(slotKey);
    setStatusMsg(null);
    try {
      await deleteSiteImage(slotKey);
      await refreshContent();
      flash('ok', 'Imagen restaurada a la foto original del estudio.');
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo restaurar la imagen.'
      );
    } finally {
      setBusySlot(null);
    }
  };

  const handleSavePromoBanner = async () => {
    setBusySlot('promo_banner');
    setStatusMsg(null);
    try {
      await upsertSiteImage({
        slotKey: 'promo_banner',
        imageUrl: promoImageUrl,
        title: promoTitle,
        subtitle: promoSubtitle,
        ctaLabel: promoCta,
        active: promoActive,
      });
      await refreshContent();
      flash(
        'ok',
        promoActive
          ? 'Banner promocional activado y publicado en Inicio.'
          : 'Banner promocional guardado (oculto actualmente).'
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo guardar el banner.'
      );
    } finally {
      setBusySlot(null);
    }
  };

  const handleUploadNewSpacePhoto = async () => {
    if (Platform.OS !== 'web') {
      flash(
        'err',
        'Para subir archivos desde tu dispositivo, abre /admin desde el navegador web o pega una URL.'
      );
      return;
    }
    const file = await pickWebImageFile();
    if (!file) return;

    setUploadingSpacePhoto(true);
    setStatusMsg(null);
    try {
      const publicUrl = await uploadStudioImageFile(
        file,
        `espacio_${newSpaceTag}`
      );
      setNewSpaceImageUrl(publicUrl);
      flash(
        'ok',
        'Foto subida. Completa el título y pulsa "Agregar foto a El Espacio".'
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo subir la imagen.'
      );
    } finally {
      setUploadingSpacePhoto(false);
    }
  };

  const handleCreateCustomSpacePhoto = async () => {
    if (!newSpaceTitle.trim()) {
      flash('err', 'Escribe un título para la foto.');
      return;
    }
    if (!newSpaceImageUrl.trim()) {
      flash('err', 'Sube una foto o pega una URL de imagen válida.');
      return;
    }
    const tagMeta = SPACE_PHOTO_TAGS.find((t) => t.id === newSpaceTag);
    const titleSnapshot = newSpaceTitle.trim();

    setCreatingSpacePhoto(true);
    setStatusMsg(null);
    try {
      await createCustomSpacePhoto({
        title: titleSnapshot,
        area: newSpaceArea.trim() || tagMeta?.defaultArea || 'El Espacio',
        tag: newSpaceTag,
        description: newSpaceDesc.trim(),
        imageUrl: newSpaceImageUrl.trim(),
      });
      setNewSpaceTitle('');
      setNewSpaceArea('');
      setNewSpaceDesc('');
      setNewSpaceImageUrl('');
      setShowNewSpacePhotoForm(false);
      await refreshContent();
      flash(
        'ok',
        `Foto "${titleSnapshot}" agregada a El Espacio (${tagMeta?.label || newSpaceTag}).`
      );
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo agregar la foto.'
      );
    } finally {
      setCreatingSpacePhoto(false);
    }
  };

  const handleDeleteCustomSpacePhoto = async (photo: CustomSpacePhotoRow) => {
    setDeletingSpacePhotoId(photo.id);
    setStatusMsg(null);
    try {
      await deleteCustomSpacePhoto(photo.id);
      await refreshContent();
      flash('ok', `Foto "${photo.title}" eliminada de El Espacio.`);
    } catch (err) {
      flash(
        'err',
        err instanceof Error ? err.message : 'No se pudo eliminar la foto.'
      );
    } finally {
      setDeletingSpacePhotoId(null);
    }
  };

  // RENDER: LOADING
  if (checkingAuth) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color={Theme.colors.navy} />
      </View>
    );
  }

  // RENDER: LOGIN GATE
  if (!session) {
    return (
      <View
        style={[
          styles.root,
          { paddingTop: Platform.OS === 'web' ? 0 : insets.top },
        ]}
      >
        <View style={styles.headerOuter}>
          <View
            style={[
              styles.headerInner,
              { paddingHorizontal: horizontalPadding },
            ]}
          >
            <Pressable onPress={() => router.push('/')}>
              <BrandMark compact={!isDesktop} />
            </Pressable>
            <Pressable onPress={() => router.push('/')}>
              <Text style={styles.backLink}>← Volver al sitio</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.loginScroll,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.loginCard}>
            <Text style={styles.monoEyebrow}>ACCESO PRIVADO · ADMIN</Text>
            <Text style={styles.loginTitle}>Panel de Quarto Studio</Text>
            <Text style={styles.loginSub}>
              Inicia sesión con tu cuenta de administrador para
              bloquear fechas, ajustar precios de eventos y actualizar fotos.
            </Text>

            {!isSupabaseConfigured && (
              <View style={styles.errBanner}>
                <Text style={styles.errBannerText}>
                  Supabase no está configurado en .env.
                </Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>CORREO DE ADMINISTRADOR</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="elquartostudio@gmail.com"
                placeholderTextColor={Theme.colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>CONTRASEÑA</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={Theme.colors.textMuted}
                secureTextEntry
                style={styles.input}
                onSubmitEditing={handleLogin}
              />
            </View>

            {authError && (
              <View style={styles.errBanner}>
                <Text style={styles.errBannerText}>{authError}</Text>
              </View>
            )}

            <Pressable
              disabled={authLoading}
              onPress={handleLogin}
              style={({ pressed }) => [
                styles.primaryBtn,
                authLoading && { opacity: 0.6 },
                pressed && { opacity: 0.85 },
              ]}
            >
              {authLoading ? (
                <ActivityIndicator color={Theme.colors.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Entrar al panel</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // RENDER: AUTHENTICATED ADMIN DASHBOARD
  const renderPlanEditorRow = (plan: StudioPlan) => {
    const draft = planDrafts[plan.id] || {
      price: String(plan.priceRD),
      originalPrice: '',
      badge: plan.badge || '',
    };
    const isModified = Boolean(planOverrides[plan.id]);
    const isSaving = savingPriceId === plan.id;

    return (
      <View key={plan.id} style={styles.editorCard}>
        <View style={styles.editorCardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.editorTitle}>{plan.name}</Text>
            <Text style={styles.editorMeta}>
              Base: {formatRD(plan.priceRD)}/
              {plan.billingUnit === 'hour' ? 'h · Calendario' : 'mes · Solo WhatsApp'}
              {isModified ? ' · Modificado' : ''}
            </Text>
          </View>
          <View style={styles.topActionGroup}>
            {isModified && (
              <Pressable
                disabled={isSaving}
                onPress={() => handleResetPlan(plan)}
                style={styles.resetBtn}
              >
                <Text style={styles.resetBtnText}>Restaurar</Text>
              </Pressable>
            )}
            <Pressable
              disabled={isSaving}
              onPress={() => handleToggleHideBasePlan(plan, true)}
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>Ocultar</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.inlineFields, isDesktop && styles.inlineFieldsRow]}>
          <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
            <Text style={styles.fieldLabel}>PRECIO ACTUAL (RD$)</Text>
            <TextInput
              value={draft.price}
              onChangeText={(v) =>
                setPlanDrafts((prev) => ({
                  ...prev,
                  [plan.id]: { ...draft, price: v },
                }))
              }
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
            <Text style={styles.fieldLabel}>PRECIO TACHADO (OPCIONAL)</Text>
            <TextInput
              value={draft.originalPrice}
              onChangeText={(v) =>
                setPlanDrafts((prev) => ({
                  ...prev,
                  [plan.id]: { ...draft, originalPrice: v },
                }))
              }
              placeholder="Ej. 2500 (para descuentos)"
              placeholderTextColor={Theme.colors.textMuted}
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <View style={[styles.fieldGroup, isDesktop && { flex: 1.2 }]}>
            <Text style={styles.fieldLabel}>ETIQUETA PROMO (OPCIONAL)</Text>
            <TextInput
              value={draft.badge}
              onChangeText={(v) =>
                setPlanDrafts((prev) => ({
                  ...prev,
                  [plan.id]: { ...draft, badge: v },
                }))
              }
              placeholder="Ej. 20% OFF · EVENTO"
              placeholderTextColor={Theme.colors.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <Pressable
          disabled={isSaving}
          onPress={() => handleSavePlan(plan)}
          style={({ pressed }) => [
            styles.smallPrimaryBtn,
            isSaving && { opacity: 0.6 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.smallPrimaryBtnText}>
            {isSaving ? 'Guardando...' : 'Guardar cambios'}
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderCustomPlanEditorRow = (cp: CustomPlanRow) => {
    const draft = planDrafts[cp.id] || {
      price: String(cp.price_rd),
      originalPrice: cp.original_price_rd ? String(cp.original_price_rd) : '',
      badge: cp.badge || '',
    };
    const isSaving = savingPriceId === cp.id;

    return (
      <View
        key={cp.id}
        style={[styles.editorCard, styles.customEditorCard]}
      >
        <View style={styles.editorCardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.customPillLabel}>
              TARIFA PERSONALIZADA ·{' '}
              {cp.billing_unit === 'month'
                ? 'MENSUAL · SOLO WHATSAPP'
                : 'POR HORA · CALENDARIO'}
            </Text>
            <Text style={styles.editorTitle}>{cp.name}</Text>
            {Boolean(cp.tagline) && (
              <Text style={styles.editorMeta}>{cp.tagline}</Text>
            )}
          </View>
          <Pressable
            disabled={isSaving}
            onPress={() => handleDeleteCustomPlan(cp)}
            style={styles.deleteBtn}
          >
            <Text style={styles.deleteBtnText}>Eliminar</Text>
          </Pressable>
        </View>

        <View style={[styles.inlineFields, isDesktop && styles.inlineFieldsRow]}>
          <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
            <Text style={styles.fieldLabel}>PRECIO ACTUAL (RD$)</Text>
            <TextInput
              value={draft.price}
              onChangeText={(v) =>
                setPlanDrafts((prev) => ({
                  ...prev,
                  [cp.id]: { ...draft, price: v },
                }))
              }
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
            <Text style={styles.fieldLabel}>PRECIO TACHADO (OPCIONAL)</Text>
            <TextInput
              value={draft.originalPrice}
              onChangeText={(v) =>
                setPlanDrafts((prev) => ({
                  ...prev,
                  [cp.id]: { ...draft, originalPrice: v },
                }))
              }
              placeholder="Ej. 3000"
              placeholderTextColor={Theme.colors.textMuted}
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <View style={[styles.fieldGroup, isDesktop && { flex: 1.2 }]}>
            <Text style={styles.fieldLabel}>ETIQUETA PROMO (OPCIONAL)</Text>
            <TextInput
              value={draft.badge}
              onChangeText={(v) =>
                setPlanDrafts((prev) => ({
                  ...prev,
                  [cp.id]: { ...draft, badge: v },
                }))
              }
              placeholder="Ej. NUEVO · EVENTO"
              placeholderTextColor={Theme.colors.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <Pressable
          disabled={isSaving}
          onPress={() => handleSaveCustomPlan(cp)}
          style={({ pressed }) => [
            styles.smallPrimaryBtn,
            isSaving && { opacity: 0.6 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.smallPrimaryBtnText}>
            {isSaving ? 'Guardando...' : 'Guardar cambios'}
          </Text>
        </Pressable>
      </View>
    );
  };

  const visibleBaseRentalPlans = RENTAL_PLANS.filter(
    (p) => !planOverrides[p.id]?.hidden
  );
  const visibleBasePodcastPlans = PODCAST_PLANS.filter(
    (p) => !planOverrides[p.id]?.hidden
  );
  const hiddenBasePlans = [...RENTAL_PLANS, ...PODCAST_PLANS].filter((p) =>
    Boolean(planOverrides[p.id]?.hidden)
  );
  const customRentalPlans = customPlans.filter((p) => p.category === 'rental');
  const customPodcastPlans = customPlans.filter((p) => p.category === 'podcast');

  const visibleBaseAddons = STUDIO_ADDONS.filter(
    (a) => !addonOverrides[a.id]?.hidden
  );
  const hiddenBaseAddons = STUDIO_ADDONS.filter((a) =>
    Boolean(addonOverrides[a.id]?.hidden)
  );

  return (
    <View
      style={[
        styles.root,
        { paddingTop: Platform.OS === 'web' ? 0 : insets.top },
      ]}
    >
      {/* Top Admin Header */}
      <View style={styles.headerOuter}>
        <View
          style={[
            styles.headerInner,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.headerLeft}>
            <BrandMark compact={!isDesktop} />
            <View style={styles.adminPill}>
              <Text style={styles.adminPillText}>ADMIN</Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              onPress={() => router.push('/')}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineBtnText}>Ver sitio ↗</Text>
            </Pressable>
            <Pressable onPress={handleLogout} style={styles.logoutBtn}>
              <Text style={styles.logoutBtnText}>Salir</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.pageContainer,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <Text style={styles.monoEyebrow}>
          SESIÓN ACTIVA · {session.user.email} · EXPIRA EN {remainingMinutes} MIN
        </Text>
        <Text style={[styles.pageTitle, isDesktop && styles.pageTitleDesktop]}>
          Gestión de Quarto Studio
        </Text>

        {/* Admin Tabs */}
        <View style={styles.tabBar}>
          {(
            [
              {
                id: 'bookings',
                label: `Reservas (${activeBookingsCount})`,
                icon: 'list-outline',
              },
              { id: 'blocks', label: 'Fechas bloqueadas', icon: 'calendar-outline' },
              { id: 'prices', label: 'Precios y descuentos', icon: 'pricetag-outline' },
              { id: 'images', label: 'Imágenes y promos', icon: 'images-outline' },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  setActiveTab(t.id);
                  setStatusMsg(null);
                }}
                style={[styles.tabItem, active && styles.tabItemActive]}
              >
                <Ionicons
                  name={t.icon}
                  size={16}
                  color={active ? Theme.colors.navy : Theme.colors.textMuted}
                />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {statusMsg && (
          <View
            style={[
              styles.statusBanner,
              statusMsg.type === 'ok' ? styles.okBanner : styles.errBanner,
            ]}
          >
            <Text
              style={
                statusMsg.type === 'ok'
                  ? styles.okBannerText
                  : styles.errBannerText
              }
            >
              {statusMsg.text}
            </Text>
          </View>
        )}

        {/* TAB 0: CLIENT BOOKINGS (public.bookings) */}
        {activeTab === 'bookings' && (
          <View style={styles.stackSection}>
            <View style={styles.editorCardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionHeading}>
                  Reservas de clientes ({filteredBookings.length})
                </Text>
                <Text style={styles.sectionSub}>
                  Todas las reservas registradas en Supabase. Cancelar o
                  eliminar una reserva libera el horario automáticamente en el
                  calendario público.
                </Text>
              </View>
              <Pressable onPress={loadBookings} style={styles.outlineBtn}>
                <Text style={styles.outlineBtnText}>Actualizar</Text>
              </Pressable>
            </View>

            <View style={styles.choiceRow}>
              {(
                [
                  { id: 'active', label: `Activas (${activeBookingsCount})` },
                  { id: 'pending_deposit', label: 'Pendientes' },
                  { id: 'confirmed', label: 'Confirmadas' },
                  { id: 'cancelled', label: 'Canceladas' },
                  { id: 'all', label: `Todas (${groupedBookings.length})` },
                ] as const
              ).map((f) => (
                <Pressable
                  key={f.id}
                  onPress={() => setBookingFilter(f.id)}
                  style={[
                    styles.choiceChip,
                    bookingFilter === f.id && styles.choiceChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.choiceChipText,
                      bookingFilter === f.id && styles.choiceChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {bookingsLoading ? (
              <ActivityIndicator color={Theme.colors.navy} />
            ) : filteredBookings.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  No hay reservas en esta vista.
                </Text>
              </View>
            ) : (
              <View style={styles.blocksList}>
                {filteredBookings.map((b) => {
                  const isBusy = busyBookingCode === b.bookingCode;
                  const cleanDigits = b.customerPhone.replace(/\D/g, '');
                  const waHref = cleanDigits
                    ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(
                        `Hola ${b.customerName}, te escribimos de Quarto Studio sobre tu reserva ${b.bookingCode} (${b.planName}).`
                      )}`
                    : null;

                  const statusLabel =
                    b.status === 'confirmed'
                      ? 'CONFIRMADA'
                      : b.status === 'cancelled'
                        ? 'CANCELADA · HORARIO LIBRE'
                        : 'PENDIENTE DE DEPÓSITO';

                  return (
                    <View
                      key={b.bookingCode}
                      style={[
                        styles.editorCard,
                        b.status === 'confirmed' && styles.bookingCardConfirmed,
                        b.status === 'cancelled' && styles.bookingCardCancelled,
                      ]}
                    >
                      <View style={styles.editorCardTop}>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.bookingStatusMono,
                              b.status === 'confirmed' && {
                                color: Theme.colors.tealDark,
                              },
                              b.status === 'cancelled' && {
                                color: Theme.colors.danger,
                              },
                            ]}
                          >
                            {b.bookingCode} · {statusLabel}
                          </Text>
                          <Text style={styles.editorTitle}>{b.planName}</Text>
                        </View>
                        <Text style={styles.bookingPriceVal}>
                          {formatRD(b.subtotalRD)}
                        </Text>
                      </View>

                      <View style={styles.bookingDetailsGrid}>
                        <View style={{ gap: 4 }}>
                          {b.sessions.map((s, idx) => (
                            <Text
                              key={`${b.bookingCode}-${idx}`}
                              style={styles.bookingDateLine}
                            >
                              {b.sessions.length > 1 ? `Sesión ${idx + 1}: ` : ''}
                              {formatDateHumanES(s.booking_date)} ·{' '}
                              {formatMinuteTo12h(s.start_minute)} –{' '}
                              {formatMinuteTo12h(s.end_minute)}
                            </Text>
                          ))}
                        </View>

                        <Text style={styles.bookingCustomerLine}>
                          Cliente: {b.customerName} · {b.customerPhone} ·{' '}
                          {b.customerEmail}
                        </Text>

                        {b.addons.length > 0 && (
                          <Text style={styles.editorMeta}>
                            Adicionales:{' '}
                            {b.addons
                              .map(
                                (a) =>
                                  `${a.name}${a.quantity > 1 ? ` ×${a.quantity}` : ''} (${formatRD(a.lineTotalRD)})`
                              )
                              .join(', ')}
                          </Text>
                        )}

                        {Boolean(b.notes) && (
                          <Text style={styles.blockReason}>
                            Notas: {b.notes}
                          </Text>
                        )}
                      </View>

                      <View style={styles.actionRow}>
                        {b.status === 'pending_deposit' && (
                          <Pressable
                            disabled={isBusy}
                            onPress={() =>
                              handleBookingStatusChange(
                                b.bookingCode,
                                'confirmed'
                              )
                            }
                            style={styles.smallPrimaryBtn}
                          >
                            <Text style={styles.smallPrimaryBtnText}>
                              {isBusy ? 'Actualizando...' : 'Confirmar depósito'}
                            </Text>
                          </Pressable>
                        )}

                        {b.status !== 'cancelled' && (
                          <Pressable
                            disabled={isBusy}
                            onPress={() =>
                              handleBookingStatusChange(
                                b.bookingCode,
                                'cancelled'
                              )
                            }
                            style={styles.deleteBtn}
                          >
                            <Text style={styles.deleteBtnText}>
                              Cancelar y liberar horario
                            </Text>
                          </Pressable>
                        )}

                        {waHref && (
                          <Pressable
                            onPress={() => Linking.openURL(waHref)}
                            style={styles.outlineBtn}
                          >
                            <Text style={styles.outlineBtnText}>
                              WhatsApp al cliente ↗
                            </Text>
                          </Pressable>
                        )}

                        <Pressable
                          disabled={isBusy}
                          onPress={() => handleDeleteBooking(b.bookingCode)}
                          style={styles.resetBtn}
                        >
                          <Text style={styles.resetBtnText}>Eliminar</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* TAB 1: BLOCKED DATES */}
        {activeTab === 'blocks' && (
          <View style={[styles.split, isDesktop && styles.splitDesktop]}>
            <View style={[styles.splitCol, isDesktop && { flex: 1.15 }]}>
              <Text style={styles.sectionHeading}>
                Bloquear fecha u horario
              </Text>
              <Text style={styles.sectionSub}>
                Toca el día que deseas bloquear. Ningún cliente podrá reservar
                en las fechas u horarios bloqueados.
              </Text>

              <BookingCalendar
                selectedDateISO={selectedDateISO}
                fullDayBlockedSet={fullDayBlockedSet}
                allowSelectingBlocked
                busyDatesSet={partialBlockedSet}
                viewYear={viewYear}
                viewMonth={viewMonth}
                onChangeMonth={(y, m) => {
                  setViewYear(y);
                  setViewMonth(m);
                }}
                onSelectDate={setSelectedDateISO}
              />

              <View style={styles.blockForm}>
                <Text style={styles.selectedDateLabel}>
                  DÍA SELECCIONADO: {formatDateHumanES(selectedDateISO).toUpperCase()}
                </Text>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchTitle}>Bloquear día completo</Text>
                    <Text style={styles.switchSub}>
                      Desactiva el día entero en el calendario público
                    </Text>
                  </View>
                  <Switch
                    value={fullDay}
                    onValueChange={setFullDay}
                    trackColor={{
                      false: Theme.colors.hairlineStrong,
                      true: Theme.colors.navy,
                    }}
                    thumbColor={Theme.colors.white}
                  />
                </View>

                {!fullDay && (
                  <View style={styles.rangeBlock}>
                    <Text style={styles.fieldLabel}>DESDE</Text>
                    <View style={styles.pillGrid}>
                      {TIME_OPTIONS.slice(0, -1).map((m) => (
                        <Pressable
                          key={`st-${m}`}
                          onPress={() => {
                            setStartMinute(m);
                            if (endMinute <= m) setEndMinute(m + 60);
                          }}
                          style={[
                            styles.timePill,
                            startMinute === m && styles.timePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.timePillText,
                              startMinute === m && styles.timePillTextActive,
                            ]}
                          >
                            {formatMinuteTo12h(m)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
                      HASTA
                    </Text>
                    <View style={styles.pillGrid}>
                      {TIME_OPTIONS.filter((m) => m > startMinute).map((m) => (
                        <Pressable
                          key={`en-${m}`}
                          onPress={() => setEndMinute(m)}
                          style={[
                            styles.timePill,
                            endMinute === m && styles.timePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.timePillText,
                              endMinute === m && styles.timePillTextActive,
                            ]}
                          >
                            {formatMinuteTo12h(m)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    MOTIVO INTERNO (OPCIONAL)
                  </Text>
                  <TextInput
                    value={blockReason}
                    onChangeText={setBlockReason}
                    placeholder="Ej. Feriado, Mantenimiento ciclorama, Evento privado"
                    placeholderTextColor={Theme.colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <Pressable
                  disabled={savingBlock}
                  onPress={handleAddBlock}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    savingBlock && { opacity: 0.6 },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>
                    {savingBlock ? 'Bloqueando...' : 'Bloquear esta fecha'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.splitCol, isDesktop && { flex: 0.95 }]}>
              <Text style={styles.sectionHeading}>
                Bloqueos activos ({blockedDates.length})
              </Text>

              {blocksLoading ? (
                <ActivityIndicator color={Theme.colors.navy} />
              ) : blockedDates.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>
                    No hay fechas bloqueadas manualmente todavía.
                  </Text>
                </View>
              ) : (
                <View style={styles.blocksList}>
                  {blockedDates.map((row) => (
                    <View key={row.id} style={styles.blockRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.blockDateTitle}>
                          {formatDateHumanES(row.block_date)}
                        </Text>
                        <Text style={styles.blockRange}>
                          {row.full_day
                            ? 'DÍA COMPLETO BLOQUEADO'
                            : `${formatMinuteTo12h(
                                row.start_minute
                              )} – ${formatMinuteTo12h(row.end_minute)}`}
                        </Text>
                        {Boolean(row.reason) && (
                          <Text style={styles.blockReason}>{row.reason}</Text>
                        )}
                      </View>
                      <Pressable
                        onPress={() => handleDeleteBlock(row)}
                        style={styles.deleteBtn}
                      >
                        <Text style={styles.deleteBtnText}>Desbloquear</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* TAB 2: PRICES & DISCOUNTS */}
        {activeTab === 'prices' && (
          <View style={styles.stackSection}>
            {/* Create new plan section */}
            <View style={styles.createBox}>
              <View style={styles.editorCardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.monoEyebrow}>GESTIÓN DE TARIFAS</Text>
                  <Text style={styles.sectionHeading}>
                    Precios, ofertas y nuevas tarifas
                  </Text>
                  <Text style={styles.sectionSub}>
                    Edita precios existentes, oculta tarifas o crea nuevas. Las
                    tarifas mensuales van directo a WhatsApp sin calendario.
                  </Text>
                </View>
                <Pressable
                  onPress={() => setShowNewPlanForm((v) => !v)}
                  style={styles.smallPrimaryBtn}
                >
                  <Text style={styles.smallPrimaryBtnText}>
                    {showNewPlanForm ? 'Cerrar formulario' : '+ Agregar tarifa'}
                  </Text>
                </Pressable>
              </View>

              {showNewPlanForm && (
                <View style={styles.newFormBody}>
                  <View
                    style={[
                      styles.inlineFields,
                      isDesktop && styles.inlineFieldsRow,
                    ]}
                  >
                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>CATEGORÍA</Text>
                      <View style={styles.choiceRow}>
                        {(
                          [
                            { id: 'rental', label: 'Renta de Estudio' },
                            { id: 'podcast', label: 'Podcast' },
                          ] as const
                        ).map((opt) => (
                          <Pressable
                            key={opt.id}
                            onPress={() => setNewPlanCategory(opt.id)}
                            style={[
                              styles.choiceChip,
                              newPlanCategory === opt.id &&
                                styles.choiceChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.choiceChipText,
                                newPlanCategory === opt.id &&
                                  styles.choiceChipTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>MODALIDAD DE RESERVA</Text>
                      <View style={styles.choiceRow}>
                        {(
                          [
                            { id: 'hour', label: 'Por hora (Calendario)' },
                            { id: 'month', label: 'Mensual (Solo WhatsApp)' },
                          ] as const
                        ).map((opt) => (
                          <Pressable
                            key={opt.id}
                            onPress={() => setNewPlanBilling(opt.id)}
                            style={[
                              styles.choiceChip,
                              newPlanBilling === opt.id &&
                                styles.choiceChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.choiceChipText,
                                newPlanBilling === opt.id &&
                                  styles.choiceChipTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  </View>

                  {newPlanBilling === 'month' && (
                    <View style={styles.infoNote}>
                      <Text style={styles.infoNoteText}>
                        Los planes mensuales ocultan automáticamente el
                        calendario en Reservar y envían al cliente directo por
                        WhatsApp para coordinar sus fechas contigo.
                      </Text>
                    </View>
                  )}

                  <View
                    style={[
                      styles.inlineFields,
                      isDesktop && styles.inlineFieldsRow,
                    ]}
                  >
                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>NOMBRE DE LA TARIFA *</Text>
                      <TextInput
                        value={newPlanName}
                        onChangeText={setNewPlanName}
                        placeholder="Ej. Paquete Especial Reels"
                        placeholderTextColor={Theme.colors.textMuted}
                        style={styles.input}
                      />
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1.3 }]}>
                      <Text style={styles.fieldLabel}>DESCRIPCIÓN CORTA</Text>
                      <TextInput
                        value={newPlanTagline}
                        onChangeText={setNewPlanTagline}
                        placeholder="Ej. Sesión express con iluminación incluida"
                        placeholderTextColor={Theme.colors.textMuted}
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <View
                    style={[
                      styles.inlineFields,
                      isDesktop && styles.inlineFieldsRow,
                    ]}
                  >
                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>PRECIO (RD$) *</Text>
                      <TextInput
                        value={newPlanPrice}
                        onChangeText={setNewPlanPrice}
                        placeholder="Ej. 3500"
                        placeholderTextColor={Theme.colors.textMuted}
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>
                        PRECIO TACHADO (OPCIONAL)
                      </Text>
                      <TextInput
                        value={newPlanOrigPrice}
                        onChangeText={setNewPlanOrigPrice}
                        placeholder="Ej. 4500"
                        placeholderTextColor={Theme.colors.textMuted}
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1.1 }]}>
                      <Text style={styles.fieldLabel}>
                        ETIQUETA PROMO (OPCIONAL)
                      </Text>
                      <TextInput
                        value={newPlanBadge}
                        onChangeText={setNewPlanBadge}
                        placeholder="Ej. NUEVO · OFERTA"
                        placeholderTextColor={Theme.colors.textMuted}
                        style={styles.input}
                      />
                    </View>
                  </View>

                  {newPlanBilling === 'hour' && (
                    <View
                      style={[
                        styles.inlineFields,
                        isDesktop && styles.inlineFieldsRow,
                      ]}
                    >
                      <View
                        style={[styles.fieldGroup, isDesktop && { flex: 1 }]}
                      >
                        <Text style={styles.fieldLabel}>HORAS MÍNIMAS</Text>
                        <TextInput
                          value={newPlanMinHours}
                          onChangeText={setNewPlanMinHours}
                          keyboardType="numeric"
                          style={styles.input}
                        />
                      </View>
                      <View
                        style={[styles.fieldGroup, isDesktop && { flex: 1 }]}
                      >
                        <Text style={styles.fieldLabel}>HORAS MÁXIMAS</Text>
                        <TextInput
                          value={newPlanMaxHours}
                          onChangeText={setNewPlanMaxHours}
                          keyboardType="numeric"
                          style={styles.input}
                        />
                      </View>
                    </View>
                  )}

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      QUÉ INCLUYE (1 LÍNEA POR BENEFICIO)
                    </Text>
                    <TextInput
                      value={newPlanIncludes}
                      onChangeText={setNewPlanIncludes}
                      placeholder={
                        'Uso de ciclorama\nIluminación básica incluida\nWi-Fi y parqueo gratis'
                      }
                      placeholderTextColor={Theme.colors.textMuted}
                      multiline
                      numberOfLines={4}
                      style={[styles.input, { minHeight: 92, textAlignVertical: 'top' }]}
                    />
                  </View>

                  <Pressable
                    disabled={creatingPlan}
                    onPress={handleCreateCustomPlan}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      creatingPlan && { opacity: 0.6 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>
                      {creatingPlan ? 'Creando tarifa...' : 'Crear y publicar tarifa'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            <Text style={[styles.sectionHeading, { marginTop: 12 }]}>
              Planes de Renta de Estudio
            </Text>
            <Text style={styles.sectionSub}>
              Para aplicar un descuento por evento, escribe el precio nuevo en
              “Precio actual” y el precio normal en “Precio tachado”.
            </Text>
            {visibleBaseRentalPlans.map(renderPlanEditorRow)}
            {customRentalPlans.map(renderCustomPlanEditorRow)}

            <Text style={[styles.sectionHeading, { marginTop: 28 }]}>
              Planes de Podcast (Por hora y Mensuales)
            </Text>
            {visibleBasePodcastPlans.map(renderPlanEditorRow)}
            {customPodcastPlans.map(renderCustomPlanEditorRow)}

            {hiddenBasePlans.length > 0 && (
              <View style={styles.hiddenSection}>
                <Text style={styles.monoEyebrow}>
                  TARIFAS BASE OCULTAS ({hiddenBasePlans.length})
                </Text>
                {hiddenBasePlans.map((plan) => (
                  <View key={plan.id} style={styles.hiddenRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hiddenTitle}>{plan.name}</Text>
                      <Text style={styles.editorMeta}>
                        {plan.category === 'rental' ? 'Renta' : 'Podcast'} ·{' '}
                        {formatRD(plan.priceRD)}/
                        {plan.billingUnit === 'hour' ? 'h' : 'mes'}
                      </Text>
                    </View>
                    <Pressable
                      disabled={savingPriceId === plan.id}
                      onPress={() => handleToggleHideBasePlan(plan, false)}
                      style={styles.resetBtn}
                    >
                      <Text style={styles.resetBtnText}>Reactivar</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            {/* ADD-ONS SECTION */}
            <View style={[styles.editorCardTop, { marginTop: 32 }]}>
              <Text style={styles.sectionHeading}>Equipo Adicional</Text>
              <Pressable
                onPress={() => setShowNewAddonForm((v) => !v)}
                style={styles.outlineBtn}
              >
                <Text style={styles.outlineBtnText}>
                  {showNewAddonForm ? 'Cerrar' : '+ Agregar adicional'}
                </Text>
              </Pressable>
            </View>

            {showNewAddonForm && (
              <View style={styles.createBox}>
                <View
                  style={[
                    styles.inlineFields,
                    isDesktop && styles.inlineFieldsRow,
                  ]}
                >
                  <View style={[styles.fieldGroup, isDesktop && { flex: 1.4 }]}>
                    <Text style={styles.fieldLabel}>NOMBRE DEL ADICIONAL *</Text>
                    <TextInput
                      value={newAddonName}
                      onChangeText={setNewAddonName}
                      placeholder="Ej. Máquina de humo / Teleprompter"
                      placeholderTextColor={Theme.colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View style={[styles.fieldGroup, isDesktop && { flex: 0.8 }]}>
                    <Text style={styles.fieldLabel}>PRECIO (RD$) *</Text>
                    <TextInput
                      value={newAddonPrice}
                      onChangeText={setNewAddonPrice}
                      placeholder="Ej. 1500"
                      placeholderTextColor={Theme.colors.textMuted}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                  <View style={[styles.fieldGroup, isDesktop && { flex: 0.8 }]}>
                    <Text style={styles.fieldLabel}>TACHADO (OPCIONAL)</Text>
                    <TextInput
                      value={newAddonOrigPrice}
                      onChangeText={setNewAddonOrigPrice}
                      placeholder="Ej. 2000"
                      placeholderTextColor={Theme.colors.textMuted}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View
                  style={[
                    styles.inlineFields,
                    isDesktop && styles.inlineFieldsRow,
                  ]}
                >
                  <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                    <Text style={styles.fieldLabel}>TIPO DE COBRO</Text>
                    <View style={styles.choiceRow}>
                      {(
                        [
                          { id: 'hourly', label: 'Por hora' },
                          { id: 'flat', label: 'Cargo único' },
                        ] as const
                      ).map((opt) => (
                        <Pressable
                          key={opt.id}
                          onPress={() => setNewAddonCharge(opt.id)}
                          style={[
                            styles.choiceChip,
                            newAddonCharge === opt.id && styles.choiceChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.choiceChipText,
                              newAddonCharge === opt.id &&
                                styles.choiceChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <View style={[styles.fieldGroup, isDesktop && { flex: 1.3 }]}>
                    <Text style={styles.fieldLabel}>NOTA (OPCIONAL)</Text>
                    <TextInput
                      value={newAddonNote}
                      onChangeText={setNewAddonNote}
                      placeholder="Ej. Sujeto a disponibilidad"
                      placeholderTextColor={Theme.colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                </View>

                <Pressable
                  disabled={creatingAddon}
                  onPress={handleCreateCustomAddon}
                  style={styles.smallPrimaryBtn}
                >
                  <Text style={styles.smallPrimaryBtnText}>
                    {creatingAddon ? 'Creando...' : 'Crear adicional'}
                  </Text>
                </Pressable>
              </View>
            )}

            {visibleBaseAddons.map((addon) => {
              const draft = addonDrafts[addon.id] || {
                price: String(addon.priceRD),
                originalPrice: '',
              };
              const isModified = Boolean(addonOverrides[addon.id]);
              const isSaving = savingPriceId === addon.id;
              return (
                <View key={addon.id} style={styles.editorCard}>
                  <View style={styles.editorCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.editorTitle}>{addon.name}</Text>
                      <Text style={styles.editorMeta}>
                        Base: {formatRD(addon.priceRD)}
                        {addon.chargeType === 'hourly' ? '/h' : ' (cargo único)'}
                        {isModified ? ' · Modificado' : ''}
                      </Text>
                    </View>
                    <View style={styles.topActionGroup}>
                      {isModified && (
                        <Pressable
                          disabled={isSaving}
                          onPress={() => handleResetAddon(addon)}
                          style={styles.resetBtn}
                        >
                          <Text style={styles.resetBtnText}>Restaurar</Text>
                        </Pressable>
                      )}
                      <Pressable
                        disabled={isSaving}
                        onPress={() => handleToggleHideBaseAddon(addon, true)}
                        style={styles.deleteBtn}
                      >
                        <Text style={styles.deleteBtnText}>Ocultar</Text>
                      </Pressable>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.inlineFields,
                      isDesktop && styles.inlineFieldsRow,
                    ]}
                  >
                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>PRECIO ACTUAL (RD$)</Text>
                      <TextInput
                        value={draft.price}
                        onChangeText={(v) =>
                          setAddonDrafts((prev) => ({
                            ...prev,
                            [addon.id]: { ...draft, price: v },
                          }))
                        }
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>
                        PRECIO TACHADO (OPCIONAL)
                      </Text>
                      <TextInput
                        value={draft.originalPrice}
                        onChangeText={(v) =>
                          setAddonDrafts((prev) => ({
                            ...prev,
                            [addon.id]: { ...draft, originalPrice: v },
                          }))
                        }
                        placeholder="Ej. 1500"
                        placeholderTextColor={Theme.colors.textMuted}
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <Pressable
                    disabled={isSaving}
                    onPress={() => handleSaveAddon(addon)}
                    style={({ pressed }) => [
                      styles.smallPrimaryBtn,
                      isSaving && { opacity: 0.6 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text style={styles.smallPrimaryBtnText}>
                      {isSaving ? 'Guardando...' : 'Guardar adicional'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            {customAddons.map((ca) => {
              const draft = addonDrafts[ca.id] || {
                price: String(ca.price_rd),
                originalPrice: ca.original_price_rd
                  ? String(ca.original_price_rd)
                  : '',
              };
              const isSaving = savingPriceId === ca.id;
              return (
                <View
                  key={ca.id}
                  style={[styles.editorCard, styles.customEditorCard]}
                >
                  <View style={styles.editorCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.customPillLabel}>
                        ADICIONAL PERSONALIZADO ·{' '}
                        {ca.charge_type === 'hourly' ? 'POR HORA' : 'CARGO ÚNICO'}
                      </Text>
                      <Text style={styles.editorTitle}>{ca.name}</Text>
                      {Boolean(ca.note) && (
                        <Text style={styles.editorMeta}>{ca.note}</Text>
                      )}
                    </View>
                    <Pressable
                      disabled={isSaving}
                      onPress={() => handleDeleteCustomAddon(ca)}
                      style={styles.deleteBtn}
                    >
                      <Text style={styles.deleteBtnText}>Eliminar</Text>
                    </Pressable>
                  </View>

                  <View
                    style={[
                      styles.inlineFields,
                      isDesktop && styles.inlineFieldsRow,
                    ]}
                  >
                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>PRECIO ACTUAL (RD$)</Text>
                      <TextInput
                        value={draft.price}
                        onChangeText={(v) =>
                          setAddonDrafts((prev) => ({
                            ...prev,
                            [ca.id]: { ...draft, price: v },
                          }))
                        }
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>
                        PRECIO TACHADO (OPCIONAL)
                      </Text>
                      <TextInput
                        value={draft.originalPrice}
                        onChangeText={(v) =>
                          setAddonDrafts((prev) => ({
                            ...prev,
                            [ca.id]: { ...draft, originalPrice: v },
                          }))
                        }
                        placeholder="Ej. 1500"
                        placeholderTextColor={Theme.colors.textMuted}
                        keyboardType="numeric"
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <Pressable
                    disabled={isSaving}
                    onPress={() => handleSaveCustomAddon(ca)}
                    style={({ pressed }) => [
                      styles.smallPrimaryBtn,
                      isSaving && { opacity: 0.6 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text style={styles.smallPrimaryBtnText}>
                      {isSaving ? 'Guardando...' : 'Guardar adicional'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            {hiddenBaseAddons.length > 0 && (
              <View style={styles.hiddenSection}>
                <Text style={styles.monoEyebrow}>
                  ADICIONALES BASE OCULTOS ({hiddenBaseAddons.length})
                </Text>
                {hiddenBaseAddons.map((addon) => (
                  <View key={addon.id} style={styles.hiddenRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hiddenTitle}>{addon.name}</Text>
                      <Text style={styles.editorMeta}>
                        {formatRD(addon.priceRD)}
                        {addon.chargeType === 'hourly' ? '/h' : ' (cargo único)'}
                      </Text>
                    </View>
                    <Pressable
                      disabled={savingPriceId === addon.id}
                      onPress={() => handleToggleHideBaseAddon(addon, false)}
                      style={styles.resetBtn}
                    >
                      <Text style={styles.resetBtnText}>Reactivar</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* TAB 3: IMAGES & PROMO BANNER */}
        {activeTab === 'images' && (
          <View style={styles.stackSection}>
            {/* Promo Banner Manager */}
            <View style={styles.promoAdminCard}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.monoEyebrow}>INICIO · EVENTOS Y OFERTAS</Text>
                  <Text style={styles.sectionHeading}>
                    Banner promocional opcional
                  </Text>
                  <Text style={styles.sectionSub}>
                    Actívalo para destacar eventos especiales, temporadas o
                    descuentos arriba en la página principal.
                  </Text>
                </View>
                <Switch
                  value={promoActive}
                  onValueChange={setPromoActive}
                  trackColor={{
                    false: Theme.colors.hairlineStrong,
                    true: Theme.colors.navy,
                  }}
                  thumbColor={Theme.colors.white}
                />
              </View>

              {Boolean(promoImageUrl) && (
                <Image
                  source={{ uri: promoImageUrl }}
                  style={styles.previewImg}
                  resizeMode="cover"
                />
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>TÍTULO DEL EVENTO / OFERTA</Text>
                <TextInput
                  value={promoTitle}
                  onChangeText={setPromoTitle}
                  placeholder="Ej. Especial de Navidad · 20% OFF en Renta de Estudio"
                  placeholderTextColor={Theme.colors.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>DESCRIPCIÓN BREVE</Text>
                <TextInput
                  value={promoSubtitle}
                  onChangeText={setPromoSubtitle}
                  placeholder="Ej. Válido para reservas realizadas antes del 31 de diciembre."
                  placeholderTextColor={Theme.colors.textMuted}
                  style={styles.input}
                />
              </View>

              <View
                style={[styles.inlineFields, isDesktop && styles.inlineFieldsRow]}
              >
                <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>TEXTO DEL BOTÓN</Text>
                  <TextInput
                    value={promoCta}
                    onChangeText={setPromoCta}
                    placeholder="Ver tarifas y ofertas →"
                    placeholderTextColor={Theme.colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={[styles.fieldGroup, isDesktop && { flex: 1.4 }]}>
                  <Text style={styles.fieldLabel}>
                    URL DE IMAGEN DEL BANNER (OPCIONAL)
                  </Text>
                  <TextInput
                    value={promoImageUrl}
                    onChangeText={setPromoImageUrl}
                    placeholder="https://..."
                    placeholderTextColor={Theme.colors.textMuted}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  disabled={busySlot === 'promo_banner'}
                  onPress={() => handleUploadSlot('promo_banner')}
                  style={styles.outlineBtn}
                >
                  <Text style={styles.outlineBtnText}>
                    {busySlot === 'promo_banner'
                      ? 'Subiendo...'
                      : 'Subir imagen del banner'}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={busySlot === 'promo_banner'}
                  onPress={handleSavePromoBanner}
                  style={styles.smallPrimaryBtn}
                >
                  <Text style={styles.smallPrimaryBtnText}>
                    Guardar banner
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Add New Photos to "El Espacio" Gallery */}
            <View style={[styles.createBox, { marginTop: 12 }]}>
              <View style={styles.editorCardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.monoEyebrow}>GALERÍA · EL ESPACIO</Text>
                  <Text style={styles.sectionHeading}>
                    Agregar fotos nuevas a El Espacio
                  </Text>
                  <Text style={styles.sectionSub}>
                    Agrega tantas fotos como quieras para las pestañas Todo,
                    Ciclorama, Set Principal, Podcast o Lounge y Acceso.
                  </Text>
                </View>
                <Pressable
                  onPress={() => setShowNewSpacePhotoForm((v) => !v)}
                  style={styles.smallPrimaryBtn}
                >
                  <Text style={styles.smallPrimaryBtnText}>
                    {showNewSpacePhotoForm
                      ? 'Cerrar formulario'
                      : '+ Agregar foto'}
                  </Text>
                </Pressable>
              </View>

              {showNewSpacePhotoForm && (
                <View style={styles.newFormBody}>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      PESTAÑA EN EL ESPACIO *
                    </Text>
                    <View style={styles.choiceRow}>
                      {SPACE_PHOTO_TAGS.map((opt) => (
                        <Pressable
                          key={opt.id}
                          onPress={() => setNewSpaceTag(opt.id)}
                          style={[
                            styles.choiceChip,
                            newSpaceTag === opt.id && styles.choiceChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.choiceChipText,
                              newSpaceTag === opt.id &&
                                styles.choiceChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={styles.editorMeta}>
                      {newSpaceTag === 'all'
                        ? 'Aparecerá únicamente en la pestaña "Todo".'
                        : `Aparecerá en "Todo" y en la pestaña "${
                            SPACE_PHOTO_TAGS.find((t) => t.id === newSpaceTag)
                              ?.label
                          }".`}
                    </Text>
                  </View>

                  {Boolean(newSpaceImageUrl.trim()) && (
                    <Image
                      source={{ uri: newSpaceImageUrl.trim() }}
                      style={styles.previewImg}
                      resizeMode="cover"
                    />
                  )}

                  <View
                    style={[
                      styles.inlineFields,
                      isDesktop && styles.inlineFieldsRow,
                    ]}
                  >
                    <View style={[styles.fieldGroup, isDesktop && { flex: 1.2 }]}>
                      <Text style={styles.fieldLabel}>TÍTULO DE LA FOTO *</Text>
                      <TextInput
                        value={newSpaceTitle}
                        onChangeText={setNewSpaceTitle}
                        placeholder="Ej. Set de Fotografía Comercial"
                        placeholderTextColor={Theme.colors.textMuted}
                        style={styles.input}
                      />
                    </View>

                    <View style={[styles.fieldGroup, isDesktop && { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>
                        ETIQUETA / ÁREA (OPCIONAL)
                      </Text>
                      <TextInput
                        value={newSpaceArea}
                        onChangeText={setNewSpaceArea}
                        placeholder={
                          SPACE_PHOTO_TAGS.find((t) => t.id === newSpaceTag)
                            ?.defaultArea || 'Ej. Ciclorama'
                        }
                        placeholderTextColor={Theme.colors.textMuted}
                        style={styles.input}
                      />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      DESCRIPCIÓN (OPCIONAL)
                    </Text>
                    <TextInput
                      value={newSpaceDesc}
                      onChangeText={setNewSpaceDesc}
                      placeholder="Ej. Ángulo abierto del set con iluminación continua lista para video."
                      placeholderTextColor={Theme.colors.textMuted}
                      multiline
                      numberOfLines={2}
                      style={[styles.input, { minHeight: 68 }]}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>
                      IMAGEN (SUBE UNA FOTO O PEGA URL) *
                    </Text>
                    <TextInput
                      value={newSpaceImageUrl}
                      onChangeText={setNewSpaceImageUrl}
                      placeholder="https://... (o usa el botón Subir foto)"
                      placeholderTextColor={Theme.colors.textMuted}
                      autoCapitalize="none"
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      disabled={uploadingSpacePhoto}
                      onPress={handleUploadNewSpacePhoto}
                      style={styles.outlineBtn}
                    >
                      <Text style={styles.outlineBtnText}>
                        {uploadingSpacePhoto
                          ? 'Subiendo foto...'
                          : 'Subir foto desde dispositivo'}
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={creatingSpacePhoto || uploadingSpacePhoto}
                      onPress={handleCreateCustomSpacePhoto}
                      style={({ pressed }) => [
                        styles.smallPrimaryBtn,
                        (creatingSpacePhoto || uploadingSpacePhoto) && {
                          opacity: 0.6,
                        },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Text style={styles.smallPrimaryBtnText}>
                        {creatingSpacePhoto
                          ? 'Publicando...'
                          : 'Agregar foto a El Espacio'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {customSpacePhotos.length > 0 && (
                <View style={styles.newFormBody}>
                  <Text style={styles.monoEyebrow}>
                    FOTOS ADICIONALES EN EL ESPACIO ({customSpacePhotos.length})
                  </Text>
                  <View
                    style={[
                      styles.imagesGrid,
                      isDesktop && styles.imagesGridDesktop,
                    ]}
                  >
                    {customSpacePhotos.map((photo) => {
                      const tagLabel =
                        SPACE_PHOTO_TAGS.find((t) => t.id === photo.tag)
                          ?.label || photo.tag;
                      const isDeleting = deletingSpacePhotoId === photo.id;
                      return (
                        <View
                          key={photo.id}
                          style={[
                            styles.imageSlotCard,
                            isDesktop && { width: '48.2%' },
                          ]}
                        >
                          <Image
                            source={{ uri: photo.image_url }}
                            style={styles.slotPreview}
                            resizeMode="cover"
                          />
                          <Text style={styles.customPillLabel}>
                            EL ESPACIO · PESTAÑA: {tagLabel.toUpperCase()}
                          </Text>
                          <Text style={styles.editorTitle}>{photo.title}</Text>
                          {Boolean(photo.description) && (
                            <Text style={styles.editorMeta}>
                              {photo.description}
                            </Text>
                          )}
                          <View style={styles.actionRow}>
                            <Pressable
                              disabled={isDeleting}
                              onPress={() =>
                                handleDeleteCustomSpacePhoto(photo)
                              }
                              style={styles.deleteBtn}
                            >
                              <Text style={styles.deleteBtnText}>
                                {isDeleting ? 'Eliminando...' : 'Eliminar foto'}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* Site Image Slots */}
            <Text style={[styles.sectionHeading, { marginTop: 28 }]}>
              Fotos del sitio web
            </Text>
            <Text style={styles.sectionSub}>
              Sube una nueva foto desde tu dispositivo o pega una URL para
              reemplazar cualquier imagen del estudio. Puedes restaurar la foto
              original en cualquier momento.
            </Text>

            <View
              style={[
                styles.imagesGrid,
                isDesktop && styles.imagesGridDesktop,
              ]}
            >
              {SITE_IMAGE_SLOTS.map((slot) => {
                const isCustom = Boolean(
                  siteImages[slot.slotKey]?.image_url?.trim()
                );
                const isBusy = busySlot === slot.slotKey;
                const currentSource = getSlotImageSource(
                  slot.slotKey,
                  slot.defaultSource
                );

                return (
                  <View
                    key={slot.slotKey}
                    style={[
                      styles.imageSlotCard,
                      isDesktop && { width: '48.2%' },
                    ]}
                  >
                    <Image
                      source={currentSource}
                      style={styles.slotPreview}
                      resizeMode="cover"
                    />
                    <Text style={styles.monoEyebrow}>
                      {slot.section.toUpperCase()}
                      {isCustom ? ' · PERSONALIZADA' : ' · ORIGINAL'}
                    </Text>
                    <Text style={styles.editorTitle}>{slot.label}</Text>

                    <TextInput
                      value={imageUrlDrafts[slot.slotKey] || ''}
                      onChangeText={(v) =>
                        setImageUrlDrafts((prev) => ({
                          ...prev,
                          [slot.slotKey]: v,
                        }))
                      }
                      placeholder="URL de imagen (o usa el botón Subir foto)"
                      placeholderTextColor={Theme.colors.textMuted}
                      autoCapitalize="none"
                      style={[styles.input, { marginTop: 8 }]}
                    />

                    <View style={styles.actionRow}>
                      <Pressable
                        disabled={isBusy}
                        onPress={() => handleUploadSlot(slot.slotKey)}
                        style={styles.smallPrimaryBtn}
                      >
                        <Text style={styles.smallPrimaryBtnText}>
                          {isBusy ? 'Procesando...' : 'Subir foto'}
                        </Text>
                      </Pressable>

                      <Pressable
                        disabled={isBusy}
                        onPress={() => handleSaveSlotUrl(slot.slotKey)}
                        style={styles.outlineBtn}
                      >
                        <Text style={styles.outlineBtnText}>Guardar URL</Text>
                      </Pressable>

                      {isCustom && (
                        <Pressable
                          disabled={isBusy}
                          onPress={() => handleResetSlot(slot.slotKey)}
                          style={styles.resetBtn}
                        >
                          <Text style={styles.resetBtnText}>Restaurar</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.background,
  },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Theme.colors.background,
  },
  headerOuter: {
    backgroundColor: Theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
  },
  headerInner: {
    width: '100%',
    maxWidth: Theme.maxWidth,
    alignSelf: 'center',
    height: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adminPill: {
    backgroundColor: Theme.colors.yellow,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
  },
  adminPillText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1,
    color: Theme.colors.navy,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backLink: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: Theme.colors.navy,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Theme.radius.xs,
    backgroundColor: Theme.colors.white,
  },
  outlineBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    color: Theme.colors.navy,
  },
  logoutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  logoutBtnText: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.danger,
  },
  loginScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 48,
  },
  loginCard: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: Theme.colors.white,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    borderTopWidth: 3,
    borderTopColor: Theme.colors.navy,
    padding: 32,
    gap: 18,
  },
  loginTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 28,
    color: Theme.colors.navy,
    letterSpacing: -0.6,
  },
  loginSub: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textBody,
  },
  pageContainer: {
    width: '100%',
    maxWidth: Theme.maxWidth,
    alignSelf: 'center',
    paddingTop: 40,
    paddingBottom: 96,
  },
  monoEyebrow: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    letterSpacing: 1.3,
    color: Theme.colors.textMuted,
    textTransform: 'uppercase',
  },
  pageTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 32,
    color: Theme.colors.navy,
    letterSpacing: -0.9,
    marginTop: 10,
  },
  pageTitleDesktop: {
    fontSize: 44,
    letterSpacing: -1.3,
  },
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 24,
    marginTop: 32,
    marginBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: Theme.colors.hairline,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabItemActive: {
    borderBottomColor: Theme.colors.navy,
  },
  tabLabel: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 14,
    color: Theme.colors.textMuted,
  },
  tabLabelActive: {
    fontFamily: Theme.fonts.bodySemi,
    color: Theme.colors.navy,
  },
  statusBanner: {
    padding: 14,
    marginBottom: 24,
    borderLeftWidth: 3,
  },
  okBanner: {
    backgroundColor: Theme.colors.tealSoft,
    borderLeftColor: Theme.colors.tealDark,
  },
  okBannerText: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  errBanner: {
    backgroundColor: '#FDECEC',
    borderLeftColor: Theme.colors.danger,
    padding: 12,
  },
  errBannerText: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 13,
    color: Theme.colors.danger,
  },
  split: {
    gap: 44,
  },
  splitDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 56,
  },
  splitCol: {
    width: '100%',
    gap: 16,
  },
  sectionHeading: {
    fontFamily: Theme.fonts.display,
    fontSize: 22,
    color: Theme.colors.navy,
    letterSpacing: -0.4,
  },
  sectionSub: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: Theme.colors.textMuted,
    marginBottom: 8,
  },
  blockForm: {
    backgroundColor: Theme.colors.surface,
    padding: 20,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    gap: 18,
    marginTop: 8,
  },
  selectedDateLabel: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.7,
    color: Theme.colors.navy,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  switchTitle: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
  },
  switchSub: {
    fontFamily: Theme.fonts.body,
    fontSize: 12,
    color: Theme.colors.textMuted,
    marginTop: 2,
  },
  rangeBlock: {
    gap: 8,
  },
  pillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timePill: {
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    backgroundColor: Theme.colors.white,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Theme.radius.xs,
  },
  timePillActive: {
    backgroundColor: Theme.colors.navy,
    borderColor: Theme.colors.navy,
  },
  timePillText: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.navy,
  },
  timePillTextActive: {
    color: Theme.colors.white,
    fontFamily: Theme.fonts.monoBold,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 10,
    letterSpacing: 0.9,
    color: Theme.colors.textMuted,
  },
  input: {
    backgroundColor: Theme.colors.white,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    borderRadius: Theme.radius.xs,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  primaryBtn: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: Theme.radius.xs,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Theme.colors.white,
  },
  smallPrimaryBtn: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Theme.radius.xs,
    alignSelf: 'flex-start',
  },
  smallPrimaryBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Theme.colors.white,
  },
  resetBtn: {
    borderWidth: 1,
    borderColor: Theme.colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Theme.radius.xs,
  },
  resetBtnText: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.danger,
  },
  emptyBox: {
    padding: 24,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    backgroundColor: Theme.colors.surface,
  },
  emptyText: {
    fontFamily: Theme.fonts.body,
    fontSize: 14,
    color: Theme.colors.textMuted,
  },
  blocksList: {
    borderTopWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  blockDateTitle: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 15,
    color: Theme.colors.navy,
    textTransform: 'capitalize',
  },
  blockRange: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    color: Theme.colors.danger,
    marginTop: 3,
  },
  blockReason: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    color: Theme.colors.textMuted,
    marginTop: 3,
  },
  deleteBtn: {
    borderWidth: 1,
    borderColor: Theme.colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Theme.radius.xs,
  },
  deleteBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    color: Theme.colors.danger,
  },
  stackSection: {
    gap: 16,
  },
  editorCard: {
    backgroundColor: Theme.colors.white,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    padding: 20,
    gap: 14,
  },
  editorCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  editorTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 18,
    color: Theme.colors.navy,
  },
  editorMeta: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    marginTop: 3,
  },
  inlineFields: {
    gap: 12,
  },
  inlineFieldsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  promoAdminCard: {
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.yellow,
    padding: 24,
    gap: 16,
  },
  previewImg: {
    width: '100%',
    height: 180,
    borderRadius: Theme.radius.xs,
    backgroundColor: Theme.colors.white,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  imagesGrid: {
    gap: 20,
  },
  imagesGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 24,
  },
  imageSlotCard: {
    width: '100%',
    backgroundColor: Theme.colors.white,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    padding: 16,
    gap: 10,
  },
  slotPreview: {
    width: '100%',
    height: 170,
    borderRadius: Theme.radius.xs,
    backgroundColor: Theme.colors.surface,
    marginBottom: 4,
  },
  topActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createBox: {
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.teal,
    padding: 20,
    gap: 16,
  },
  newFormBody: {
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
    paddingTop: 16,
    gap: 14,
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    backgroundColor: Theme.colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  choiceChipActive: {
    backgroundColor: Theme.colors.navy,
    borderColor: Theme.colors.navy,
  },
  choiceChipText: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 13,
    color: Theme.colors.navy,
  },
  choiceChipTextActive: {
    color: Theme.colors.white,
  },
  infoNote: {
    backgroundColor: Theme.colors.tealSoft,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.teal,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  infoNoteText: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
    color: Theme.colors.navy,
  },
  customEditorCard: {
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.pink,
  },
  customPillLabel: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: Theme.colors.pinkDark,
    marginBottom: 4,
  },
  hiddenSection: {
    marginTop: 16,
    backgroundColor: Theme.colors.surface,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    padding: 18,
    gap: 12,
  },
  hiddenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
    paddingTop: 12,
  },
  hiddenTitle: {
    fontFamily: Theme.fonts.displayMedium,
    fontSize: 15,
    color: Theme.colors.textMuted,
  },
  bookingCardConfirmed: {
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.teal,
  },
  bookingCardCancelled: {
    opacity: 0.72,
    borderLeftWidth: 3,
    borderLeftColor: Theme.colors.danger,
  },
  bookingStatusMono: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: Theme.colors.yellowDark,
    marginBottom: 4,
  },
  bookingPriceVal: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 16,
    color: Theme.colors.navy,
  },
  bookingDetailsGrid: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
    paddingTop: 12,
  },
  bookingDateLine: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  bookingCustomerLine: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    color: Theme.colors.textBody,
  },
});
