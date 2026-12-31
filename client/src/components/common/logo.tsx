import { Link } from '@tanstack/react-router'
import { useAuth } from '@/context/auth-context'
import { useChangeRole } from '@/hooks/use-change-role'
import { cn } from '@/lib/utils'
import type { MouseEvent } from 'react'

// The tile's orange, the same in both themes. Text in the brand color uses
// --brand from styles.css instead, which is lighter in the dark theme.
const BRAND_ORANGE = '#ea580c'

type LogoProps = {
  className?: string
}

// The Shopdesk logo: the icon and the name side by side. It leads to the
// landing page. That one sends a signed-in visitor back to the dashboard, so
// for them a click ends the session first, as "Change role" does.
export function Logo({ className }: LogoProps) {
  const { currentUser } = useAuth()
  const { changeRole } = useChangeRole()

  const handleClick = (event: MouseEvent) => {
    // Opening it in a new tab stays with the browser
    const isPlain = !event.ctrlKey && !event.metaKey && !event.shiftKey
    if (!currentUser || !isPlain) return
    event.preventDefault()
    changeRole()
  }

  return (
    <Link
      to="/"
      onClick={handleClick}
      className={cn(
        'focus-visible:ring-ring/50 flex w-fit items-center gap-2 rounded-md outline-none focus-visible:ring-[3px]',
        className,
      )}
    >
      <LogoIcon size={32} />
      <LogoText className="text-2xl" />
    </Link>
  )
}

type LogoTextProps = {
  className?: string
}

// "shop" in the text color and "desk" in the brand color
export function LogoText({ className }: LogoTextProps) {
  return (
    <span className={cn('leading-none font-medium tracking-tight', className)}>
      shop
      <span className="text-brand">desk</span>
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
