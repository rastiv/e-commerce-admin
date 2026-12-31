import { useEffect, useId, useRef, useState } from 'react'
import { ChartSpline } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormat } from '@/hooks/use-format'
import { useMoney } from '@/hooks/use-money'
import { dayBefore, isWholeMonth } from '@/lib/sales-period'
import { SectionCard } from '../common/section-card'
import { axisTicks } from './chart-scale'
import { SalesLine } from './sales-line'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { SalesColumn } from '@/types/dashboard'
import type { PeriodRange } from '@/lib/sales-period'

// All in pixels, as the chart is drawn at the width it has
const HEIGHT = 280
// The least room above the highest line of the axis, and what the amount above
// the highest point needs
const MIN_TOP = 8
const PEAK_SPACE = 30
// About the width of a digit on the axis, and the space after the text
const DIGIT_WIDTH = 6
const AXIS_GAP = 12
// Room for the glow of the last point
const RIGHT = 16
const LABELS_HEIGHT = 30
const LABEL_SPACE = 60
const TOOLTIP_WIDTH = 184
const TOOLTIP_HEIGHT = 92

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setWidth(contentRect.width),
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max))

type SalesChartProps = { columns: Array<SalesColumn>; range: PeriodRange }

// Sales over time, a glowing line with one point for each hour, day, week or
// month, over a dashed one at the average, from which it unfolds. Pointing at
// it, or the arrow keys, shows the amount of a point.
// Screen readers get the same numbers as a table.
export function SalesChart({ columns, range }: SalesChartProps) {
  const { t } = useTranslation('dashboard')
  const { formatMoney, formatMoneyShort } = useMoney()
  const {
    formatDate,
    formatDateTime,
    formatDayMonth,
    formatMonth,
    formatMonthYear,
    formatTime,
  } = useFormat()
  const { ref, width } = useWidth()
  const id = useId()
  const [active, setActive] = useState<number | null>(null)

  const isActive = active !== null
  useEffect(() => {
    if (!isActive) return
    const handleOutside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) setActive(null)
    }
    document.addEventListener('pointerdown', handleOutside)
    return () => document.removeEventListener('pointerdown', handleOutside)
  }, [isActive, ref])

  const { bounds, unit } = range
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
  const labelOf = {
    hour: formatTime,
    day: formatDayMonth,
    week: formatDayMonth,
    month: formatMonth,
  }[unit]

  const highest = Math.max(...columns.map(({ sales }) => sales), 0)
  const ticks = axisTicks(highest)
  const topTick = ticks[ticks.length - 1]
  // Only as much room as the texts of this period need
  const top = Math.max(
    MIN_TOP,
    PEAK_SPACE - (1 - highest / topTick) * (HEIGHT - MIN_TOP),
  )
  const left =
    Math.max(...ticks.map((tick) => formatMoneyShort(tick).length)) *
      DIGIT_WIDTH +
    AXIS_GAP
  const yOf = (cents: number) => HEIGHT - (cents / topTick) * (HEIGHT - top)

  const plotWidth = Math.max(width - left - RIGHT, 0)
  const step = plotWidth / Math.max(columns.length - 1, 1)
  const xOf = (index: number) => left + step * index
  // The hours of today that are still to come have no sales to show
  const now = new Date()
  const points = columns
    .filter((_, index) => bounds[index] <= now)
    .map(({ sales }, index) => ({ x: xOf(index), y: yOf(sales) }))
  const average =
    columns.reduce((sum, { sales }) => sum + sales, 0) /
    Math.max(points.length, 1)
  const averageText = t(`chart.average.${unit}`, {
    value: formatMoney(average),
  })

  // The points may be fewer after a change of the period
  const shown =
    active !== null && active < points.length
      ? { index: active, ...columns[active], ...points[active] }
      : null
  const peakIndex = columns.findIndex(({ sales }) => sales === highest)
  const peak = highest > 0 ? points.at(peakIndex) : undefined

  // Only the labels that fit, counted from the last point
  const labelStep = Math.max(Math.ceil(LABEL_SPACE / step), 1)
  // A text at the end of a narrow chart would stick out
  const anchorAt = (x: number, space: number) =>
    x + space / 2 > width ? 'end' : 'middle'

  const handlePointer = (event: PointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    setActive(clamp(Math.round((x - left) / step), 0, points.length - 1))
  }
  const handleKey = (event: KeyboardEvent) => {
    const last = points.length - 1
    const current = active ?? last
    const next = {
      ArrowLeft: Math.max(current - 1, 0),
      ArrowRight: Math.min(current + 1, last),
      Home: 0,
      End: last,
      Escape: null,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
  }

  return (
    <SectionCard
      title={t('chart.title')}
      icon={ChartSpline}
      aside={
        highest > 0 && (
          // Names the dashed line of the chart
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="border-foreground/50 w-4 border-t border-dashed"
            />
            {averageText}
          </span>
        )
      }
    >
      <div ref={ref} className="relative">
        <div
          role="group"
          tabIndex={0}
          aria-label={t('chart.title')}
          aria-describedby={`${id}-hint`}
          onKeyDown={handleKey}
          onFocus={(event) => {
            // From the keyboard. A pointer chooses the point itself.
            if (event.currentTarget.matches(':focus-visible')) {
              setActive(points.length - 1)
            }
          }}
          onBlur={() => setActive(null)}
          className="focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-[3px]"
        >
          <span id={`${id}-hint`} className="sr-only">
            {t('chart.hint')}
          </span>
          <svg
            aria-hidden
            width="100%"
            height={HEIGHT + LABELS_HEIGHT}
            onPointerMove={handlePointer}
            onPointerDown={handlePointer}
            // A finger leaves with every tap: its choice stays until a tap
            // somewhere else
            onPointerLeave={(event) => {
              if (event.pointerType !== 'touch') setActive(null)
            }}
            className="block touch-pan-y overflow-visible text-xs"
          >
            <defs>
              {/* In the units of the chart: a flat line has no height for a
                gradient or a filter of its own */}
              <linearGradient
                id={`${id}-line`}
                gradientUnits="userSpaceOnUse"
                x1={0}
                x2={0}
                y1={top}
                y2={HEIGHT}
              >
                <stop offset="0" stopColor="var(--chart-1)" />
                <stop offset="1" stopColor="var(--chart-1)" stopOpacity={0.6} />
              </linearGradient>
              <linearGradient
                id={`${id}-area`}
                gradientUnits="userSpaceOnUse"
                x1={0}
                x2={0}
                y1={top}
                y2={HEIGHT}
              >
                <stop offset="0" stopColor="var(--chart-1)" stopOpacity={0.3} />
                <stop
                  offset="0.6"
                  stopColor="var(--chart-1)"
                  stopOpacity={0.08}
                />
                <stop offset="1" stopColor="var(--chart-1)" stopOpacity={0} />
              </linearGradient>
              <radialGradient id={`${id}-light`}>
                <stop offset="0" stopColor="var(--brand)" stopOpacity={0.35} />
                <stop offset="0.4" stopColor="var(--brand)" stopOpacity={0.1} />
                <stop offset="1" stopColor="var(--brand)" stopOpacity={0} />
              </radialGradient>
              <filter
                id={`${id}-glow`}
                filterUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={Math.max(width, 1)}
                height={HEIGHT + LABELS_HEIGHT}
              >
                <feGaussianBlur stdDeviation={5} />
              </filter>
            </defs>

            {width > 0 && (
              <>
                {ticks.map((tick) => {
                  const y = Math.round(yOf(tick)) - 0.5
                  return (
                    <g key={tick}>
                      <line
                        x1={left}
                        x2={width - RIGHT}
                        y1={y}
                        y2={y}
                        className="stroke-border opacity-60"
                      />
                      <text
                        x={left - AXIS_GAP}
                        y={y}
                        dy="0.32em"
                        textAnchor="end"
                        className="fill-muted-foreground tabular-nums"
                      >
                        {formatMoneyShort(tick)}
                      </text>
                    </g>
                  )
                })}
                {columns.map(
                  ({ start }, index) =>
                    (columns.length - 1 - index) % labelStep === 0 && (
                      <text
                        key={start}
                        x={
                          anchorAt(xOf(index), LABEL_SPACE) === 'end'
                            ? width
                            : xOf(index)
                        }
                        y={HEIGHT + 22}
                        textAnchor={anchorAt(xOf(index), LABEL_SPACE)}
                        className={
                          shown?.index === index
                            ? 'fill-foreground font-medium'
                            : 'fill-muted-foreground'
                        }
                      >
                        {labelOf(bounds[index])}
                      </text>
                    ),
                )}

                {highest > 0 && (
                  // Another period is another line, which draws itself again
                  <g key={`${unit} ${bounds[0].getTime()} ${bounds.length}`}>
                    <SalesLine
                      points={points}
                      middle={yOf(average)}
                      floor={HEIGHT}
                      fill={`url(#${id}-area)`}
                      stroke={`url(#${id}-line)`}
                      glow={`url(#${id}-glow)`}
                    >
                      {peak && (
                        <g
                          className="animate-in fade-in transition-opacity duration-500"
                          style={shown ? { opacity: 0 } : undefined}
                        >
                          <circle
                            cx={peak.x}
                            cy={peak.y}
                            r={4}
                            strokeWidth={2}
                            className="fill-brand stroke-card"
                          />
                          {!shown && (
                            <text
                              x={clamp(peak.x, left + 32, width - 40)}
                              y={peak.y - 14}
                              textAnchor="middle"
                              className="fill-foreground text-sm font-semibold"
                            >
                              {formatMoney(highest)}
                            </text>
                          )}
                        </g>
                      )}
                    </SalesLine>
                  </g>
                )}

                {highest > 0 && (
                  <line
                    x1={left}
                    x2={width - RIGHT}
                    y1={yOf(average)}
                    y2={yOf(average)}
                    strokeDasharray="2 4"
                    className="stroke-foreground pointer-events-none opacity-40"
                  />
                )}

                {shown && (
                  <g className="animate-in fade-in pointer-events-none">
                    <g
                      strokeDasharray="4 5"
                      className="stroke-brand opacity-60 *:motion-safe:transition-transform *:motion-safe:duration-200"
                    >
                      <line
                        y1={0}
                        y2={HEIGHT}
                        style={{ transform: `translateX(${shown.x}px)` }}
                      />
                      <line
                        x1={left}
                        x2={width - RIGHT}
                        style={{ transform: `translateY(${shown.y}px)` }}
                      />
                    </g>
                    <g
                      style={{
                        transform: `translate(${shown.x}px, ${shown.y}px)`,
                      }}
                      className="motion-safe:transition-transform motion-safe:duration-200"
                    >
                      <circle r={80} fill={`url(#${id}-light)`} />
                      <circle r={5} className="chart-pulse fill-brand" />
                      <circle
                        r={5}
                        strokeWidth={2}
                        className="stroke-brand fill-white"
                      />
                    </g>
                  </g>
                )}
              </>
            )}
          </svg>
        </div>

        {highest === 0 && (
          <p className="text-muted-foreground pointer-events-none absolute inset-x-0 top-28 pl-16 text-center text-sm">
            {t('chart.empty')}
          </p>
        )}

        {shown && (
          <div
            aria-live="polite"
            style={{
              width: TOOLTIP_WIDTH,
              // Beside the point, on the side with more room
              transform: `translate(${clamp(
                shown.x > width / 2
                  ? shown.x - TOOLTIP_WIDTH - 18
                  : shown.x + 18,
                0,
                width - TOOLTIP_WIDTH,
              )}px, ${clamp(shown.y + 14, 0, HEIGHT - TOOLTIP_HEIGHT)}px)`,
            }}
            className="border-brand/40 bg-popover/70 text-popover-foreground shadow-brand/15 animate-in fade-in pointer-events-none absolute top-0 left-0 rounded-xl border px-4 py-3 text-xs shadow-lg backdrop-blur-md motion-safe:transition-transform motion-safe:duration-200"
          >
            <p className="text-lg leading-6 font-semibold">
              {formatMoney(shown.sales)}
            </p>
            <p className="border-foreground/10 mt-2 border-t pt-2">
              {t('orders', { count: shown.orderCount })}
            </p>
            <p className="text-muted-foreground">{nameOf(shown.index)}</p>
          </div>
        )}

        {/* A table cannot be as small as sr-only makes it, so its box hides it */}
        <div className="sr-only">
          <table>
            <caption>
              {t('chart.title')}. {averageText}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('chart.period')}</th>
                <th scope="col">{t('sales')}</th>
                <th scope="col">{t('chart.orders')}</th>
              </tr>
            </thead>
            <tbody>
              {columns.map(({ start, sales, orderCount }, index) => (
                <tr key={start}>
                  <th scope="row">{nameOf(index)}</th>
                  <td>{formatMoney(sales)}</td>
                  <td>{orderCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SectionCard>
  )
}
