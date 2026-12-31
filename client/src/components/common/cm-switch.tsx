import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/utils'
import { FormControl, FormField, FormItem, FormLabel } from '../ui/form'
import { Switch } from '../ui/switch'

type CMSwitchProps = {
  inputName: string
  label: string
  className?: string
  disabled?: boolean
  ltr?: boolean
}

export function CMSwitch({
  label,
  inputName,
  className,
  disabled = false,
  ltr = true,
}: CMSwitchProps) {
  const form = useFormContext()

  const itemClassName = ltr
    ? 'w-full flex-row-reverse items-center justify-end gap-2'
    : 'w-full flex-row items-center justify-end gap-2'

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className={cn(itemClassName, className)}>
          <FormLabel className="text-base">{label}</FormLabel>
          <FormControl>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={disabled}
            />
          </FormControl>
        </FormItem>
      )}
    />
  )
}
