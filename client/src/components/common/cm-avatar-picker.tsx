import { useFormContext } from 'react-hook-form'
import { ChevronsUpDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Toggle } from '@base-ui/react/toggle'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Button } from '../ui/button'
import { Avatar } from './avatar'

type DataObject = {
  value: string
  label: string
}

type CMAvatarPickerProps = {
  inputName: string
  label: string
  data: Array<DataObject>
  className?: string
  disabled?: boolean
  placeholder?: string
}

export function CMAvatarPicker({
  inputName,
  label,
  data,
  className,
  disabled = false,
  placeholder,
}: CMAvatarPickerProps) {
  const { t } = useTranslation()
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className={cn('flex flex-col w-full', className)}>
          <FormLabel className="text-base">{label}</FormLabel>
          <Popover>
            <FormControl>
              <PopoverTrigger
                disabled={disabled}
                render={
                  <Button
                    variant="outline"
                    role="select"
                    className="justify-between font-normal"
                  />
                }
              >
                {field.value ? (
                  <div className="flex items-center gap-2">
                    <Avatar name={field.value} size="xs" />
                    {data.find((item) => item.value === field.value)?.label}
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {placeholder ?? t('form.selectAvatar')}
                  </span>
                )}
                <ChevronsUpDown className="opacity-50" />
              </PopoverTrigger>
            </FormControl>
            <PopoverContent className="w-[290px] p-0">
              {/* One avatar at most is pressed, and pressing it again clears
                  the choice. The arrow keys move between the avatars. */}
              <ToggleGroup
                value={field.value ? [field.value] : []}
                onValueChange={(value) => field.onChange(value[0] ?? '')}
                className="flex flex-wrap gap-2 p-3"
              >
                {data.map((item) => (
                  <Toggle
                    key={`${inputName}_${item.value}`}
                    value={item.value}
                    aria-label={item.label}
                    title={item.label}
                    className="inline-flex rounded-full opacity-80 transition-all outline-none hover:opacity-100 hover:ring-3 hover:ring-neutral-400 focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring data-pressed:opacity-100 data-pressed:ring-3 data-pressed:ring-neutral-400"
                  >
                    <Avatar name={item.value} size="xl" />
                  </Toggle>
                ))}
              </ToggleGroup>
            </PopoverContent>
          </Popover>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
