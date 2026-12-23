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

export function getFirstOpenDateISO(): string {
  const now = new Date();
  const currentMinuteWithBuffer = now.getHours() * 60 + now.getMinutes() + 90;

  for (let i = 0; i < 14; i++) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i
    );
    const iso = formatDateISO(candidate);
    const hours = getStudioHoursForDate(iso);
    if (!hours) continue;
    // If checking today, skip to next open day when no 1-hour slot remains
    if (i === 0 && currentMinuteWithBuffer > hours.closeMinute) {
      continue;
    }
    return iso;
  }
  return formatDateISO(now);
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
