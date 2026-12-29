import { useId } from 'react'
import { useFormContext } from 'react-hook-form'
import { textOf } from '@/lib/rich-text'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form'
import { RichTextEditor } from './rich-text-editor'

type CMRichTextProps = {
  inputName: string
  label: string
  // In the characters that show, without the tags
  maxLength: number
}

export function CMRichText({ inputName, label, maxLength }: CMRichTextProps) {
  const form = useFormContext()
  const labelId = useId()

  return (
    <FormField
      control={form.control}
      name={inputName}
      render={({ field }) => {
        const length = textOf(field.value ?? '').length
        return (
          <FormItem className="w-full">
            {/* A label focuses only native fields on a click */}
            <FormLabel
              id={labelId}
              className="text-base"
              onClick={() => form.setFocus(inputName)}
            >
              {label}
            </FormLabel>
            <FormControl>
              <RichTextEditor
                ref={field.ref}
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                aria-labelledby={labelId}
              />
            </FormControl>
            <div
              className={cn(
                'text-muted-foreground -mt-1 ml-3 text-sm',
                length > maxLength && 'text-destructive',
              )}
            >
              {length} / {maxLength}
            </div>
            <FormMessage className="-mt-1" />
          </FormItem>
        )
      }}
    />
  )
}
