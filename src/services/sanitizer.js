//this hand sanitizer sanitizes 99% of html tags, and hopefully it also sanitizes my sanity
const sanitizeHtml = require('sanitize-html')

const INLINE_TAGS = ['b', 'strong', 'i', 'em', 'a', 'br', 'code', 'sup', 'sub', 'span']

const normalizeHtml = (html) => {
  return String(html ?? '')
    .replace(/<div[^>]*>/gi, '')
    .replace(/<\/div>/gi, '<br>')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<\/p>/gi, '<br>')
}

const linkTransform = (tagName, attribs) => {
  const next = { ...attribs }
  if (next.target === '_blank') {
    next.rel = 'noopener noreferrer'
  }
  return { tagName: 'a', attribs: next }
}

const inline = (html) => {
  return sanitizeHtml(normalizeHtml(html), {
    allowedTags: INLINE_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      span: ['class']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { a: ['http', 'https', 'mailto'] },
    allowProtocolRelative: false,
    transformTags: { a: linkTransform }
  }).trim()
}

const tableCell = (html) => {
  return sanitizeHtml(normalizeHtml(html), {
    allowedTags: [...INLINE_TAGS, 'img'],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      span: ['class'],
      img: ['src', 'alt', 'width', 'height']
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      a: ['http', 'https', 'mailto'],
      img: ['http', 'https']
    },
    allowProtocolRelative: false,
    transformTags: { a: linkTransform }
  }).trim()
}

const decodeEntities = (value) => String(value ?? '')
  .replace(/&#x([0-9a-f]+);/gi, (match, hex) => {
    const code = parseInt(hex, 16)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
  })
  .replace(/&#(\d+);/g, (match, dec) => {
    const code = parseInt(dec, 10)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
  })
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (match, name) => ({
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '
  }[name.toLowerCase()] ?? match))

const text = (value) => {
  return decodeEntities(sanitizeHtml(String(value ?? ''), {
    allowedTags: [],
    allowedAttributes: {}
  })).replace(/\s+/g, ' ').trim()
}

const url = (value) => {
  const next = String(value ?? '').trim()
  if (!next) return ''
  if (next.startsWith('/')) return next
  if (/^https?:\/\//i.test(next)) return next
  return ''
}

module.exports = { inline, tableCell, text, url }
