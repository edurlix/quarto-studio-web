import { STUDIO_INFO } from '@/src/data/studioData';

export function formatRD(amount: number): string {
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `RD$${formatted}`;
}

export function formatMinuteTo12h(totalMinutes: number): string {
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minStr = minutes.toString().padStart(2, '0');
  return `${hours12}:${minStr} ${period}`;
}

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseDateISO(iso);
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
}

const WEEKDAYS_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const MONTHS_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export function formatDateHumanES(iso: string): string {
  const d = parseDateISO(iso);
  return `${WEEKDAYS_ES[d.getDay()]} ${d.getDate()} de ${MONTHS_ES[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShortES(iso: string): string {
  const d = parseDateISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT_ES[d.getMonth()]}`;
}

const WEEKDAYS_SHORT_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function formatDateCompactES(iso: string): string {
  const d = parseDateISO(iso);
  return `${WEEKDAYS_SHORT_ES[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT_ES[d.getMonth()]}`;
}

/**
 * Returns the ISO date (YYYY-MM-DD) of the Monday starting the calendar week
 * containing `iso`. Used to enforce at most 1 session per calendar week.
 */
export function getCalendarWeekKey(iso: string): string {
  const d = parseDateISO(iso);
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return formatDateISO(d);
}

export function formatMonthYearES(year: number, monthIndex: number): string {
  const month = MONTHS_ES[monthIndex];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${year}`;
}

export function getStudioHoursForDate(iso: string): {
  openMinute: number;
  closeMinute: number;
} | null {
  const day = parseDateISO(iso).getDay();
  if (day === 0) return null; // Domingo cerrado
  if (day === 6) return STUDIO_INFO.hoursByDay.saturday;
  return STUDIO_INFO.hoursByDay.weekday;
}

/** Clientes deben reservar con al menos 24 horas de anticipación. */
export const BOOKING_LEAD_TIME_HOURS = 24;
export const BOOKING_LEAD_TIME_MS = BOOKING_LEAD_TIME_HOURS * 60 * 60 * 1000;

/** Santo Domingo no cambia de horario: siempre UTC-4. */
const STUDIO_UTC_OFFSET_HOURS = 4;

export function getStudioTodayISO(nowMs: number = Date.now()): string {
  const studio = new Date(nowMs - STUDIO_UTC_OFFSET_HOURS * 60 * 60 * 1000);
  const year = studio.getUTCFullYear();
  const month = (studio.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = studio.getUTCDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getStudioSessionStartMs(
  dateISO: string,
  startMinute: number
): number {
  const [year, month, day] = dateISO.split('-').map(Number);
  const hours = Math.floor(startMinute / 60);
  const minutes = startMinute % 60;
  return Date.UTC(
    year,
    (month || 1) - 1,
    day || 1,
    hours + STUDIO_UTC_OFFSET_HOURS,
    minutes,
    0,
    0
  );
}

export function isBeforeBookingLeadTime(
  dateISO: string,
  startMinute: number,
  nowMs: number = Date.now(),
  leadTimeMs: number = BOOKING_LEAD_TIME_MS
): boolean {
  return getStudioSessionStartMs(dateISO, startMinute) < nowMs + leadTimeMs;
}

export function getFirstOpenDateISO(
  leadTimeMs: number = BOOKING_LEAD_TIME_MS
): string {
  const todayISO = getStudioTodayISO();

  for (let i = 0; i < 21; i++) {
    const iso = addDaysISO(todayISO, i);
    const hours = getStudioHoursForDate(iso);
    if (!hours) continue;

    const lastOneHourStart = hours.closeMinute - 60;
    if (!isBeforeBookingLeadTime(iso, lastOneHourStart, Date.now(), leadTimeMs)) {
      return iso;
    }
  }
  return todayISO;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${STUDIO_INFO.whatsappDigits}?text=${encodeURIComponent(
    message
  )}`;
}

export function buildMailtoUrl(subject: string, body: string): string {
  return `mailto:${STUDIO_INFO.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function buildMapsUrl(): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    STUDIO_INFO.mapsQuery
  )}`;
}
