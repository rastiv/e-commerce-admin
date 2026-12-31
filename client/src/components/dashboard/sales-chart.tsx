import { useEffect, useId, useRef, useState } from 'react'
import { ChartSpline } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useMoney } from '@/hooks/use-money'
import { SectionCard } from '../common/section-card'
import { ChartAxes } from './chart-axes'
import { ChartDefs } from './chart-defs'
import {
  HEIGHT,
  LABELS_HEIGHT,
  RIGHT,
  clamp,
  layoutChart,
} from './chart-layout'
import { ChartTooltip, PeakPoint, ShownMarker } from './chart-point'
import { ChartTable } from './chart-table'
import { SalesLine } from './sales-line'
import { useColumnNames } from './use-column-names'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { SalesColumn } from '@/types/dashboard'
import type { PeriodRange } from '@/lib/sales-period'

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

type SalesChartProps = { columns: Array<SalesColumn>; range: PeriodRange }

// Sales over time, a glowing line with one point for each hour, day, week or
// month, over a dashed one at the average, from which it unfolds. Pointing at
// it, or the arrow keys, shows the amount of a point.
// Screen readers get the same numbers as a table.
export function SalesChart({ columns, range }: SalesChartProps) {
  const { t } = useTranslation('dashboard')
  const { formatMoney, formatMoneyShort } = useMoney()
  const { nameOf, labelOf } = useColumnNames(range)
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
  const layout = layoutChart({
    columns,
    bounds,
    width,
    formatTick: formatMoneyShort,
  })
  const { highest, top, left, step, yOf, points, average } = layout
  const averageText = t(`chart.average.${unit}`, {
    value: formatMoney(average),
  })

  // The points may be fewer after a change of the period
  const shown =
    active !== null && active < points.length
      ? { index: active, ...columns[active], ...points[active] }
      : null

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
            <ChartDefs id={id} top={top} width={width} />

            {width > 0 && (
              <>
                <ChartAxes
                  columns={columns}
                  layout={layout}
                  labelOf={labelOf}
                  activeIndex={shown?.index}
                />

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
                      <PeakPoint layout={layout} isHidden={!!shown} />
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

                {shown && <ShownMarker id={id} shown={shown} layout={layout} />}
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
          <ChartTooltip
            shown={shown}
            name={nameOf(shown.index)}
            width={width}
          />
        )}

        <ChartTable
          columns={columns}
          averageText={averageText}
          nameOf={nameOf}
        />
      </div>
    </SectionCard>
  )
}
