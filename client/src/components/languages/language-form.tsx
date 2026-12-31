import { useEffect, useRef } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { languageAutonym } from '@/lib/languages'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { CMCombobox } from '../common/cm-combobox'
import { CMInput } from '../common/cm-input'

type LanguageFormProps =
  // A new language: picked from the languages not added yet
  | { mode: 'create'; addedCodes: Array<string> }
  // A language that is there: its code cannot change
  | { mode: 'edit'; code: string }

// Fills in the name in itself when a language is picked, unless the user
// has typed one of their own
function useAutonymName() {
  const { control, getValues, setValue } = useFormContext()
  const code = useWatch({ control, name: 'code' }) as string
  const lastAutonym = useRef('')

  useEffect(() => {
    if (!code) return
    const name = getValues('name') as string
    if (name === '' || name === lastAutonym.current) {
      const autonym = languageAutonym(code)
      lastAutonym.current = autonym
      setValue('name', autonym, { shouldDirty: true, shouldValidate: true })
    }
  }, [code, getValues, setValue])
}

function CodeCombobox({ addedCodes }: { addedCodes: Array<string> }) {
  const { t } = useTranslation('languages')
  const { languageOptions } = useLabels()
  useAutonymName()

  return (
    <CMCombobox
      inputName="code"
      label={t('fields.code')}
      data={languageOptions.filter(({ value }) => !addedCodes.includes(value))}
    />
  )
}

export function LanguageForm(props: LanguageFormProps) {
  const { t } = useTranslation('languages')
  const { languageLabel } = useLabels()

  return (
    <>
      {props.mode === 'create' ? (
        <CodeCombobox addedCodes={props.addedCodes} />
      ) : (
        <div className="flex flex-col gap-1.25">
          <Label htmlFor="language-code" className="text-base">
            {t('fields.code')}
          </Label>
          <Input
            id="language-code"
            value={`${languageLabel(props.code)} (${props.code})`}
            disabled
          />
        </div>
      )}
      <CMInput inputName="name" label={t('fields.name')} />
    </>
  )
}
