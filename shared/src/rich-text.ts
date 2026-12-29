// The formatting a product's description may have, as HTML. The client's
// editor offers these, and the API removes everything else.
export const RICH_TEXT_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'h3',
  'ul',
  'ol',
  'li',
  'a',
] as const

// The longest description, counted in the characters that show, without
// the tags
export const MAX_DESCRIPTION_LENGTH = 2000

// A link to a site or an email address. Not a javascript: one, which would
// run code in the shop, and not a path, which has no meaning outside of it.
export const isAllowedLink = (href: string): boolean =>
  /^(https?:\/\/|mailto:)[^\s"<>]+$/i.test(href)
