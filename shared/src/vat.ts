// VAT rates are kept in hundredths of a percent, so 20% is 2000 and 9.5% is
// 950: whole numbers, as prices are whole cents.

// Above every rate in use, the highest being Hungary's 27%
export const MAX_VAT_RATE = 5000

// The VAT inside a total that includes it, in whole cents: 8.32 of 49.90 at
// 20%. The shop's prices are what the customer pays, with the VAT in them.
export const includedVat = (cents: number, rate: number): number =>
  Math.round((cents * rate) / (10_000 + rate))
