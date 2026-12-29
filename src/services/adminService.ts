import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { ServiceCategory, SpacePhotoTag } from '@/src/data/studioData';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';

export const ADMIN_SESSION_MAX_MS = 30 * 60 * 1000; // 30 minutos máximo
const ADMIN_LOGIN_AT_KEY = 'quarto_admin_login_at_v1';

async function saveAdminLoginAt(timestampMs: number): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem(ADMIN_LOGIN_AT_KEY, String(timestampMs));
    } else {
      await AsyncStorage.setItem(ADMIN_LOGIN_AT_KEY, String(timestampMs));
    }
  } catch {
    // Ignore storage errors
  }
}

async function readAdminLoginAt(): Promise<number | null> {
  try {
    const raw =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.localStorage.getItem(ADMIN_LOGIN_AT_KEY)
        : await AsyncStorage.getItem(ADMIN_LOGIN_AT_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

async function clearAdminLoginAt(): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.removeItem(ADMIN_LOGIN_AT_KEY);
    } else {
      await AsyncStorage.removeItem(ADMIN_LOGIN_AT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function getAdminSessionRemainingMs(): Promise<number> {
  const loginAt = await readAdminLoginAt();
  if (!loginAt) return 0;
  return Math.max(0, ADMIN_SESSION_MAX_MS - (Date.now() - loginAt));
}

export interface BlockedDateRow {
  id: string;
  block_date: string; // YYYY-MM-DD
  start_minute: number;
  end_minute: number;
  full_day: boolean;
  reason: string;
  created_at: string;
}

export interface AdminBookingAddon {
  id?: string;
  name: string;
  quantity: number;
  unitPriceRD?: number;
  chargeType?: 'hourly' | 'flat';
  lineTotalRD: number;
}

export interface AdminBookingRow {
  id: string;
  booking_code: string;
  service_category: ServiceCategory;
  plan_id: string;
  plan_name: string;
  billing_unit: 'hour' | 'month';
  booking_date: string; // YYYY-MM-DD
  start_minute: number;
  end_minute: number;
  duration_hours: number;
  session_index: number;
  total_sessions: number;
  addons: AdminBookingAddon[] | null;
  subtotal_rd: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  notes: string;
  status: 'pending_deposit' | 'confirmed' | 'cancelled';
  created_at: string;
}

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado en el archivo .env.');
  }
  return supabase;
}

export async function getAdminSession(): Promise<{
  session: Session | null;
  expired: boolean;
  remainingMs: number;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { session: null, expired: false, remainingMs: 0 };
  }
  const { data } = await supabase.auth.getSession();
  const current = data.session ?? null;
  if (!current) {
    await clearAdminLoginAt();
    return { session: null, expired: false, remainingMs: 0 };
  }

  const remainingMs = await getAdminSessionRemainingMs();
  if (remainingMs <= 0) {
    await supabase.auth.signOut();
    await clearAdminLoginAt();
    return { session: null, expired: true, remainingMs: 0 };
  }

  return { session: current, expired: false, remainingMs };
}

export async function signInAdmin(
  email: string,
  password: string
): Promise<Session> {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.session) {
    throw new Error(
      error?.message || 'Credenciales incorrectas. Verifica correo y contraseña.'
    );
  }
  await saveAdminLoginAt(Date.now());
  return data.session;
}

export async function signOutAdmin(): Promise<void> {
  await clearAdminLoginAt();
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}

export async function listBlockedDates(): Promise<BlockedDateRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('blocked_dates')
    .select(
      'id, block_date, start_minute, end_minute, full_day, reason, created_at'
    )
    .order('block_date', { ascending: true })
    .order('start_minute', { ascending: true });

  if (error) {
    throw new Error(
      `No se pudieron cargar las fechas bloqueadas: ${error.message}`
    );
  }
  return (data || []) as BlockedDateRow[];
}

export async function addBlockedDate(input: {
  blockDate: string;
  fullDay: boolean;
  startMinute?: number;
  endMinute?: number;
  reason?: string;
}): Promise<BlockedDateRow> {
  const client = requireSupabase();
  const start = input.fullDay ? 510 : input.startMinute ?? 510;
  const end = input.fullDay ? 1200 : input.endMinute ?? 1200;

  if (end <= start) {
    throw new Error('La hora de fin debe ser mayor a la hora de inicio.');
  }

  const { data, error } = await client
    .from('blocked_dates')
    .insert({
      block_date: input.blockDate,
      full_day: input.fullDay,
      start_minute: start,
      end_minute: end,
      reason: (input.reason || '').trim(),
    })
    .select(
      'id, block_date, start_minute, end_minute, full_day, reason, created_at'
    )
    .single();

  if (error || !data) {
    throw new Error(`No se pudo bloquear la fecha: ${error?.message || 'Error'}`);
  }
  return data as BlockedDateRow;
}

