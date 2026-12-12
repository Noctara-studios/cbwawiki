const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')

const seedArticles = require('./seedArticles')
const { inline, tableCell, text, url } = require('./sanitizer')

const DATA_DIR = path.join(__dirname, '..', '..', 'data')
const ARTICLES_FILE = path.join(DATA_DIR, 'articles.json')
const REVISIONS_DIR = path.join(DATA_DIR, 'revisions')

const MAX_TABLE_COLUMNS = 12
const MAX_TABLE_ROWS = 100

class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
    this.status = 400
  }
}

const uid = (prefix) => `${prefix}-${crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(8).toString('hex')}`

const slugify = (value) => {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const now = () => new Date().toISOString()

let writeQueue = Promise.resolve()

const ensureData = async () => {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.mkdir(REVISIONS_DIR, { recursive: true })

  try {
    await fs.access(ARTICLES_FILE)
  } catch {
    const seeded = seedArticles.map((article) => normalizeArticle(article))
    await fs.writeFile(ARTICLES_FILE, JSON.stringify(seeded, null, 2), 'utf8')
  }
}

const readArticles = async () => {
  await ensureData()
  const raw = await fs.readFile(ARTICLES_FILE, 'utf8')
  const parsed = JSON.parse(raw)
  return Array.isArray(parsed) ? parsed : []
}

const writeArticles = (articles) => {
  writeQueue = writeQueue.then(async () => {
    await ensureData()
    await fs.writeFile(ARTICLES_FILE, JSON.stringify(articles, null, 2), 'utf8')
  })
  return writeQueue
}

const normalizeImage = (input = {}) => {
  const mediaUrl = url(input.url || input.image || '')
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

  if (!['paragraph', 'heading', 'list', 'quote', 'image', 'gallery', 'columns', 'table', 'divider'].includes(type)) {
    return null
  }

  if (type === 'paragraph') {
    return {
      id: input.id || uid('blk'),
      type,
      html: inline(input.html || '')
    }
  }

  if (type === 'heading') {
    const headingText = text(input.text || 'Untitled section') || 'Untitled section'
    const anchor = slugify(input.anchor || headingText) || 'section'
    return {
      id: input.id || uid('blk'),
      type,
      level: [3, 4].includes(Number(input.level)) ? Number(input.level) : 2,
      text: headingText,
      anchor
    }
  }

  if (type === 'list') {
    const items = (Array.isArray(input.items) ? input.items : [])
      .map(inline)
      .filter(Boolean)

    return {
      id: input.id || uid('blk'),
      type,
      ordered: Boolean(input.ordered),
      items
    }
  }

  if (type === 'quote') {
    return {
      id: input.id || uid('blk'),
      type,
      html: inline(input.html || ''),
      source: text(input.source || '')
    }
  }

  if (type === 'image') {
    const mediaUrl = url(input.url || '')
    if (!mediaUrl) return null

    return {
      id: input.id || uid('blk'),
      type,
      url: mediaUrl,
      alt: text(input.alt || ''),
      caption: text(input.caption || ''),
      align: ['left', 'center', 'full'].includes(input.align) ? input.align : 'right',
      size: ['medium', 'full'].includes(input.size) ? input.size : 'thumb'
    }
  }

  if (type === 'gallery') {
    return normalizeGallery(input)
  }

  if (type === 'columns') {
    return normalizeColumnsBlock(input)
  }

  if (type === 'table') {
    return normalizeTable(input)
  }

  return {
    id: input.id || uid('blk'),
    type: 'divider'
  }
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
    text: text(input.text || ''),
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

  if (type === 'rows') {
    return {
      id: input.id || uid('sec'),
      type,
      heading: text(input.heading || ''),
      rows: (Array.isArray(input.rows) ? input.rows : [])
        .map((row) => ({
          label: text(row.label || ''),
          value: inline(row.value || '')
        }))
        .slice(0, 100)
    }
  }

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

  return null
}

const normalizeInfobox = (input) => {
  if (!input) return null

  const images = (Array.isArray(input.images) ? input.images : [])
    .map(normalizeImage)
    .filter(Boolean)
    .slice(0, 12)

  return {
    title: text(input.title || ''),
    subtitle: text(input.subtitle || ''),
    kicker: text(input.kicker || ''),
    caption: text(input.caption || ''),
    images,
    galleryCaption: text(input.galleryCaption || ''),
    galleryColumns: Number(input.galleryColumns) >= 3 ? 3 : 2,
    sections: (Array.isArray(input.sections) ? input.sections : [])
      .map(normalizeInfoboxSection)
      .filter(Boolean)
      .slice(0, 40)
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
    : existing?.status || 'published'

  return {
    id: existing?.id || input.id || uid('art'),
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
      .slice(0, 30),
    createdAt: existing?.createdAt || input.createdAt || now(),
    updatedAt: preview ? (input.updatedAt || existing?.updatedAt || now()) : now()
  }
}

const uniqueSlug = (base, articles) => {
  const root = slugify(base) || 'article'
  let slug = root
  let counter = 2

  while (articles.some((article) => article.slug === slug)) {
    slug = `${root}-${counter++}`
  }

  return slug
}

const saveRevision = async (article) => {
  try {
    const dir = path.join(REVISIONS_DIR, article.slug)
    await fs.mkdir(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    await fs.writeFile(path.join(dir, `${stamp}.json`), JSON.stringify(article, null, 2), 'utf8')
  } catch (error) {
    console.error('Could not save revision:', error)
  }
}

const getArticles = async (options = {}) => {
  const articles = await readArticles()
  const list = options.includeDrafts
    ? articles
    : articles.filter((article) => article.status === 'published')

  return list.slice().sort((a, b) => a.title.localeCompare(b.title))
}

const getArticleBySlug = async (slug, options = {}) => {
  const articles = await readArticles()
  const article = articles.find((item) => item.slug === slug) || null

  if (!article) return null
  if (!options.includeDrafts && article.status !== 'published') return null

  return article
}

const slugExists = async (slug) => {
  const articles = await readArticles()
  return articles.some((article) => article.slug === slug)
}

const createArticle = async (input) => {
  const articles = await readArticles()
  const article = normalizeArticle(input)
  article.slug = uniqueSlug(article.slug || article.title, articles)

  articles.push(article)
  await writeArticles(articles)

  return article
}

const updateArticle = async (slug, input) => {
  const articles = await readArticles()
  const index = articles.findIndex((article) => article.slug === slug)

  if (index === -1) return null

  const existing = articles[index]
  const updated = normalizeArticle(input, { existing })

  await saveRevision(existing)

  articles[index] = updated
  await writeArticles(articles)

  return updated
}
// i am about to go insane hahahahaahahahahahahahahahahahahhahahaahahahhahahaahahahahahh
const deleteArticle = async (slug) => {
  const articles = await readArticles()
  const next = articles.filter((article) => article.slug !== slug)

  if (next.length === articles.length) return false

  await writeArticles(next)
  return true
}

const previewArticle = (input) => {
  return normalizeArticle(input, { preview: true })
}

const getRevisions = async (slug) => {
  const dir = path.join(REVISIONS_DIR, slug)

  try {
    const files = await fs.readdir(dir)
    return files
      .filter((file) => file.endsWith('.json'))
      .sort()
      .reverse()
      .map((file) => file.replace(/\.json$/, ''))
  } catch {
    return []
  }
}

module.exports = {
  ValidationError,
  slugify,
  normalizeArticle,
  getArticles,
  getArticleBySlug,
  slugExists,
  createArticle,
  updateArticle,
  deleteArticle,
  previewArticle,
  getRevisions
}
