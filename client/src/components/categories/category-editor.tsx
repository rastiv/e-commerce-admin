import { useState } from 'react'
import { useFormState, useWatch } from 'react-hook-form'
import { CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { Form } from '../ui/form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { CMInput } from '../common/cm-input'
import { CMTextarea } from '../common/cm-textarea'
import { FormFooter } from '../common/form-footer'
import { CategoryParentField } from './category-parent-field'
import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import type { CatalogLanguage } from '@/types/language'
import type { CategoryFormType } from '@/schemas/category-form'

type CategoryEditorProps = {
  title: string
  form: UseFormReturn<CategoryFormType>
  // The active languages, in their order, one tab each
  languages: Array<CatalogLanguage>
  // The category being edited, which cannot go under itself
  categoryId?: number
  // Its parent, or the one chosen for a new subcategory
  initialParent?: { id: number; name: string } | null
  // A category with subcategories stays a main category
  parentLocked?: boolean
  isEditMode?: boolean
  isPending: boolean
  onSubmit: (values: CategoryFormType) => void
}

// The parent, and a tab for each language with the name and description
// in it. A tab marks a language with no translation, and one with an
// error.
export function CategoryEditor({
  title,
  form,
  languages,
  categoryId,
  initialParent,
  parentLocked = false,
  isEditMode = false,
  isPending,
  onSubmit,
}: CategoryEditorProps) {
  const { t } = useTranslation('categories')
  const { languageLabel } = useLabels()
  const [tab, setTab] = useState(languages[0].code)
  const translations = useWatch({
    control: form.control,
    name: 'translations',
  })
  const { errors } = useFormState({ control: form.control })

  // An error in a hidden tab opens it, as the field cannot get the focus
  // there
  const onInvalid = (invalid: FieldErrors<CategoryFormType>) => {
    if (invalid.translations?.[tab]) return
    const code = languages.find(
      (language) => invalid.translations?.[language.code],
    )?.code
    if (!code) return
    setTab(code)
    setTimeout(() => form.setFocus(`translations.${code}.name`))
  }

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{title}</h3>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit, onInvalid)}
          className="space-y-6 mb-6"
        >
          <div className="space-y-2">
            <CategoryParentField
              exceptId={categoryId}
              initialParent={initialParent}
              disabled={parentLocked}
            />
            {parentLocked && (
              <p className="text-muted-foreground text-sm">
                {t('parentLocked')}
              </p>
            )}
          </div>

          <Tabs value={tab} onValueChange={(value: string) => setTab(value)}>
            <TabsList aria-label={t('fields.languages')}>
              {languages.map(({ code }) => {
                const hasError = Boolean(errors.translations?.[code])
                // A language activated since the form opened has no value yet
                const isMissing = !(
                  code in translations && translations[code].name.trim()
                )
                return (
                  <TabsTrigger key={code} value={code}>
                    {languageLabel(code)}
                    {hasError ? (
                      <>
                        <CircleAlert className="text-destructive" />
                        <span className="sr-only">{t('tabs.hasErrors')}</span>
                      </>
                    ) : (
                      isMissing && (
                        <>
                          <span
                            aria-hidden
                            className="size-1.5 rounded-full bg-amber-500"
                          />
                          <span className="sr-only">
                            {t('tabs.noTranslation')}
                          </span>
                        </>
                      )
                    )}
                  </TabsTrigger>
                )
              })}
            </TabsList>
            {languages.map(({ code }) => (
              // Mounted while hidden, so the form keeps every field
              <TabsContent
                key={code}
                value={code}
                keepMounted
                className="space-y-6 pt-2"
              >
                <CMInput
                  inputName={`translations.${code}.name`}
                  label={t('fields.name')}
                />
                <CMTextarea
                  inputName={`translations.${code}.description`}
                  label={t('fields.description')}
                  maxLength={500}
                />
              </TabsContent>
            ))}
          </Tabs>

          <FormFooter
            form={form}
            isEditMode={isEditMode}
            isLoading={isPending}
          />
        </form>
      </Form>
    </div>
  )
}
