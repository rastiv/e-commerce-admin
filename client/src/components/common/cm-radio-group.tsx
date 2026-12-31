import { useFormContext } from 'react-hook-form'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'

type DataObject = {
  value: string
  label: string
  disabled?: boolean
}

type CMRadioGroupProps = {
  label: string
  inputName: string
  data: Array<DataObject>
  className?: string
  description?: string
  disabled?: boolean
}

export function CMRadioGroup({
  inputName,
  label,
  data,
  className,
  description = '',
  disabled = false,
}: CMRadioGroupProps) {
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className={cn('w-full', className)}>
          <div className="mb-2">
            <FormLabel className="text-base">{label}</FormLabel>
            {description && <FormDescription>{description}</FormDescription>}
          </div>
          <FormControl>
            <RadioGroup
              onValueChange={field.onChange}
              defaultValue={field.value}
              className="flex flex-col"
            >
              {data.map((item) => (
                <FormItem
                  key={item.value}
                  className="flex-row items-center gap-3"
                >
                  <FormControl>
                    <RadioGroupItem
                      value={item.value}
                      disabled={disabled || item.disabled}
                    />
                  </FormControl>
                  <FormLabel className="font-normal">{item.label}</FormLabel>
                </FormItem>
              ))}
            </RadioGroup>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
