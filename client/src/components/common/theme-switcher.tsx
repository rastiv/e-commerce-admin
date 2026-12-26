import { useEffect, useRef } from 'react'
import { icon } from 'morphico'
import { iconsTheme } from 'morphico/sets/theme'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme-context'
import { Button } from '@/components/ui/button'
import type { Icon } from 'morphico'
import type { ResolvedTheme } from '@/context/theme-context'

// The icon shows the theme a click switches to: the sun in the dark theme,
// the moon in the light one. Morphico morphs one into the other.
const iconFor = (theme: ResolvedTheme) => (theme === 'dark' ? 'light' : 'dark')

export function ThemeSwitcher({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { resolvedTheme, setTheme } = useTheme()
  const element = useRef<HTMLSpanElement>(null)
  const morph = useRef<Icon | null>(null)
  const label =
    resolvedTheme === 'dark' ? t('theme.toLight') : t('theme.toDark')

  // Created once and removed on unmount. Morphico touches the DOM, so it
  // runs in an effect.
  useEffect(() => {
    if (!element.current) return
    // 16 px with a 2-unit line, like the Lucide icons next to it
    morph.current = icon(element.current, iconFor(resolvedTheme), {
      set: iconsTheme,
      size: '1rem',
      strokeWidth: 2,
    })
    return () => {
      morph.current?.destroy()
      morph.current = null
    }
    // Only the first theme: later changes morph in the effect below
  }, [])

  useEffect(() => {
    void morph.current?.to(iconFor(resolvedTheme))
  }, [resolvedTheme])

  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={label}
      title={label}
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      <span ref={element} aria-hidden="true" className="flex size-4" />
    </Button>
  )
}
