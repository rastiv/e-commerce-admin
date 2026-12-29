import { useTranslation } from 'react-i18next'
import { Form } from '../ui/form'
import { FormFooter } from '../common/form-footer'
import { TranslationTabs, useTranslationTab } from '../common/translation-tabs'
import { CategoryParentField } from './category-parent-field'
import type { UseFormReturn } from 'react-hook-form'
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

// The parent, and the name and description in each language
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
  const { tab, setTab, showErrorTab } = useTranslationTab(form, languages)

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{title}</h3>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit, showErrorTab)}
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

          <TranslationTabs
            languages={languages}
            tab={tab}
            onTabChange={setTab}
            descriptionMaxLength={500}
          />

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
