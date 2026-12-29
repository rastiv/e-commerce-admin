import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDebounce } from '@/hooks/use-debounce'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  createComboboxItems,
} from '../ui/combobox'
import type { ComponentProps } from 'react'
import type { QueryKey } from '@tanstack/react-query'

export type RemoteOption = { id: number; label: string }

type RemoteComboboxProps = {
  // Read out, for a field with no visible label of its own
  label?: string
  placeholder: string
  value: number | undefined
  onChange: (value: number | undefined) => void
  // The options for what is typed, or the first ones for an empty text
  optionsQuery: (q: string) => {
    queryKey: QueryKey
    queryFn: () => Promise<Array<RemoteOption>>
  }
  // The chosen option, as only its id is kept
  selectedQuery: (id: number) => {
    queryKey: QueryKey
    queryFn: () => Promise<RemoteOption>
  }
  // Shown under the options until something is typed
  hint?: string
  // From the form: its id, ref and ARIA attributes
  inputProps?: Omit<ComponentProps<typeof ComboboxInput>, 'triggerLabel'>
}

// A choice from a list that may be too long to load whole, such as the
// brands. The server searches it as it is typed. Clearing the text removes
// the choice.
export function RemoteCombobox({
  label,
  placeholder,
  value,
  onChange,
  optionsQuery,
  selectedQuery,
  hint,
  inputProps,
}: RemoteComboboxProps) {
  const { t } = useTranslation()
  // What was typed, not the chosen name the input shows after a choice
  const [typed, setTyped] = useState('')
  const q = useDebounce(typed.trim(), 300)

  const { data: options = [] } = useQuery({
    ...optionsQuery(q),
    placeholderData: keepPreviousData,
  })
  const { data: loaded, isError } = useQuery({
    ...selectedQuery(value ?? 0),
    enabled: value !== undefined,
    retry: false,
  })
  const selected =
    value === undefined
      ? undefined
      : (loaded ??
        options.find((option) => option.id === value) ??
        // Such as a link to a brand that has been deleted
        (isError ? { id: value, label: `#${value}` } : undefined))

  // The chosen option too, so its name shows when a search leaves it out
  const known =
    selected && !options.some((option) => option.id === selected.id)
      ? [selected, ...options]
      : options
  const items = createComboboxItems(known, {
    getValue: (option) => option.id,
    getLabel: (option) => option.label,
  })

  return (
    <Combobox
      items={items}
      filteredItems={options}
      // The server filters
      filter={null}
      value={value ?? null}
      onValueChange={(next, details) => {
        // With its list closed, Base UI clears the choice on Escape. Here
        // the choice stays, and Escape goes on to what is around, such as
        // the filters panel, which it closes.
        if (details.reason === 'escape-key') {
          details.cancel()
          details.allowPropagation()
          return
        }
        onChange(next ?? undefined)
        setTyped('')
      }}
      onInputValueChange={(text, details) => {
        if (details.reason === 'escape-key') details.cancel()
        if (details.reason === 'input-change') setTyped(text)
      }}
      onOpenChange={(open) => {
        if (!open) setTyped('')
      }}
      autoHighlight
    >
      <ComboboxInput
        aria-label={label}
        placeholder={placeholder}
        {...inputProps}
        triggerLabel={t('a11y.showOptions')}
      />
      <ComboboxContent>
        <ComboboxEmpty>{t('form.notFound')}</ComboboxEmpty>
        <ComboboxList>
          {(option: RemoteOption) => (
            <ComboboxItem key={option.id} value={option.id}>
              {option.label}
            </ComboboxItem>
          )}
        </ComboboxList>
        {hint && !q && (
          <p className="text-muted-foreground border-t px-3 py-2 text-xs">
            {hint}
          </p>
        )}
      </ComboboxContent>
    </Combobox>
  )
}
