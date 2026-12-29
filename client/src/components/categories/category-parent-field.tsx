import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { mainCategoryOptionsQueryOptions } from '@/api/categories'
import { useDebounce } from '@/hooks/use-debounce'
import { NO_PARENT } from '@/schemas/category-form'
import { useListLanguage } from '@/hooks/use-list-language'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  createComboboxItems,
} from '../ui/combobox'
import type { CategoryFormType } from '@/schemas/category-form'

type Option = { value: string; label: string }

type CategoryParentFieldProps = {
  // The category being edited, which cannot be its own parent
  exceptId?: number
  // The parent it has, so its name shows before any search
  initialParent?: { id: number; name: string } | null
  disabled?: boolean
}

// The main category a category goes under, or none. A shop may have
// hundreds of main categories, so the field searches them on the server as
// it is typed, and lists the first ones in their order before that.
export function CategoryParentField({
  exceptId,
  initialParent,
  disabled = false,
}: CategoryParentFieldProps) {
  const { t } = useTranslation(['categories', 'common'])
  const form = useFormContext<CategoryFormType>()
  const lang = useListLanguage()
  const none: Option = { value: NO_PARENT, label: t('fields.noParent') }
  // The chosen option, kept so its name shows when a search leaves it out
  const [chosen, setChosen] = useState<Option | null>(
    initialParent
      ? { value: String(initialParent.id), label: initialParent.name }
      : null,
  )
  // What was typed, not the chosen name the input shows after a choice
  const [search, setSearch] = useState('')
  const q = useDebounce(search.trim(), 300)
  const { data } = useQuery({
    ...mainCategoryOptionsQueryOptions(lang, q),
    placeholderData: keepPreviousData,
  })

  const results: Array<Option> = (data?.data ?? [])
    .filter((category) => category.id !== exceptId)
    .map((category) => ({ value: String(category.id), label: category.name }))
  const shown = q ? results : [none, ...results]
  // Every option the field may show as chosen, each once
  const known = [none, ...(chosen ? [chosen] : []), ...results].filter(
    (option, index, all) =>
      all.findIndex((other) => other.value === option.value) === index,
  )
  const items = createComboboxItems(known, {
    getValue: (option) => option.value,
    getLabel: (option) => option.label,
  })

  return (
    <FormField
      control={form.control}
      name="parentId"
      render={({ field }) => (
        <FormItem className="flex w-full flex-col">
          <FormLabel className="text-base">{t('fields.parent')}</FormLabel>
          <Combobox
            items={items}
            filteredItems={shown}
            // The server filters
            filter={null}
            name={field.name}
            value={field.value}
            onValueChange={(value) => {
              const next = value ?? NO_PARENT
              field.onChange(next)
              setChosen(known.find((option) => option.value === next) ?? null)
              setSearch('')
            }}
            onInputValueChange={(value, { reason }) => {
              if (reason === 'input-change') setSearch(value)
            }}
            onOpenChange={(open) => {
              if (!open) setSearch('')
            }}
            disabled={disabled}
            autoHighlight
          >
            <FormControl>
              <ComboboxInput
                ref={field.ref}
                onBlur={field.onBlur}
                placeholder={t('fields.parentSearch')}
                triggerLabel={t('common:a11y.showOptions')}
              />
            </FormControl>
            <ComboboxContent>
              <ComboboxEmpty>{t('common:form.notFound')}</ComboboxEmpty>
              <ComboboxList>
                {(option: Option) => (
                  <ComboboxItem key={option.value} value={option.value}>
                    {option.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
