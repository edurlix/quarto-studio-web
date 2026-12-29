import type { ServiceCategory, StudioPlan } from '@/src/data/studioData';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import {
  BOOKING_LEAD_TIME_HOURS,
  getCalendarWeekKey,
  getStudioHoursForDate,
  isBeforeBookingLeadTime,
} from '@/src/utils/formatting';

export interface BookedSlot {
  booking_date: string; // YYYY-MM-DD
  start_minute: number;
  end_minute: number;
}

export interface BookingSession {
  booking_date: string; // YYYY-MM-DD
  start_minute: number;
  end_minute: number;
}

export interface SelectedAddonItem {
  id: string;
  name: string;
  quantity: number;
  unitPriceRD: number;
  chargeType: 'hourly' | 'flat';
  lineTotalRD: number;
}

export interface CreateBookingInput {
  serviceCategory: ServiceCategory;
  plan: StudioPlan;
  sessions: BookingSession[]; // 1 session for hourly, 4 sessions (1 per calendar week) for monthly
  durationHours: number;
  addons: SelectedAddonItem[];
  subtotalRD: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  notes: string;
}

export interface SavedBooking {
  bookingCode: string;
  serviceCategory: ServiceCategory;
  planId: string;
  planName: string;
  billingUnit: 'hour' | 'month';
  sessions: BookingSession[];
  durationHours: number;
  addons: SelectedAddonItem[];
  subtotalRD: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  notes: string;
  status: 'pending_deposit' | 'confirmed' | 'cancelled';
  createdAt: string;
  emailSent: boolean;
  emailNote?: string;
}

function generateBookingCode(): string {
  const now = new Date();
  const yy = now.getFullYear().toString().slice(-2);
  const mm = (now.getMonth() + 1).toString().padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `QS-${yy}${mm}-${rand}`;
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isSlotAvailableForDate(
  dateISO: string,
  startMinute: number,
  durationHours: number,
  bookedSlots: BookedSlot[]
): {
  available: boolean;
  status: 'available' | 'past' | 'occupied' | 'closed';
  reason?: string;
} {
  const endMinute = startMinute + durationHours * 60;

  const hours = getStudioHoursForDate(dateISO);
  if (!hours) {
    return {
      available: false,
      status: 'closed',
      reason: 'El estudio permanece cerrado los domingos.',
    };
  }
  if (startMinute < hours.openMinute || endMinute > hours.closeMinute) {
    return {
      available: false,
      status: 'closed',
      reason: 'El bloque excede el horario de cierre del estudio.',
    };
  }
  if (isBeforeBookingLeadTime(dateISO, startMinute)) {
    return {
      available: false,
      status: 'past',
      reason: `Las sesiones se reservan con al menos ${BOOKING_LEAD_TIME_HOURS} horas de anticipación.`,
    };
  }

  for (const slot of bookedSlots) {
    if (slot.booking_date !== dateISO) continue;
    if (
      intervalsOverlap(startMinute, endMinute, slot.start_minute, slot.end_minute)
    ) {
      return {
        available: false,
        status: 'occupied',
        reason: 'Horario ocupado.',
      };
    }
  }

  return { available: true, status: 'available' };
}

export function generateCandidateStartMinutes(
  dateISO: string,
  durationHours: number
): number[] {
  const hours = getStudioHoursForDate(dateISO);
  if (!hours) return [];
  const durationMinutes = durationHours * 60;
  const starts: number[] = [];

  for (
    let m = hours.openMinute;
    m + durationMinutes <= hours.closeMinute;
    m += 30
  ) {
    starts.push(m);
  }
  return starts;
}

export async function fetchBookedSlots(
  startDateISO: string,
  endDateISO: string
): Promise<{ slots: BookedSlot[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      slots: [],
      error: 'No se pudo conectar con Supabase. Verifica tu configuración.',
    };
  }

  const { data, error } = await supabase.rpc('get_booked_slots', {
    p_start_date: startDateISO,
    p_end_date: endDateISO,
  });

  if (error || !Array.isArray(data)) {
    return {
      slots: [],
      error:
        error?.message ||
        'No se pudo cargar la disponibilidad del calendario. Intenta nuevamente.',
    };
  }

  return {
    slots: data.map((row: BookedSlot) => ({
      booking_date: row.booking_date,
      start_minute: Number(row.start_minute),
      end_minute: Number(row.end_minute),
    })),
  };
}

