// The products of the demo shop, in English and Bulgarian. The models,
// brands, prices and colors are listed below, and a model comes in every
// size of each of its colors. A fixed seed drives the stock and the dates, so
// every run gives the same products. The model names are made up, like the
// brands.
import { seedBrands } from './brands.ts'
import { seedCategories } from './categories.ts'
import { drawingKey, viewsOf } from './illustrations.ts'
import { createRandom } from './random.ts'
import type { Audience } from 'shopdesk-shared/audiences'
import type { Color } from 'shopdesk-shared/colors'
import type { SeedTranslation } from './categories.ts'
import type { Drawing } from './illustrations.ts'

export type SeedVariant = {
  id: number
  color: Color | null
  size: string | null
  sku: string
  stock: number
}

export type SeedImage = {
  key: string
  color: Color | null
  drawing: Drawing
}

export type SeedProduct = {
  id: number
  categoryId: number
  subcategoryIds: Array<number>
  brandId: number
  audience: Audience
  // In euro cents
  price: number
  isActive: boolean
  // By language code. English, the default language, is always there.
  translations: Record<string, SeedTranslation>
  // Color by color, each in the order of the sizes
  variants: Array<SeedVariant>
  // Every view of a color, then the next color
  images: Array<SeedImage>
  createdAt: string
  updatedAt: string
}

// The ids in seed/categories.ts
const SHOES = 1
const CLOTHING = 2
const ACCESSORIES = 3
const EQUIPMENT = 4
const OUTDOOR = 5

const ENGLISH_AUDIENCE: Record<Audience, string> = {
  men: "men's ",
  women: "women's ",
  kids: "kids' ",
  unisex: '',
}

// The Bulgarian adjective agrees with the noun: plural (обувки), masculine
// (суитшърт), feminine (тениска) or neuter (яке)
type Form = 'plural' | 'masculine' | 'feminine' | 'neuter'
const BULGARIAN_AUDIENCE: Record<Audience, Record<Form, string>> = {
  men: {
    plural: 'мъжки ',
    masculine: 'мъжки ',
    feminine: 'мъжка ',
    neuter: 'мъжко ',
  },
  women: {
    plural: 'дамски ',
    masculine: 'дамски ',
    feminine: 'дамска ',
    neuter: 'дамско ',
  },
  kids: {
    plural: 'детски ',
    masculine: 'детски ',
    feminine: 'детска ',
    neuter: 'детско ',
  },
  unisex: { plural: '', masculine: '', feminine: '', neuter: '' },
}

const SHOE_SIZES: Record<Audience, Array<string>> = {
  men: ['40', '41', '42', '42.5', '43', '44', '45'],
  women: ['36', '37', '37.5', '38', '39', '40'],
  unisex: ['38', '39', '40', '41', '42', '43', '44'],
  kids: ['28', '30', '32', '34'],
}
const CLOTHING_SIZES: Record<Audience, Array<string>> = {
  men: ['S', 'M', 'L', 'XL', 'XXL'],
  women: ['XS', 'S', 'M', 'L', 'XL'],
  unisex: ['S', 'M', 'L', 'XL'],
  kids: ['116', '128', '140', '152'],
}
const same = (sizes: Array<string>): Record<Audience, Array<string>> => ({
  men: sizes,
  women: sizes,
  unisex: sizes,
  kids: sizes,
})

type Model = [
  name: string,
  brandId: number,
  audience: Audience,
  // In euros
  price: number,
  // An empty list for a product that comes in no colors
  colors: Array<Color>,
]

type Line = {
  categoryId: number
  subcategoryIds: Array<number>
  type: [en: string, bg: string | null]
  form: Form
  drawing: Drawing
  description: [en: string, bg: string] | null
  // null for products that come in no sizes
  sizes: Record<Audience, Array<string>> | null
  models: Array<Model>
}

