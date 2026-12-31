import { useFormat } from '@/hooks/use-format'
import { dayBefore, isWholeMonth } from '@/lib/sales-period'
import type { PeriodRange } from '@/lib/sales-period'

// The names of the columns of a period: nameOf is the whole one, such as
// "7 Dec 2026 – 13 Dec 2026", and labelOf the short one below the chart
export function useColumnNames({ bounds, unit }: PeriodRange) {
  const {
    formatDate,
    formatDateTime,
    formatDayMonth,
    formatMonth,
    formatMonthYear,
    formatTime,
  } = useFormat()

  const nameOf = (index: number) => {
    const [start, end] = [bounds[index], bounds[index + 1]]
    if (unit === 'hour') return `${formatDateTime(start)} – ${formatTime(end)}`
    if (unit === 'day') return formatDate(start)
    if (unit === 'month' && isWholeMonth(start, end)) {
      return formatMonthYear(start)
    }
    const last = dayBefore(end)
    return start < last
      ? `${formatDate(start)} – ${formatDate(last)}`
      : formatDate(start)
  }

  const format = {
    hour: formatTime,
    day: formatDayMonth,
    week: formatDayMonth,
    month: formatMonth,
  }[unit]
  const labelOf = (index: number) => format(bounds[index])

  return { nameOf, labelOf }
}
