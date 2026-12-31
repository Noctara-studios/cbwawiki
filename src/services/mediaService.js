const fs = require('fs/promises')
const path = require('path')
const crypto = require('crypto')

const { text } = require('./sanitizer')

const DATA_DIR = path.join(__dirname, '..', '..', 'data')
const MEDIA_FILE = path.join(DATA_DIR, 'media.json')
const PUBLIC_DIR = path.join(__dirname, '..', 'public')
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads')

const MIME_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
}

const ensureMedia = async () => {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.mkdir(UPLOADS_DIR, { recursive: true })

  try {
    await fs.access(MEDIA_FILE)
  } catch {
    await fs.writeFile(MEDIA_FILE, '[]', 'utf8')
  }
}

const readMedia = async () => {
  await ensureMedia()
  const raw = await fs.readFile(MEDIA_FILE, 'utf8')
  const parsed = JSON.parse(raw)
  return Array.isArray(parsed) ? parsed : []
}

const writeMedia = async (media) => {
  await ensureMedia()
  await fs.writeFile(MEDIA_FILE, JSON.stringify(media, null, 2), 'utf8')
}

const listMedia = async () => {
  const media = await readMedia()
  return media.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

const saveMedia = async (file) => {
  if (!file || !file.buffer) {
    const error = new Error('No file was uploaded.')
    error.status = 400
    throw error
  }

  const extension = MIME_EXTENSIONS[file.mimetype]
  if (!extension) {
    const error = new Error('Only JPEG, PNG, WebP, and GIF images are supported.')
    error.status = 400
    throw error
  }

  if (file.size > 8 * 1024 * 1024) {
    const error = new Error('Images must be smaller than 8 MB.')
    error.status = 400
    throw error
  }

  const current = new Date()
  const year = String(current.getFullYear())
  const month = String(current.getMonth() + 1).padStart(2, '0')
  const dir = path.join(UPLOADS_DIR, year, month)
  await fs.mkdir(dir, { recursive: true })

  const storedName = `${crypto.randomUUID()}.${extension}`
  await fs.writeFile(path.join(dir, storedName), file.buffer)

  const media = await readMedia()
  const entry = {
    id: `media-${crypto.randomUUID()}`,
    url: `/uploads/${year}/${month}/${storedName}`,
    filename: text(path.basename(file.originalname || storedName)),
    mime: file.mimetype,
    size: file.size,
    alt: '',
    createdAt: new Date().toISOString()
  }

  media.push(entry)
  await writeMedia(media)

  return entry
}

const deleteMedia = async (id) => {
  const media = await readMedia()
  const index = media.findIndex((item) => item.id === id)

  if (index === -1) return false

  const entry = media[index]

  try {
    const relative = String(entry.url || '').replace(/^\/+/, '')
    const target = path.resolve(PUBLIC_DIR, relative)
    const root = path.resolve(PUBLIC_DIR)

    if (target.startsWith(root + path.sep)) {
      await fs.unlink(target)
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Could not remove media file:', error)
    }
  }

  media.splice(index, 1)
  await writeMedia(media)

  return true
}

module.exports = { listMedia, saveMedia, deleteMedia }
