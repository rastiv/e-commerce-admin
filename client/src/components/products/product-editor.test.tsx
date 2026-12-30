import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { zodResolver } from '@hookform/resolvers/zod'
import i18n from '@/lib/i18n'
import {
  productFormSchema,
  toProductBody,
  toProductFormValues,
} from '@/schemas/product-form'
import { category, createFakeCategoriesApi } from '@/test/fake-categories-api'
import { ApiError } from '@/lib/api-client'
import { ProductEditor } from './product-editor'
import type * as ApiClient from '@/lib/api-client'
import type * as Router from '@tanstack/react-router'
import type { ProductFormType } from '@/schemas/product-form'
import type { CatalogLanguage } from '@/types/language'
import type { ProductBody, ProductDetails } from '@/types/product'

const LANGUAGES = ['en', 'bg'].map((code, position) => ({
  code,
  position,
})) as Array<CatalogLanguage>

// The form's footer goes back through the router
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useLocation: () => ({ pathname: '/products/create' }),
  useRouter: () => ({ navigate: vi.fn(), history: { go: vi.fn() } }),
}))

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  apiClient: api,
}))

// jsdom cannot draw. A file called broken is not an image.
vi.mock('@/lib/prepare-image', () => ({
  MAX_SIDE: 1600,
  loadImage: (url: string) => Promise.resolve(url),
  prepareImage: (file: File) =>
    file.name === 'broken.png'
      ? Promise.reject(new ApiError('unsupported_image'))
      : Promise.resolve(file),
}))
// Its canvas does not work here either
vi.mock('pixedi', () => ({
  Pixedi: (props: { image: string; onSave: (image: Blob) => void }) => (
    <button
      type="button"
      onClick={() =>
        props.onSave(new File(['x'], 'edited.webp', { type: 'image/webp' }))
      }
    >
      Save {props.image}
    </button>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const SHOES = { id: 1, name: 'Shoes' }
const OUTDOOR = { id: 2, name: 'Outdoor' }
const CATEGORIES = [
  category(1, 'Shoes'),
  category(2, 'Outdoor', { position: 1 }),
  category(3, 'Running', { parentId: 1, parent: SHOES }),
  category(4, 'Hiking boots', { parentId: 2, parent: OUTDOOR }),
]
const BRAND = { id: 5, name: 'Swiftmark', url: null, description: null }

const PRODUCT: ProductDetails = {
  id: 1,
  name: 'Tempo',
  description: null,
  category: SHOES,
  subcategories: [{ id: 3, name: 'Running' }],
  brand: { id: 5, name: 'Swiftmark' },
  audience: 'men',
  price: 12990,
  isActive: true,
  stock: 15,
  variants: [
    { id: 11, color: 'red', size: '42', sku: 'T-RED-42', stock: 12 },
    { id: 12, color: 'navy', size: '42', sku: 'T-NAVY-42', stock: 3 },
  ],
  images: [
    { key: 'demo/a.svg', url: '/demo/a.svg', color: 'red' },
    { key: 'demo/b.svg', url: '/demo/b.svg', color: null },
  ],
  missingLanguages: ['bg'],
  createdAt: '2026-05-01T10:00:00.000Z',
  updatedAt: '2026-05-01T10:00:00.000Z',
  translations: { en: { name: 'Tempo', description: null } },
}

beforeEach(async () => {
  vi.clearAllMocks()
  const categories = createFakeCategoriesApi(CATEGORIES)
  api.get.mockImplementation((url: string, config) => {
    if (url === '/brands') {
      return Promise.resolve({ data: { data: [BRAND], total: 1 } })
    }
    if (url === '/brands/5') return Promise.resolve({ data: { brand: BRAND } })
    const match = /^\/categories\/(\d+)$/.exec(url)
    if (match) {
      return Promise.resolve({
        data: { category: CATEGORIES[Number(match[1]) - 1] },
      })
    }
    return categories.get(url, config)
  })
  await i18n.changeLanguage('en')
})

function Editor({
  product,
  error,
  onSend,
}: {
  product?: ProductDetails
  error?: Error
  onSend: (body: ProductBody) => void
}) {
  const form = useForm<ProductFormType>({
    resolver: zodResolver(productFormSchema('en')),
    defaultValues: toProductFormValues(
      LANGUAGES,
      product,
      product ? '' : '0061',
    ),
  })
  return (
    <ProductEditor
      title="Product"
      productNumber={product?.id ?? 61}
      isEditMode={Boolean(product)}
      form={form}
      languages={LANGUAGES}
      isPending={false}
      error={error}
      onSubmit={(values) => onSend(toProductBody(values, product))}
    />
  )
}

let refuse: (error: Error) => void

const renderEditor = (product?: ProductDetails) => {
  const onSend = vi.fn<(body: ProductBody) => void>()
  const client = new QueryClient()
  const editor = (error?: Error) => (
    <QueryClientProvider client={client}>
      <Editor product={product} error={error} onSend={onSend} />
    </QueryClientProvider>
  )
  const view = render(editor())
  // As when the API refuses a save
  refuse = (error) => view.rerender(editor(error))
  return onSend
}

const type = (name: string | RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } })

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))