const LINES: Array<Line> = [
  {
    categoryId: SHOES,
    subcategoryIds: [6],
    type: ['running shoes', 'обувки за бягане'],
    form: 'plural',
    drawing: 'shoe',
    description: [
      'Cushioned road running shoes with a breathable mesh upper, for daily kilometers.',
      'Омекотени обувки за бягане по асфалт с дишаща мрежеста горна част, за всекидневните километри.',
    ],
    sizes: SHOE_SIZES,
    models: [
      ['Tempo 3', 2, 'men', 129, ['black', 'blue', 'lime']],
      ['Tempo 3', 2, 'women', 129, ['white', 'pink']],
      ['Cloudstep', 5, 'men', 109.9, ['grey', 'navy']],
      ['Cloudstep', 5, 'women', 109.9, ['grey', 'purple']],
      ['Quill Racer', 8, 'unisex', 179, ['orange', 'white']],
      ['Little Dash', 18, 'kids', 44.9, ['red', 'blue']],
    ],
  },
  {
    categoryId: SHOES,
    subcategoryIds: [7],
    type: ['training shoes', 'обувки за тренировки'],
    form: 'plural',
    drawing: 'shoe',
    description: [
      'A flat, stable sole for lifting and a flexible forefoot for everything else.',
      'Плоска и стабилна подметка за вдигане на тежести и гъвкава предна част за всичко останало.',
    ],
    sizes: SHOE_SIZES,
    models: [
      ['Anvil', 10, 'men', 99.9, ['black', 'grey']],
      ['Anvil', 10, 'women', 99.9, ['black', 'pink']],
      ['Baseline Pro', 11, 'men', 119, ['white']],
    ],
  },
  {
    categoryId: SHOES,
    subcategoryIds: [6, 8],
    type: ['trail running shoes', 'обувки за планинско бягане'],
    form: 'plural',
    drawing: 'trail-shoe',
    description: [
      'Deep lugs and a rock plate for steep, muddy ground.',
      'Дълбок грайфер и защитна пластина за стръмен и кален терен.',
    ],
    sizes: SHOE_SIZES,
    models: [
      ['Ridge 2', 1, 'men', 139, ['green', 'orange']],
      ['Ridge 2', 1, 'women', 139, ['purple', 'black']],
      ['Scree', 1, 'unisex', 159, ['red']],
    ],
  },
  {
    categoryId: SHOES,
    subcategoryIds: [9],
    type: ['basketball shoes', 'баскетболни обувки'],
    form: 'plural',
    drawing: 'high-top',
    description: [
      'High ankle support and a grippy sole for hard courts.',
      'Висока опора за глезена и подметка с добро сцепление за зала.',
    ],
    sizes: SHOE_SIZES,
    models: [
      ['Skyhook', 14, 'men', 134.9, ['black', 'red']],
      ['Fadeaway Low', 14, 'unisex', 114.9, ['white', 'navy']],
    ],
  },
  {
    categoryId: SHOES,
    subcategoryIds: [10],
    type: ['football boots', 'футболни обувки'],
    form: 'plural',
    drawing: 'football-boot',
    description: [
      'Light boots with molded studs for firm and artificial ground.',
      'Леки обувки с лети бутони за твърд терен и изкуствена трева.',
    ],
    sizes: SHOE_SIZES,
    models: [
      ['Volley FG', 6, 'men', 89.9, ['black', 'lime']],
      ['Volley Junior', 6, 'kids', 49.9, ['orange', 'blue']],
    ],
  },
  {
    categoryId: SHOES,
    subcategoryIds: [11],
    type: ['slides', 'чехли'],
    form: 'plural',
    drawing: 'slide',
    description: null,
    sizes: SHOE_SIZES,
    models: [
      ['Poolside', 9, 'unisex', 24.9, ['black', 'navy']],
      ['Driftwood', 9, 'women', 34.9, ['beige']],
    ],
  },
  {
    categoryId: SHOES,
    subcategoryIds: [25],
    type: ['hiking boots', 'туристически обувки'],
    form: 'plural',
    drawing: 'boot',
    description: [
      'Waterproof boots that hold the ankle on long days with a pack.',
      'Непромокаеми обувки, които държат глезена при дълги преходи с раница.',
    ],
    sizes: SHOE_SIZES,
    models: [
      ['Fjell GTX', 4, 'men', 189, ['beige', 'black']],
      ['Fjell GTX', 4, 'women', 189, ['grey']],
      ['Pathfinder Mini', 18, 'kids', 59.9, ['green']],
    ],
  },
  {
    categoryId: OUTDOOR,
    subcategoryIds: [8, 25],
    type: ['approach shoes', 'обувки за подход'],
    form: 'plural',
    drawing: 'trail-shoe',
    description: [
      'Sticky rubber and a stiff toe for rocky paths and easy scrambling.',
      'Лепкава гума и твърд връх за каменисти пътеки и лесно катерене.',
    ],
    sizes: SHOE_SIZES,
    models: [['Cairn', 12, 'unisex', 149, ['grey', 'orange']]],
  },
  {
    categoryId: CLOTHING,
    subcategoryIds: [12],
    type: ['running T-shirt', 'тениска за бягане'],
    form: 'feminine',
    drawing: 't-shirt',
    description: [
      'A light T-shirt that dries fast and has flat seams.',
      'Лека тениска, която съхне бързо и е с плоски шевове.',
    ],
    sizes: CLOTHING_SIZES,
    models: [
      ['Airlane', 2, 'men', 29.9, ['black', 'blue', 'white']],
      ['Airlane', 2, 'women', 29.9, ['pink', 'white']],
      ['Playground', 18, 'kids', 16.9, ['red', 'lime']],
    ],
  },
  {
    categoryId: CLOTHING,
    subcategoryIds: [13],
    type: ['shorts', 'шорти'],
    form: 'plural',
    drawing: 'shorts',
    description: null,
    sizes: CLOTHING_SIZES,
    models: [
      ['Breeze 5"', 3, 'men', 34.9, ['black', 'navy']],
      ['Breeze 3"', 3, 'women', 34.9, ['black', 'purple']],
      ['Forge', 10, 'men', 39.9, ['grey']],
    ],
  },
  {
    categoryId: CLOTHING,
    subcategoryIds: [14],
    type: ['leggings', 'клин'],
    form: 'masculine',
    drawing: 'leggings',
    description: [
      'Soft, stretchy and opaque, with a pocket for a phone.',
      'Мек, еластичен и непрозрачен, с джоб за телефон.',
    ],
    sizes: CLOTHING_SIZES,
    models: [
      ['Asana', 15, 'women', 54.9, ['black', 'purple', 'green']],
      ['Stride Tight', 3, 'men', 59.9, ['black']],
    ],
  },
  {
    categoryId: CLOTHING,
    subcategoryIds: [15],
    type: ['hoodie', 'суитшърт с качулка'],
    form: 'masculine',
    drawing: 'hoodie',
    description: [
      'A warm hoodie in brushed cotton with a share of recycled fibers.',
      'Топъл суитшърт от ватиран памук с част рециклирани влакна.',
    ],
    sizes: CLOTHING_SIZES,
    models: [
      ['Hearth', 19, 'unisex', 64.9, ['grey', 'green', 'beige']],
      ['Warm-up', 10, 'men', 59.9, ['black', 'navy']],
    ],
  },
  {
    categoryId: CLOTHING,
    subcategoryIds: [16],
    type: ['running jacket', 'яке за бягане'],
    form: 'neuter',
    drawing: 'jacket',
    description: [
      'Stops wind and light rain, and packs into its own pocket.',
      'Спира вятъра и слабия дъжд и се прибира в собствения си джоб.',
    ],
    sizes: CLOTHING_SIZES,
    models: [
      ['Packlight', 3, 'men', 84.9, ['orange', 'black']],
      ['Packlight', 3, 'women', 84.9, ['blue']],
    ],
  },
  {
    categoryId: OUTDOOR,
    subcategoryIds: [16],
    type: ['shell jacket', 'непромокаемо яке'],
    form: 'neuter',
    drawing: 'jacket',
    description: [
      'A three-layer shell with taped seams for cold, wet days.',
      'Трислойно яке със запечатани шевове за студени и мокри дни.',
    ],
    sizes: CLOTHING_SIZES,
    models: [
      ['Stormhaven', 4, 'men', 229, ['navy', 'red']],
      ['Stormhaven', 4, 'women', 229, ['green']],
    ],
  },
  {
    categoryId: OUTDOOR,
    subcategoryIds: [15, 26],
    type: ['fleece', 'полар'],
    form: 'masculine',
    drawing: 'jacket',
    description: [
      'A mid layer that keeps warm without weight.',
      'Среден слой, който топли, без да тежи.',
    ],
    sizes: CLOTHING_SIZES,
    models: [
      ['Hollow 200', 7, 'men', 69.9, ['grey', 'green']],
      ['Hollow 200', 7, 'women', 69.9, ['beige']],
    ],
  },
  {
    categoryId: OUTDOOR,
    subcategoryIds: [26],
    type: ['base layer top', 'термоблуза'],
    form: 'feminine',
    drawing: 'long-sleeve',
    description: null,
    sizes: CLOTHING_SIZES,
    models: [
      ['Merino 180', 16, 'men', 74.9, ['black']],
      ['Merino 180', 16, 'women', 74.9, ['navy']],
    ],
  },
  {
    categoryId: ACCESSORIES,
    subcategoryIds: [17],
    type: ['backpack', 'раница'],
    form: 'feminine',
    drawing: 'backpack',
    description: [
      'A padded back, a rain cover and room for a water bladder.',
      'Подплатен гръб, дъждобран и място за воден резервоар.',
    ],
    sizes: null,
    models: [
      ['Day Hike 22 L', 7, 'unisex', 79.9, ['navy', 'orange']],
      ['Commuter 18 L', 20, 'unisex', 54.9, ['black']],
    ],
  },
  {
    categoryId: ACCESSORIES,
    subcategoryIds: [17],
    type: ['sports bag', 'спортен сак'],
    form: 'masculine',
    drawing: 'bag',
    description: null,
    sizes: null,
    models: [['Locker 40 L', 20, 'unisex', 44.9, ['black', 'red']]],
  },
  {
    categoryId: ACCESSORIES,
    subcategoryIds: [18],
    type: ['running socks 3-pack', 'комплект 3 чифта чорапи за бягане'],
    form: 'masculine',
    drawing: 'socks',
    description: [
      'Padded at the heel and toe, with no seam to rub.',
      'Подсилени на петата и пръстите, без шев, който да протрива.',
    ],
    sizes: same(['35-38', '39-42', '43-46']),
    models: [
      ['Lightfoot', 2, 'unisex', 14.9, ['white', 'black']],
      ['Winter Run', 16, 'unisex', 19.9, ['grey']],
    ],
  },
  {
    categoryId: ACCESSORIES,
    subcategoryIds: [19],
    type: ['cap', 'шапка с козирка'],
    form: 'feminine',
    drawing: 'cap',
    description: null,
    sizes: same(['S/M', 'L/XL']),
    models: [
      ['Visor Run', 3, 'unisex', 22.9, ['white', 'navy']],
      ['Trailhead', 19, 'unisex', 24.9, ['green']],
    ],
  },
  {
    categoryId: ACCESSORIES,
    subcategoryIds: [20],
    type: ['water bottle', 'бутилка за вода'],
    form: 'feminine',
    drawing: 'bottle',
    description: null,
    sizes: null,
    models: [
      ['Squeeze 750 ml', 20, 'unisex', 9.9, ['blue', 'lime']],
      ['Steel 600 ml', 20, 'unisex', 24.9, ['black', 'white']],
    ],
  },
  {
    categoryId: EQUIPMENT,
    subcategoryIds: [21],
    type: ['football', 'футболна топка'],
    form: 'feminine',
    drawing: 'football',
    description: null,
    sizes: same(['4', '5']),
    models: [['Club Match', 6, 'unisex', 29.9, ['white', 'orange']]],
  },
  {
    categoryId: EQUIPMENT,
    subcategoryIds: [21],
    type: ['basketball', 'баскетболна топка'],
    form: 'feminine',
    drawing: 'basketball',
    description: [
      'A composite cover with deep channels, for indoor and outdoor courts.',
      'Композитно покритие с дълбоки канали, за игра в зала и на открито.',
    ],
    sizes: same(['5', '6', '7']),
    models: [['Hardwood', 17, 'unisex', 34.9, ['orange']]],
  },
  {
    categoryId: EQUIPMENT,
    subcategoryIds: [22],
    type: ['yoga mat', 'постелка за йога'],
    form: 'feminine',
    drawing: 'mat',
    description: [
      'A 5 mm mat in natural rubber that does not slip.',
      'Постелка от естествен каучук с дебелина 5 мм, която не се хлъзга.',
    ],
    sizes: null,
    models: [['Stillness', 15, 'unisex', 49.9, ['purple', 'green', 'grey']]],
  },
  {
    categoryId: EQUIPMENT,
    subcategoryIds: [23],
    type: ['resistance band', 'тренировъчен ластик'],
    form: 'masculine',
    drawing: 'band',
    description: null,
    sizes: null,
    models: [
      ['Flex Light', 10, 'unisex', 8.9, []],
      ['Flex Medium', 10, 'unisex', 10.9, []],
      ['Flex Heavy', 10, 'unisex', 12.9, []],
    ],
  },
  {
    categoryId: EQUIPMENT,
    subcategoryIds: [23],
    type: ['jump rope', 'въже за скачане'],
    form: 'neuter',
    drawing: 'rope',
    description: null,
    sizes: null,
    models: [['Speedline', 20, 'unisex', 15.9, ['black', 'red']]],
  },
  // Not translated, like its category, so the app shows the English name
  // in Bulgarian too
  {
    categoryId: EQUIPMENT,
    subcategoryIds: [24],
    type: ['pickleball paddle', null],
    form: 'feminine',
    drawing: 'paddle',
    description: ['A light paddle with a textured face for more spin.', ''],
    sizes: null,
    models: [['Kitchen Line', 11, 'unisex', 69.9, ['blue', 'orange']]],
  },
  {
    categoryId: OUTDOOR,
    subcategoryIds: [27],
    type: ['trekking poles', 'щеки за преходи'],
    form: 'plural',
    drawing: 'poles',
    description: [
      'Folding aluminum poles with cork grips.',
      'Сгъваеми алуминиеви щеки с коркови дръжки.',
    ],
    sizes: null,
    models: [['Switchback', 7, 'unisex', 59.9, ['black', 'orange']]],
  },
]

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

