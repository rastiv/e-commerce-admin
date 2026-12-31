import { useMoney } from '@/hooks/use-money'
import { AXIS_GAP, HEIGHT, RIGHT } from './chart-layout'
import type { SalesColumn } from '@/types/dashboard'
import type { ChartLayout } from './chart-layout'

const LABEL_SPACE = 60

type ChartAxesProps = {
  columns: Array<SalesColumn>
  layout: ChartLayout
  labelOf: (index: number) => string
  // The one that is pointed at
  activeIndex: number | undefined
}

// The lines of the amounts, and the names of the columns below them
export function ChartAxes({
  columns,
  layout: { ticks, left, step, width, xOf, yOf },
  labelOf,
  activeIndex,
}: ChartAxesProps) {
  const { formatMoneyShort } = useMoney()
  // Only the labels that fit, counted from the last point
  const labelStep = Math.max(Math.ceil(LABEL_SPACE / step), 1)
  // A text at the end of a narrow chart would stick out
  const sticksOut = (x: number) => x + LABEL_SPACE / 2 > width

  return (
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
              x={sticksOut(xOf(index)) ? width : xOf(index)}
              y={HEIGHT + 22}
              textAnchor={sticksOut(xOf(index)) ? 'end' : 'middle'}
              className={
                activeIndex === index
                  ? 'fill-foreground font-medium'
                  : 'fill-muted-foreground'
              }
            >
              {labelOf(index)}
            </text>
          ),
      )}
    </>
  )
}
