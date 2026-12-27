// The categories of the demo shop, which sells sports shoes and clothing,
// in two levels: main categories and their subcategories. Every name is in
// English and Bulgarian, except one, which shows how the app falls back to
// the default language, English. Main categories come first, so a parent
// always comes before its subcategories. Each level is listed in the order
// the shop shows it, which gives the positions.

export type SeedTranslation = { name: string; description: string | null }

export type SeedCategory = {
  id: number
  parentId: number | null
  // The order among the categories of the same parent, from 0
  position: number
  // By language code. English, the default language, is always there.
  translations: Record<string, SeedTranslation>
  createdAt: string
  updatedAt: string
}

// The names and descriptions are given in pairs, English first. A null
// Bulgarian name leaves the category without a Bulgarian translation.
const category = (
  id: number,
  parentId: number | null,
  [nameEn, nameBg]: [string, string | null],
  [descriptionEn, descriptionBg]: [string | null, string | null],
  createdAt: string,
  updatedAt = createdAt,
): Omit<SeedCategory, 'position'> => ({
  id,
  parentId,
  translations: {
    en: { name: nameEn, description: descriptionEn },
    ...(nameBg === null
      ? {}
      : { bg: { name: nameBg, description: descriptionBg } }),
  },
  createdAt,
  updatedAt,
})

const SHOES = 1
const CLOTHING = 2
const ACCESSORIES = 3
const EQUIPMENT = 4
const OUTDOOR = 5

// Each category's position is its place among the earlier ones of its
// level
const withPositions = (
  list: Array<Omit<SeedCategory, 'position'>>,
): Array<SeedCategory> =>
  list.map((item, index) => ({
    ...item,
    position: list
      .slice(0, index)
      .filter((earlier) => earlier.parentId === item.parentId).length,
  }))

