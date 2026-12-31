import type { InputHTMLAttributes } from 'react'

type InputMode = InputHTMLAttributes<HTMLInputElement>['inputMode']

// What a field may hold while it is typed in, by its inputMode. An amount has
// a point or a comma, and hundredths at most.
const TYPED: Partial<Record<NonNullable<InputMode>, RegExp>> = {
  numeric: /^\d*$/,
  decimal: /^\d*(?:[.,]\d{0,2})?$/,
}

export const typedPattern = (inputMode: InputMode) =>
  inputMode && TYPED[inputMode]

// Comes along with a pasted number, such as "1 250,50 €"
const AROUND_NUMBERS = /[\s\p{Sc}%]/gu

// Takes back a change that does not fit the pattern, with the caret where it
// was, and says if anything is left of it. A change is refused whole: with only
// its wrong characters taken out, a pasted 9.5 would become 95.
export const keepTyped = (
  input: HTMLInputElement,
  previous: string,
  pattern: RegExp,
) => {
  const typed = input.value
  const text = typed.replace(AROUND_NUMBERS, '')
  const fits =
    pattern.test(text) ||
    // A text that did not fit before can still be deleted, such as 7.50 after
    // an amount is changed to a percent
    (!pattern.test(previous) && text.length < previous.length)
  const next = fits ? text : previous
  if (next !== typed) {
    const caret = input.selectionStart ?? typed.length
    const place = Math.max(0, caret - (typed.length - next.length))
    input.value = next
    input.setSelectionRange(place, place)
  }
  return next !== previous
}
