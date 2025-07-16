import { useFormContext } from 'react-hook-form'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Input } from '../ui/input'
import type { InputHTMLAttributes } from 'react'

type CMInputProps = {
  inputName: string
  label: string
} & InputHTMLAttributes<HTMLInputElement>

export function CMInput({ label, inputName, ...props }: CMInputProps) {
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => (
        <FormItem className="w-full">
          <FormLabel htmlFor={inputName} className="text-base">
            {label}
          </FormLabel>
          <FormControl>
            <Input id={inputName} {...props} {...field} />
          </FormControl>
          <FormMessage className="-mt-2" />
        </FormItem>
      )}
    />
  )
}
