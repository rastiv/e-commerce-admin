import { useFormContext } from 'react-hook-form'
import {
  FormControl,
  FormDescription,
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
  // Shown below the input, and above a message
  hint?: string
} & InputHTMLAttributes<HTMLInputElement>

export function CMInput({ label, inputName, hint, ...props }: CMInputProps) {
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
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