function validateMonthlyCalendarWeeks(sessions: BookingSession[]): void {
  const weekKeys = new Set<string>();
  for (const s of sessions) {
    const wk = getCalendarWeekKey(s.booking_date);
    if (weekKeys.has(wk)) {
      throw new Error(
        'En los planes mensuales solo puedes programar 1 sesión por semana calendario.'
      );
    }
    weekKeys.add(wk);
  }
}

export async function createBooking(
  input: CreateBookingInput
): Promise<SavedBooking> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'El servicio de reservas no está disponible en este momento. Contáctanos por WhatsApp para apartar tu horario.'
    );
  }

  const bookingCode = generateBookingCode();
  const createdAt = new Date().toISOString();

  // Sort sessions chronologically
  const sortedSessions = [...input.sessions].sort(
    (a, b) =>
      a.booking_date.localeCompare(b.booking_date) ||
      a.start_minute - b.start_minute
  );

  if (input.plan.billingUnit === 'month') {
    if (sortedSessions.length !== (input.plan.weeklySessions ?? 4)) {
      throw new Error(
        'Selecciona las 4 sesiones (1 por semana calendario) para completar tu membresía.'
      );
    }
    validateMonthlyCalendarWeeks(sortedSessions);
  }

  for (const session of sortedSessions) {
    if (isBeforeBookingLeadTime(session.booking_date, session.start_minute)) {
      throw new Error(
        `Las sesiones se reservan con al menos ${BOOKING_LEAD_TIME_HOURS} horas de anticipación.`
      );
    }
  }

  const { error: rpcError } = await supabase.rpc('create_booking_batch', {
    p_booking_code: bookingCode,
    p_service_category: input.serviceCategory,
    p_plan_id: input.plan.id,
    p_plan_name: input.plan.name,
    p_billing_unit: input.plan.billingUnit,
    p_sessions: sortedSessions,
    p_duration_hours: input.durationHours,
    p_addons: input.addons,
    p_subtotal_rd: input.subtotalRD,
    p_customer_name: input.customerName.trim(),
    p_customer_phone: input.customerPhone.trim(),
    p_customer_email: input.customerEmail.trim(),
    p_notes: input.notes.trim(),
  });

  if (rpcError) {
    const msg = rpcError.message || '';
    if (
      msg.toLowerCase().includes('bookings_no_overlap') ||
      msg.toLowerCase().includes('overlap') ||
      rpcError.code === '23P01'
    ) {
      throw new Error(
        'Al menos uno de los horarios seleccionados acaba de ser reservado por otra persona. Por favor elige otro bloque disponible.'
      );
    }
    throw new Error(
      `No se pudo guardar la reserva en Supabase: ${rpcError.message}`
    );
  }

  let emailSent = false;
  let emailNote: string | undefined;
  try {
    const { error: fnError } = await supabase.functions.invoke(
      'notify-booking',
      {
        body: { bookingCode },
      }
    );
    if (fnError) {
      emailNote =
        'Reserva bloqueada en calendario. Activa la Edge Function notify-booking para el correo automático.';
    } else {
      emailSent = true;
    }
  } catch {
    emailNote =
      'Reserva bloqueada en calendario. No se pudo contactar la función de correo.';
  }

  return {
    bookingCode,
    serviceCategory: input.serviceCategory,
    planId: input.plan.id,
    planName: input.plan.name,
    billingUnit: input.plan.billingUnit,
    sessions: sortedSessions,
    durationHours: input.durationHours,
    addons: input.addons,
    subtotalRD: input.subtotalRD,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    customerEmail: input.customerEmail.trim(),
    notes: input.notes.trim(),
    status: 'pending_deposit',
    createdAt,
    emailSent,
    emailNote,
  };
}
