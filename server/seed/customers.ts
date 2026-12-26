// The customers of the demo shop, generated from the lists below. A fixed
// seed drives the random choices, so every run gives the same customers.
//
// The names are common first names and surnames, combined at random, so
// they belong to no one in particular. The emails use example.com, which
// is reserved for examples and never delivers mail.

export type SeedCustomer = {
  id: number
  email: string
  firstName: string
  lastName: string
  country: string
  city: string
  address: string | null
  phone: string | null
  gender: 'male' | 'female' | null
  birthDate: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export const CUSTOMER_COUNT = 150

type Locale = {
  country: string
  // How often, relative to the others, a customer comes from here
  weight: number
  cities: Array<string>
  streets: Array<string>
  // How an address is written: number and street, in local order
  address: (number: number, street: string) => string
  phone: (digits: () => string) => string
  male: Array<string>
  female: Array<string>
  surnames: Array<string>
  // The female form of a surname, where the language has one
  femaleSurname?: (surname: string) => string
}

const LOCALES: Array<Locale> = [
  {
    country: 'BG',
    weight: 8,
    cities: [
      'Sofia',
      'Plovdiv',
      'Varna',
      'Burgas',
      'Ruse',
      'Stara Zagora',
      'Veliko Tarnovo',
      'Pleven',
      'Blagoevgrad',
    ],
    streets: [
      'Vitosha Blvd',
      'Tsar Simeon St',
      'Rakovski St',
      'Shipka St',
      'Knyaz Boris I St',
      'Slivnitsa Blvd',
      'Bulgaria Blvd',
      'Han Asparuh St',
    ],
    address: (number, street) => `${number} ${street}`,
    phone: (digits) => `+359 88${digits()[0]} ${digits()} ${digits()}`,
    male: [
      'Ivan',
      'Georgi',
      'Dimitar',
      'Petar',
      'Nikolay',
      'Stoyan',
      'Martin',
      'Aleksandar',
      'Hristo',
      'Kaloyan',
      'Viktor',
      'Bozhidar',
    ],
    female: [
      'Maria',
      'Elena',
      'Ivana',
      'Desislava',
      'Gergana',
      'Teodora',
      'Radostina',
      'Nikol',
      'Yana',
      'Kalina',
      'Simona',
      'Vesela',
    ],
    surnames: [
      'Ivanov',
      'Petrov',
      'Georgiev',
      'Dimitrov',
      'Kolev',
      'Todorov',
      'Angelov',
      'Marinov',
      'Stefanov',
      'Nikolov',
      'Iliev',
      'Yordanov',
      'Atanasov',
      'Hristov',
    ],
    femaleSurname: (surname) => `${surname}a`,
  },
  {
    country: 'GB',
    weight: 3,
    cities: ['London', 'Manchester', 'Leeds', 'Bristol', 'Edinburgh'],
    streets: ['High Street', 'Station Road', 'Church Lane', 'Park Avenue'],
    address: (number, street) => `${number} ${street}`,
    phone: (digits) => `+44 7${digits()} ${digits()}${digits()}`,
    male: ['Oliver', 'Jack', 'Thomas', 'Samuel', 'Daniel', 'Joseph'],
    female: ['Amelia', 'Olivia', 'Emily', 'Sophie', 'Grace', 'Lucy'],
    surnames: ['Taylor', 'Wilson', 'Evans', 'Walker', 'Wright', 'Hughes'],
  },
  {
    country: 'DE',
    weight: 2,
    cities: ['Berlin', 'Munich', 'Hamburg', 'Cologne', 'Leipzig'],
    streets: ['Hauptstrasse', 'Bahnhofstrasse', 'Gartenweg', 'Lindenallee'],
    address: (number, street) => `${street} ${number}`,
    phone: (digits) => `+49 15${digits()[0]} ${digits()}${digits()}`,
    male: ['Lukas', 'Felix', 'Jonas', 'Paul', 'Moritz'],
    female: ['Anna', 'Lena', 'Laura', 'Clara', 'Johanna'],
    surnames: ['Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Richter', 'Koch'],
  },
  {
    country: 'RO',
    weight: 2,
    cities: ['Bucharest', 'Cluj-Napoca', 'Iasi', 'Timisoara', 'Constanta'],
    streets: ['Strada Florilor', 'Strada Unirii', 'Strada Libertatii'],
    address: (number, street) => `${street} ${number}`,
    phone: (digits) => `+40 72${digits()[0]} ${digits()} ${digits()}`,
    male: ['Andrei', 'Mihai', 'Alexandru', 'Stefan', 'Radu'],
    female: ['Ioana', 'Andreea', 'Bianca', 'Diana', 'Irina'],
    surnames: ['Popescu', 'Ionescu', 'Stan', 'Dumitru', 'Munteanu', 'Rusu'],
  },
  {
    country: 'GR',
    weight: 1,
    cities: ['Athens', 'Thessaloniki', 'Patras'],
    streets: ['Odos Ermou', 'Odos Athinas', 'Odos Egnatia'],
    address: (number, street) => `${street} ${number}`,
    phone: (digits) => `+30 69${digits()[0]} ${digits()} ${digits()}`,
    male: ['Nikos', 'Giorgos', 'Kostas', 'Dimitris'],
    female: ['Eleni', 'Katerina', 'Sofia', 'Despina'],
    surnames: ['Karalis', 'Vlachos', 'Makris', 'Nikolaidis'],
  },
  {
    country: 'FR',
    weight: 1,
    cities: ['Paris', 'Lyon', 'Toulouse', 'Nantes'],
    streets: ['Rue de la Paix', 'Rue des Lilas', 'Avenue Victor Hugo'],
    address: (number, street) => `${number} ${street}`,
    phone: (digits) => `+33 6 ${digits()} ${digits()}`,
    male: ['Lucas', 'Hugo', 'Louis', 'Arthur'],
    female: ['Camille', 'Chloe', 'Manon', 'Ines'],
    surnames: ['Bernard', 'Dubois', 'Moreau', 'Laurent', 'Girard'],
  },
  {
    country: 'US',
    weight: 2,
    cities: ['New York', 'Chicago', 'Austin', 'Seattle', 'Denver'],
    streets: ['Maple Street', 'Oak Avenue', 'Pine Street', 'Elm Drive'],
    address: (number, street) => `${number} ${street}`,
    phone: (digits) => `+1 212 ${digits()} ${digits()}`,
    male: ['Ethan', 'Noah', 'Logan', 'Caleb', 'Ryan'],
    female: ['Ava', 'Chloe', 'Madison', 'Hannah', 'Avery'],
    surnames: ['Miller', 'Anderson', 'Thompson', 'Parker', 'Collins'],
  },
]

// mulberry32: a small, fast generator of numbers in [0, 1). Math.random
// cannot be seeded, and the data must be the same on every run.
const createRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const DAY = 24 * 60 * 60 * 1000
// The customers sign up over the two years before this day. A fixed day
// keeps the data the same; the restore job may later shift the dates.
const LAST_SIGN_UP = Date.UTC(2026, 11, 1)
const FIRST_SIGN_UP = LAST_SIGN_UP - 730 * DAY

export const generateCustomers = (count = CUSTOMER_COUNT, seed = 20261226) => {
  const random = createRandom(seed)
  const chance = (probability: number) => random() < probability
  const pick = <T>(items: ReadonlyArray<T>): T =>
    items[Math.floor(random() * items.length)]
  const between = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1))
  const threeDigits = () => String(between(0, 999)).padStart(3, '0')

  const weighted = LOCALES.flatMap((locale) =>
    Array.from({ length: locale.weight }, () => locale),
  )
  const emails = new Set<string>()
  const names = new Set<string>()

  return Array.from({ length: count }, (_, index): SeedCustomer => {
    const locale = pick(weighted)
    const isFemale = chance(0.5)
    // Each full name once: the lists give each country far more
    // combinations than it has customers
    let firstName: string
    let lastName: string
    do {
      firstName = pick(isFemale ? locale.female : locale.male)
      const surname = pick(locale.surnames)
      lastName =
        isFemale && locale.femaleSurname
          ? locale.femaleSurname(surname)
          : surname
    } while (names.has(`${firstName} ${lastName}`))
    names.add(`${firstName} ${lastName}`)

    // first.last@example.com, with a number if two names give the same text
    const base = `${firstName}.${lastName}`.toLowerCase().replace(/-/g, '')
    let email = `${base}@example.com`
    for (let n = 2; emails.has(email); n++) email = `${base}${n}@example.com`
    emails.add(email)

    const birthYear = between(1956, 2006)
    const birthDate = chance(0.85)
      ? new Date(Date.UTC(birthYear, 0, 1) + between(0, 364) * DAY)
          .toISOString()
          .slice(0, 10)
      : null

    const createdAt = FIRST_SIGN_UP + random() * (LAST_SIGN_UP - FIRST_SIGN_UP)
    const updatedAt = chance(0.4)
      ? createdAt
      : Math.min(createdAt + random() * 90 * DAY, LAST_SIGN_UP)

    return {
      id: index + 1,
      email,
      firstName,
      lastName,
      country: locale.country,
      city: pick(locale.cities),
      address: chance(0.7)
        ? locale.address(between(1, 120), pick(locale.streets))
        : null,
      phone: chance(0.7) ? locale.phone(threeDigits) : null,
      // A few customers did not say
      gender: chance(0.05) ? null : isFemale ? 'female' : 'male',
      birthDate,
      isActive: chance(0.92),
      createdAt: new Date(createdAt).toISOString(),
      updatedAt: new Date(updatedAt).toISOString(),
    }
  })
}

export const seedCustomers = generateCustomers()
