import { Link, Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useSettingsPages } from './use-settings-pages'

// The menu of the settings next to the open page. On a phone it is above the
// page and wraps, so every page is in sight, with nothing to scroll to.
export function SettingsLayout() {
  const { t } = useTranslation()
  const pages = useSettingsPages()

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 md:flex-row md:gap-10">
      {pages.length > 1 && (
        <nav
          aria-label={t('nav.settings')}
          className="flex shrink-0 flex-wrap gap-1 border-b pb-3 md:w-44 md:flex-col md:flex-nowrap md:border-b-0 md:pb-0"
        >
          {pages.map(({ to, titleKey }) => (
            <Link
              key={to}
              to={to}
              className="text-muted-foreground hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-foreground rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors"
            >
              {t(titleKey)}
            </Link>
          ))}
        </nav>
      )}
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  )
}
