// The brands of the demo shop, which sells sports shoes and clothing. The
// names are made up, so the demo shows no invented products or prices
// under a real company's name. The websites use example.com subdomains,
// which lead nowhere.

export type SeedBrand = {
  id: number
  name: string
  url: string | null
  description: string | null
  createdAt: string
  updatedAt: string
}

const brand = (
  id: number,
  name: string,
  description: string | null,
  createdAt: string,
  updatedAt = createdAt,
  // Most brands have a website; pass null for one that does not
  url: string | null = `https://${name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z]/g, '')}.example.com`,
): SeedBrand => ({ id, name, url, description, createdAt, updatedAt })

export const seedBrands: Array<SeedBrand> = [
  brand(
    1,
    'Trailforge',
    'Trail running shoes with deep lugs and rock plates, made for steep and muddy ground.',
    '2025-01-08T09:12:00.000Z',
    '2025-03-02T14:40:00.000Z',
  ),
  brand(
    2,
    'Swiftmark',
    'Light road running shoes and breathable running tops for daily training and races.',
    '2025-01-15T11:05:00.000Z',
  ),
  brand(
    3,
    'Kestrel Run',
    'Running apparel: shorts, tights and jackets that pack small.',
    '2025-02-03T08:30:00.000Z',
    '2025-06-18T10:15:00.000Z',
  ),
  brand(
    4,
    'Bluefjord',
    'Waterproof hiking boots and shell jackets for cold, wet climates.',
    '2025-02-20T13:45:00.000Z',
  ),
  brand(
    5,
    'Stridewell',
    'Cushioned walking and running shoes in wide fits.',
    '2025-03-11T10:00:00.000Z',
    '2025-09-01T07:20:00.000Z',
  ),
  brand(
    6,
    'Orbis Football',
    'Football boots for firm and artificial ground, and training kits for clubs.',
    '2025-03-27T15:10:00.000Z',
  ),
  brand(
    7,
    'Summit Hollow',
    'Fleece, insulated jackets and backpacks for hiking and camping.',
    '2025-04-09T09:50:00.000Z',
  ),
  brand(
    8,
    'Pacebird',
    'Racing flats and spikes for track and road.',
    '2025-04-22T12:25:00.000Z',
    '2025-05-30T16:00:00.000Z',
  ),
  brand(
    9,
    'Tidewalk',
    'Swimwear, beach sandals and water shoes.',
    '2025-05-14T08:05:00.000Z',
  ),
  brand(
    10,
    'Ironfern',
    'Gym and cross-training shoes with flat, stable soles, and training wear.',
    '2025-06-02T17:30:00.000Z',
    '2025-11-12T09:45:00.000Z',
  ),
  brand(
    11,
    'Courtline',
    'Tennis and padel shoes with durable outsoles.',
    '2025-06-25T10:40:00.000Z',
  ),
  brand(
    12,
    'Granite Lane',
    'Approach shoes and climbing apparel.',
    '2025-07-16T14:15:00.000Z',
    '2025-07-16T14:15:00.000Z',
    null,
  ),
  brand(
    13,
    'Velocita',
    'Cycling jerseys, bib shorts and cycling shoes.',
    '2025-08-04T07:55:00.000Z',
  ),
  brand(
    14,
    'Copperhawk',
    'Basketball shoes with high ankle support.',
    '2025-08-28T13:00:00.000Z',
    '2026-01-09T11:30:00.000Z',
  ),
  brand(
    15,
    'Emberline',
    'Yoga and studio wear in soft, stretchy fabrics.',
    '2025-09-19T09:20:00.000Z',
  ),
  brand(
    16,
    'Polar Thread',
    'Thermal base layers, socks and gloves for winter sports.',
    '2025-10-07T16:45:00.000Z',
    '2025-12-01T08:10:00.000Z',
  ),
  brand(
    17,
    'Dribbleworks',
    null,
    '2025-11-03T11:35:00.000Z',
    '2025-11-03T11:35:00.000Z',
    null,
  ),
  brand(
    18,
    'Hopscotch Kids',
    'Sports shoes and clothes for children, with hook-and-loop straps.',
    '2026-01-21T10:10:00.000Z',
  ),
  brand(
    19,
    'Alder & Ash',
    'Casual outdoor clothing made from recycled materials.',
    '2026-03-05T12:50:00.000Z',
    '2026-08-14T15:25:00.000Z',
  ),
  brand(
    20,
    'Breakaway',
    'Sports bags, bottles and other training accessories.',
    '2026-05-18T09:00:00.000Z',
  ),
]
