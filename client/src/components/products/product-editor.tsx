import { useEffect, useState } from 'react'
import { useFormState } from 'react-hook-form'
import { CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { brandOptionQueryOptions, brandOptionsQueryOptions } from '@/api/brands'
import {
  categoryOptionQueryOptions,
  mainCategoryChoicesQueryOptions,
} from '@/api/categories'
import { useLabels } from '@/hooks/use-labels'
import { useMoney } from '@/hooks/use-money'
import { useListLanguage } from '@/hooks/use-list-language'
import { ApiError } from '@/lib/api-client'
import { translationKey } from '@/lib/i18n'
import { MAX_DESCRIPTION_LENGTH } from '@/lib/rich-text'
import { CMInput } from '../common/cm-input'
import { CMRichText } from '../common/cm-rich-text'
import { CMSelect } from '../common/cm-select'
import { CMSwitchBox } from '../common/cm-switch-box'
import { FormFooter } from '../common/form-footer'
import { TranslationTabs, useTranslationTab } from '../common/translation-tabs'
import { Form } from '../ui/form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { ProductChoiceField } from './product-choice-field'
import { ProductImagesField } from './product-images-field'
import { ProductSubcategoriesField } from './product-subcategories-field'
import { ProductVariantsField } from './product-variants-field'
import type { FieldErrors, FieldPath, UseFormReturn } from 'react-hook-form'
import type { ProductFormType } from '@/schemas/product-form'
import type { CatalogLanguage } from '@/types/language'

const SECTIONS = ['description', 'general', 'variants', 'media'] as const
type Section = (typeof SECTIONS)[number]

// The tab each value is edited in. A Record over the form's values, so a new
// one without a tab, whose errors would stay hidden, is a type error.
const SECTION_OF: Record<keyof ProductFormType, Section> = {
  translations: 'description',
  categoryId: 'general',
  subcategories: 'general',
  brandId: 'general',
  audience: 'general',
  price: 'general',
  isActive: 'general',
  baseSku: 'variants',
  variants: 'variants',
  images: 'media',
}

// The first field with an error in a tab, in the order they are shown
const firstInvalidField = (
  errors: FieldErrors<ProductFormType>,
  section: Section,
): FieldPath<ProductFormType> | undefined => {
  const name = (Object.keys(SECTION_OF) as Array<keyof ProductFormType>).find(
    (key) => SECTION_OF[key] === section && errors[key],
  )
  if (name !== 'variants') return name
  const rows = errors.variants ?? []
  for (let index = 0; index < (rows.length ?? 0); index++) {
    if (rows[index]?.sku) return `variants.${index}.sku`
    if (rows[index]?.stock) return `variants.${index}.stock`
  }
}

type ProductEditorProps = {
  title: string
  form: UseFormReturn<ProductFormType>
  // The active languages, in their order, one tab each
  languages: Array<CatalogLanguage>
  // For the base SKU: the product's id, or the next one for a new product
  productNumber: number
  // Changes with each save, after which the variants removed before it are
  // gone for good
  version?: string
  isEditMode?: boolean
  isPending: boolean
  // What the API answered to the last save, if it refused it
  error?: Error | null
  onSubmit: (values: ProductFormType) => void
}

// The product in tabs. All of them stay mounted, so the form keeps every
// field, and sending it with errors opens a tab that has one.
export function ProductEditor({
  title,
  form,
  languages,
  productNumber,
  version,
  isEditMode = false,
  isPending,
  error,
  onSubmit,
}: ProductEditorProps) {
  const { t } = useTranslation(['products', 'common'])
  const { audienceLabel } = useLabels()
  const { currency } = useMoney()
  const lang = useListLanguage()
  const { tab, setTab, showErrorTab } = useTranslationTab(form, languages)

  const [section, setSection] = useState<Section>('description')
  const { errors } = useFormState({ control: form.control })
  // The form waits for the images that are on their way
  const [uploading, setUploading] = useState(0)

  const hasErrors = (
    where: Section,
    invalid: FieldErrors<ProductFormType> = errors,
  ) =>
    (Object.keys(invalid) as Array<keyof ProductFormType>).some(
      (name) => SECTION_OF[name] === where,
    )

  // The field to focus once its tab is shown, as a hidden one cannot get
  // the focus. An object, so the same field can be asked for again.
  const [toFocus, setToFocus] = useState<{
    field: FieldPath<ProductFormType>
  }>()
  useEffect(() => {
    if (toFocus) form.setFocus(toFocus.field)
  }, [toFocus])

  // A SKU that another product has, which only the API can tell
  useEffect(() => {
    if (!(error instanceof ApiError) || error.code !== 'sku_taken') return
    const fields = error.fields.filter((field) =>
      /^variants\.\d+\.sku$/.test(field),
    ) as Array<`variants.${number}.sku`>
    if (!fields.length) return
    for (const field of fields) {
      form.setError(field, {
        type: 'server',
        message: translationKey('validation.skuTaken'),
      })
    }
    setSection('variants')
    setToFocus({ field: fields[0] })
  }, [error])

  // The open tab stays when it has an error of its own
  const showErrors = (invalid: FieldErrors<ProductFormType>) => {
    const target = hasErrors(section, invalid)
      ? section
      : SECTIONS.find((item) => hasErrors(item, invalid))
    if (!target) return
    setSection(target)
    if (target === 'description') {
      showErrorTab(invalid)
      return
    }
    const field = firstInvalidField(invalid, target)
    if (field) setToFocus({ field })
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h3 className="text-2xl font-semibold">{title}</h3>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit, showErrors)}
          className="mb-6 space-y-6"
        >
          <Tabs
            value={section}
            onValueChange={(value: Section) => setSection(value)}
            className="gap-6"
          >
            <TabsList variant="line" aria-label={t('form.sections.label')}>
              {SECTIONS.map((item) => (
                <TabsTrigger key={item} value={item} variant="line">
                  {t(`form.sections.${item}`)}
                  {hasErrors(item) && (
                    <>
                      <CircleAlert className="text-destructive" />
                      <span className="sr-only">
                        {t('common:translations.hasErrors')}
                      </span>
                    </>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="description" keepMounted>
              <TranslationTabs
                languages={languages}
                tab={tab}
                onTabChange={setTab}
                descriptionMaxLength={MAX_DESCRIPTION_LENGTH}
                renderDescription={(props) => <CMRichText {...props} />}
              />
            </TabsContent>
            <TabsContent value="general" keepMounted>
              <div className="grid items-start gap-6 sm:grid-cols-2">
                <ProductChoiceField
                  name="categoryId"
                  label={t('form.category')}
                  placeholder={t('form.categorySearch')}
                  optionsQuery={(q) => mainCategoryChoicesQueryOptions(lang, q)}
                  selectedQuery={(id) => categoryOptionQueryOptions(lang, id)}
                />
                <ProductSubcategoriesField />
                <ProductChoiceField
                  name="brandId"
                  label={t('filters.brand')}
                  placeholder={t('form.brandSearch')}
                  optionsQuery={brandOptionsQueryOptions}
                  selectedQuery={brandOptionQueryOptions}
                />
                <CMSelect
                  inputName="audience"
                  label={t('columns.audience')}
                  placeholder={t('form.selectAudience')}
                  data={AUDIENCE_IDS.map((id) => ({
                    value: id,
                    label: audienceLabel(id),
                  }))}
                />
                <CMInput
                  inputName="price"
                  label={
                    currency ? t('form.priceIn', { currency }) : t('form.price')
                  }
                  inputMode="decimal"
                  autoComplete="off"
                />
                <CMSwitchBox
                  inputName="isActive"
                  label={t('form.status')}
                  description={t('form.statusHint')}
                />
              </div>
            </TabsContent>
            <TabsContent value="variants" keepMounted>
              <ProductVariantsField
                key={version}
                productNumber={productNumber}
                isNew={!isEditMode}
              />
            </TabsContent>
            <TabsContent value="media" keepMounted>
              <ProductImagesField
                uploading={uploading}
                onUploadingChange={setUploading}
              />
            </TabsContent>
          </Tabs>

          <FormFooter
            form={form}
            isEditMode={isEditMode}
            isLoading={isPending || uploading > 0}
          />
        </form>
      </Form>
    </div>
  )
}