export async function deleteBlockedDate(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('blocked_dates').delete().eq('id', id);
  if (error) {
    throw new Error(`No se pudo eliminar el bloqueo: ${error.message}`);
  }
}

export async function listAdminBookings(): Promise<AdminBookingRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('bookings')
    .select(
      'id, booking_code, service_category, plan_id, plan_name, billing_unit, booking_date, start_minute, end_minute, duration_hours, session_index, total_sessions, addons, subtotal_rd, customer_name, customer_phone, customer_email, notes, status, created_at'
    )
    .order('booking_date', { ascending: false })
    .order('start_minute', { ascending: true });

  if (error) {
    throw new Error(`No se pudieron cargar las reservas: ${error.message}`);
  }
  return (data || []) as AdminBookingRow[];
}

export async function updateBookingStatus(
  bookingCode: string,
  status: 'pending_deposit' | 'confirmed' | 'cancelled'
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('bookings')
    .update({ status })
    .eq('booking_code', bookingCode);
  if (error) {
    throw new Error(
      `No se pudo actualizar el estado de la reserva: ${error.message}`
    );
  }
}

export async function deleteBookingByCode(bookingCode: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('bookings')
    .delete()
    .eq('booking_code', bookingCode);
  if (error) {
    throw new Error(`No se pudo eliminar la reserva: ${error.message}`);
  }
}

