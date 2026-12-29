import { useState } from 'react'
import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import { CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { CMInput } from './cm-input'
import { CMTextarea } from './cm-textarea'
import type { ReactNode } from 'react'
import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import type { CatalogLanguage } from '@/types/language'
import type { TranslationValues } from '@/schemas/translations'

type WithTranslations = { translations: TranslationValues }

// The open tab, and what to do when the form is sent with errors: opens a
// tab with an error, unless the open one has some, and focuses the field
export function useTranslationTab<TValues extends WithTranslations>(
  form: UseFormReturn<TValues>,
  languages: Array<CatalogLanguage>,
) {
  const [tab, setTab] = useState(languages[0].code)

  const showErrorTab = (errors: FieldErrors<TValues>) => {
    const invalid = (errors as FieldErrors<WithTranslations>).translations
    const code = invalid?.[tab]
      ? tab
      : languages.find((language) => invalid?.[language.code])?.code
    if (!code) return
    setTab(code)
    const field = invalid?.[code]?.name ? 'name' : 'description'
    // Once the tab is shown, as a hidden field cannot get the focus
    setTimeout(() =>
      (form as unknown as UseFormReturn<WithTranslations>).setFocus(
        `translations.${code}.${field}`,
      ),
    )
  }

  return { tab, setTab, showErrorTab }
}

type TranslationTabsProps = {
  // The active languages, in their order, one tab each
  languages: Array<CatalogLanguage>
  tab: string
  onTabChange: (tab: string) => void
  descriptionMaxLength: number
  // In place of a plain text field, such as an editor. It is passed in, so
  // a page without one does not load it.
  renderDescription?: (props: {
    inputName: string
    label: string
    maxLength: number
  }) => ReactNode
}

// A tab for each language with the name and description in it. A tab marks
// a language with no translation, and one with an error.
export function TranslationTabs({
  languages,
  tab,
  onTabChange,
  descriptionMaxLength,
  renderDescription = (props) => <CMTextarea {...props} />,
}: TranslationTabsProps) {
  const { t } = useTranslation()
  const { languageLabel } = useLabels()
  const { control } = useFormContext<WithTranslations>()
  const translations = useWatch({ control, name: 'translations' })
  const { errors } = useFormState({ control })

  return (
    <Tabs value={tab} onValueChange={(value: string) => onTabChange(value)}>
      <TabsList aria-label={t('translations.languages')}>
        {languages.map(({ code }) => {
          const hasError = Boolean(errors.translations?.[code])
          // A language activated since the form opened has no value yet
          const isMissing = !(
            code in translations && translations[code].name.trim()
          )
          return (
            <TabsTrigger key={code} value={code}>
              {languageLabel(code)}
              {hasError ? (
                <>
                  <CircleAlert className="text-destructive" />
                  <span className="sr-only">{t('translations.hasErrors')}</span>
                </>
              ) : (
                isMissing && (
                  <>
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-amber-500"
                    />
                    <span className="sr-only">
                      {t('translations.noTranslation')}
                    </span>
                  </>
                )
              )}
            </TabsTrigger>
          )
        })}
      </TabsList>
      {languages.map(({ code }) => (
        // Mounted while hidden, so the form keeps every field
        <TabsContent
          key={code}
          value={code}
          keepMounted
          className="space-y-6 pt-2"
        >
          <CMInput
            inputName={`translations.${code}.name`}
            label={t('translations.name')}
          />
          {renderDescription({
            inputName: `translations.${code}.description`,
            label: t('translations.description'),
            maxLength: descriptionMaxLength,
          })}
        </TabsContent>
      ))}
    </Tabs>
  )
}
