// The demo shop's settings. The contacts are made up.
import { DEFAULT_CURRENCY } from 'shopdesk-shared/currencies'

export const seedSettings = {
  shopName: 'Shopdesk Sport',
  email: 'hello@example.com',
  phone: '+359 2 555 0100',
  address: '12 Demo Street, 1000 Sofia, Bulgaria',
  currency: DEFAULT_CURRENCY,
  vatRate: 2000,
  vatNumber: 'BG000000000',
  cashOnDeliveryActive: true,
  cashOnDeliveryFee: 150,
  bankTransferActive: true,
  bankHolder: 'Shopdesk Sport',
  // The example that the IBAN standard publishes, not a real account
  iban: 'BG80BNBG96611020345678',
  cardActive: true,
  returnDays: 15,
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
}
