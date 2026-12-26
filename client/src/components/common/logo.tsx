import { cn } from '@/lib/utils'

// The tile's orange, the same in both themes. Text in the brand color uses
// --brand from styles.css instead, which is lighter in the dark theme.
const BRAND_ORANGE = '#ea580c'

type LogoProps = {
  className?: string
}

// The Shopdesk logo: the icon and the name side by side
export function Logo({ className }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <LogoIcon size={32} />
      <LogoText className="text-2xl" />
    </div>
  )
}

type LogoTextProps = {
  className?: string
}

// "shop" in the text color and "desk" in the brand color
export function LogoText({ className }: LogoTextProps) {
  return (
    <span className={cn('leading-none tracking-tight', className)}>
      <span className="font-medium">shop</span>
      <span className="text-brand font-extrabold">desk</span>
    </span>
  )
}

type LogoIconProps = {
  className?: string
  size?: number
}

// An S drawn as three rows of a table, white on an orange tile. The
// icons in client/public are drawn from the same shape.
export function LogoIcon({ className, size = 32 }: LogoIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="15" fill={BRAND_ORANGE} />
      <path
        d="M42 18H27a7 7 0 0 0 0 14h10a7 7 0 0 1 0 14H22"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
