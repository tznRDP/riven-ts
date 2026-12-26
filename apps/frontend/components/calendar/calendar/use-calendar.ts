import { DateTime, Info, Settings } from "luxon";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { getCurrentMonthInterval } from "../utilities/get-current-month-interval";

export interface CalendarMonth {
  month: number;
  year: number;
}

const toFirstDay = (month: CalendarMonth) =>
  DateTime.fromObject(month).startOf("month", { useLocaleWeeks: true });

/**
 * The month a calendar shows, and everything about its days.
 *
 * @param month The month in the page's address. Defaults to the current month
 */
export function useCalendar(month?: CalendarMonth) {
  const router = useRouter();
  const today = DateTime.local();
  const currentMonth = today.startOf("month", { useLocaleWeeks: true });

  const [selectedMonth, setSelectedMonth] = useState(() =>
    month ? toFirstDay(month) : currentMonth,
  );
  const [monthInAddress, setMonthInAddress] = useState(month);

  // Going back or forward in the browser goes to another month as well
  if (
    month &&
    (month.month !== monthInAddress?.month ||
      month.year !== monthInAddress.year)
  ) {
    setMonthInAddress(month);
    setSelectedMonth(toFirstDay(month));
  }

  useEffect(() => {
    setSelectedMonth(selectedMonth.setLocale(Settings.defaultLocale));
  }, [Settings.defaultLocale]);

  const currentMonthDays = getCurrentMonthInterval(selectedMonth).splitBy({
    days: 1,
  });

  function isToday(date: DateTime) {
    return date.hasSame(today, "day");
  }

  function isCurrentMonth(date: DateTime) {
    return date.hasSame(selectedMonth, "month");
  }

  const dayNames = useMemo(() => {
    const names = Info.weekdays("short");
    const startOfWeek = Info.getStartOfWeek();

    return [
      ...names.slice(startOfWeek - 1),
      ...names.slice(0, startOfWeek - 1),
    ];
  }, [Settings.defaultLocale]);

  function goToMonth(newMonth: DateTime) {
    if (newMonth.hasSame(selectedMonth, "month")) {
      return;
    }

    setSelectedMonth(newMonth);

    router.push(
      `/calendar?month=${newMonth.month.toString()}&year=${newMonth.year.toString()}`,
    );
  }

  function resetToToday() {
    goToMonth(currentMonth);
  }

  return {
    selectedMonth,
    goToMonth,
    dayNames,
    currentMonthDays,
    isToday,
    isCurrentMonth,
    resetToToday,
  };
}