export async function upsertPlanOverride(input: {
  planId: string;
  priceRD: number;
  originalPriceRD: number | null;
  badge: string | null;
  hidden?: boolean;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('plan_overrides').upsert({
    plan_id: input.planId,
    price_rd: Math.max(0, Math.round(input.priceRD)),
    original_price_rd:
      input.originalPriceRD && input.originalPriceRD > input.priceRD
        ? Math.round(input.originalPriceRD)
        : null,
    badge: input.badge !== null ? input.badge.trim() : null,
    hidden: Boolean(input.hidden),
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`No se pudo guardar el precio: ${error.message}`);
  }
}

export async function setBasePlanHidden(input: {
  planId: string;
  hidden: boolean;
  priceRD: number;
  originalPriceRD?: number | null;
  badge?: string | null;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('plan_overrides').upsert({
    plan_id: input.planId,
    price_rd: Math.max(0, Math.round(input.priceRD)),
    original_price_rd: input.originalPriceRD ?? null,
    badge: input.badge ?? null,
    hidden: input.hidden,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`No se pudo actualizar la visibilidad del plan: ${error.message}`);
  }
}

export async function deletePlanOverride(planId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('plan_overrides')
    .delete()
    .eq('plan_id', planId);
  if (error) {
    throw new Error(`No se pudo restaurar el plan: ${error.message}`);
  }
}

export async function createCustomPlan(input: {
  category: ServiceCategory;
  name: string;
  tagline: string;
  priceRD: number;
  originalPriceRD: number | null;
  billingUnit: 'hour' | 'month';
  minHours: number;
  maxHours: number;
  includes: string[];
  badge: string | null;
  accentColor: string;
}): Promise<void> {
  const client = requireSupabase();
  const id = `custom-plan-${Date.now()}`;
  const minH = input.billingUnit === 'month' ? 1 : Math.max(1, Math.min(12, input.minHours));
  const maxH = input.billingUnit === 'month' ? 1 : Math.max(minH, Math.min(12, input.maxHours));

  const { error } = await client.from('custom_plans').insert({
    id,
    category: input.category,
    name: input.name.trim(),
    tagline: input.tagline.trim(),
    price_rd: Math.max(0, Math.round(input.priceRD)),
    original_price_rd:
      input.originalPriceRD && input.originalPriceRD > input.priceRD
        ? Math.round(input.originalPriceRD)
        : null,
    billing_unit: input.billingUnit,
    min_hours: minH,
    max_hours: maxH,
    includes: input.includes,
    badge: input.badge?.trim() || null,
    accent_color: input.accentColor,
  });

  if (error) {
    throw new Error(`No se pudo crear la tarifa: ${error.message}`);
  }
}

export async function updateCustomPlan(input: {
  id: string;
  priceRD: number;
  originalPriceRD: number | null;
  badge: string | null;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('custom_plans')
    .update({
      price_rd: Math.max(0, Math.round(input.priceRD)),
      original_price_rd:
        input.originalPriceRD && input.originalPriceRD > input.priceRD
          ? Math.round(input.originalPriceRD)
          : null,
      badge: input.badge?.trim() || null,
    })
    .eq('id', input.id);

  if (error) {
    throw new Error(`No se pudo actualizar la tarifa: ${error.message}`);
  }
}

export async function deleteCustomPlan(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('custom_plans').delete().eq('id', id);
  if (error) {
    throw new Error(`No se pudo eliminar la tarifa: ${error.message}`);
  }
}

export async function upsertAddonOverride(input: {
  addonId: string;
  priceRD: number;
  originalPriceRD: number | null;
  hidden?: boolean;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('addon_overrides').upsert({
    addon_id: input.addonId,
    price_rd: Math.max(0, Math.round(input.priceRD)),
    original_price_rd:
      input.originalPriceRD && input.originalPriceRD > input.priceRD
        ? Math.round(input.originalPriceRD)
        : null,
    hidden: Boolean(input.hidden),
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`No se pudo guardar el adicional: ${error.message}`);
  }
}

export async function setBaseAddonHidden(input: {
  addonId: string;
  hidden: boolean;
  priceRD: number;
  originalPriceRD?: number | null;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('addon_overrides').upsert({
    addon_id: input.addonId,
    price_rd: Math.max(0, Math.round(input.priceRD)),
    original_price_rd: input.originalPriceRD ?? null,
    hidden: input.hidden,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(
      `No se pudo actualizar la visibilidad del adicional: ${error.message}`
    );
  }
}

export async function deleteAddonOverride(addonId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('addon_overrides')
    .delete()
    .eq('addon_id', addonId);
  if (error) {
    throw new Error(`No se pudo restaurar el adicional: ${error.message}`);
  }
}

export async function createCustomAddon(input: {
  name: string;
  priceRD: number;
  originalPriceRD: number | null;
  chargeType: 'hourly' | 'flat';
  note: string;
}): Promise<void> {
  const client = requireSupabase();
  const id = `custom-addon-${Date.now()}`;
  const { error } = await client.from('custom_addons').insert({
    id,
    name: input.name.trim(),
    price_rd: Math.max(0, Math.round(input.priceRD)),
    original_price_rd:
      input.originalPriceRD && input.originalPriceRD > input.priceRD
        ? Math.round(input.originalPriceRD)
        : null,
    charge_type: input.chargeType,
    note: input.note.trim(),
  });
  if (error) {
    throw new Error(`No se pudo crear el adicional: ${error.message}`);
  }
}

export async function updateCustomAddon(input: {
  id: string;
  priceRD: number;
  originalPriceRD: number | null;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('custom_addons')
    .update({
      price_rd: Math.max(0, Math.round(input.priceRD)),
      original_price_rd:
        input.originalPriceRD && input.originalPriceRD > input.priceRD
          ? Math.round(input.originalPriceRD)
          : null,
    })
    .eq('id', input.id);
  if (error) {
    throw new Error(`No se pudo actualizar el adicional: ${error.message}`);
  }
}

export async function deleteCustomAddon(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('custom_addons').delete().eq('id', id);
  if (error) {
    throw new Error(`No se pudo eliminar el adicional: ${error.message}`);
  }
}

export async function upsertSiteImage(input: {
  slotKey: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  active?: boolean;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('site_images').upsert({
    slot_key: input.slotKey,
    image_url: input.imageUrl.trim(),
    title: (input.title ?? '').trim(),
    subtitle: (input.subtitle ?? '').trim(),
    cta_label: (input.ctaLabel ?? '').trim(),
    active: input.active ?? true,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`No se pudo guardar la imagen: ${error.message}`);
  }
}

export async function deleteSiteImage(slotKey: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('site_images')
    .delete()
    .eq('slot_key', slotKey);
  if (error) {
    throw new Error(`No se pudo restaurar la imagen: ${error.message}`);
  }
}

export async function createCustomSpacePhoto(input: {
  title: string;
  area: string;
  tag: SpacePhotoTag;
  description: string;
  imageUrl: string;
}): Promise<void> {
  const client = requireSupabase();
  const id = `space-photo-${Date.now()}`;
  const { error } = await client.from('custom_space_photos').insert({
    id,
    title: input.title.trim(),
    area: input.area.trim(),
    tag: input.tag,
    description: input.description.trim(),
    image_url: input.imageUrl.trim(),
  });
  if (error) {
    throw new Error(
      `No se pudo agregar la foto a El Espacio: ${error.message}`
    );
  }
}

export async function deleteCustomSpacePhoto(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('custom_space_photos')
    .delete()
    .eq('id', id);
  if (error) {
    throw new Error(`No se pudo eliminar la foto: ${error.message}`);
  }
}

export async function uploadStudioImageFile(
  file: File,
  slotKey: string
): Promise<string> {
  const client = requireSupabase();
  const extRaw = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const ext = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extRaw)
    ? extRaw
    : 'jpg';
  const safeSlot = slotKey.replace(/[^a-z0-9_-]/gi, '_');
  const filePath = `${safeSlot}-${Date.now()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from('studio-media')
    .upload(filePath, file, {
      contentType: file.type || 'image/jpeg',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(
      `No se pudo subir la imagen a Storage: ${uploadError.message}`
    );
  }

  const { data } = client.storage.from('studio-media').getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('No se pudo obtener la URL pública de la imagen subida.');
  }
  return data.publicUrl;
}
