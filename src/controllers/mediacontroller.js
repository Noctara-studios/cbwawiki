//media
const mediaService = require('./../services/mediaService')

const fail = (res, error) => {
  const status = error.status || 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: error.message || 'Server error' })
}

const list = async (req, res) => {
  try {
    const media = await mediaService.listMedia()
    res.json({ media })
  } catch (error) {
    fail(res, error)
  }
}

const upload = async (req, res) => {
  try {
    const media = await mediaService.saveMedia(req.file)
    res.status(201).json({ media })
  } catch (error) {
    fail(res, error)
  }
}

const remove = async (req, res) => {
  try {
    const removed = await mediaService.deleteMedia(req.params.id)

    if (!removed) {
      return res.status(404).json({ error: 'Media not found.' })
    }

    res.json({ ok: true })
  } catch (error) {
    fail(res, error)
  }
}

module.exports = { list, upload, remove }
