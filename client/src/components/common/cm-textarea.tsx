import { useFormContext } from 'react-hook-form'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { Textarea } from '../ui/textarea'
import type { TextareaHTMLAttributes } from 'react'

type CMTextareaProps = {
  inputName: string
  label: string
} & TextareaHTMLAttributes<HTMLTextAreaElement>

export function CMTextarea({ label, inputName, ...props }: CMTextareaProps) {
  const form = useFormContext()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => {
        const currentLength = field.value?.length || 0
        return (
          <FormItem className="w-full">
            <FormLabel htmlFor={inputName} className="text-base">
              {label}
            </FormLabel>
            <FormControl>
              <div className="flex flex-col">
                <Textarea id={inputName} {...props} {...field} />
                {props.maxLength && (
                  <div className="text-sm text-muted-foreground ml-3">
                    {currentLength} / {props.maxLength || 0}
                  </div>
                )}
              </div>
            </FormControl>
            <FormMessage className="-mt-2" />
          </FormItem>
        )
      }}
    />
  )
}
