import sanitizeHtml from 'sanitize-html'
import { RICH_TEXT_TAGS, isAllowedLink } from 'shopdesk-shared/rich-text'

const HEADING = 'h3'

// Keeps only the formatting the editor offers. The API cannot trust that
// the HTML comes from the editor, and the shop shows it as it is, so a
// script in it would run for every visitor.
export const cleanRichText = (html: string): string =>
  sanitizeHtml(html, {
    allowedTags: [...RICH_TEXT_TAGS],
    allowedAttributes: { a: ['href'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {
      b: 'strong',
      i: 'em',
      h1: HEADING,
      h2: HEADING,
      h4: HEADING,
      h5: HEADING,
      h6: HEADING,
      // A link that is not allowed leaves its text, as an unknown tag does
      a: (_tag, { href: raw = '' }) => {
        const href = raw.trim()
        const attribs: sanitizeHtml.Attributes = {}
        if (!isAllowedLink(href)) return { tagName: 'removed-link', attribs }
        attribs.href = href
        return { tagName: 'a', attribs }
      },
    },
  }).trim()

// The text that shows, without the tags. sanitize-html writes only these
// entities.
export const textOf = (html: string): string =>
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')
