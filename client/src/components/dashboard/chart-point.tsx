import { useTranslation } from 'react-i18next'
import { useMoney } from '@/hooks/use-money'
import { HEIGHT, RIGHT, clamp } from './chart-layout'
import type { ChartLayout, ShownPoint } from './chart-layout'

const TOOLTIP_WIDTH = 184
const TOOLTIP_HEIGHT = 92

// The highest point with its amount, which gives way to the shown one
export function PeakPoint({
  layout: { peak, highest, left, width },
  isHidden,
}: {
  layout: ChartLayout
  isHidden: boolean
}) {
  const { formatMoney } = useMoney()
  if (!peak) return null
  return (
    <g
      className="animate-in fade-in transition-opacity duration-500"
      style={isHidden ? { opacity: 0 } : undefined}
    >
      <circle
        cx={peak.x}
        cy={peak.y}
        r={4}
        strokeWidth={2}
        className="fill-brand stroke-card"
      />
      {!isHidden && (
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
  )
}

// The point that is pointed at, on two dashed lines
export function ShownMarker({
  id,
  shown,
  layout: { left, width },
}: {
  id: string
  shown: ShownPoint
  layout: ChartLayout
}) {
  return (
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
        <circle r={5} strokeWidth={2} className="stroke-brand fill-white" />
      </g>
    </g>
  )
}

// The numbers of that point
export function ChartTooltip({
  shown,
  name,
  width,
}: {
  shown: ShownPoint
  name: string
  width: number
}) {
  const { t } = useTranslation('dashboard')
  const { formatMoney } = useMoney()
  return (
    <div
      aria-live="polite"
      style={{
        width: TOOLTIP_WIDTH,
        // Beside the point, on the side with more room
        transform: `translate(${clamp(
          shown.x > width / 2 ? shown.x - TOOLTIP_WIDTH - 18 : shown.x + 18,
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
      <p className="text-muted-foreground">{name}</p>
    </div>
  )
}
