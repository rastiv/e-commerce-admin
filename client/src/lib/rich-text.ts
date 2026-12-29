// The formatting is defined once, in shared/, for the editor and the API
export * from 'shopdesk-shared/rich-text'

// The text that shows, without the tags. DOMParser runs no scripts.
export const textOf = (html: string): string =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent
