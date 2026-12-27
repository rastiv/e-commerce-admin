// The codes of the languages the catalog can be written in are defined
// once, in shared/, for the client and the API. Their names come from
// Intl.DisplayNames, see useLabels().
export * from 'shopdesk-shared/languages'

// A language's name in itself, such as Deutsch or Български, to prefill
// the name of a new language. Some languages write it in small letters,
// such as "български", so the first letter is made a capital.
export const languageAutonym = (code: string) => {
  try {
    const name = new Intl.DisplayNames([code], { type: 'language' }).of(code)
    return name ? name.charAt(0).toLocaleUpperCase(code) + name.slice(1) : code
  } catch {
    // Not a valid language code
    return code
  }
}
