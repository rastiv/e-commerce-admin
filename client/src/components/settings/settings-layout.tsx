import { Link, Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useSettingsPages } from './use-settings-pages'

// The menu of the settings next to the open page, or above it on a phone
export function SettingsLayout() {
  const { t } = useTranslation()
  const pages = useSettingsPages()

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 md:flex-row md:gap-10">
      {pages.length > 1 && (
        <nav
          aria-label={t('nav.settings')}
          className="flex shrink-0 overflow-x-auto border-b [scrollbar-width:none] md:w-44 md:flex-col md:gap-1 md:border-b-0"
        >
          {pages.map(({ to, titleKey }) => (
            <Link
              key={to}
              to={to}
              className="text-muted-foreground hover:text-foreground aria-[current=page]:border-brand aria-[current=page]:text-foreground md:hover:bg-accent md:aria-[current=page]:bg-accent border-b-2 border-transparent px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors md:rounded-md md:border-0"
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
