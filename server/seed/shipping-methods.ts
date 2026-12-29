// The demo shop's shipping methods, in their order. The prices are in whole
// cents of the shop's currency.

export type SeedShippingMethod = {
  id: number
  price: number
  freeFrom: number | null
  isActive: boolean
  position: number
  translations: Record<string, { name: string; description: string | null }>
  createdAt: string
  updatedAt: string
}

const methods: Array<
  Pick<SeedShippingMethod, 'price' | 'freeFrom' | 'isActive' | 'translations'>
> = [
  {
    price: 390,
    freeFrom: 10000,
    isActive: true,
    translations: {
      en: { name: 'Courier office', description: '1 to 2 working days' },
      bg: { name: 'До офис на куриер', description: '1 до 2 работни дни' },
    },
  },
  {
    price: 590,
    freeFrom: 10000,
    isActive: true,
    translations: {
      en: { name: 'Home delivery', description: '1 to 2 working days' },
      bg: { name: 'До адрес', description: '1 до 2 работни дни' },
    },
  },
  {
    price: 0,
    freeFrom: null,
    isActive: true,
    translations: {
      en: { name: 'Store pickup', description: 'Ready the same day' },
      bg: { name: 'Вземане от магазина', description: 'Готова същия ден' },
    },
  },
  {
    price: 1290,
    freeFrom: null,
    isActive: false,
    translations: {
      en: { name: 'Express delivery', description: 'The next day by noon' },
      bg: { name: 'Експресна доставка', description: 'До обяд на другия ден' },
    },
  },
]

export const seedShippingMethods: Array<SeedShippingMethod> = methods.map(
  (method, position) => ({
    id: position + 1,
    ...method,
    position,
    createdAt: '2026-01-05T08:00:00.000Z',
    updatedAt: '2026-01-05T08:00:00.000Z',
  }),
)
