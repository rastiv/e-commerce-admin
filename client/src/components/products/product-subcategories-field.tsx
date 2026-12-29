import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { subcategoryChoicesQueryOptions } from '@/api/categories'
import { useDebounce } from '@/hooks/use-debounce'
import { useListLanguage } from '@/hooks/use-list-language'
import { MAX_SUBCATEGORIES } from '@/schemas/product-form'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  createComboboxItems,
} from '../ui/combobox'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import type { ProductFormType } from '@/schemas/product-form'

type Option = { id: number; name: string; label: string }

// Any number of subcategories, which may be under other main categories.
// The list starts with those of the product's own one, and a search covers
// them all.
export function ProductSubcategoriesField() {
  const { t } = useTranslation(['products', 'common'])
  const form = useFormContext<ProductFormType>()
  const lang = useListLanguage()
  const categoryId = useWatch({ control: form.control, name: 'categoryId' })
  const [typed, setTyped] = useState('')
  const q = useDebounce(typed.trim(), 300)
  const { data = [] } = useQuery({
    ...subcategoryChoicesQueryOptions(lang, q, categoryId),
    placeholderData: keepPreviousData,
  })
  const options: Array<Option> = data.map(({ id, name, parent }) => ({
    id,
    name,
    label: parent ? `${parent.name} › ${name}` : name,
  }))

  return (
    <FormField
      control={form.control}
      name="subcategories"
      render={({ field }) => {
        const chosen = field.value
        const isFull = chosen.length >= MAX_SUBCATEGORIES
        // The chosen ones too, which a search may leave out
        const known: Array<Option> = [
          ...options,
          ...chosen
            .filter(({ id }) => !options.some((option) => option.id === id))
            .map((item) => ({ ...item, label: item.name })),
        ]
        const items = createComboboxItems(known, {
          getValue: (option) => option.id,
          getLabel: (option) => option.label,
        })
        return (
          <FormItem className="w-full content-start">
            <FormLabel className="text-base">
              {t('form.subcategories')}
            </FormLabel>
            <Combobox
              multiple
              items={items}
              filteredItems={options}
              // The server filters
              filter={null}
              value={chosen.map(({ id }) => id)}
              onValueChange={(ids, details) => {
                // Escape closes the list and keeps the choices
                if (details.reason === 'escape-key') {
                  details.cancel()
                  return
                }
                if (ids.length > MAX_SUBCATEGORIES) return
                field.onChange(
                  ids.flatMap((id) => {
                    const option = known.find((item) => item.id === id)
                    return option ? [{ id, name: option.name }] : []
                  }),
                )
              }}
              inputValue={typed}
              onInputValueChange={(text) => setTyped(text)}
              onOpenChange={(open) => {
                if (!open) setTyped('')
              }}
              autoHighlight
            >
              <FormControl>
                <ComboboxInput
                  ref={field.ref}
                  onBlur={field.onBlur}
                  placeholder={t('form.subcategorySearch')}
                  triggerLabel={t('common:a11y.showOptions')}
                />
              </FormControl>
              <ComboboxContent>
                {q && (
                  <ComboboxEmpty>{t('common:form.notFound')}</ComboboxEmpty>
                )}
                <ComboboxList>
                  {(option: Option) => (
                    <ComboboxItem
                      key={option.id}
                      value={option.id}
                      disabled={
                        isFull && !chosen.some(({ id }) => id === option.id)
                      }
                    >
                      {option.label}
                    </ComboboxItem>
                  )}
                </ComboboxList>
                {!q && (
                  <p className="text-muted-foreground border-t px-3 py-2 text-xs">
                    {t('form.subcategoryHint')}
                  </p>
                )}
              </ComboboxContent>
            </Combobox>
            {chosen.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {chosen.map(({ id, name }) => (
                  <li
                    key={id}
                    className="bg-secondary flex h-7 items-center rounded-md pl-2.5 text-sm"
                  >
                    {name}
                    <button
                      type="button"
                      aria-label={t('form.removeSubcategory', { name })}
                      onClick={() =>
                        field.onChange(chosen.filter((item) => item.id !== id))
                      }
                      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex size-7 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <FormMessage className="-mt-2" />
          </FormItem>
        )
      }}
    />
  )
}
