import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircleIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import {
  createLanguage,
  editLanguage,
  languagesQueryOptions,
} from '@/api/languages'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import {
  languageCreateFormSchema,
  languageEditFormSchema,
} from '@/schemas/language-form'
import { Button } from '../ui/button'
import { Form } from '../ui/form'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { LanguageForm } from './language-form'
import type { ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type { CatalogLanguage } from '@/types/language'
import type {
  LanguageCreateFormType,
  LanguageEditFormType,
} from '@/schemas/language-form'

type LanguageDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
} & (
  | { mode: 'create'; addedCodes: Array<string> }
  | { mode: 'edit'; language: CatalogLanguage }
)

function DialogForm<T extends Record<string, unknown>>({
  form,
  onSubmit,
  isPending,
  children,
}: {
  form: UseFormReturn<T>
  onSubmit: (values: T) => void
  isPending: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
      >
        {children}
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>
            {t('dialog.cancel')}
          </DialogClose>
          <Button type="submit" disabled={isPending || !form.formState.isDirty}>
            {isPending && <LoaderCircleIcon className="animate-spin" />}
            {t('form.save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}

function useSaved(onDone: () => void) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({
      queryKey: languagesQueryOptions().queryKey,
    })
    onDone()
  }
}

function CreateForm({
  addedCodes,
  onDone,
}: {
  addedCodes: Array<string>
  onDone: () => void
}) {
  const { t } = useTranslation('languages')
  const apiErrorMessage = useApiErrorMessage()
  const saved = useSaved(onDone)
  const form = useForm<LanguageCreateFormType>({
    resolver: zodResolver(languageCreateFormSchema),
    defaultValues: { code: '', name: '' },
  })

  const { mutate, isPending } = useMutation({
    mutationFn: createLanguage,
    onSuccess: () => {
      toast.success(t('toast.created'))
      saved()
    },
    onError: (err) => {
      toast.error(t('toast.createFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <DialogForm form={form} onSubmit={mutate} isPending={isPending}>
      <LanguageForm mode="create" addedCodes={addedCodes} />
    </DialogForm>
  )
}

function EditForm({
  language,
  onDone,
}: {
  language: CatalogLanguage
  onDone: () => void
}) {
  const { t } = useTranslation('languages')
  const apiErrorMessage = useApiErrorMessage()
  const saved = useSaved(onDone)
  const form = useForm<LanguageEditFormType>({
    resolver: zodResolver(languageEditFormSchema),
    defaultValues: { name: language.name },
  })

  const { mutate, isPending } = useMutation({
    mutationFn: editLanguage,
    onSuccess: () => {
      toast.success(t('toast.updated'))
      saved()
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <DialogForm
      form={form}
      onSubmit={(values) => mutate({ code: language.code, ...values })}
      isPending={isPending}
    >
      <LanguageForm mode="edit" code={language.code} />
    </DialogForm>
  )
}

// Adding a language, or renaming one, over the list. The form is inside
// the popup, so each opening starts from fresh values.
export function LanguageDialog(props: LanguageDialogProps) {
  const { t } = useTranslation('languages')
  const close = () => props.onOpenChange(false)

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {props.mode === 'create' ? t('create') : t('edit')}
          </DialogTitle>
        </DialogHeader>
        {props.mode === 'create' ? (
          <CreateForm addedCodes={props.addedCodes} onDone={close} />
        ) : (
          <EditForm language={props.language} onDone={close} />
        )}
      </DialogContent>
    </Dialog>
  )
}
