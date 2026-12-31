import { HEIGHT, LABELS_HEIGHT } from './chart-layout'

// The gradients and the glow of the chart, named after its id. In the units
// of the chart: a flat line has no height for a gradient or a filter of its
// own.
export function ChartDefs({
  id,
  top,
  width,
}: {
  id: string
  top: number
  width: number
}) {
  return (
    <defs>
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
        <stop offset="0.6" stopColor="var(--chart-1)" stopOpacity={0.08} />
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
  )
}
