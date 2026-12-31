import { toISODate } from './utils'
import type { Language } from './i18n'

type Cell = string | number

// Excel reads a file by the settings of the computer: where the decimals come
// after a comma, as in Bulgarian, the cells are apart by semicolons
const FORMATS: Record<Language, { separator: string; decimal: string }> = {
  en: { separator: ',', decimal: '.' },
  bg: { separator: ';', decimal: ',' },
}

// A text that starts like a formula, such as a customer named =1+1, would run
// in the reader's spreadsheet. The apostrophe makes it a text again.
const withoutFormula = (text: string) =>
  /^[=+\-@\t\r]/.test(text) ? `'${text}` : text

export const toCsv = (rows: Array<Array<Cell>>, language: Language) => {
  const { separator, decimal } = FORMATS[language]
  const toCell = (cell: Cell) => {
    if (typeof cell === 'number') return String(cell).replace('.', decimal)
    const text = withoutFormula(cell)
    return /[",;\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return rows.map((row) => row.map(toCell).join(separator)).join('\r\n')
}

// A moment as spreadsheets read it in every language, in the browser's time
// zone
export const toCsvTime = (value: string) => {
  const date = new Date(value)
  const twoDigits = (number: number) => String(number).padStart(2, '0')
  return `${toISODate(date)} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

export const downloadCsv = (name: string, csv: string) => {
  // The mark at the start tells Excel that it is UTF-8, or Cyrillic breaks
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Later, as the download has only started
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
