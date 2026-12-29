// An IBAN is stored with no spaces and in upper case, and shown in groups
// of four, as banks print it

export const normalizeIban = (text: string): string =>
  text.replace(/\s/g, '').toUpperCase()

export const formatIban = (iban: string): string =>
  iban.replace(/(.{4})(?=.)/g, '$1 ')

// Checks the check digits (ISO 7064, mod 97), which catch a mistyped
// character, but not the length for each country. The first four characters
// go last, and each letter becomes a number, A being 10.
export const isIban = (iban: string): boolean => {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false
  let rest = 0
  for (const character of iban.slice(4) + iban.slice(0, 4)) {
    // One digit, or the two digits of a letter
    for (const digit of String(parseInt(character, 36))) {
      rest = (rest * 10 + Number(digit)) % 97
    }
  }
  return rest === 1
}
