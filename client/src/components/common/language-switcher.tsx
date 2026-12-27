import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { languages, setLanguage } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Language } from '@/lib/i18n'

export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useTranslation()
  // resolvedLanguage is always one of the supported languages,
  // while language can be a regional code such as bg-BG
  const current = i18n.resolvedLanguage ?? 'en'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className={className}
            aria-label={t('language.change')}
            title={t('language.change')}
          />
        }
      >
        <Languages />
        <span className="uppercase">{current}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={(code) => void setLanguage(code as Language)}
        >
          {languages.map(({ code, name }) => (
            <DropdownMenuRadioItem
              key={code}
              value={code}
              lang={code}
              // Picking a language ends the choice, as it did with Radix
              closeOnClick
            >
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
