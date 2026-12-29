import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Theme } from '@/src/theme/theme';
import {
  formatDateISO,
  formatMonthYearES,
  getCalendarWeekKey,
  getStudioTodayISO,
  parseDateISO,
} from '@/src/utils/formatting';

interface BookingCalendarProps {
  selectedDateISO: string;
  highlightedDatesISO?: string[];
  blockedWeekKeys?: Set<string>;
  fullDayBlockedSet?: Set<string>;
  allowSelectingBlocked?: boolean;
  minSelectableDateISO?: string;
  busyDatesSet: Set<string>;
  viewYear: number;
  viewMonth: number;
  onChangeMonth: (year: number, month: number) => void;
  onSelectDate: (iso: string) => void;
}

const WEEKDAY_HEADERS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

export function BookingCalendar({
  selectedDateISO,
  highlightedDatesISO = [],
  blockedWeekKeys,
  fullDayBlockedSet,
  allowSelectingBlocked = false,
  minSelectableDateISO,
  busyDatesSet,
  viewYear,
  viewMonth,
  onChangeMonth,
  onSelectDate,
}: BookingCalendarProps) {
  const todayISO = getStudioTodayISO();
  const today = parseDateISO(todayISO);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  const canGoPrev =
    viewYear > currentYear ||
    (viewYear === currentYear && viewMonth > currentMonth);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  const goPrev = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) onChangeMonth(viewYear - 1, 11);
    else onChangeMonth(viewYear, viewMonth - 1);
  };

  const goNext = () => {
    if (viewMonth === 11) onChangeMonth(viewYear + 1, 0);
    else onChangeMonth(viewYear, viewMonth + 1);
  };

  const secondarySet = new Set(
    highlightedDatesISO.filter((d) => d !== selectedDateISO)
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.monthTitle}>
          {formatMonthYearES(viewYear, viewMonth)}
        </Text>

        <View style={styles.navArrows}>
          <Pressable
            onPress={goPrev}
            disabled={!canGoPrev}
            style={[styles.navBtn, !canGoPrev && styles.navBtnDisabled]}
            accessibilityLabel="Mes anterior"
          >
            <Ionicons
              name="chevron-back"
              size={18}
              color={
                canGoPrev ? Theme.colors.navy : Theme.colors.hairlineStrong
              }
            />
          </Pressable>

          <Pressable
            onPress={goNext}
            style={styles.navBtn}
            accessibilityLabel="Mes siguiente"
          >
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Theme.colors.navy}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAY_HEADERS.map((wd, idx) => (
          <View key={wd} style={styles.weekCell}>
            <Text
              style={[styles.weekLabel, idx === 0 && styles.weekLabelSunday]}
            >
              {wd}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((day, index) => {
          if (day === null) {
            return <View key={`empty-${index}`} style={styles.dayCell} />;
          }

          const dateObj = new Date(viewYear, viewMonth, day);
          const iso = formatDateISO(dateObj);
          const isSunday = dateObj.getDay() === 0;
          const isPast = iso < todayISO;
          const isBeforeMinDate = Boolean(
            minSelectableDateISO && iso < minSelectableDateISO
          );
          const isFullBlocked = Boolean(fullDayBlockedSet?.has(iso));
          const isSecondarySelected = secondarySet.has(iso);
          const isWeekTaken =
            !isSecondarySelected &&
            Boolean(blockedWeekKeys?.has(getCalendarWeekKey(iso)));
          const disabled =
            isSunday ||
            isPast ||
            isBeforeMinDate ||
            isWeekTaken ||
            (isFullBlocked && !allowSelectingBlocked);
          const isSelected = iso === selectedDateISO;
          const isToday = iso === todayISO;
          const hasBookings = busyDatesSet.has(iso) && !isFullBlocked;

          return (
            <View key={iso} style={styles.dayCell}>
              <Pressable
                disabled={disabled || isSecondarySelected}
                onPress={() => onSelectDate(iso)}
                style={({ pressed }) => [
                  styles.dayTile,
                  isToday && !isSelected && !isSecondarySelected && styles.dayToday,
                  isFullBlocked && !isSelected && styles.dayBlocked,
                  isSecondarySelected && styles.daySecondary,
                  isSelected && styles.daySelected,
                  disabled && !isFullBlocked && styles.dayDisabled,
                  pressed && !disabled && !isSecondarySelected && { opacity: 0.72 },
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    disabled && styles.dayTextDisabled,
                    isFullBlocked && !isSelected && styles.dayTextBlocked,
                    isSecondarySelected && styles.dayTextSecondary,
                    isSelected && styles.dayTextSelected,
                  ]}
                >
                  {day}
                </Text>
                {hasBookings && !disabled && (
                  <View
                    style={[
                      styles.busyBar,
                      isSelected && { backgroundColor: Theme.colors.yellow },
                    ]}
                  />
                )}
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendSwatch,
              { backgroundColor: Theme.colors.navy },
            ]}
          />
          <Text style={styles.legendText}>Día activo</Text>
        </View>
        {highlightedDatesISO.length > 0 && (
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendSwatch,
                {
                  backgroundColor: Theme.colors.pinkSoft,
                  borderWidth: 1,
                  borderColor: Theme.colors.pink,
                },
              ]}
            />
            <Text style={styles.legendText}>Otra sesión elegida</Text>
          </View>
        )}
        <View style={styles.legendItem}>
          <View
            style={[styles.legendBar, { backgroundColor: Theme.colors.teal }]}
          />
          <Text style={styles.legendText}>Con reservas</Text>
        </View>
        {fullDayBlockedSet && fullDayBlockedSet.size > 0 && (
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendSwatch,
                {
                  backgroundColor: '#FDECEC',
                  borderWidth: 1,
                  borderColor: Theme.colors.danger,
                },
              ]}
            />
            <Text style={styles.legendText}>No disponible</Text>
          </View>
        )}
        <Text style={styles.legendClosed}>DOMINGOS CERRADO</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
    paddingVertical: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  monthTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 20,
    color: Theme.colors.navy,
    letterSpacing: -0.4,
  },
  navArrows: {
    flexDirection: 'row',
    gap: 10,
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: Theme.radius.xs,
    borderWidth: 1,
    borderColor: Theme.colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: {
    opacity: 0.35,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  weekCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  weekLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.textMuted,
    letterSpacing: 0.8,
  },
  weekLabelSunday: {
    color: Theme.colors.danger,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  dayTile: {
    width: 42,
    height: 42,
    borderRadius: Theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: {
    borderWidth: 1,
    borderColor: Theme.colors.teal,
  },
  daySecondary: {
    backgroundColor: Theme.colors.pinkSoft,
    borderWidth: 1,
    borderColor: Theme.colors.pink,
  },
  daySelected: {
    backgroundColor: Theme.colors.navy,
  },
  dayBlocked: {
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: 'rgba(217, 63, 74, 0.35)',
  },
  dayDisabled: {
    opacity: 0.24,
  },
  dayText: {
    fontFamily: Theme.fonts.mono,
    fontSize: 13,
    color: Theme.colors.navy,
  },
  dayTextDisabled: {
    color: Theme.colors.textMuted,
  },
  dayTextBlocked: {
    color: Theme.colors.danger,
    textDecorationLine: 'line-through',
  },
  dayTextSecondary: {
    color: Theme.colors.pinkDark,
    fontFamily: Theme.fonts.monoBold,
  },
  dayTextSelected: {
    color: Theme.colors.white,
    fontFamily: Theme.fonts.monoBold,
  },
  busyBar: {
    width: 14,
    height: 2.5,
    backgroundColor: Theme.colors.teal,
    marginTop: 3,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 16,
    marginTop: 22,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  legendBar: {
    width: 14,
    height: 3,
  },
  legendText: {
    fontFamily: Theme.fonts.body,
    fontSize: 12,
    color: Theme.colors.textMuted,
  },
  legendClosed: {
    fontFamily: Theme.fonts.mono,
    fontSize: 11,
    color: Theme.colors.danger,
    letterSpacing: 0.5,
  },
});