const translationsOf = (
  { type, form, description }: Line,
  [model, , audience]: Model,
): Record<string, SeedTranslation> => {
  return {
    en: {
      name: `${model} ${ENGLISH_AUDIENCE[audience]}${type[0]}`,
      description: description?.[0] ?? null,
    },
    ...(type[1] === null
      ? {}
      : {
          bg: {
            name: `${capitalize(BULGARIAN_AUDIENCE[audience][form] + type[1])} ${model}`,
            description: description?.[1] ?? null,
          },
        }),
  }
}

const DAY = 24 * 60 * 60 * 1000
// A fixed day keeps the data the same
const LAST_ADDED = Date.UTC(2026, 11, 1)

export const generateProducts = (seed = 20261228): Array<SeedProduct> => {
  const random = createRandom(seed)
  const chance = (probability: number) => random() < probability
  const between = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1))

  const drafts = LINES.flatMap((line) =>
    line.models.map((model) => {
      const [, brandId, audience, price, colors] = model
      // Added after its brand and its categories
      const firstDay = Math.max(
        ...seedBrands
          .filter((brand) => brand.id === brandId)
          .map((brand) => Date.parse(brand.createdAt)),
        ...seedCategories
          .filter(({ id }) =>
            [line.categoryId, ...line.subcategoryIds].includes(id),
          )
          .map((category) => Date.parse(category.createdAt)),
      )
      const added = between(firstDay, LAST_ADDED)
      const updated = chance(0.4)
        ? Math.min(added + between(1, 60) * DAY, LAST_ADDED)
        : added
      // A few products are sold out in every color and size
      const soldOut = chance(0.08)
      return {
        categoryId: line.categoryId,
        subcategoryIds: line.subcategoryIds,
        brandId,
        audience,
        price: Math.round(price * 100),
        isActive: !chance(0.08),
        translations: translationsOf(line, model),
        images: (colors.length ? colors : [null]).flatMap((color) =>
          viewsOf(line.drawing).map((drawing) => ({
            key: drawingKey(drawing, color),
            color,
            drawing,
          })),
        ),
        stock: (colors.length ? colors : [null]).flatMap((color) =>
          (line.sizes?.[audience] ?? [null]).map((size) => ({
            color,
            size,
            stock: soldOut || chance(0.1) ? 0 : between(1, 40),
          })),
        ),
        createdAt: new Date(added).toISOString(),
        updatedAt: new Date(updated).toISOString(),
      }
    }),
  )

  // The ids follow the dates, as if the products were added one by one
  let variantId = 0
  return drafts
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
    .map(({ stock, ...draft }, index) => {
      const id = index + 1
      const brand = seedBrands.find((item) => item.id === draft.brandId)
      const code = `${brand?.name.replace(/[^A-Za-z]/g, '').slice(0, 3)}-${String(id).padStart(4, '0')}`
      return {
        id,
        ...draft,
        variants: stock.map((variant) => ({
          id: ++variantId,
          color: variant.color,
          size: variant.size,
          // Such as SWI-0012-BLACK-42.5
          sku: [code, variant.color, variant.size?.replace('/', '-')]
            .filter(Boolean)
            .join('-')
            .toUpperCase(),
          stock: variant.stock,
        })),
      }
    })
}

export const seedProducts = generateProducts()
