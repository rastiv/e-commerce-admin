import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from '../ui/form'
import { Switch } from '../ui/switch'

type CMSwitchBoxProps = {
  inputName: string
  label: string
  className?: string
  description?: string
  disabled?: boolean
  ltr?: boolean
}

export function CMSwitchBox({
  label,
  inputName,
  className,
  description = '',
  disabled = false,
}: CMSwitchBoxProps) {
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem
          className={cn(
            'w-full flex-row items-center gap-2 justify-between rounded-lg border p-3',
            className,
          )}
        >
          <div className="space-y-0.5">
            <FormLabel className="text-base">{label}</FormLabel>
            <FormDescription>{description}</FormDescription>
          </div>
          <FormControl>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={disabled}
              aria-readonly
            />
          </FormControl>
        </FormItem>
      )}
    />
  )
}
