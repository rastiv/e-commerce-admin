import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Checkbox } from '../ui/checkbox'

type DataObject = {
  value: string | number
  label: string
  disabled?: boolean
}

type CMCheckboxGroupProps = {
  inputName: string
  label: string
  data: Array<DataObject>
  className?: string
  description?: string
  disabled?: boolean
}

export function CMCheckboxGroup({
  inputName,
  label,
  data,
  className,
  description = '',
  disabled = false,
}: CMCheckboxGroupProps) {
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
          {data.map((item) => (
            <FormField
              key={`${inputName}_${item.value}`}
              control={form.control}
              name="items"
              render={() => {
                return (
                  <FormItem
                    key={item.value}
                    className="flex flex-row items-center gap-2"
                  >
                    <FormControl>
                      <Checkbox
                        checked={field.value?.includes(item.value) ?? false}
                        disabled={disabled || item.disabled}
                        onCheckedChange={(checked) => {
                          return checked
                            ? field.onChange([...field.value, item.value])
                            : field.onChange(
                                field.value?.filter(
                                  (value: string | number) =>
                                    value !== item.value,
                                ),
                              )
                        }}
                      />
                    </FormControl>
                    <FormLabel className="text-sm font-normal">
                      {item.label}
                    </FormLabel>
                  </FormItem>
                )
              }}
            />
          ))}
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
