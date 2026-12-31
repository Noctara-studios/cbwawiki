const path = require('path')
const crypto = require('crypto')

const { getCloudinary } = require('./../config/config')
const { text } = require('./sanitizer')

const FOLDER = 'wiki-media'
const ID_PATTERN = /^media-[0-9a-f-]{36}$/
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_FORMATS = ['jpg', 'png', 'webp', 'gif']
const MAX_SIZE = 8 * 1024 * 1024

const httpError = (status, message, cause) => {
  const error = new Error(message)
  error.status = status
  error.cause = cause
  return error
}

// Cloudinary's status codes describe our server's request, so don't pass a 401 etc. on to the browser
const storageError = (error) => {
  const detail = error.error || error
  console.error('Cloudinary request failed:', detail)

  if (detail.http_code === 400) return httpError(400, detail.message, error)
  return httpError(502, 'Image storage request failed. Check the server log.', error)
}

const toEntry = (resource) => {
  const id = resource.public_id.slice(FOLDER.length + 1)
  const context = resource.context?.custom || resource.context || {}

  return {
    id,
    url: resource.secure_url,
    filename: context.filename || `${id}.${resource.format}`,
    mime: `image/${resource.format === 'jpg' ? 'jpeg' : resource.format}`,
    size: resource.bytes,
    alt: context.alt || '',
    createdAt: resource.created_at
  }
}

const listMedia = async () => {
  const cloudinary = getCloudinary()
  const resources = []
  let cursor

  try {
    do {
      const page = await cloudinary.api.resources({
        type: 'upload',
        resource_type: 'image',
        prefix: `${FOLDER}/`,
        context: true,
        max_results: 500,
        next_cursor: cursor
      })

      resources.push(...page.resources)
      cursor = page.next_cursor
    } while (cursor)
  } catch (error) {
    throw storageError(error)
  }

  return resources
    .map(toEntry)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

const uploadBuffer = (cloudinary, buffer, options) => new Promise((resolve, reject) => {
  const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
    if (error) return reject(error)
    resolve(result)
  })

  stream.end(buffer)
})

const saveMedia = async (file) => {
  if (!file || !file.buffer) {
    throw httpError(400, 'No file was uploaded.')
  }

  if (!ALLOWED_MIMES.includes(file.mimetype)) {
    throw httpError(400, 'Only JPEG, PNG, WebP, and GIF images are supported.')
  }

  if (file.size > MAX_SIZE) {
    throw httpError(400, 'Images must be smaller than 8 MB.')
  }

  const cloudinary = getCloudinary()
  const filename = text(path.basename(file.originalname || ''))

  try {
    const result = await uploadBuffer(cloudinary, file.buffer, {
      public_id: `${FOLDER}/media-${crypto.randomUUID()}`,
      resource_type: 'image',
      allowed_formats: ALLOWED_FORMATS,
      context: filename ? { filename } : undefined
    })

    return { ...toEntry(result), filename: filename || result.public_id }
  } catch (error) {
    throw storageError(error)
  }
}

const deleteMedia = async (id) => {
  if (!ID_PATTERN.test(String(id))) return false

  const cloudinary = getCloudinary()

  try {
    const { result } = await cloudinary.uploader.destroy(`${FOLDER}/${id}`, {
      resource_type: 'image',
      invalidate: true
    })

    return result === 'ok'
  } catch (error) {
    throw storageError(error)
  }
}

module.exports = { listMedia, saveMedia, deleteMedia }