const valueOf = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name }).value

const openTab = (name: string) =>
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${name}`) }))

const isOpen = (name: string) =>
  screen
    .getByRole('tab', { name: new RegExp(`^${name}`) })
    .getAttribute('aria-selected') === 'true'

const images = () =>
  screen
    .queryAllByRole<HTMLImageElement>('img', { name: /^Image / })
    .map((image) => image.getAttribute('src'))

const chooseFiles = (...names: Array<string>) =>
  fireEvent.change(screen.getByLabelText('Add images', { selector: 'input' }), {
    target: {
      files: names.map((name) => new File(['x'], name, { type: 'image/png' })),
    },
  })

// Opens the menu of an image and picks an action
const imageAction = async (image: string, action: string) => {
  press(`Actions for ${image}`)
  fireEvent.click(await screen.findByRole('menuitem', { name: action }))
}

const skus = () =>
  screen
    .getAllByRole<HTMLInputElement>('textbox', { name: /^SKU: / })
    .map((input) => input.value)

const addSizes = (text: string) => {
  type('Sizes', text)
  press('Add')
}

const save = () =>
  fireEvent.click(screen.getAllByRole('button', { name: /^(Save|Update)$/ })[0])

// Opens a combobox by its button and picks an option
const choose = async (field: string, option: string) => {
  const input = screen.getByRole('combobox', { name: field })
  const group = input.closest<HTMLElement>(
    '[data-slot="combobox-input-group"]',
  )!
  fireEvent.click(within(group).getByRole('button'))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('ProductEditor', () => {
  it('fills a row for each color and size from the base SKU', () => {
    renderEditor()
    openTab('Variants')
    type('Base SKU', 'hop-1')
    expect(skus()).toEqual(['HOP-1'])

    press('Red')
    press('Blue')
    addSizes('43, 42')
    expect(skus()).toEqual([
      'HOP-1-RED-42',
      'HOP-1-RED-43',
      'HOP-1-BLUE-42',
      'HOP-1-BLUE-43',
    ])

    // One typed by hand no longer follows the base
    type('SKU: Red, 43', 'OWN')
    type('Base SKU', 'hop-2')
    expect(skus()).toEqual([
      'HOP-2-RED-42',
      'OWN',
      'HOP-2-BLUE-42',
      'HOP-2-BLUE-43',
    ])
  })

  it('makes the SKUs of a new product from its brand', async () => {
    renderEditor()
    openTab('Variants')
    press('Red')
    addSizes('42')
    expect(skus()).toEqual(['0061-RED-42'])

    openTab('General')
    await choose('Brand', 'Swiftmark')
    openTab('Variants')
    await waitFor(() => expect(skus()).toEqual(['SWI-0061-RED-42']))

    // Cleared, it comes back with the next size
    type('Base SKU', '')
    expect(skus()).toEqual([''])
    addSizes('43')
    expect(skus()).toEqual(['SWI-0061-RED-42', 'SWI-0061-RED-43'])
  })

  it('makes a SKU for a new size of a product whose SKUs share no start', () => {
    renderEditor({
      ...PRODUCT,
      variants: [
        { id: 11, color: null, size: '42', sku: 'AAA', stock: 1 },
        { id: 12, color: null, size: '43', sku: 'BBB', stock: 1 },
      ],
    })
    openTab('Variants')
    expect(valueOf('Base SKU')).toBe('')
    addSizes('44')
    // The brand is still loading
    expect(skus()).toEqual(['AAA', 'BBB', '0001-44'])
  })

  it('gives a color taken out by mistake its stock back, as the same variant', async () => {
    const onSend = renderEditor(PRODUCT)
    openTab('Variants')
    press('Expand all')
    type('Stock: Navy, 42', '7')
    press('Navy')
    expect(skus()).toEqual(['T-RED-42'])
    press('Navy')
    expect(valueOf('Stock: Navy, 42')).toBe('7')

    save()
    await waitFor(() => expect(onSend).toHaveBeenCalled())
    expect(onSend.mock.calls[0][0].variants).toEqual([
      { ...PRODUCT.variants[0], loadedStock: 12 },
      { ...PRODUCT.variants[1], stock: 7, loadedStock: 3 },
    ])
  })

  it('takes out one combination, and puts it back', () => {
    renderEditor(PRODUCT)
    openTab('Variants')
    press('Expand all')
    addSizes('43')
    press('Remove Navy, 43')
    expect(skus()).toEqual(['T-RED-42', 'T-RED-43', 'T-NAVY-42'])
    press('Add the missing combination')
    expect(skus()).toHaveLength(4)
  })

  it('opens the tab and the language with an error, and marks the tabs', async () => {
    const onSend = renderEditor()
    // Something changed, so the form can be sent
    type('Name', 'x')
    openTab('Bulgarian')
    // A new product has a SKU of its own, so the variants start valid
    openTab('Variants')
    type('Base SKU', '')
    openTab('Media')
    save()
    await waitFor(() => expect(isOpen('Description')).toBe(true))
    expect(isOpen('English')).toBe(true)
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('textbox', { name: 'Name' }),
      ),
    )
    expect(
      ['Description', 'General', 'Variants', 'Media'].map(
        (name) =>
          screen.getByRole('tab', { name: new RegExp(`^${name}`) }).textContent,
      ),
    ).toEqual([
      'Description(has errors)',
      'General(has errors)',
      'Variants(has errors)',
      'Media',
    ])
    expect(onSend).not.toHaveBeenCalled()
  })

  it('stays on a tab that has an error of its own', async () => {
    renderEditor()
    type('Name', 'x')
    openTab('General')
    save()
    await screen.findAllByText('This field is required')
    expect(isOpen('General')).toBe(true)
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('combobox', { name: 'Main category' }),
      ),
    )
  })

  it('opens the variants on the row with an error', async () => {
    const onSend = renderEditor(PRODUCT)
    openTab('Variants')
    press('Expand all')
    type('Stock: Navy, 42', '-1')
    press('Collapse all')
    openTab('Description')
    save()
    await waitFor(() => expect(isOpen('Variants')).toBe(true))
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('textbox', { name: 'Stock: Navy, 42' }),
      ),
    )
    expect(onSend).not.toHaveBeenCalled()
  })

  it('folds the rows of each color, with their stock in the heading', () => {
    renderEditor(PRODUCT)
    openTab('Variants')
    const heading = (color: string) =>
      screen.getByRole('button', { name: new RegExp(`^${color}1 size`) })
    expect(heading('Red').textContent).toBe('Red1 sizeStock: 12')
    expect(screen.queryByRole('textbox', { name: /^SKU: / })).toBeNull()
    expect(screen.getByText('Total stock: 15')).toBeTruthy()

    fireEvent.click(heading('Red'))
    expect(skus()).toEqual(['T-RED-42'])
    type('Stock: Red, 42', '20')
    expect(heading('Red').textContent).toBe('Red1 sizeStock: 20')
    expect(screen.getByText('Total stock: 23')).toBeTruthy()
  })

  it('fills the stock of every variant, or of one color', async () => {
    renderEditor(PRODUCT)
    openTab('Variants')
    press('Expand all')
    const fill = 'Stock for several variants'
    type(fill, '-1')
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Fill in' })
        .disabled,
    ).toBe(true)
    type(fill, '30')
    press('Fill in')
    expect(valueOf('Stock: Red, 42')).toBe('30')
    expect(valueOf('Stock: Navy, 42')).toBe('30')

    fireEvent.click(screen.getByRole('combobox', { name: 'Fill for' }))
    const navy = await screen.findByRole('option', { name: 'Navy' })
    fireEvent.pointerDown(navy, { pointerType: 'mouse' })
    fireEvent.click(navy, { detail: 1 })
    type(fill, '5')
    press('Fill in')
    expect(valueOf('Stock: Red, 42')).toBe('30')
    expect(valueOf('Stock: Navy, 42')).toBe('5')
  })

  it('opens the row whose SKU another product has', async () => {
    renderEditor(PRODUCT)
    refuse(new ApiError('sku_taken', 409, undefined, ['variants.1.sku']))
    await waitFor(() => expect(isOpen('Variants')).toBe(true))
    expect(await screen.findByText('Another product has this SKU')).toBeTruthy()
    // Only the color with the error opens
    expect(skus()).toEqual(['T-NAVY-42'])
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'SKU: Navy, 42' }),
    )
  })

  it('adds images, and saves them in their order with a color', async () => {
    api.post.mockImplementation((_url: string, file: File) =>
      Promise.resolve({
        data: {
          image: { key: `uploads/${file.name}`, url: `/api/${file.name}` },
        },
      }),
    )
    const onSend = renderEditor(PRODUCT)
    openTab('Media')
    chooseFiles('c.png', 'broken.png', 'd.png')
    // Saving waits for the uploads
    expect(
      screen.getAllByRole<HTMLButtonElement>('button', { name: 'Update' })[0]
        .disabled,
    ).toBe(true)
    await waitFor(() =>
      expect(images()).toEqual([
        '/demo/a.svg',
        '/demo/b.svg',
        '/api/c.png',
        '/api/d.png',
      ]),
    )
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'broken.png was not uploaded. It is not a JPEG, PNG or WebP image.',
    )

    await imageAction('Image 4', 'Make main')
    await imageAction('Image 2', 'Right')
    await imageAction('Image 4', 'Remove')
    expect(images()).toEqual(['/api/d.png', '/demo/b.svg', '/demo/a.svg'])

    fireEvent.click(screen.getByRole('combobox', { name: 'Color of Image 1' }))
    const navy = await screen.findByRole('option', { name: 'Navy' })
    fireEvent.pointerDown(navy, { pointerType: 'mouse' })
    fireEvent.click(navy, { detail: 1 })
    save()
    await waitFor(() => expect(onSend).toHaveBeenCalled())
    expect(onSend.mock.calls[0][0].images).toEqual([
      { key: 'uploads/d.png', color: 'navy' },
      { key: 'demo/b.svg', color: null },
      { key: 'demo/a.svg', color: 'red' },
    ])
  })

  it('puts an edited image in the place of the old one', async () => {
    api.post.mockRejectedValueOnce(new ApiError('upload_limit', 429))
    api.post.mockResolvedValue({
      data: { image: { key: 'uploads/e.webp', url: '/api/e.webp' } },
    })
    const onSend = renderEditor(PRODUCT)
    openTab('Media')
    await imageAction('Image 1', 'Edit')
    const saveEdited = await screen.findByRole('button', {
      name: 'Save /demo/a.svg',
    })
    // Refused, the editor stays open
    fireEvent.click(saveEdited)
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce())
    expect(screen.getByRole('dialog', { name: 'Edit image' })).toBeTruthy()

    fireEvent.click(saveEdited)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(images()).toEqual(['/api/e.webp', '/demo/b.svg'])
    save()
    await waitFor(() => expect(onSend).toHaveBeenCalled())
    expect(onSend.mock.calls[0][0].images[0]).toEqual({
      key: 'uploads/e.webp',
      color: 'red',
    })
  })

  it('takes out every image, and brings them back when discarded', async () => {
    const onSend = renderEditor(PRODUCT)
    openTab('Media')
    await imageAction('Image 1', 'Remove')
    await imageAction('Image 1', 'Remove')
    expect(images()).toEqual([])
    fireEvent.click(screen.getAllByRole('button', { name: 'Discard' })[0])
    expect(images()).toHaveLength(2)

    await imageAction('Image 1', 'Remove')
    await imageAction('Image 1', 'Remove')
    save()
    await waitFor(() => expect(onSend).toHaveBeenCalled())
    expect(onSend.mock.calls[0][0].images).toEqual([])
  })

  it('takes 10 images at most', async () => {
    api.post.mockImplementation((_url: string, file: File) =>
      Promise.resolve({
        data: { image: { key: file.name, url: file.name } },
      }),
    )
    renderEditor(PRODUCT)
    openTab('Media')
    chooseFiles(...Array.from({ length: 9 }, (_, n) => `${n}.png`))
    await waitFor(() => expect(images()).toHaveLength(10))
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'A product may have up to 10 images.',
    )
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Add images' })
        .disabled,
    ).toBe(true)
  })

  it('shows the description of each language in its editor', () => {
    renderEditor({
      ...PRODUCT,
      translations: {
        en: { name: 'Tempo', description: 'Light.' },
        bg: { name: 'Темпо', description: '<p><strong>Леки</strong></p>' },
      },
    })
    const editor = () => screen.getByRole('textbox', { name: 'Description' })
    // An old description with no tags
    expect(editor().innerHTML).toBe('<p>Light.</p>')
    openTab('Bulgarian')
    expect(editor().innerHTML).toBe('<p><strong>Леки</strong></p>')
  })

  it('sends a new product', async () => {
    const onSend = renderEditor()
    type('Name', 'Summit')
    openTab('Variants')
    type('Base SKU', 'sum-1')
    press('Brown')
    type('Stock: Brown', '4')
    openTab('General')
    type('Price', '89,90')
    await choose('Main category', 'Shoes')
    await choose('Brand', 'Swiftmark')

    // First those of the main category, and with a search all of them
    await choose('Subcategories', 'Shoes › Running')
    fireEvent.input(screen.getByRole('combobox', { name: 'Subcategories' }), {
      target: { value: 'hik' },
      inputType: 'insertText',
    })
    fireEvent.click(
      await screen.findByRole('option', { name: 'Outdoor › Hiking boots' }),
    )
    press('Remove Running')

    fireEvent.click(screen.getByRole('combobox', { name: 'For' }))
    const kids = await screen.findByRole('option', { name: 'Kids' })
    fireEvent.pointerDown(kids, { pointerType: 'mouse' })
    fireEvent.click(kids, { detail: 1 })

    save()
    await waitFor(() => expect(onSend).toHaveBeenCalled())
    expect(onSend).toHaveBeenCalledWith({
      translations: { en: { name: 'Summit', description: null } },
      categoryId: 1,
      subcategoryIds: [4],
      brandId: 5,
      audience: 'kids',
      price: 8990,
      isActive: true,
      variants: [{ color: 'brown', size: null, sku: 'SUM-1-BROWN', stock: 4 }],
      images: [],
    })
  })
})
