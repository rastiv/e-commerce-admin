import { useFormContext } from 'react-hook-form'
import { FormControl, FormField, FormItem, FormLabel } from '../ui/form'
import { Switch } from '../ui/switch'
import { cn } from '@/lib/utils'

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
    ? 'flex flex-row-reverse items-center justify-end w-full'
    : 'flex flex-row items-center justify-end w-full'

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