export const seedCategories: Array<SeedCategory> = withPositions([
  category(
    SHOES,
    null,
    ['Shoes', 'Обувки'],
    [
      'Footwear for running, training, court sports and the trail.',
      'Обувки за бягане, тренировки, спортове в зала и планина.',
    ],
    '2026-01-12T09:00:00.000Z',
  ),
  category(
    CLOTHING,
    null,
    ['Clothing', 'Облекло'],
    [
      'Clothes for training, running and everyday wear.',
      'Дрехи за тренировки, бягане и всеки ден.',
    ],
    '2026-01-12T09:05:00.000Z',
  ),
  category(
    ACCESSORIES,
    null,
    ['Accessories', 'Аксесоари'],
    [
      'Bags, socks, caps and the small things that go with them.',
      'Чанти, чорапи, шапки и дребните неща към тях.',
    ],
    '2026-01-12T09:10:00.000Z',
  ),
  category(
    EQUIPMENT,
    null,
    ['Equipment', 'Екипировка'],
    [
      'Balls, mats and gear for training at home or in the gym.',
      'Топки, постелки и уреди за тренировки у дома или в залата.',
    ],
    '2026-02-03T10:30:00.000Z',
  ),
  category(
    OUTDOOR,
    null,
    ['Outdoor', 'Туризъм'],
    [
      'Boots, layers and gear for hiking in any weather.',
      'Обувки, дрехи и екипировка за планина при всяко време.',
    ],
    '2026-03-18T08:45:00.000Z',
    '2026-07-02T14:20:00.000Z',
  ),

  category(
    6,
    SHOES,
    ['Running', 'Бягане'],
    [
      'Cushioned shoes for road running.',
      'Омекотени обувки за бягане по асфалт.',
    ],
    '2026-01-12T09:15:00.000Z',
  ),
  category(
    7,
    SHOES,
    ['Training', 'Тренировки'],
    [
      'Stable shoes for the gym and studio classes.',
      'Стабилни обувки за фитнес и групови занимания.',
    ],
    '2026-01-12T09:20:00.000Z',
  ),
  category(
    8,
    SHOES,
    ['Trail running', 'Планинско бягане'],
    [
      'Shoes with a deep grip for running off road.',
      'Обувки с дълбок грайфер за бягане извън пътя.',
    ],
    '2026-01-20T11:00:00.000Z',
  ),
  category(
    9,
    SHOES,
    ['Basketball', 'Баскетбол'],
    [null, null],
    '2026-02-03T10:35:00.000Z',
  ),
  category(
    10,
    SHOES,
    ['Football', 'Футбол'],
    [
      'Boots for grass and artificial turf.',
      'Бутонки за естествена и изкуствена трева.',
    ],
    '2026-02-03T10:40:00.000Z',
    '2026-05-11T16:05:00.000Z',
  ),
  category(
    11,
    SHOES,
    ['Sandals & slides', 'Сандали и чехли'],
    [null, null],
    '2026-04-22T13:10:00.000Z',
  ),

  category(
    12,
    CLOTHING,
    ['T-shirts & tops', 'Тениски и потници'],
    ['Light tops that dry fast.', 'Леки горнища, които съхнат бързо.'],
    '2026-01-12T09:25:00.000Z',
  ),
  category(
    13,
    CLOTHING,
    ['Shorts', 'Шорти'],
    [null, null],
    '2026-01-12T09:30:00.000Z',
  ),
  category(
    14,
    CLOTHING,
    ['Leggings & tights', 'Клинове'],
    [
      'Close-fitting leggings for running and yoga.',
      'Прилепнали клинове за бягане и йога.',
    ],
    '2026-01-12T09:35:00.000Z',
  ),
  category(
    15,
    CLOTHING,
    ['Hoodies & sweatshirts', 'Суитшърти'],
    [null, null],
    '2026-02-10T12:00:00.000Z',
  ),
  category(
    16,
    CLOTHING,
    ['Jackets', 'Якета'],
    [
      'Wind and rain jackets for training outdoors.',
      'Ветровки и якета против дъжд за тренировки навън.',
    ],
    '2026-02-10T12:05:00.000Z',
    '2026-09-30T10:15:00.000Z',
  ),

  category(
    17,
    ACCESSORIES,
    ['Bags & backpacks', 'Чанти и раници'],
    [null, null],
    '2026-01-12T09:40:00.000Z',
  ),
  category(
    18,
    ACCESSORIES,
    ['Socks', 'Чорапи'],
    [
      'Running and training socks in several heights.',
      'Чорапи за бягане и тренировки в няколко височини.',
    ],
    '2026-01-12T09:45:00.000Z',
  ),
  category(
    19,
    ACCESSORIES,
    ['Caps & headwear', 'Шапки'],
    [null, null],
    '2026-03-02T15:30:00.000Z',
  ),
  category(
    20,
    ACCESSORIES,
    ['Bottles', 'Бутилки'],
    [null, null],
    '2026-05-18T09:05:00.000Z',
  ),

  category(
    21,
    EQUIPMENT,
    ['Balls', 'Топки'],
    [null, null],
    '2026-02-03T10:45:00.000Z',
  ),
  category(
    22,
    EQUIPMENT,
    ['Yoga mats', 'Постелки за йога'],
    [null, null],
    '2026-02-03T10:50:00.000Z',
  ),
  category(
    23,
    EQUIPMENT,
    ['Fitness gear', 'Фитнес уреди'],
    [
      'Dumbbells, bands and jump ropes.',
      'Дъмбели, ластици и въжета за скачане.',
    ],
    '2026-02-03T10:55:00.000Z',
  ),
  // Not translated, so the app shows the English name in Bulgarian too
  category(
    24,
    EQUIPMENT,
    ['Pickleball', null],
    ['Paddles and balls for pickleball.', null],
    '2026-10-06T17:40:00.000Z',
  ),

  category(
    25,
    OUTDOOR,
    ['Hiking boots', 'Туристически обувки'],
    [
      'Waterproof boots with ankle support.',
      'Непромокаеми обувки, които държат глезена.',
    ],
    '2026-03-18T08:50:00.000Z',
  ),
  category(
    26,
    OUTDOOR,
    ['Fleece & base layers', 'Полари и термобельо'],
    [null, null],
    '2026-03-18T08:55:00.000Z',
  ),
  category(
    27,
    OUTDOOR,
    ['Trekking poles', 'Щеки'],
    [null, null],
    '2026-06-09T07:30:00.000Z',
  ),
])
