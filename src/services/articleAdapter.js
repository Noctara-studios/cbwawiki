// Bridges the rich (block) editor data model with the Supabase article rows.
const crypto = require('crypto')

const { inline, tableCell, text, url } = require('./sanitizer')

const MAX_TABLE_COLUMNS = 12
const MAX_TABLE_ROWS = 100

const OLD_BLOCK_TYPES = ['paragraph', 'heading', 'list', 'quote', 'image', 'gallery', 'columns', 'table', 'callout', 'divider']

class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
    this.status = 400
  }
}

const uid = (prefix) => `${prefix}-${crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(8).toString('hex')}`

const now = () => new Date().toISOString()

const slugify = (value) => {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const parseJson = (value, fallback) => {
  if (typeof value !== 'string') return value ?? fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const plainToHtml = (value) => {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line)
    .join('<br>')
}

const descriptionToHtml = (value) => inline(plainToHtml(value))

const refsToLines = (value) => {
  const list = Array.isArray(value) ? value : (value == null ? [] : [value])
  return list
    .map((item) => text(item))
    .filter(Boolean)
    .join('\n')
}

const refsFromInput = (input) => {
  const raw = input.refferences ?? input.references ?? input.reference ?? input.ref
  const list = Array.isArray(raw) ? raw : String(raw ?? '').split(/\r?\n/)
  return list.map((item) => text(item)).filter(Boolean).slice(0, 100)
}

const attachRefs = (block, input) => {
  const refs = refsFromInput(input)
  if (refs.length) block.refferences = refs.length === 1 ? refs[0] : refs
  return block
}

const normalizeImage = (input = {}) => {
  if (typeof input === 'string') input = { url: input }
  if (!input || typeof input !== 'object') return null

  const mediaUrl = url(input.url || input.image || input.src || (input.file && input.file.url) || '')
  if (!mediaUrl) return null

  return {
    id: input.id || uid('img'),
    url: mediaUrl,
    alt: text(input.alt || ''),
    caption: text(input.caption || '')
  }
}

const normalizeColumn = (input = {}) => {
  return {
    id: input.id || uid('col'),
    title: text(input.title || ''),
    html: inline(input.html || '')
  }
}

const normalizeGallery = (input = {}) => {
  const items = (Array.isArray(input.items) ? input.items : [])
    .map(normalizeImage)
    .filter(Boolean)
    .slice(0, 12)

  return {
    id: input.id || uid('glr'),
    type: 'gallery',
    columns: Number(input.columns) >= 3 ? 3 : 2,
    items
  }
}

const normalizeColumnsBlock = (input = {}) => {
  const items = (Array.isArray(input.items) ? input.items : [])
    .map(normalizeColumn)
    .slice(0, 3)

  return {
    id: input.id || uid('blk'),
    type: 'columns',
    items
  }
}

const normalizeTableCell = (input = {}) => {
  const source = typeof input === 'string' ? { html: input } : (input || {})
  const colspan = Math.min(MAX_TABLE_COLUMNS, Math.max(1, Math.floor(Number(source.colspan) || 1)))

  return {
    html: tableCell(source.html || ''),
    colspan,
    align: ['left', 'center', 'right'].includes(source.align) ? source.align : 'left'
  }
}

const normalizeTable = (input = {}) => {
  const rawHeaders = Array.isArray(input.headers) ? input.headers : []
  const rawRows = (Array.isArray(input.rows) ? input.rows : []).slice(0, MAX_TABLE_ROWS)

  const rows = rawRows.map((row) => {
    const cells = Array.isArray(row) ? row : (row && Array.isArray(row.cells) ? row.cells : [])
    return cells.map(normalizeTableCell)
  })

  const widestRow = rows.reduce((widest, row) => {
    return Math.max(widest, row.reduce((total, cell) => total + cell.colspan, 0))
  }, 0)

  const detectedColumns = Math.max(rawHeaders.length, widestRow)
  const columnCount = Math.min(MAX_TABLE_COLUMNS, Math.max(1, detectedColumns || 3))

  const headers = Array.from({ length: columnCount }, (_, index) => text(rawHeaders[index] || ''))

  const normalizedRows = rows.map((row) => {
    const cells = []
    let remaining = columnCount

    row.forEach((cell) => {
      if (remaining <= 0) return
      const next = { ...cell, colspan: Math.min(cell.colspan, remaining) }
      cells.push(next)
      remaining -= next.colspan
    })

    while (remaining > 0) {
      cells.push({ html: '', colspan: 1, align: 'left' })
      remaining -= 1
    }

    return cells
  })

  if (!normalizedRows.length) {
    normalizedRows.push(Array.from({ length: columnCount }, () => ({
      html: '',
      colspan: 1,
      align: 'left'
    })))
  }

  return {
    id: input.id || uid('blk'),
    type: 'table',
    caption: text(input.caption || ''),
    headerRow: input.headerRow !== false,
    rowHeader: Boolean(input.rowHeader),
    headers,
    rows: normalizedRows
  }
}

const normalizeBlock = (input = {}) => {
  const type = input.type

  if (!OLD_BLOCK_TYPES.includes(type)) return null

  if (type === 'paragraph') {
    return attachRefs({
      id: input.id || uid('blk'),
      type,
      html: inline(input.html || '')
    }, input)
  }

  if (type === 'callout') {
    return attachRefs({
      id: input.id || uid('blk'),
      type,
      title: text(input.title || input.main || ''),
      html: inline(input.html || input.description || '')
    }, input)
  }

  if (type === 'heading') {
    const headingText = text(input.text || 'Untitled section') || 'Untitled section'
    const anchor = slugify(input.anchor || headingText) || 'section'
    return attachRefs({
      id: input.id || uid('blk'),
      type,
      level: [3, 4].includes(Number(input.level)) ? Number(input.level) : 2,
      text: headingText,
      anchor
    }, input)
  }

  if (type === 'list') {
    const items = (Array.isArray(input.items) ? input.items : [])
      .map(inline)
      .filter(Boolean)

    return attachRefs({
      id: input.id || uid('blk'),
      type,
      ordered: Boolean(input.ordered),
      items
    }, input)
  }

  if (type === 'quote') {
    return attachRefs({
      id: input.id || uid('blk'),
      type,
      html: inline(input.html || ''),
      source: text(input.source || '')
    }, input)
  }

  if (type === 'image') {
    const mediaUrl = url(input.url || '')
    if (!mediaUrl) return null

    return attachRefs({
      id: input.id || uid('blk'),
      type,
      url: mediaUrl,
      alt: text(input.alt || ''),
      caption: text(input.caption || ''),
      align: ['left', 'center', 'full'].includes(input.align) ? input.align : 'right',
      size: ['medium', 'full'].includes(input.size) ? input.size : 'thumb'
    }, input)
  }

  if (type === 'gallery') {
    return attachRefs(normalizeGallery(input), input)
  }

  if (type === 'columns') {
    return attachRefs(normalizeColumnsBlock(input), input)
  }

  if (type === 'table') {
    return attachRefs(normalizeTable(input), input)
  }

  return attachRefs({
    id: input.id || uid('blk'),
    type: 'divider'
  }, input)
}

const normalizeItem = (input = {}, depth = 0) => {
  const iconRaw = String(input.icon ?? '').trim()
  const trailingRaw = String(input.trailingIcon ?? '').trim()
  const icon = iconRaw.startsWith('/') || /^https?:\/\//i.test(iconRaw) ? url(iconRaw) : text(iconRaw)
  const trailingIcon = trailingRaw.startsWith('/') || /^https?:\/\//i.test(trailingRaw)
    ? url(trailingRaw)
    : text(trailingRaw)

  return {
    id: input.id || uid('item'),
    text: inline(input.text || ''),
    icon,
    trailingIcon,
    children: depth >= 6
      ? []
      : (Array.isArray(input.children) ? input.children : [])
          .map((child) => normalizeItem(child, depth + 1))
          .slice(0, 100)
  }
}

const normalizeGroup = (input = {}) => {
  return {
    id: input.id || uid('grp'),
    heading: text(input.heading || ''),
    items: (Array.isArray(input.items) ? input.items : [])
      .map((item) => normalizeItem(item))
      .slice(0, 200)
  }
}

const normalizeInfoboxColumn = (input = {}) => {
  return {
    id: input.id || uid('icol'),
    heading: text(input.heading || ''),
    groups: (Array.isArray(input.groups) ? input.groups : [])
      .map(normalizeGroup)
      .slice(0, 50)
  }
}

const normalizeInfoboxSection = (input = {}) => {
  const type = input.type

  if (type === 'columns') {
    return {
      id: input.id || uid('sec'),
      type,
      heading: text(input.heading || ''),
      columns: (Array.isArray(input.columns) ? input.columns : [])
        .map(normalizeInfoboxColumn)
        .slice(0, 3)
    }
  }

  if (type === 'heading') {
    return {
      id: input.id || uid('sec'),
      type,
      text: text(input.text || '')
    }
  }

  return {
    id: input.id || uid('sec'),
    type: 'rows',
    heading: text(input.heading || ''),
    rows: (Array.isArray(input.rows) ? input.rows : [])
      .map((row) => ({
        label: text(row && row.label || ''),
        value: inline([
          row && row.value
        ].flat().join('<br>') || '')
      }))
      .slice(0, 100)
  }
}

const normalizeInfobox = (input) => {
  if (!input || typeof input !== 'object') return null

  const images = (Array.isArray(input.images) ? input.images : (input.image ? [input.image] : []))
    .map(normalizeImage)
    .filter(Boolean)
    .slice(0, 12)

  const sections = (Array.isArray(input.sections) ? input.sections : [])
    .map(normalizeInfoboxSection)
    .filter(Boolean)
    .slice(0, 40)

  if (Array.isArray(input.rows) && input.rows.length) {
    sections.unshift(normalizeInfoboxSection({ type: 'rows', heading: '', rows: input.rows }))
  }

  return {
    title: text(input.title || ''),
    subtitle: text(input.subtitle || ''),
    kicker: text(input.kicker || ''),
    caption: text(input.caption || ''),
    images,
    galleryCaption: text(input.galleryCaption || ''),
    galleryColumns: Number(input.galleryColumns) >= 3 ? 3 : 2,
    sections
  }
}

const normalizeCategory = (input) => {
  if (typeof input === 'string') {
    const name = text(input)
    if (!name) return null
    return { name, slug: slugify(name) }
  }

  if (!input || typeof input !== 'object') return null

  const name = text(input.name || '')
  if (!name) return null

  return {
    name,
    slug: slugify(input.slug || name)
  }
}

const makeAnchorsUnique = (blocks) => {
  const used = new Set()

  blocks.forEach((block) => {
    if (block.type !== 'heading') return

    const base = slugify(block.anchor || block.text) || 'section'
    let anchor = base
    let counter = 2

    while (used.has(anchor)) {
      anchor = `${base}-${counter++}`
    }

    block.anchor = anchor
    used.add(anchor)
  })
}

// Normalizes rich editor payloads (old model) for storage.
const normalizeArticle = (input = {}, options = {}) => {
  const existing = options.existing || null
  const preview = Boolean(options.preview)

  const title = text(input.title || existing?.title || '')
  if (!title && !preview) {
    throw new ValidationError('An article title is required.')
  }

  const blocks = (Array.isArray(input.content?.blocks) ? input.content.blocks : [])
    .map(normalizeBlock)
    .filter(Boolean)

  makeAnchorsUnique(blocks)

  const status = input.status === 'draft' || input.status === 'published'
    ? input.status
    : (existing?.status === 'draft' ? 'draft' : 'published')

  return {
    id: existing?.id || input.id || crypto.randomUUID(),
    slug: existing?.slug || input.slug || slugify(title) || '',
    title: title || 'Untitled article',
    subtitle: text(input.subtitle ?? existing?.subtitle ?? ''),
    hatnote: text(input.hatnote ?? existing?.hatnote ?? ''),
    status,
    content: { blocks },
    infobox: normalizeInfobox(input.infobox),
    categories: (Array.isArray(input.categories) ? input.categories : [])
      .map(normalizeCategory)
      .filter(Boolean)
      .slice(0, 30)
  }
}

/* ---------- stored row -> rich editor model ---------- */

const storedBlocks = (content) => {
  let parsed = parseJson(content, content)
  if (Array.isArray(parsed)) parsed = { blocks: parsed }
  return parsed && Array.isArray(parsed.blocks) ? parsed.blocks : []
}

const editorImage = (image) => {
  if (typeof image === 'string') return { id: uid('img'), url: image, alt: '', caption: '' }
  if (!image || typeof image !== 'object') return null
  const imageUrl = image.url || image.src || (image.file && image.file.url) || ''
  return {
    id: image.id || uid('img'),
    url: String(imageUrl),
    alt: text(image.alt || ''),
    caption: text(image.caption || '')
  }
}

const editorBlockFromStoredOld = (block) => {
  const id = block.id || uid('blk')
  const refs = { refferences: refsToLines(block.refferences) }

  if (block.type === 'paragraph') return { id, type: 'paragraph', html: String(block.html || ''), ...refs }
  if (block.type === 'callout') return { id, type: 'callout', title: String(block.title || ''), html: String(block.html || ''), ...refs }
  if (block.type === 'heading') {
    return {
      id,
      type: 'heading',
      level: [3, 4].includes(Number(block.level)) ? Number(block.level) : 2,
      text: String(block.text || ''),
      anchor: String(block.anchor || slugify(block.text) || 'section'),
      ...refs
    }
  }
  if (block.type === 'list') return { id, type: 'list', ordered: Boolean(block.ordered), items: (block.items || []).map((item) => String(item ?? '')), ...refs }
  if (block.type === 'quote') return { id, type: 'quote', html: String(block.html || ''), source: String(block.source || ''), ...refs }
  if (block.type === 'image') {
    return {
      id,
      type: 'image',
      url: String(block.url || ''),
      alt: String(block.alt || ''),
      caption: String(block.caption || ''),
      align: ['left', 'center', 'full'].includes(block.align) ? block.align : 'right',
      size: ['medium', 'full'].includes(block.size) ? block.size : 'thumb',
      ...refs
    }
  }
  if (block.type === 'gallery') {
    return {
      id,
      type: 'gallery',
      columns: Number(block.columns) >= 3 ? 3 : 2,
      items: (block.items || []).map(editorImage).filter(Boolean),
      ...refs
    }
  }
  if (block.type === 'columns') {
    return {
      id,
      type: 'columns',
      items: (block.items || []).map((column) => ({
        id: column.id || uid('col'),
        title: String(column.title || ''),
        html: String(column.html || '')
      })),
      ...refs
    }
  }
  if (block.type === 'table') {
    return {
      id,
      type: 'table',
      caption: String(block.caption || ''),
      headerRow: block.headerRow !== false,
      rowHeader: Boolean(block.rowHeader),
      headers: Array.isArray(block.headers) ? block.headers.map((header) => String(header ?? '')) : [],
      rows: (Array.isArray(block.rows) ? block.rows : []).map((row) => {
        const cells = Array.isArray(row) ? row : (row && Array.isArray(row.cells) ? row.cells : [])
        return cells.map((cell) => ({
          html: String(cell && cell.html || ''),
          colspan: Math.max(1, Number(cell && cell.colspan) || 1),
          align: ['left', 'center', 'right'].includes(cell && cell.align) ? cell.align : 'left'
        }))
      }),
      ...refs
    }
  }
  return { id, type: 'divider', ...refs }
}

const blocksFromStoredNew = (block) => {
  const type = String(block.type || 'regular').toLowerCase()
  const main = text(block.main ?? block.title ?? block.heading)
  const description = block.description ?? block.text ?? block.body ?? ''
  const refs = refsToLines(block.refferences ?? block.references ?? block.reference ?? block.ref)
  const out = []

  if (type === 'important') {
    out.push({
      id: uid('blk'),
      type: 'callout',
      title: main,
      html: descriptionToHtml(description),
      refferences: refs
    })
    return out
  }

  if (main) {
    out.push({
      id: uid('blk'),
      type: 'heading',
      level: 2,
      text: main,
      anchor: slugify(main) || 'section',
      refferences: ''
    })
  }

  const chunks = String(description ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)

  if (chunks.length) {
    chunks.forEach((chunk, index) => {
      out.push({
        id: uid('blk'),
        type: 'paragraph',
        html: descriptionToHtml(chunk),
        refferences: index === chunks.length - 1 ? refs : ''
      })
    })
  } else if (refs) {
    out.push({ id: uid('blk'), type: 'paragraph', html: '', refferences: refs })
  } else if (!out.length) {
    out.push({ id: uid('blk'), type: 'paragraph', html: '', refferences: '' })
  }

  return out
}

const editorBlocksFromStored = (content) => {
  const out = []
  storedBlocks(content).forEach((block) => {
    if (!block || typeof block !== 'object') return
    const type = String(block.type || '').toLowerCase()
    if (OLD_BLOCK_TYPES.includes(type)) {
      out.push(editorBlockFromStoredOld(block))
    } else {
      out.push(...blocksFromStoredNew(block))
    }
  })
  return out
}

const editorItemFromStored = (input = {}, depth = 0) => {
  return {
    id: input.id || uid('item'),
    text: String(input.text || ''),
    icon: String(input.icon || ''),
    trailingIcon: String(input.trailingIcon || ''),
    children: depth >= 6
      ? []
      : (Array.isArray(input.children) ? input.children : []).map((child) => editorItemFromStored(child, depth + 1))
  }
}

const editorInfoboxFromStored = (raw, articleTitle) => {
  const ib = parseJson(raw, null)
  if (!ib || typeof ib !== 'object') return null

  const images = (Array.isArray(ib.images) ? ib.images : (ib.image ? [ib.image] : []))
    .map(editorImage)
    .filter(Boolean)

  const rawSections = Array.isArray(ib.sections) ? ib.sections : []
  if (Array.isArray(ib.rows) && ib.rows.length) rawSections.unshift({ type: 'rows', heading: '', rows: ib.rows })

  const sections = rawSections.map((section) => {
    const id = section.id || uid('sec')
    const type = section.type

    if (type === 'columns') {
      return {
        id,
        type: 'columns',
        heading: String(section.heading || ''),
        columns: (section.columns || []).map((column) => ({
          id: column.id || uid('icol'),
          heading: String(column.heading || ''),
          groups: (column.groups || []).map((group) => ({
            id: group.id || uid('grp'),
            heading: String(group.heading || ''),
            items: (group.items || []).map((item) => editorItemFromStored(item))
          }))
        }))
      }
    }

    if (type === 'heading') {
      return { id, type: 'heading', text: String(section.text || section.heading || '') }
    }

    return {
      id,
      type: 'rows',
      heading: String(section.heading || ''),
      rows: (Array.isArray(section.rows) ? section.rows : []).map((row) => ({
        label: String(row && row.label || ''),
        value: Array.isArray(row && row.value) ? row.value.join('<br />') : String(row && row.value || '')
      }))
    }
  })

  const hasRows = sections.some((section) => {
    if (section.type === 'heading') return Boolean(section.text)
    if (section.type === 'columns') {
      return section.columns.some((column) => column.heading || column.groups.some((group) => group.heading || group.items.length))
    }
    return section.rows.some((row) => row.label || row.value)
  })

  const meaningful = images.length > 0
    || hasRows
    || Boolean(text(ib.title))
    || Boolean(ib.kicker)
    || Boolean(ib.subtitle)
    || Boolean(ib.caption)
    || Boolean(ib.galleryCaption)

  if (!meaningful) return null

  return {
    title: String(ib.title || ''),
    subtitle: String(ib.subtitle || ''),
    kicker: String(ib.kicker || ''),
    caption: String(ib.caption || ''),
    images,
    galleryCaption: String(ib.galleryCaption || ''),
    galleryColumns: Number(ib.galleryColumns) >= 3 ? 3 : 2,
    sections
  }
}

const editorCategories = (raw) => {
  const value = parseJson(raw, [])
  return (Array.isArray(value) ? value : [])
    .map((category) => {
      if (typeof category === 'string') {
        const name = text(category)
        return name ? { name, slug: slugify(name) } : null
      }
      if (!category || typeof category !== 'object') return null
      const name = text(category.name || category.title || category.slug || '')
      return name ? { name, slug: text(category.slug || slugify(name)) } : null
    })
    .filter(Boolean)
}

// Converts a Supabase row into the article shape the rich editor expects.
const toEditorArticle = (row = {}) => {
  return {
    id: row.id || '',
    slug: row.slug || '',
    title: row.title || '',
    subtitle: row.subtitle || '',
    hatnote: row.hatnote || '',
    status: row.status === 'draft' ? 'draft' : 'published',
    content: { blocks: editorBlocksFromStored(row.content) },
    infobox: editorInfoboxFromStored(row.infobox, row.title),
    categories: editorCategories(row.categories)
  }
}

// Converts rich editor payloads into Supabase row changes.
const rowFromPayload = (payload, existing = null, options = {}) => {
  const article = normalizeArticle(payload, { existing, preview: Boolean(options.preview) })
  const stamp = now()

  return {
    ...article,
    author: existing?.author || (payload && payload.author) || 'CBWAwiki contributors',
    created_at: existing?.created_at || existing?.createdAt || stamp,
    updated_at: stamp
  }
}

module.exports = {
  ValidationError,
  slugify,
  normalizeArticle,
  toEditorArticle,
  rowFromPayload,
  parseJson,
  text
}
