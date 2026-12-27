import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'

type DataObject = {
  value: string
  label: string
}

type CMSelectProps = {
  label: string
  inputName: string
  data: Array<DataObject>
  className?: string
  placeholder?: string
  disabled?: boolean
}

export function CMSelect({
  inputName,
  label,
  data,
  className,
  placeholder = '',
  disabled = false,
}: CMSelectProps) {
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className={cn('w-full', className)}>
          <FormLabel htmlFor={inputName} className="text-base">
            {label}
          </FormLabel>
          <Select
            name={field.name}
            // The form keeps '' for no choice, Base UI null
            value={field.value || null}
            onValueChange={(value) => field.onChange(value ?? '')}
            items={data}
            disabled={disabled}
          >
            <FormControl>
              <SelectTrigger
                id={inputName}
                ref={field.ref}
                onBlur={field.onBlur}
                className="w-full"
              >
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {data.map((item) => (
                <SelectItem
                  key={`${inputName}_${item.value}`}
                  value={item.value}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
