// The customers of the demo shop, generated from the lists below. A fixed
// seed drives the random choices, so every run gives the same customers.
//
// The names are common first names and surnames, combined at random, so
// they belong to no one in particular. The emails use example.com, which
// is reserved for examples and never delivers mail.
import { personSearch, toSearch } from '../src/lib/search.ts'
import { SEED_TODAY, SHOP_OPENED } from './dates.ts'
import { createRandom } from './random.ts'

export type SeedCustomer = {
  id: number
  email: string
  firstName: string
  lastName: string
  phone: string | null
  gender: 'male' | 'female' | null
  birthDate: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  // null for a guest
  registeredAt: string | null
  marketingConsentAt: string | null
  search: string
}

export type SeedPlace = {
  country: string
  city: string
  postalCode: string
  address: string
}

export type SeedAddress = SeedPlace & {
  id: number
  customerId: number
  firstName: string
  lastName: string
  phone: string | null
  isDefault: boolean
  citySearch: string
}

export const REGISTERED_COUNT = 150
export const GUEST_COUNT = 100

type Locale = {
  country: string
  // How often, relative to the others, a customer comes from here
  weight: number
  // Each with the postal code of its center
  cities: Record<string, string>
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
    cities: {
      Sofia: '1000',
      Plovdiv: '4000',
      Varna: '9000',
      Burgas: '8000',
      Ruse: '7000',
      'Stara Zagora': '6000',
      'Veliko Tarnovo': '5000',
      Pleven: '5800',
      Blagoevgrad: '2700',
    },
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
    cities: {
      London: 'E1 6AN',
      Manchester: 'M1 1AE',
      Leeds: 'LS1 4AP',
      Bristol: 'BS1 4DJ',
      Edinburgh: 'EH1 1YZ',
    },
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
    cities: {
      Berlin: '10115',
      Munich: '80331',
      Hamburg: '20095',
      Cologne: '50667',
      Leipzig: '04109',
    },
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
    cities: {
      Bucharest: '010011',
      'Cluj-Napoca': '400001',
      Iasi: '700001',
      Timisoara: '300001',
      Constanta: '900001',
    },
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
    cities: { Athens: '105 57', Thessaloniki: '546 24', Patras: '262 21' },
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
    cities: {
      Paris: '75001',
      Lyon: '69001',
      Toulouse: '31000',
      Nantes: '44000',
    },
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
    cities: {
      'New York': '10001',
      Chicago: '60601',
      Austin: '78701',
      Seattle: '98101',
      Denver: '80202',
    },
    streets: ['Maple Street', 'Oak Avenue', 'Pine Street', 'Elm Drive'],
    address: (number, street) => `${number} ${street}`,
    phone: (digits) => `+1 212 ${digits()} ${digits()}`,
    male: ['Ethan', 'Noah', 'Logan', 'Caleb', 'Ryan'],
    female: ['Ava', 'Chloe', 'Madison', 'Hannah', 'Avery'],
    surnames: ['Miller', 'Anderson', 'Thompson', 'Parker', 'Collins'],
  },
]

const DAY = 24 * 60 * 60 * 1000
const OPENED = Date.parse(SHOP_OPENED)
const TODAY = Date.parse(SEED_TODAY)

export const generateCustomers = (seed = 20261226) => {
  const random = createRandom(seed)
  const chance = (probability: number) => random() < probability
  const pick = <T>(items: ReadonlyArray<T>): T =>
    items[Math.floor(random() * items.length)]
  const between = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1))
  const threeDigits = () => String(between(0, 999)).padStart(3, '0')
  const iso = (time: number) => new Date(time).toISOString()

  const weighted = LOCALES.flatMap((locale) =>
    Array.from({ length: locale.weight }, () => locale),
  )
  const emails = new Set<string>()
  const names = new Set<string>()

  // Each full name once: the lists give each country far more combinations
  // than it has customers
  const makePerson = (locale: Locale) => {
    const isFemale = chance(0.5)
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
    return { isFemale, firstName, lastName }
  }
  const makePlace = (locale: Locale): SeedPlace => {
    const [city, postalCode] = pick(Object.entries(locale.cities))
    return {
      country: locale.country,
      city,
      postalCode,
      address: locale.address(between(1, 120), pick(locale.streets)),
    }
  }

  const customers: Array<SeedCustomer> = []
  const addresses: Array<SeedAddress> = []
  // Where each customer lives, by id, for the orders. A guest, and a customer
  // who saved no address, have it only there.
  const homes = new Map<number, SeedPlace>()

  // All through the year. The first ones come back again and again, so the
  // orders still grow towards the end.
  const cameAt = Array.from(
    { length: REGISTERED_COUNT + GUEST_COUNT },
    () => OPENED + (TODAY - DAY - OPENED) * random(),
  ).sort((a, b) => a - b)
  // Which of them ordered as guests
  const guests = new Set<number>()
  while (guests.size < GUEST_COUNT) guests.add(between(1, cameAt.length))

  cameAt.forEach((created, index) => {
    const id = index + 1
    const isGuest = guests.has(id)
    const locale = pick(weighted)
    const { isFemale, firstName, lastName } = makePerson(locale)

    // first.last@example.com, with a number if two names give the same text
    const base = `${firstName}.${lastName}`.toLowerCase().replace(/-/g, '')
    let email = `${base}@example.com`
    for (let n = 2; emails.has(email); n++) email = `${base}${n}@example.com`
    emails.add(email)

    const birthDate = new Date(
      Date.UTC(between(1956, 2006), 0, 1) + between(0, 364) * DAY,
    )
    // The courier needs a phone, so a guest always gives one
    const phone = isGuest || chance(0.7) ? locale.phone(threeDigits) : null
    const updated =
      isGuest || chance(0.4)
        ? created
        : Math.min(created + random() * 90 * DAY, TODAY - DAY / 2)
    customers.push({
      id,
      email,
      firstName,
      lastName,
      phone,
      // The checkout does not ask a guest for these, and a few of the others
      // did not say
      gender: isGuest || chance(0.05) ? null : isFemale ? 'female' : 'male',
      birthDate:
        !isGuest && chance(0.85) ? birthDate.toISOString().slice(0, 10) : null,
      isActive: isGuest || chance(0.94),
      createdAt: iso(created),
      updatedAt: iso(updated),
      registeredAt: isGuest ? null : iso(created),
      marketingConsentAt: chance(isGuest ? 0.25 : 0.6) ? iso(created) : null,
      search: personSearch({ firstName, lastName, email }),
    })

    const home = makePlace(locale)
    homes.set(id, home)
    if (isGuest || chance(0.12)) return
    const save = (
      person: Pick<SeedAddress, 'firstName' | 'lastName' | 'phone'>,
      place: SeedPlace,
      isDefault: boolean,
    ) =>
      addresses.push({
        id: addresses.length + 1,
        customerId: id,
        firstName: person.firstName,
        lastName: person.lastName,
        phone: person.phone,
        ...place,
        isDefault,
        citySearch: toSearch(place.city),
      })
    save({ firstName, lastName, phone }, home, true)
    // Another place, or someone they send presents to
    if (chance(0.25)) {
      const person = chance(0.5)
        ? { firstName, lastName, phone }
        : { ...makePerson(locale), phone: locale.phone(threeDigits) }
      save(person, makePlace(locale), false)
    }
  })
  return { customers, addresses, homes }
}

export const {
  customers: seedCustomers,
  addresses: seedCustomerAddresses,
  homes: seedHomes,
} = generateCustomers()
